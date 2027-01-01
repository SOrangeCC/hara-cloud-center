"""Optional private snapshots and temporary listening rooms for Hara."""
import json
import os
import re
import secrets
import sqlite3
import time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = Path(os.getenv("HARA_MUSIC_DB", str(Path.home()/".hara-music.sqlite")))
ORIGIN = os.getenv("HARA_PUBLIC_ORIGIN","https://hara.qd.je")
LIMIT = 196608

def handle(body):
    kind=body.get("kind")
    if kind not in ("save","room"):
        raise ValueError()
    key=body.get("key","")
    if not isinstance(key,str) or (key and not re.fullmatch("[a-zA-Z0-9_-]{32}",key)):
        raise ValueError()
    now=int(time.time())
    with sqlite3.connect(DB,timeout=4) as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT, owner TEXT, rev INTEGER, expiry INTEGER, data TEXT)")
        row=db.execute("SELECT owner,rev,data FROM items WHERE id=? AND kind=? AND expiry>?",(key,kind,now)).fetchone()
        if key and not row:
            return {"error":"存档码或房间号无效或已过期"}
        if "data" not in body:
            if not row: raise ValueError()
            return {"rev":row[1],"data":json.loads(row[2]),"now":now}
        data=body["data"]
        if not isinstance(data,dict): raise ValueError()
        if kind=="room":
            if not re.fullmatch("BV[A-Za-z0-9]{10}",str(data.get("id"))) or not 0<=float(data.get("pos",0))<86400:
                raise ValueError()
            data={"id":data["id"],"pos":float(data["pos"]),"paused":bool(data["paused"]),"time":now}
        elif not all(isinstance(data.get(k),list) for k in ["stars","lists"]):
            raise ValueError()
        raw=json.dumps(data,ensure_ascii=False,separators=(",",":"))
        if len(raw.encode())>(1024 if kind=="room" else 131072): raise ValueError()
        if row:
            if kind=="room" and not secrets.compare_digest(row[0],str(body.get("owner",""))): raise ValueError()
            if body.get("rev")!=row[1]:return {"error":"远端已有修改，请先读取或另存一份","conflict":True}
        else:
            db.execute("DELETE FROM items WHERE expiry<=?",(now,))
            if db.execute("SELECT count(*) FROM items").fetchone()[0]>=1500:
                return {"error":"服务容量已满"}
        key=key or secrets.token_urlsafe(24)
        owner=row[0] if row else secrets.token_urlsafe(24)
        rev=row[1]+1 if row else 1
        db.execute("INSERT OR REPLACE INTO items VALUES(?,?,?,?,?,?)",(key,kind,owner,rev,now+(3600 if kind=="room" else 15552000),raw))
        return {"key":key,"owner":owner,"rev":rev}

class Music(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        if self.path!="/api/music" or self.headers.get("Origin")!=getattr(self,"music_origin",ORIGIN) or self.headers.get_content_type()!="application/json":
            return self.send_error(403)
        try:
            size=int(self.headers.get("Content-Length",0))
            if not 0<size<=LIMIT:raise ValueError()
            msg=json.loads(self.rfile.read(size))
            if not isinstance(msg,dict):raise ValueError()
            result=handle(msg)
        except (ValueError,KeyError,TypeError,OverflowError,RecursionError):
            return self.send_error(400)
        except sqlite3.Error:
            return self.send_error(503)
        raw=json.dumps(result,ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

if __name__=="__main__":
    ThreadingHTTPServer(("127.0.0.1",int(os.getenv("HARA_MUSIC_PORT", "4196"))),Music).serve_forever()
