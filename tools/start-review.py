from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Timer
import webbrowser
root = Path(__file__).resolve().parents[1] / "dist"
if not (root / "index.html").is_file():
    raise SystemExit("The built dist folder is missing. Run npm ci, then npm run build.")
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Open {url}  —  Ctrl+C stops the local server.")
    Timer(0.25, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
