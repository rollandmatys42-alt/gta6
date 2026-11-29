import functools
import hashlib
import json
import math
import os
import re
import subprocess
import unicodedata
from io import BytesIO
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
from store import CATEGORIES

MODELS=Path(os.environ.get("STUDIO_MODELS","/models"))
PROMPTS={
 "Gameplay":["a screenshot of a Grand Theft Auto video game being played", "third person open world gameplay"],
 "Véhicules":["a sports car driving or racing along a road", "a motorcycle, plane or vehicle stunt"],
 "Astuces et codes":["a video game cheat code or tips tutorial on screen","a game menu showing a tutorial"],
 "Humour":["a funny gag or an absurd accident in a video game","a comedy skit"],
 "Personnages":["a close up of a game character talking", "a video game NPC portrait"],
 "Actualités":["a news presenter or gaming news announcement","a video game trailer announcement"],
 "Missions":["a video game heist mission or police pursuit", "an action combat mission"],
 "Paysages":["a scenic city skyline or beach landscape","an aerial view of an island landscape"],
 "Autres":["a still text logo, blank screen or unrelated footage"],
}
CUES={"Véhicules":"voiture|voitures|cars?|drift|vehicules?|moto|race|course|supercars?",
      "Astuces et codes":"cheats?|astuces?|tips|codes?|tutorial|tuto|triche",
      "Humour":"humor|humour|funny|comedy|drole|meme|hilarious",
      "Personnages":"pnj|npc|personnages?|characters?",
      "Actualités":"news|actu|actualites|annonce|trailer|bande annonce",
      "Missions":"missions?|heist|braquage|poursuite",
      "Paysages":"paysages?|landscapes?|sunset|panorama"}
def clean(s):
    return "".join(c for c in unicodedata.normalize("NFKD",s.lower()) if not unicodedata.combining(c)).replace("_"," ")
def match_category(s):
    for category,words in CUES.items():
        if re.search(r"\b(?:"+words+r")\b",clean(s)):
            return category

@functools.lru_cache(1)
def visual_model():
    import onnxruntime as ort
    from tokenizers import Tokenizer
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.inter_op_num_threads=1
    def session(name):
        return ort.InferenceSession(str(MODELS/"clip"/(name+"_model_quantized.onnx")),sess_options=opts,providers=["CPUExecutionProvider"])
    tokenizer=Tokenizer.from_file(str(MODELS/"clip"/"tokenizer.json"))
    tokenizer.enable_padding(pad_id=49407,pad_token="<|endoftext|>")
    phrases=[p for c in CATEGORIES for p in PROMPTS[c]]
    encoded=tokenizer.encode_batch(phrases)
    inputs={"input_ids":np.asarray([e.ids for e in encoded],dtype=np.int64),"attention_mask":np.asarray([e.attention_mask for e in encoded],dtype=np.int64)}
    model=session("text")
    vectors=model.run(["text_embeds"],{k:inputs[k] for k in [x.name for x in model.get_inputs()]})[0]
    vectors/=np.linalg.norm(vectors,axis=1,keepdims=True)
    groups=[]; start=0
    for c in CATEGORIES:
        n=len(PROMPTS[c]); groups.append(vectors[start:start+n].mean(axis=0)); start+=n
    groups=np.stack(groups); groups/=np.linalg.norm(groups,axis=1,keepdims=True)
    return session("vision"),groups

@functools.lru_cache(1)
def speech_model():
    from faster_whisper import WhisperModel
    return WhisperModel(str(MODELS/"whisper"),device="cpu",compute_type="int8",cpu_threads=2,local_files_only=True)

def ff(source,options,seek=None):
    network=str(source).startswith("https://drive.usercontent.google.com/")
    before=["-protocol_whitelist","https,tls,tcp,http,httpproxy,crypto"] if network else ["-protocol_whitelist","file,pipe"]
    return subprocess.run(["ffmpeg","-hide_banner","-nostdin","-loglevel","error","-threads","2","-filter_threads","1",*before,
      *(["-ss",str(seek)] if seek else []),"-i",str(source),*options],capture_output=True,check=True,timeout=3600).stdout

