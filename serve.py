"""Serve the packaged lobby on loopback only; Python 3, no dependencies."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import threading,webbrowser,os,sys
ROOT=Path(__file__).resolve().parent
os.chdir(ROOT)
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control","no-cache")
        self.send_header("Permissions-Policy","camera=(self), microphone=(self), fullscreen=(self)")
        super().end_headers()
    def log_message(self,fmt,*args):
        print(fmt%args)
def main():
    for port in range(8765,8776):
        try:
            server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
            break
        except OSError:
            continue
    else: raise SystemExit("Ports 8765–8775 are occupied.")
    url=f'http://127.0.0.1:{port}/index.html'
    print('ForceCity AI Wonderland | '+url+'\nKeep this window open. Ctrl+C stops the service.')
    if '--no-browser' not in sys.argv: threading.Timer(.35,lambda:webbrowser.open(url)).start()
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
if __name__=='__main__':main()
