"""Run inside the studio image with a temporary, isolated data directory."""
import tempfile,os,base64
os.environ["STUDIO_DATA"]=tempfile.mkdtemp()
import api
from fastapi.testclient import TestClient
api.identity=lambda token:{"id":"test","admin":True}
with TestClient(api.app) as c:
    for file in ["first.mp4","second.mp4"]:
        h={"Authorization":"Bearer test","Tus-Resumable":"1.0.0","Upload-Length":"6","Upload-Metadata":"filename "+base64.b64encode(file.encode()).decode()}
        r=c.post("/api/uploads",headers=h);assert r.status_code==201,r.text
        path=r.headers["location"].removeprefix("/vicehub")
        h.update({"Content-Type":"application/offset+octet-stream","Upload-Offset":"0"})
        assert c.patch(path,headers=h,content=b"abc").status_code==204
        assert c.head(path,headers=h).headers["upload-offset"]=="3"
        assert c.patch(path,headers=h,content=b"abc").status_code==409
        h["Upload-Offset"]="3"
        assert c.patch(path,headers=h,content=b"def").status_code==204
    assert c.get("/api/admin",headers=h).json()["total"]==2
    assert c.get("/api/catalogue").json()["total"]==0
    assert c.get("/api/admin").status_code==401
print("Two uploads completed independently, resumed offsets verified; draft visibility and anonymous admin checks passed.")
