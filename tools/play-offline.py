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
# A truncated download or partial extraction leaves play.html but loses models; fail loudly instead of a half-working game.
required = ['phase03/recon.glb', 'phase05/recon-lod40.glb', 'phase04/arena.glb', 'phase04/arena.json',
            'phase052/station/arena.glb', 'phase052/station/arena.json',
            'phase053/metro/arena.glb', 'phase053/metro/arena.json', 'boot-guard.js']
broken = [name for name in required if not (root / name).is_file() or (root / name).stat().st_size == 0]
if not any((root / 'assets').glob('play-*.js')):
    broken.append('assets/play-*.js')
if broken:
    raise SystemExit('This build is incomplete (likely a truncated download or a partial extract). Missing or empty:\n  ' + '\n  '.join(broken) +
                     '\nRe-download the ZIP, check it against its SHA-256 file if one was provided, and extract it completely.')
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
