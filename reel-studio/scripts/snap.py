"""python snap.py <page> <out_dir> <names, comma list | all | ends> [--sheet name cols width]   run inside the project folder.
Stills through the real graphics chip, about 1 s each after a 10-20 s start. Page still.html: "7" = line 7 at 60 %, "7@.2" = at 20 %, "t3.4" = second 3.4,
"all" = one still per line, "ends" = 10 %, 50 % and 95 % of every line. Captions are not in these stills (use hyperframes snapshot for those)."""
import sys, pathlib, threading, http.server, time, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image
page, out, items = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3].split(','); out.mkdir(exist_ok=True, parents=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist']); g = b.new_page(); g.on('console', lambda m: print('LOG', m.text[:600]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None); g.on('pageerror', lambda e: print('ERR', str(e)[:900]))
    g.goto(f'http://127.0.0.1:{s.server_port}/{page}'); g.wait_for_function('window.ready', timeout=90000); ims = []
    if items[0] in ('all', 'ends'): n = g.evaluate('window.lines'); items = [f'{i + 1}{k}' for i in range(n) for k in ([''] if items[0] == 'all' else ['@.1', '@.5', '@.95'])]
    for i in items:
        t = time.time(); r = g.evaluate('n=>window.shot(n)', i); d = g.evaluate("()=>document.querySelector('canvas').toDataURL('image/jpeg',.92)"); im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))); im.save(out / f'{i}.jpg', quality=92); ims.append(im); print(i, r, f'{time.time() - t:.1f}s')
    b.close()
if '--sheet' in sys.argv:
    k = sys.argv.index('--sheet'); n, c = sys.argv[k + 1], int(sys.argv[k + 2]); w = int(sys.argv[k + 3]) if len(sys.argv) > k + 3 else 480; h = round(w * ims[0].height / ims[0].width); S = Image.new('RGB', (c * (w + 6), -(-len(ims) // c) * (h + 6)))
    for i, im in enumerate(ims): S.paste(im.resize((w, h), Image.LANCZOS), ((i % c) * (w + 6), i // c * (h + 6)))
    S.save(out / f'{n}.jpg', quality=90)
