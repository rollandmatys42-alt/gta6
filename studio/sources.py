import ipaddress
import os
import re
import shutil
import socket
import subprocess
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit, urlunsplit
import requests
from store import ROOT, VIDEO_EXTENSIONS, db, enqueue

DRIVE_ID = re.compile(r"^[A-Za-z0-9_-]{10,150}$")
def drive_id(value, folder=False):
    value = value.strip()
    if DRIVE_ID.fullmatch(value):
        return value
    p = urlsplit(value)
    if p.hostname in {"drive.google.com","docs.google.com"}:
        match = re.search(r"/folders/([\w-]+)" if folder else r"/file/d/([\w-]+)",p.path)
        found = match[1] if match else (parse_qs(p.query).get("id") or [""])[0]
        if DRIVE_ID.fullmatch(found):
            return found
    raise ValueError("Lien Google Drive incorrect.")

def scan(folder):
    import gdown
    items = gdown.download_folder(id=folder,quiet=True,skip_download=True,use_cookies=False)
    if items is None:
        raise ValueError("Drive ne permet pas la lecture du dossier.")
    with db(True) as con:
        before=con.total_changes
        for item in items:
            path=Path(item.path)
            if path.suffix.lower() in VIDEO_EXTENSIONS and DRIVE_ID.fullmatch(item.id):
                enqueue(con,"drive",item.id,path.name,str(path.parent))
        return len(items),con.total_changes-before

def drive_response(fid, byte_range=None):
    headers={"Range":byte_range} if byte_range else {}
    r=requests.get("https://drive.usercontent.google.com/download",
        params={"id":fid,"confirm":"t","export":"download"},headers=headers,stream=True,timeout=(10,75))
    if r.status_code not in (200,206) or "text/html" in r.headers.get("Content-Type","").lower():
        r.close()
        raise ValueError("Google Drive refuse le fichier ou a atteint son quota. Le transfert sera réessayé.")
    return r

def space_check(size):
    if shutil.disk_usage(ROOT).free < size + int(os.environ.get("STUDIO_DISK_RESERVE","4294967296")):
        raise ValueError("Espace disque insuffisant pour ce transfert.")

def fetch_drive(fid,path):
    with drive_response(fid) as r, path.open("wb") as f:
        space_check(int(r.headers.get("Content-Length") or 0))
        for block in r.iter_content(2**20):
            space_check(len(block))
            f.write(block)
        total=r.headers.get("Content-Length")
        if total and f.tell()!=int(total):
            raise OSError("Transfert Drive incomplet.")

def public_url(url):
    p=urlsplit(url)
    if p.scheme!="https" or p.username or p.password or not p.hostname or p.port not in (None,443):
        raise ValueError("Un lien de téléchargement HTTPS public est requis.")
    host=p.hostname.encode("idna").decode()
    ips=[ipaddress.ip_address(x[4][0]) for x in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)]
    if not ips or any(not x.is_global or x.is_multicast or getattr(x,"ipv4_mapped",None) for x in ips):
        raise ValueError("Adresse vidéo inaccessible.")
    return host, str(ips[0])

def fetch_url(url,path):
    if urlsplit(url).hostname in {"dropbox.com","www.dropbox.com"}:
        p=urlsplit(url)
        url=urlunsplit(p._replace(query="&".join([x for x in p.query.split("&") if x and not x.startswith("dl=")]+["dl=1"])))
    for _ in range(6):
        host,ip=public_url(url)
        address="["+ip+"]" if ":" in ip else ip
        head=path.with_suffix(".headers")
        limit=shutil.disk_usage(ROOT).free-int(os.environ.get("STUDIO_DISK_RESERVE","4294967296"))
        if limit<=0: raise ValueError("Espace disque insuffisant.")
        result=subprocess.run(["curl","--disable","--silent","--fail","--proto","=https","--noproxy","*",
          "--max-filesize",str(limit),"--connect-timeout","10","--max-time","7200","--resolve",f"{host}:443:{address}",
          "-D",str(head),"-o",str(path),"-w","%{http_code}","--",url],capture_output=True,check=True,text=True)
        headers=head.read_text(errors="replace")
        head.unlink(missing_ok=True)
        if result.stdout.startswith("3"):
            location=re.findall(r"^location:\s*(.+?)\s*$",headers,re.I|re.M)
            if location:
                url=urljoin(url,location[-1])
                continue
        if result.stdout in ("200","206") and not re.search(r"^content-type:\s*text/html",headers,re.I|re.M):
            return
        raise ValueError("Ce lien ouvre une page. Utilisez le lien de téléchargement du fichier.")
    raise ValueError("Trop de redirections.")
