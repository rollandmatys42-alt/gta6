import os
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(os.environ.get("STUDIO_DATA", "/data"))
DB = ROOT / "studio.sqlite"
CATEGORIES = ["Gameplay", "Véhicules", "Astuces et codes", "Humour", "Personnages", "Actualités", "Missions", "Paysages", "Autres"]
VIDEO_EXTENSIONS = {".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi", ".mpeg", ".mpg", ".ts", ".mts", ".m2ts", ".wmv", ".flv", ".3gp"}
def uid():
    return uuid.uuid4().hex

@contextmanager
def db(write=False):
    con = sqlite3.connect(DB, timeout=30)
    con.row_factory = sqlite3.Row
    try:
        if write:
            con.execute("BEGIN IMMEDIATE")
        yield con
        con.commit()
    finally:
        con.close()

def init():
    for sub in ("uploads", "media", "temp", "outbox"):
        (ROOT / sub).mkdir(exist_ok=True, parents=True)
    with db() as con:
        con.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS asset (
          id TEXT PRIMARY KEY, origin TEXT NOT NULL, source TEXT NOT NULL, name TEXT NOT NULL, folder TEXT DEFAULT '',
          state TEXT NOT NULL DEFAULT 'queued', created REAL NOT NULL, published REAL, title TEXT DEFAULT '',
          category TEXT DEFAULT 'Autres', language TEXT DEFAULT 'und', duration REAL DEFAULT 0,
          width INTEGER DEFAULT 0,height INTEGER DEFAULT 0, size INTEGER DEFAULT 0, sha TEXT,
          reason TEXT DEFAULT '', tries INTEGER DEFAULT 0, available REAL DEFAULT 0, sample INTEGER DEFAULT 0,
          decision TEXT DEFAULT '', UNIQUE(origin,source));
        CREATE INDEX IF NOT EXISTS asset_queue ON asset(state,available,created);
        CREATE INDEX IF NOT EXISTS asset_catalogue ON asset(state,category,language,duration,published);
        CREATE INDEX IF NOT EXISTS asset_digest ON asset(sha);
        CREATE TABLE IF NOT EXISTS folder (id TEXT PRIMARY KEY, last_scan REAL DEFAULT 0, message TEXT DEFAULT '', scanning INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS upload (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL,
          modified REAL NOT NULL, finished INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS export (key TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, drive_id TEXT,
          reason TEXT DEFAULT '', retry REAL DEFAULT 0, tries INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS grant_record (id TEXT PRIMARY KEY, user TEXT NOT NULL, asset TEXT NOT NULL,
          variant TEXT NOT NULL, expires REAL NOT NULL, request_id TEXT NOT NULL, UNIQUE(user,request_id));
        CREATE TABLE IF NOT EXISTS claim (user TEXT,asset TEXT,PRIMARY KEY(user,asset));
        CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY,value TEXT NOT NULL);
        """)
        if os.environ.get("STUDIO_DRIVE_FOLDER"):
            con.execute("INSERT OR IGNORE INTO folder(id) VALUES (?)", (os.environ["STUDIO_DRIVE_FOLDER"],))

def enqueue(con, origin, source, name, folder="", asset_id=None):
    key = asset_id or uid()
    con.execute("INSERT OR IGNORE INTO asset(id,origin,source,name,folder,created) VALUES(?,?,?,?,?,?)",
                (key,origin,source,name[:350],folder[:1200],time.time()))
    return con.execute("SELECT id FROM asset WHERE origin=? AND source=?", (origin,source)).fetchone()[0]

def file_for(row, variant):
    return ROOT / "media" / row["id"] / variant

def list_assets(admin=False, search="", category="", language="", length="", access="", page=0, limit=48):
    clauses = [] if admin else ["state='published'"]
    args = []
    for k,v in {"category":category,"language":language}.items():
        if v:
            clauses.append(k+"=?")
            args.append(v)
    if search:
        clauses.append("(title LIKE ? OR name LIKE ?)")
        args.extend(["%"+search+"%"]*2)
    if length in {"short","medium","long"}:
        clauses.append({"short":"duration<60","medium":"duration>=60 AND duration<180","long":"duration>=180"}[length])
    if access in {"free","member"}:
        clauses.append("sample=?" )
        args.append(int(access=="free"))
    where = " WHERE "+" AND ".join(clauses) if clauses else ""
    fields = "id,title,category,language,duration,width,height,sample,published,state"
    if admin:
        fields += ",name,origin,reason,decision"
    with db() as con:
        rows = con.execute("SELECT "+fields+" FROM asset"+where+" ORDER BY COALESCE(published,created) DESC,id LIMIT ? OFFSET ?",[*args,limit,page*limit]).fetchall()
        total = con.execute("SELECT count(*) FROM asset"+where,args).fetchone()[0]
        languages = [r[0] for r in con.execute("SELECT DISTINCT language FROM asset WHERE state='published' ORDER BY language")]
        stats = {r[0]:r[1] for r in con.execute("SELECT state,count(*) FROM asset GROUP BY state")} if admin else {}
    return dict(items=[dict(row) for row in rows],total=total,languages=languages,categories=CATEGORIES,states=stats)
