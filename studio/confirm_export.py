"""Acknowledge a rendered clip through PeakCut only after checking its exact Drive object."""
import hashlib
import json
import logging
import re
import sqlite3
import subprocess
import time
import urllib.request
from pathlib import Path

DATA = Path("/var/lib/docker/volumes/peakcut_data/_data")
STUDIO = Path("/opt/vicehub-studio")
JOBS = DATA / "users/u_local/jobs"

def acknowledge(job, clip, con):
    name = clip.get("file") or ""
    if clip.get("exported_at") or clip.get("status") != "done" or not re.fullmatch(r"[\w-]+\.mp4", name):
        return
    key = hashlib.sha256((job.name + "/" + name).encode()).hexdigest()
    receipt = con.execute("SELECT name,drive_id FROM export WHERE key=? AND drive_id IS NOT NULL", (key,)).fetchone()
    src = job / "clips" / name
    if not receipt or not src.is_file() or src.is_symlink():
        return
    remote = subprocess.check_output(["rclone","--config",str(STUDIO/"auth/drive.conf"),"lsjson","--stat","--hash","vicehub:"+receipt[0]],timeout=90)
    entry = json.loads(remote)
    if entry.get("ID") != receipt[1] or entry.get("Size") != src.stat().st_size:
        raise ValueError("Drive object or size changed")
    md5,sha = hashlib.md5(),hashlib.sha256()
    with src.open("rb") as f:
        for block in iter(lambda:f.read(1048576),b""):
            md5.update(block)
            sha.update(block)
    hashes = {k.lower():v.lower() for k,v in entry.get("Hashes",{}).items()}
    if hashes.get("md5") != md5.hexdigest():
        raise ValueError("Drive checksum changed")
    req = urllib.request.Request("http://127.0.0.1:8765/api/internal/export-ack/"+job.name,
        data=json.dumps({"name":name,"sha":sha.hexdigest()}).encode(),
        headers={"Content-Type":"application/json","X-Export-Token":(DATA/".peakcut-export-token").read_text().strip()})
    with urllib.request.urlopen(req,timeout=90) as response:
        if not json.load(response).get("exported"): raise ValueError("PeakCut did not acknowledge")
    print("Confirmed Drive copy and released PeakCut clip",key[:12],flush=True)

def run():
    with sqlite3.connect("file:"+str(STUDIO/"data/studio.sqlite")+"?mode=ro",uri=True) as con:
        for path in JOBS.glob("*/job.json"):
            job=json.loads(path.read_text())
            if job.get("kind")!="video" or job.get("id")!=path.parent.name: continue
            for clip in job.get("clips",[]):
                try: acknowledge(path.parent,clip,con)
                except Exception as e: logging.warning("Acknowledgement deferred: %s",type(e).__name__)

if __name__=="__main__":
    while True:
        try: run()
        except Exception as e: logging.warning("Scan deferred: %s",type(e).__name__)
        time.sleep(3)
