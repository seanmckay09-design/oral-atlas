#!/usr/bin/env python3
"""Live dev server with cache disabled, so edits always show up."""
import http.server
import os
import socketserver
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4173


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


os.chdir(HERE)
with socketserver.ThreadingTCPServer(('0.0.0.0', PORT), Handler) as server:
    print(f'Oral Atlas running at http://localhost:{PORT}/')
    server.serve_forever()
