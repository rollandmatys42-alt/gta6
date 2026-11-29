import sqlite3,subprocess,time,os,json,uuid,shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from analyze import rendition
from worker import remote_source
from store import ROOT
folder=os.environ["PREVIEW_FOLDER"]
def remote(*args):
 return subprocess.check_output(["rclone","--config","/auth/drive.conf","--drive-root-folder-id",folder,*args],text=True,timeout=300)
def db():
 return sqlite3.connect(ROOT/"preview-index.sqlite",timeout=30)
def process(row):
 aid,fid=row
 tmp=ROOT/"temp"/(uuid.uuid4().hex+".mp4")
 try:
  existing=ROOT/"media"/aid/"preview.mp4"
  if existing.exists():
   shutil.copyfile(existing,tmp)
  else:
   rendition(remote_source({"source":fid}),tmp,12)
  duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(tmp)]))
  if not 0<duration<14: raise ValueError("duration")
  remote("copyto",str(tmp),"vicehub:"+fid+".mp4","--checksum")
  item=json.loads(remote("lsjson","--stat","vicehub:"+fid+".mp4"))
  if item["Size"]!=tmp.stat().st_size or not item["ID"]:raise ValueError("upload")
  with db() as c:c.execute("insert or replace into previews values(?,?,?,0)",(fid,item["ID"],duration))
 except Exception as e:
  print(fid,type(e).__name__,flush=True)
  with db() as c:c.execute("insert or replace into previews values(?,?,?,?)",(fid,"",0,time.time()+180))
 finally:tmp.unlink(missing_ok=True)
with db() as c:c.execute("create table if not exists previews(source text primary key,id text,duration real,retry real)")
with ThreadPoolExecutor(3) as pool:
 while True:
  with db() as c:known={x[0] for x in c.execute("select source from previews where id<>'' or retry>?",(time.time(),))}
  with sqlite3.connect(ROOT/"studio.sqlite") as c:
   items=[r for r in c.execute("select id,source from asset where origin='drive' order by (source='10BvkX4FDuMSIaZqyLfJ1LthsDJEYeE0g') desc,sample desc,(state='published') desc,created desc") if r[1] not in known]
  if items:list(pool.map(process,items[:12]))
  else:time.sleep(10)
