#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tiny OpenAI-compatible mock used only for local integration tests."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json

REPORT = (
    "今天你完成了两件家务，也给自己留了一句真实的感悟。"
    "本周运动两次，储蓄进度是五千二百元，身体和未来都在被照顾。"
    "明天可以试：回家后先把手机放到客厅充电，再做两分钟物件归位，只做这一件。"
    "五年后的你，可能住在一个不用大扫除也能维持的家里：袜子当天洗，物件有固定位置，"
    "每月存下八千，身体每周动三次，晚上能慢慢提前到十一点半前睡着。"
    "你仍然会有忙乱的日子，但你知道怎么把自己接回来。"
)


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        self.rfile.read(length)
        payload = {
            "choices": [{"message": {"role": "assistant", "content": REPORT}}],
            "model": "deepseek-flash",
        }
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8899), Handler).serve_forever()
