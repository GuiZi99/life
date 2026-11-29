#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Serve the built app on the local network and proxy AI report requests."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import json
import os
import socket
import sys

ROOT = Path(__file__).resolve().parent / "dist"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
API_URL = os.environ.get("DEEPSEEK_API_URL", "https://api.deepseek.com/chat/completions").strip()
DEFAULT_MODEL = os.environ.get("DEEPSEEK_MODEL", "deepseek-flash").strip()
ENV_KEY = os.environ.get("DEEPSEEK_API_KEY", "").strip()
MOCK = os.environ.get("DEEPSEEK_MOCK", "").strip() in {"1", "true", "yes"}

SYSTEM_PROMPT = (
    "你是「归家」生活教练，说话温和、具体、不评判。"
    "请只根据用户给出的真实记录写一段中文报告，不要编造未提供的数据。"
    "报告 150—500 字，分 3—4 个短段落，不用标题、不用项目符号、不用 Markdown。"
    "必须包含：①对当前完成情况、运动、储蓄、睡眠和感悟的观察；"
    "②明天可以尝试的一个很小、很具体的建议；"
    "③基于用户目标和卡点，描述如果继续这样生活五年后可能是什么样。"
)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write("  " + (fmt % args) + "\n")

    def _send_json(self, status, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if urlparse(self.path).path == "/api/health":
            self._send_json(200, {
                "ok": True,
                "configured": bool(ENV_KEY),
                "model": DEFAULT_MODEL,
                "mock": MOCK,
            })
            return
        super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/report":
            self.send_error(404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > 24000:
            self._send_json(400, {"ok": False, "error": "请求内容为空或过长"})
            return

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(400, {"ok": False, "error": "请求格式不正确"})
            return

        prompt = body.get("prompt") if isinstance(body, dict) else None
        if not isinstance(prompt, str) or not (50 <= len(prompt) <= 16000):
            self._send_json(400, {"ok": False, "error": "报告上下文不完整"})
            return

        key = (body.get("apiKey") if isinstance(body, dict) else "") or ""
        key = str(key).strip() or ENV_KEY
        if not key:
            self._send_json(400, {"ok": False, "error": "还没有配置 DeepSeek API Key"})
            return

        model = str(body.get("model") or DEFAULT_MODEL).strip()
        if not model or len(model) > 80 or any(c not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._:-" for c in model):
            self._send_json(400, {"ok": False, "error": "模型名不合法"})
            return

        if MOCK:
            text = (
                "今天你把一部分家务做掉了，也留下了自己的感悟。"
                "睡前的平均上床时间是二十三点五十八分，身体已经在提醒你，夜里那几个小时很珍贵。"
                "明天可以试：回家后先把手机放到客厅充电，再做两分钟物件归位，只做这一件。"
                "五年后的你，可能住在一个不用大扫除也能维持的家里：袜子当天洗，物件有固定位置，"
                "每月存下八千，身体每周动三次，晚上能慢慢提前到十一点半前睡着。"
                "你仍然会有忙乱的日子，但你知道怎么把自己接回来。"
            )
            self._send_json(200, {"ok": True, "text": text, "model": f"{model} (mock)"})
            return

        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.65,
            "max_tokens": 900,
            "stream": False,
        }
        request = Request(
            API_URL,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + key,
            },
            method="POST",
        )
        try:
            with urlopen(request, timeout=75) as response:
                data = json.loads(response.read().decode("utf-8"))
            text = data["choices"][0]["message"]["content"]
            if not isinstance(text, str) or not text.strip():
                raise ValueError("模型没有返回文字")
            self._send_json(200, {"ok": True, "text": text.strip(), "model": model})
        except HTTPError as exc:
            detail = ""
            try:
                detail = exc.read().decode("utf-8", "replace")[:500]
            except Exception:
                pass
            self._send_json(502, {
                "ok": False,
                "error": f"AI 服务返回 {exc.code}" + (f"：{detail}" if detail else ""),
            })
        except (URLError, TimeoutError, OSError) as exc:
            self._send_json(502, {"ok": False, "error": f"连接 AI 服务失败：{exc}"})
        except (ValueError, KeyError, IndexError, json.JSONDecodeError) as exc:
            self._send_json(502, {"ok": False, "error": f"AI 返回格式异常：{exc}"})


def lan_ips():
    ips = set()
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith("127."))


def main():
    if not (ROOT / "index.html").exists():
        raise SystemExit("还没有构建。请先运行: python build.py")
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"\n归家已启动  http://127.0.0.1:{PORT}/")
    for ip in lan_ips():
        print(f"手机同 Wi-Fi 打开  http://{ip}:{PORT}/")
    print(f"AI 模型  {DEFAULT_MODEL}  ·  接口  {API_URL}")
    print("AI 状态  " + ("环境变量 Key 已配置" if ENV_KEY else "等待在应用设置里填写 Key"))
    print("\n按 Ctrl+C 停止。\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")


if __name__ == "__main__":
    main()
