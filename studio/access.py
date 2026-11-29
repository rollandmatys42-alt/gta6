"""Membership checks use the app's entity API. All media processing lives on the VPS."""
import hashlib
import json
import os
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
import requests
from fastapi import HTTPException
from store import db,uid

APP=os.environ.get("BASE44_APP_ID","6b02e11e6786e710c26cc578")
API="https://app.base44.com/api/apps/"+APP+"/entities/"
SERVICE_KEY=Path(os.environ.get("STUDIO_BASE44_KEY","/auth/base44-api-key"))
cache={}
lock=threading.Lock()
def entity(method,path,token=None,service=False,params=None,data=None):
    headers={"X-App-Id":APP}
    if service:
        if not SERVICE_KEY.is_file(): raise HTTPException(503,"La connexion du quota de l’abonnement à VICEHUB reste à activer.")
        headers["api_key"]=SERVICE_KEY.read_text().strip()
    else: headers["Authorization"]="Bearer "+token
    try: r=requests.request(method,API+path,headers=headers,params=params,json=data,timeout=15)
    except requests.RequestException: raise HTTPException(503,"Le compte VICEHUB est momentanément indisponible.")
    if not r.ok:
        raise HTTPException(r.status_code if r.status_code in (401,403,429) else 502,"Connexion VICEHUB refusée ou indisponible.")
    return r.json()
def identity(token):
    if not token or len(token)>16000: raise HTTPException(401,"Connectez-vous à VICEHUB.")
    key=hashlib.sha256(token.encode()).digest()
    with lock:
        row=cache.get(key)
        if row and row[0]>time.time(): return row[1]
    user=entity("GET","User/me",token)
    if not user.get("id"): raise HTTPException(401,"Session expirée.")
    with lock:
        if len(cache)>2048: cache.clear()
        cache[key]=(time.time()+20,{"id":str(user["id"]),"admin":user.get("role")=="admin"})
    return {"id":str(user["id"]),"admin":user.get("role")=="admin"}
def rows(name,q,token=None,service=False):
    return entity("GET",name,token,service,{"q":json.dumps(q),"sort":"-created_date","limit":2})
def member(token,user):
    subs=rows("UserSubscription",{"user_id":user["id"]},token)
    if not subs: return None
    sub=subs[0]
    active=sub.get("status")=="active"
    if sub.get("status")=="past_due" and sub.get("grace_period_ends_at"):
        active=datetime.fromisoformat(sub["grace_period_ends_at"].replace("Z","+00:00"))>datetime.now(timezone.utc)
    if not active or sub.get("tier_code") in (None,"free"): return None
    return sub

def reserve_paid(user,sub,token,asset,request_id):
    """CAS the existing monthly DownloadQuota so the legacy and new libraries share one allowance."""
    plans=rows("SubscriptionPlan",{"tier_code":sub["tier_code"],"currency":sub.get("currency") or "GBP","status":"active"},token)
    if not plans or not plans[0].get("clean_downloads"): raise HTTPException(403,"Votre formule ne comprend pas ce téléchargement.")
    limit=int(plans[0].get("monthly_download_limit") or 0)
    month=datetime.now(timezone.utc).strftime("%Y-%m")
    filt={"user_id":user["id"],"month_key":month}
    quotas=rows("DownloadQuota",filt,service=True)
    if not quotas:
        quota=entity("POST","DownloadQuota",service=True,data={**filt,"downloads_used":0,"downloads_limit":limit,"tier_code":sub["tier_code"]})
    else: quota=quotas[0]
    if len(quotas)>1: raise HTTPException(503,"Le quota de ce compte doit être rapproché dans VICEHUB.")
    if int(quota.get("downloads_used") or 0)>=limit: raise HTTPException(429,"Le quota mensuel de votre abonnement est atteint.")
    data={"query":{"id":quota["id"],"downloads_used":{"$lt":limit}},"data":{"$inc":{"downloads_used":1}}}
    result=entity("PATCH","DownloadQuota/update-many",service=True,data=data)
    if not result.get("updated"): raise HTTPException(429,"Le quota mensuel est atteint.")
    return quota["id"]

def ticket(user,token,asset,kind,request_id):
    if kind=="preview":
        if not(asset["sample"] or user["admin"] or member(token,user)): raise HTTPException(403,"Un abonnement actif est requis.")
        variant="preview"
    elif user["admin"]: variant="master"
    else:
        sub=member(token,user)
        if not sub and not asset["sample"]: raise HTTPException(403,"Cette vidéo est réservée aux abonnés.")
        variant="master" if sub else "free"
    # The ticket survives a browser retry, including range requests. A catalogue entry must still be published at delivery.
    now=time.time()
    quota_id=None
    with db(True) as con:
        old=con.execute("SELECT * FROM grant_record WHERE user=? AND request_id=?",(user["id"],request_id)).fetchone()
        if old:
            if old["asset"]!=asset["id"] or old["variant"]!=variant: raise HTTPException(409,"Requête de téléchargement différente.")
            if old["expires"]<=now: raise HTTPException(410,"Lien expiré.")
            return old["id"]
        if variant=="free":
            if con.execute("SELECT 1 FROM claim WHERE user=? AND asset=?",(user["id"],asset["id"])).fetchone():
                raise HTTPException(409,"Vous avez déjà téléchargé cet extrait gratuit.")
            con.execute("INSERT INTO claim VALUES(?,?)",(user["id"],asset["id"]))
        if variant=="master" and not user["admin"]: quota_id=reserve_paid(user,sub,token,asset,request_id)
        grant=uid()+uid()
        try:
            con.execute("INSERT INTO grant_record VALUES(?,?,?,?,?,?)",(grant,user["id"],asset["id"],variant,now+900,request_id))
        except BaseException:
            if quota_id: entity("PATCH","DownloadQuota/update-many",service=True,data={"query":{"id":quota_id},"data":{"$inc":{"downloads_used":-1}}})
            raise
    return grant
