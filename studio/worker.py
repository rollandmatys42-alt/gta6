import hashlib
import json
import os
import re
import shutil
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from analyze import classify,rendition
from sources import fetch_url,scan,VIDEO_EXTENSIONS
from store import ROOT,db,enqueue,file_for,init

CONF=Path(os.environ.get("RCLONE_CONFIG","/auth/drive.conf"))
INBOX=Path(os.environ.get("PEAKCUT_INBOX","/inbox"))

def rclone(*args):
    return subprocess.run(["rclone","--config",str(CONF),"--retries","2","--low-level-retries","4",*args],
                          capture_output=True,text=True,check=True,timeout=7200).stdout
def entitled_scan(fid):
    if not CONF.is_file(): return scan(fid)
    items=json.loads(rclone("lsjson","vicehub:","--drive-root-folder-id",fid,"-R","--files-only"))
    with db(True) as con:
        before=con.total_changes
        for item in items:
            p=Path(item["Path"])
            if p.suffix.lower() in VIDEO_EXTENSIONS and item.get("ID"):
                enqueue(con,"drive",item["ID"],p.name,str(p.parent))
        return len(items),con.total_changes-before

def drive_loop():
    while True:
        with db() as con:
            folders=con.execute("SELECT id FROM folder WHERE last_scan<=? ORDER BY last_scan",(time.time()-300,)).fetchall()
        for row in folders:
            with db(True) as con: con.execute("UPDATE folder SET scanning=1 WHERE id=?",(row[0],))
            try:
                n,added=entitled_scan(row[0]);msg=f"{n} fichiers examinés · {added} nouvelles vidéos"
            except Exception as e: msg="Synchronisation à réessayer · "+safe_error(e)
            with db(True) as con:
                con.execute("UPDATE folder SET last_scan=?,scanning=0,message=? WHERE id=?",(time.time(),msg,row[0]))
        time.sleep(4)

def export_one(item):
    key=item.name
    with db() as con:
        prior=con.execute("SELECT * FROM export WHERE key=?",(key,)).fetchone()
    if prior and not prior["drive_id"] and prior["retry"]>time.time(): return
    src=item/"clip.mp4"
    if not src.is_file(): return
    name=json.loads((item/"info.json").read_text())["name"]
    clean=re.sub(r"[^\w .-]"," ",name).strip()[:100] or "PeakCut"
    filename=f"{clean} - {key[:16]}.mp4"
    with db(True) as con:
        con.execute("INSERT OR IGNORE INTO export(key,name,path) VALUES(?,?,?)",(key,filename,str(src)))
    try:
        if not prior or not prior["drive_id"]:
            if not CONF.is_file(): raise ValueError("Autorisation Google Drive requise pour l’écriture.")
            rclone("copyto",str(src),"vicehub:"+filename,"--checksum")
            stat=json.loads(rclone("lsjson","--stat","--hash","vicehub:"+filename))
            with src.open("rb") as f: digest=hashlib.file_digest(f,"md5").hexdigest()
            if not stat.get("ID") or stat.get("Size")!=src.stat().st_size or {k.lower():v.lower() for k,v in stat.get("Hashes",{}).items()}.get("md5","")!=digest:
                raise ValueError("La copie Drive n’a pas encore été confirmée.")
            with db(True) as con:
                enqueue(con,"drive",stat["ID"],filename,"PeakCut")
                con.execute("UPDATE export SET drive_id=?,reason='' WHERE key=?",(stat["ID"],key))
        (INBOX/(key+".sent")).touch()
        src.unlink(missing_ok=True)
        (item/"info.json").unlink(missing_ok=True)
        try: item.rmdir()
        except OSError: pass
    except Exception as e:
        tries=(prior["tries"] if prior else 0)+1
        with db(True) as con:
            con.execute("UPDATE export SET tries=?,reason=?,retry=? WHERE key=?",(tries,safe_error(e),time.time()+min(1800,15*2**min(tries,7)),key))
def export_loop():
    while True:
        if INBOX.exists():
            for info in INBOX.glob("*/info.json"):
                try: export_one(info.parent)
                except Exception as e: print("PeakCut",safe_error(e),flush=True)
        time.sleep(3)

def safe_error(e):
    if isinstance(e,subprocess.CalledProcessError):
        if e.cmd[0]=="rclone": return "Google Drive n’a pas confirmé le transfert. Nouvelle tentative programmée."
        return "Le média n’a pas pu être lu ou converti ("+str(e.cmd[0])+")."
    if isinstance(e,(ValueError,OSError)): return str(e).split("https://")[0][:230]
    return "Traitement à réessayer ("+type(e).__name__+")."