def probe(source):
    network=str(source).startswith("https://drive.usercontent.google.com/")
    base=["ffprobe","-v","error","-protocol_whitelist","https,tls,tcp,http,httpproxy,crypto" if network else "file,pipe",
          "-format_whitelist","mov,matroska,webm,avi,mpeg,mpegts,asf,flv","-show_streams","-show_format","-of","json",str(source)]
    p=json.loads(subprocess.run(base,capture_output=True,check=True,timeout=90).stdout)
    video=next((s for s in p["streams"] if s["codec_type"]=="video" and not s.get("disposition",{}).get("attached_pic")),None)
    duration=float(p["format"].get("duration") or (video or {}).get("duration") or 0)
    if not video or not math.isfinite(duration) or duration<=0:
        raise ValueError("Le fichier ne contient pas de vidéo lisible.")
    return video, next((s for s in p["streams"] if s["codec_type"]=="audio"),None),duration,int(p["format"].get("size") or 0)

def rendition(source,path,duration=None):
    opts=["-map","0:v:0","-map","0:a:0?","-vf","scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text=VICEHUB:x=w-tw-12:y=h-th-12:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=5",
          "-c:v","libx264","-threads","2","-preset","ultrafast","-crf","28","-pix_fmt","yuv420p","-c:a","aac","-b:a","80k","-movflags","+faststart"]
    ff(source,[*opts,*(["-t",str(duration)] if duration else []),"-y",str(path)])

def classify(source,name,folder,out):
    video,audio,duration,size=probe(source)
    frames=[]
    for i,fraction in enumerate((.18,.66)):
        sec=min(100,duration*fraction)
        img=Image.open(BytesIO(ff(source,["-map","0:v:0","-frames:v","1","-vf","scale=480:-2","-vcodec","mjpeg","-f","image2pipe","pipe:1"],seek=sec))).convert("RGB")
        if not i: img.save(out/"cover.jpg","JPEG",quality=84)
        arr=np.asarray(ImageOps.fit(img,(224,224),method=Image.Resampling.BICUBIC),dtype=np.float32)/255.
        arr=(arr-np.asarray([.48145466,.4578275,.40821073],dtype=np.float32))/np.asarray([.26862954,.26130258,.27577711],dtype=np.float32)
        frames.append(arr.transpose(2,0,1))
    vision,topics=visual_model()
    vec=vision.run(["image_embeds"],{"pixel_values":np.stack(frames)})[0]
    vec/=np.linalg.norm(vec,axis=1,keepdims=True)
    scores=(vec@topics.T).mean(axis=0)
    order=np.argsort(scores)
    visual=CATEGORIES[order[-1]] if scores[order[-1]]-scores[order[-2]]>=.006 else "Autres"
    language="zxx" if not audio else "und"
    text=""
    if audio:
        wav=out/"speech.wav"
        try:
            ff(source,["-vn","-t","24","-ac","1","-ar","16000","-y",str(wav)],seek=min(8,duration*.12))
            seg,info=speech_model().transcribe(str(wav),beam_size=1,vad_filter=True,condition_on_previous_text=False)
            text=" ".join(s.text for s in seg if s.no_speech_prob<.65).strip()
            if text and info.language_probability>=.6: language=info.language
        finally:
            wav.unlink(missing_ok=True)
    category=match_category(folder) or match_category(name) or match_category(text) or visual
    if language=="und":
        hints=clean(folder+" "+name)
        if re.search(r"\b(fr|france|francais|french)\b",hints): language="fr"
        elif re.search(r"\b(usa|uk|en|english)\b",hints): language="en"
    title=re.sub(r"[_]+"," ",Path(name).stem).strip()[:180] or "Vidéo"
    rendition(source,out/"preview.mp4",min(duration,12))
    return dict(title=title,category=category,language=language,duration=duration,width=video["width"],height=video["height"],
                size=size,decision="Dossier" if match_category(folder) else ("Titre" if match_category(name) else ("Parole" if match_category(text) else "Images · CLIP")))
