"""Run the built game locally without a connection or Node.js installation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
import argparse
import webbrowser

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port', type=int, default=41752, help='Local port (default 41752 keeps the same guest profile on restart). Pass 0 for a temporary port.')
parser.add_argument('--no-browser', action='store_true', help='Print the URL without opening the browser.')
options = parser.parse_args()
root = Path(__file__).resolve().parents[1] / 'dist'
if not (root / 'play.html').is_file():
    raise SystemExit('dist/play.html is missing. Extract the complete offline build before running.')
try:
    local = ThreadingHTTPServer(('127.0.0.1', options.port), partial(SimpleHTTPRequestHandler, directory=root))
except OSError as error:
    raise SystemExit(f'Cannot open localhost port {options.port}: {error}. Close the other launcher, or use one fixed --port for this browser profile.')
with local as server:
    url = f'http://127.0.0.1:{server.server_port}/play.html'
    print(f'Open {url}  |  Use Ctrl+C to stop.', flush=True)
    if not options.no_browser:
        Timer(.25, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
