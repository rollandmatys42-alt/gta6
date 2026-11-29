import base64
import fcntl
import hashlib
import os
import re
import shutil
import time
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit,unquote,quote
from fastapi import FastAPI,HTTPException,Request
from fastapi.responses import FileResponse,JSONResponse,Response,StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel,Field
from access import identity,ticket
from sources import drive_id,drive_response,public_url,space_check
from store import ROOT,CATEGORIES,db,enqueue,file_for,init,list_assets,uid
from worker import CONF,open_private

@asynccontextmanager
async def lifespan(app):
    init()
    yield
app=FastAPI(lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)
PREFIX=os.environ.get("STUDIO_PREFIX","/vicehub")
VER={"Tus-Resumable":"1.0.0","Cache-Control":"no-store"}
def account(req,admin=False):
    h=req.headers.get("authorization","")
    if not h.startswith("Bearer "): raise HTTPException(401,"Connectez-vous à VICEHUB.")
    token=h[7:];user=identity(token)
    if admin and not user["admin"]: raise HTTPException(403,"Accès administrateur requis.")
    return user,token
@app.get("/health")
def health():
    with db() as con: con.execute("SELECT 1").fetchone()
    return {"status":"ok"}
@app.get("/api/me")
def me(request:Request): return account(request)[0]
@app.get("/api/catalogue")
def catalogue(q:str="",category:str="",language:str="",length:str="",access:str="",page:int=0):
    return list_assets(False,q[:160],category,language,length,access,max(page,0))
@app.get("/api/admin")
def admin_list(request:Request,q:str="",page:int=0):
    account(request,True)
    result=list_assets(True,q[:160],page=max(page,0))
    with db() as con:
        result["folders"]=[dict(x) for x in con.execute("SELECT * FROM folder ORDER BY id")]
        result["exports"]=dict(con.execute("SELECT count(*) AS total,count(drive_id) AS verified FROM export").fetchone())
        trouble=con.execute("SELECT reason FROM export WHERE reason<>'' AND drive_id IS NULL ORDER BY retry LIMIT 1").fetchone()
        result["export_error"]=trouble[0] if trouble else ""
    result["drive_write"]=CONF.is_file()
    return result
class InputText(BaseModel): value:str=Field(max_length=200000)
@app.post("/api/folders")
def folder(request:Request,data:InputText):
    account(request,True)
    try: fid=drive_id(data.value,True)
    except ValueError as e: raise HTTPException(400,str(e))
    with db(True) as con:
        con.execute("INSERT INTO folder(id) VALUES(?) ON CONFLICT(id) DO UPDATE SET last_scan=0",(fid,))
    return {"queued":True}
@app.post("/api/links")
def links(request:Request,data:InputText):
    account(request,True)
    results=[]
    for raw in dict.fromkeys(x.strip() for x in data.value.splitlines() if x.strip()):
        try:
            u=urlsplit(raw);folder="";name=Path(unquote(u.path)).name or "Vidéo"
            if u.hostname in ("drive.google.com","docs.google.com"):
                if "/folders/" in u.path:
                    fid=drive_id(raw,True)
                    with db(True) as con: con.execute("INSERT INTO folder(id) VALUES(?) ON CONFLICT(id) DO UPDATE SET last_scan=0",(fid,))
                    results.append({"ok":True});continue
                origin="drive";source=drive_id(raw);name="Vidéo Drive "+source[:8]
            else:
                public_url(raw);origin="url";source=raw
            with db(True) as con: enqueue(con,origin,source,name,folder)
            results.append({"ok":True})
        except (OSError,ValueError) as e: results.append({"ok":False,"message":str(e)[:140]})
    return {"results":results}

def ensure_tus(req):
    if req.headers.get("tus-resumable")!="1.0.0": raise HTTPException(412,"La version tus doit être 1.0.0.",headers=VER)
def owned_upload(sid,user):
    with db() as con:
        row=con.execute("SELECT * FROM upload WHERE id=? AND owner=?",(sid,user["id"])).fetchone()
    if not row: raise HTTPException(404,"Transfert introuvable.",headers=VER)
    return row
@app.options("/api/uploads")
@app.options("/api/uploads/{sid}")
def tus_options(sid:str=""):
    return Response(status_code=204,headers={**VER,"Tus-Version":"1.0.0","Tus-Extension":"creation"})
@app.post("/api/uploads")
def create_upload(request:Request):
    user,_=account(request,True);ensure_tus(request)
    try:
        size=int(request.headers["upload-length"])
        if size<=0: raise ValueError("Fichier vide.")
        meta={}
        for item in request.headers.get("upload-metadata","").split(","):
            k,_,v=item.strip().partition(" ")
            if k: meta[k]=base64.b64decode(v,validate=True).decode("utf-8")
        name=Path(meta.get("filename","Vidéo")).name[:350]
        space_check(size)
    except (ValueError,KeyError) as e: raise HTTPException(400,str(e),headers=VER)
    key=uid()
    with db(True) as con:
        (ROOT/"uploads"/key).touch(exist_ok=False)
        con.execute("INSERT INTO upload(id,owner,name,size,modified) VALUES(?,?,?,?,?)",(key,user["id"],name,size,time.time()))
    return Response(status_code=201,headers={**VER,"Location":PREFIX+"/api/uploads/"+key,"Upload-Offset":"0"})