def remote_source(row):
    return "https://drive.usercontent.google.com/download?export=download&confirm=t&id="+row["source"]
def process(row):
    dest=file_for(row,"master").parent
    dest.mkdir(exist_ok=True,parents=True)
    src=dest/"master"
    if row["origin"]=="url" and not src.exists():
        tmp=dest/"incoming.part"
        fetch_url(row["source"],tmp);os.replace(tmp,src)
    drive=row["origin"]=="drive"
    source=remote_source(row) if drive else src
    if drive and row["tries"]>=2 and CONF.is_file():
        # Drive links that require authentication are fetched using the configured account.
        from tempfile import NamedTemporaryFile
        with NamedTemporaryFile(dir=ROOT/"temp",suffix=".video",delete=False) as tmp: cached=Path(tmp.name)
        try:
            fetch_private(row["source"],cached)
            data=classify(cached,row["name"],row["folder"],dest)
            publish(row,data,cached,dest)
        finally:
            cached.unlink(missing_ok=True)
    else:
        data=classify(source,row["name"],row["folder"],dest)
        publish(row,data,source,dest)
def fetch_private(fid,path):
    import requests
    with open_private(fid) as resp, path.open("wb") as f:
        for chunk in resp.iter_content(1024*1024):
            from sources import space_check
            space_check(len(chunk));f.write(chunk)
def open_private(fid,byte_range=None):
    from configparser import RawConfigParser
    import requests
    # rclone renews the token on normal Drive requests; refresh if the current token expired.
    cfg=RawConfigParser();cfg.read(CONF)
    def request():
        cfg.read(CONF)
        token=json.loads(cfg["vicehub"]["token"])["access_token"]
        return requests.get("https://www.googleapis.com/drive/v3/files/"+fid,
             params={"alt":"media","supportsAllDrives":"true"},headers={"Authorization":"Bearer "+token,**({"Range":byte_range} if byte_range else {})},stream=True,timeout=(10,75))
    r=request()
    if r.status_code==401:
        r.close();rclone("about","vicehub:","--json");r=request()
    if not r.ok:
        r.close();raise ValueError("Lecture privée Google Drive indisponible.")
    return r
def publish(row,data,source,dest):
    with db() as con:
        sample_count=con.execute("SELECT count(*) FROM asset WHERE sample=1").fetchone()[0]
    # The single media worker selects fixed samples. Only full watermarked files become available for free.
    if sample_count<3 and not (dest/"free.mp4").is_file():
        rendition(source,dest/"free.build.mp4")
        os.replace(dest/"free.build.mp4",dest/"free.mp4")
    with db(True) as con:
        con.execute("UPDATE asset SET "+",".join(k+"=?" for k in data)+",state='published',published=?,reason='',sample=? WHERE id=?",
          [*data.values(),time.time(),int((dest/"free.mp4").exists() and sample_count<3),row["id"]])
def media_loop():
    with db(True) as con:
        con.execute("UPDATE asset SET state='queued' WHERE state='processing'")
    while True:
        with db(True) as con:
            # Finished PeakCut exports and local uploads take priority over the historical Drive backlog.
            row=con.execute("""SELECT * FROM asset WHERE state='queued' AND available<=? ORDER BY
             CASE WHEN origin='file' THEN 0 WHEN EXISTS(SELECT 1 FROM export e WHERE e.drive_id=asset.source) THEN 0
             WHEN NOT EXISTS(SELECT 1 FROM asset p WHERE p.state='published' AND p.folder=asset.folder) THEN 1 ELSE 2 END,created,id LIMIT 1""",(time.time(),)).fetchone()
            if row: con.execute("UPDATE asset SET state='processing',tries=tries+1 WHERE id=?",(row["id"],))
        if not row:
            time.sleep(1);continue
        try: process(row)
        except Exception as e:
            print("Asset",row["id"],type(e).__name__,safe_error(e),flush=True)
            if isinstance(e,subprocess.CalledProcessError): print((e.stderr or b"")[-450:].decode(errors="replace") if isinstance(e.stderr,bytes) else str(e.stderr)[-200:],flush=True)
            tries=row["tries"]+1
            transient=row["origin"]=="drive"
            status="queued" if tries<4 or transient and tries<12 else "error"
            with db(True) as con:
                con.execute("UPDATE asset SET state=?,available=?,reason=? WHERE id=?",(status,time.time()+min(3600,10*2**min(tries,9)),safe_error(e),row["id"]))
if __name__=="__main__":
    init()
    for fn in [drive_loop,export_loop]: threading.Thread(target=fn,daemon=True).start()
    media_loop()
