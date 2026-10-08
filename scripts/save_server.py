"""Tiny local helper: accepts POST /save?name=<file> from the hero render page and writes the
body into prototype/assets/. Only listens on 127.0.0.1. Usage: python scripts/save_server.py"""
import os, re
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

OUT = os.path.join(os.path.dirname(__file__), "..", "prototype", "assets")

class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "http://localhost:8765")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        name = parse_qs(urlparse(self.path).query).get("name", [""])[0]
        if not re.fullmatch(r"[a-z0-9-]+\.(webp|png)", name):
            self.send_response(400); self._cors(); self.end_headers(); return
        data = self.rfile.read(int(self.headers["Content-Length"]))
        os.makedirs(OUT, exist_ok=True)
        open(os.path.join(OUT, name), "wb").write(data)
        print("saved", name, len(data) // 1024, "KB", flush=True)
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")

HTTPServer(("127.0.0.1", 8799), H).serve_forever()
