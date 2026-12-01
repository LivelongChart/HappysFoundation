#!/usr/bin/env python3
"""Development-only static server with Vercel-style clean HTML URLs."""

from __future__ import annotations

import argparse
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


PROJECT_ROOT = Path(__file__).resolve().parents[1]


class CleanUrlHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        request_path = unquote(urlsplit(path).path)
        relative = Path(request_path.lstrip("/"))
        candidate = (PROJECT_ROOT / relative).resolve()

        try:
            candidate.relative_to(PROJECT_ROOT)
        except ValueError:
            return str(PROJECT_ROOT / "__not_found__")

        if request_path == "/":
            return str(PROJECT_ROOT / "index.html")
        if candidate.is_dir():
            index = candidate / "index.html"
            if index.is_file():
                return str(index)
        if candidate.is_file():
            return str(candidate)
        if not relative.suffix:
            clean_html = candidate.with_suffix(".html")
            if clean_html.is_file():
                return str(clean_html)
        return str(candidate)

    def do_GET(self) -> None:
        if urlsplit(self.path).path in {"/index", "/index.html"}:
            self.send_response(308)
            self.send_header("Location", "/")
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:
        print(f"[{self.log_date_time_string()}] {format % args}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()

    os.chdir(PROJECT_ROOT)
    server = ThreadingHTTPServer((args.host, args.port), CleanUrlHandler)
    print(f"Happy's Foundation local preview: http://{args.host}:{args.port}/")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
