"""Keep completed PeakCut exports on the same volume until Drive acknowledges them."""
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path

OWNER=Path(os.environ.get("PEAKCUT_OWNER_DIR","/var/lib/docker/volumes/peakcut_data/_data/users/u_local"))
INBOX=OWNER/"vicehub-outbox"
def preserve(job,clip):
    name=clip.get("file","")
    if clip.get("status")!="done" or not re.fullmatch(r"[\w.-]+\.mp4",name,re.I):
        return
    src=job.parent/"clips"/name
    if not src.is_file() or src.is_symlink() or not src.stat().st_size:
        return
    key=hashlib.sha256((job.parent.name+"/"+name).encode()).hexdigest()
    if (INBOX/(key+".sent")).exists():
        return
    INBOX.mkdir(mode=0o700,parents=True,exist_ok=True)
    item=INBOX/key
    item.mkdir(mode=0o700,exist_ok=True)
    try:
        os.link(src,item/"clip.mp4")
    except FileExistsError:
        pass
    info=item/"info.json"
    if not info.exists():
        tmp=item/("temp."+str(os.getpid()))
        tmp.write_text(json.dumps({"name":str(clip.get("title") or Path(name).stem)[:150]}))
        os.replace(tmp,info)
def scan():
    for p in (OWNER/"jobs").glob("*/job.json"):
        try:
            j=json.loads(p.read_text())
            for c in j.get("clips",[]):
                preserve(p,c)
        except (FileNotFoundError, json.JSONDecodeError):
            continue
if __name__=="__main__":
    if "--once" in sys.argv: scan()
    else:
        while True:
            try: scan()
            except OSError as e: print(type(e).__name__,flush=True)
            time.sleep(2)
