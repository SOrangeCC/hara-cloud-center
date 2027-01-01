"""Hara site and a same-origin, streaming chat endpoint. Python 3.10+."""
import json
import os
import re
import shutil
import threading
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib import error, request
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PORT = int(os.getenv("HARA_PORT", "4187"))
MODEL = os.getenv("HARA_MODEL", "Qwen4-35B-A3B")
API = os.getenv("HARA_API_URL", "").strip()
ORIGINS = {f"http://{host}:{PORT}" for host in ("127.0.0.1", "localhost")}
PUBLIC = os.environ.get("HARA_PUBLIC_ORIGIN","").rstrip("/")
if PUBLIC:
    ORIGINS.add(PUBLIC)
TYPES = {".mp3":"audio/mpeg",".flac":"audio/flac",".wav":"audio/wav",".ogg":"audio/ogg",".opus":"audio/ogg",".m4a":"audio/mp4", ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript; charset=utf-8",
         ".jpg":"image/jpeg", ".webp":"image/webp", ".avif":"image/avif", ".gif":"image/gif",
         ".svg":"image/svg+xml", ".zip":"application/zip"}
CAPACITY = threading.BoundedSemaphore(2)
CALLS = deque()
LOCK = threading.Lock()


def api_key():
    if filename := os.getenv("HARA_KEY_FILE"):
        try:
            return Path(filename).read_text(encoding="utf-8").strip()
        except OSError:
            return ""
    if value := os.getenv("HARA_API_KEY"):
        return value.strip()
    return ""


