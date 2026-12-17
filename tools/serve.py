#!/usr/bin/env python3
"""Local preview server that tells the browser never to cache.

Run from the repo root:  python3 tools/serve.py   (port 8000, or pass one)
Plain `python3 -m http.server` lets browsers keep old JS files, which mixes
old scripts with new pages after a branch switch.
"""
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
http.server.ThreadingHTTPServer(('', port), NoCache).serve_forever()