@app.head("/api/uploads/{sid}")
def upload_offset(sid:str,request:Request):
    user,_=account(request,True);ensure_tus(request);row=owned_upload(sid,user)
    path=ROOT/"uploads"/sid
    size=row["size"] if row["finished"] else (path.stat().st_size if path.is_file() else 0)
    return Response(headers={**VER,"Upload-Length":str(row["size"]),"Upload-Offset":str(size)})
@app.patch("/api/uploads/{sid}")
async def receive(sid:str,request:Request):
    user,_=account(request,True);ensure_tus(request);row=owned_upload(sid,user)
    if request.headers.get("content-type")!="application/offset+octet-stream": raise HTTPException(415,"Type tus requis.",headers=VER)
    try: offset=int(request.headers["upload-offset"])
    except (ValueError,KeyError): raise HTTPException(400,"Position de reprise absente.",headers=VER)
    if row["finished"]: raise HTTPException(409,"Fichier reçu.",headers={**VER,"Upload-Offset":str(row["size"])})
    path=ROOT/"uploads"/sid
    with path.open("r+b") as f:
        try: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError: raise HTTPException(409,"Transfert déjà actif.",headers=VER)
        f.seek(0,2)
        if f.tell()!=offset: raise HTTPException(409,"Position de reprise différente.",headers={**VER,"Upload-Offset":str(f.tell())})
        try:
            async for block in request.stream():
                if f.tell()+len(block)>row["size"] or f.tell()+len(block)-offset>16*1024**2:
                    raise HTTPException(413,"Taille de bloc dépassée.",headers=VER)
                space_check(len(block));f.write(block)
            f.flush();os.fsync(f.fileno())
        except BaseException:
            f.truncate(offset);raise
        end=f.tell()
        with db(True) as con:
            if end==row["size"]:
                dest=ROOT/"media"/sid
                dest.mkdir(exist_ok=True)
                if not (dest/"master").exists(): os.link(path,dest/"master")
                enqueue(con,"file",sid,row["name"],asset_id=sid)
            con.execute("UPDATE upload SET modified=?,finished=? WHERE id=?",(time.time(),int(end==row["size"]),sid))
    if end==row["size"]:path.unlink(missing_ok=True)
    return Response(status_code=204,headers={**VER,"Upload-Offset":str(end)})
@app.post("/api/retry/{aid}")
def retry(aid:str,request:Request):
    account(request,True)
    with db(True) as con:
        con.execute("UPDATE asset SET state='queued',tries=0,available=0,reason='' WHERE id=? AND state IN ('error','queued')",(aid,))
    return {"queued":True}
@app.get("/cover/{aid}")
def cover(aid:str):
    with db() as con: row=con.execute("SELECT * FROM asset WHERE id=? AND state='published'",(aid,)).fetchone()
    if not row: raise HTTPException(404)
    return FileResponse(file_for(row,"cover.jpg"),media_type="image/jpeg",headers={"Cache-Control":"public,max-age=86400"})
class Delivery(BaseModel):
    kind:str=Field(pattern="^(download|preview)$"); request_id:str=Field(min_length=12,max_length=120)
@app.post("/api/access/{aid}")
def access(aid:str,data:Delivery,request:Request):
    user,token=account(request)
    with db() as con: row=con.execute("SELECT * FROM asset WHERE id=? AND state='published'",(aid,)).fetchone()
    if not row: raise HTTPException(404)
    key=ticket(user,token,row,data.kind,data.request_id)
    return {"url":PREFIX+"/media/"+key}
@app.get("/media/{grant}")
def deliver(grant:str,request:Request):
    with db() as con:
        row=con.execute("""SELECT a.*,g.variant FROM asset a JOIN grant_record g ON a.id=g.asset
          WHERE g.id=? AND g.expires>? AND a.state='published'""",(grant,time.time())).fetchone()
    if not row: raise HTTPException(403,"Lien expiré.")
    variant=row["variant"];headers={"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}
    if variant=="master" and row["origin"]=="drive":
        try:
            try: r=drive_response(row["source"],request.headers.get("range"))
            except ValueError:
                if not CONF.is_file(): raise
                r=open_private(row["source"],request.headers.get("range"))
        except (ValueError,OSError): raise HTTPException(502,"Drive ne peut pas livrer cette vidéo actuellement.")
        for name in ("content-type","content-length","content-range","accept-ranges"):
            if name in r.headers: headers[name]=r.headers[name]
        ext=Path(row["name"]).suffix or ".mp4"
        headers["Content-Disposition"]="attachment; filename*=UTF-8''"+quote(row["title"]+ext,safe="")
        def stream():
            try: yield from r.iter_content(262144)
            finally:r.close()
        return StreamingResponse(stream(),status_code=r.status_code,headers=headers)
    path=file_for(row,{"master":"master","preview":"preview.mp4","free":"free.mp4"}[variant])
    if not path.is_file(): raise HTTPException(404)
    ext=Path(row["name"]).suffix or ".mp4" if variant=="master" else ".mp4"
    return FileResponse(path,headers=headers,media_type="video/mp4" if variant!="master" else "application/octet-stream",
                        filename=None if variant=="preview" else row["title"]+ext)
app.mount("/",StaticFiles(directory=Path(__file__).parent/"web",html=True),name="web")