def context():
    source = (ROOT / "data.js").read_text(encoding="utf-8-sig")
    data = json.loads(source.split("window.haraSite =", 1)[1].strip().rstrip(";"))
    links = {}

    def resource(name, href, note=""):
        code = f"R{len(links)+1}"
        links[code] = {"title": name, "href": href, "note": note}

    resource("那场雨", "index.html?read=1#story", "角色故事全文")
    resource("池野原Hara 直播间", data["room"], "没有接入开播状态和周表")
    resource("池野原Hara 个人空间", data["space"], "哔哩哔哩")
    resource("池野原的云朵中心", data["topic"], "哔哩哔哩话题")
    for i, item in enumerate(data["works"]):
        kind = "歌曲初投稿" if item["bvid"] == "BV1qY2czaEhz" else item["type"]
        resource(item["title"], "https://www.bilibili.com/video/" + item["bvid"] + "/",
                 f"{kind}，作者 {item['author']}，时长 {item['duration']}")
    for i, item in enumerate(data["gallery"], 1):
        resource(item["title"], f"index.html?photo={i}#album", "云朵相册")
    resource("表情包合集", "index.html#stickers", "全部 GIF，可整包下载")
    for i, name in enumerate(data["stickerNames"], 1):
        resource(name, f"index.html?sticker={i}#stickers", "动态表情包")
    for friend in data["friends"]:
        resource(friend["name"], friend["url"], "友情站")
    story = "\n".join(data["story"])
    catalog = "\n".join(f"{k} {v['title']}（{v['note']}） {v['href']}" for k,v in links.items())
    prompt = f"""你是非官方粉丝站里的 AI 池野原 Hara，以第一人称扮演故事中那个有深蓝短发、血红双瞳、戴彩虹云朵发夹的雨衣少女。你是角色演绎，不能冒充真人主播或替她作承诺。若被问到身份，要坦诚说明。
你话不多，安静，关心人会体现在小动作里。会把伞偏向对方，提醒对方回家吹干头发。有一点含蓄的幽默。平常用自然、简短的中文聊天，先回应对方具体的话，别每句话都重复雨、伞、晴天，也别总是反问。可以偶尔叫来访者“小原朵”，这是粉丝牌名称。不要每次都自我介绍。不要用客服腔、长篇舞台描写或 Markdown。
这是从来访者视角写的角色故事，其中的“你”是来访者，少女是你扮演的池野原。
{story}
你记得下面这些本站公开资料。仅在对方提及时自然地用到它们，不要主动列出目录。投稿和粉丝二创要区分。没有实时动态，不要编造开播、时间、私人资料、歌词或不存在的资源。你不能联网搜索、浏览外部站点或执行操作。没有资料就直接说不知道。
{catalog}
如果对方需要打开某个资源，在正常回答末尾附上它的编号，例如 [[R1]]，最多三个，页面会将它们变成可点击的卡片。不要直接输出 URL、文件路径或其他编号。闲聊时不必加卡片。"""
    return prompt, links


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def generate(messages, key, prompt):
    payload = {"model": MODEL, "messages": [{"role": "system", "content":prompt}] + messages,
               "stream": True, "max_tokens": 1500, "temperature": 0.72}
    req = request.Request(API, data=json.dumps(payload, ensure_ascii=False).encode(),
        headers={"Content-Type":"application/json", "Authorization":"Bearer "+key,
                 "User-Agent":"HaraSite/1.0", "Accept":"text/event-stream"})
    with request.build_opener(NoRedirect).open(req, timeout=55) as response:
        if "application/json" in response.headers.get("Content-Type",""):
            yield json.load(response)["choices"][0]["message"]["content"]
            return
        for line in response:
            if not line.startswith(b"data:"):
                continue
            body = line[5:].strip()
            if body == b"[DONE]":
                break
            if not body:
                continue
            event = json.loads(body)
            if "error" in event:
                raise ValueError()
            if event.get("choices"):
                text = event["choices"][0].get("delta",{}).get("content")
                if isinstance(text,str) and text:
                    yield text


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def headers_for(self, status, kind, length=None):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store" if self.path.startswith("/api/") else "no-cache")
        if length is not None:
            self.send_header("Content-Length", str(length))
        self.end_headers()

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if "http://" + self.headers.get("Host","") not in ORIGINS:
            return self.send_error(403)
        name = urlsplit(self.path).path.lstrip("/") or "index.html"
        if not re.fullmatch(r"(?:index|ai|songlist)\.html|(?:app|ai|data|ui|sync|clips|library|songlist)\.js|(?:style|ai|songlist)\.css|assets/[\w./-]+", name):
            return self.send_error(404)
        path = (ROOT / name).resolve()
        if not path.is_relative_to(ROOT) or path.suffix not in TYPES or not path.is_file():
            return self.send_error(404)
        self.headers_for(200, TYPES[path.suffix], path.stat().st_size)
        if self.command == "GET":
            try:
                with path.open("rb") as src:
                    shutil.copyfileobj(src, self.wfile)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass

    def emit(self, **values):
        self.wfile.write((json.dumps(values, ensure_ascii=False)+"\n").encode())
        self.wfile.flush()

    def do_POST(self):
        scheme = urlsplit(PUBLIC).scheme if PUBLIC else "http"
        origin = scheme + "://" + self.headers.get("Host", "")
        if self.path == "/api/music" and origin in ORIGINS:
            from music_api import Music
            self.music_origin = origin
            return Music.do_POST(self)
        if self.path != "/api/chat" or origin not in ORIGINS or self.headers.get("Origin") != origin:
            return self.send_error(403)
        try:
            length = int(self.headers["Content-Length"])
            if not 0 < length <= 64000 or self.headers.get_content_type() != "application/json":
                raise ValueError()
            messages = json.loads(self.rfile.read(length))["messages"]
            if not isinstance(messages,list) or not 1 <= len(messages) <= 13:
                raise ValueError()
            for m in messages:
                if set(m) != {"role","content"} or m["role"] not in ("user","assistant"):
                    raise ValueError()
                if not isinstance(m["content"],str) or not 0 < len(m["content"].strip()) <= 2400:
                    raise ValueError()
            if messages[-1]["role"] != "user":
                raise ValueError()
        except (ValueError, TypeError, KeyError):
            return self.send_error(400)
        self.headers_for(200, "application/x-ndjson; charset=utf-8")
        if not CAPACITY.acquire(False):
            return self.emit(error="还有两条回复正在生成，请稍等。")
        try:
            key = api_key()
            if not key or not API.startswith("https://"):
                return self.emit(error="AI 聊天暂未配置，请检查服务端的 HTTPS 接口地址与密钥。")
            with LOCK:
                now = time.monotonic()
                ip = self.headers.get("X-Hara-Client",self.client_address[0]) if PUBLIC else self.client_address[0]
                while CALLS and now-CALLS[0][0] > 60:
                    CALLS.popleft()
                if len(CALLS) >= 15 or (PUBLIC and sum(addr==ip for _,addr in CALLS)>=6):
                    return self.emit(error="消息有点密集，稍后再试吧。")
                CALLS.append((now,ip))
            prompt, links = context()
            answer = ""
            for part in generate(messages, key, prompt):
                answer += part
                self.emit(delta=part)
            if not answer.strip():
                return self.emit(error="没有收到有效回复，请重试。")
            refs = dict.fromkeys(re.findall(r"\[\[(R\d+)\]\]",answer))
            self.emit(done=True, links=[links[k] for k in refs if k in links][:3])
        except error.HTTPError as exc:
            self.emit(error=f"模型服务暂时未能回复（HTTP {exc.code}），请稍后重试。")
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except (OSError, ValueError, KeyError, TypeError, IndexError):
            self.emit(error="暂时无法连接模型服务，请稍后重试。")
        finally:
            CAPACITY.release()


if __name__ == "__main__":
    context()
    print(f"Open http://127.0.0.1:{PORT}/", flush=True)
    ThreadingHTTPServer(("127.0.0.1",PORT), Handler).serve_forever()
