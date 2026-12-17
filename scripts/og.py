# Maakt deelplaatjes (1200x630) per doos voor Facebook, LinkedIn en het forum.
# Gebruik: node build.mjs && python3 scripts/og.py  (vereist Python-playwright en Chromium)
import json, os, glob, subprocess, sys, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen(["python3", "-m", "http.server", "8799", "-d", "dist"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
css = "body{background:#f3efec}.balk,.doos-knoppen,.open,.draai-hint,h1,.sub{display:none!important}.pagina{padding:40px 0 0}"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))
        for f in sorted(glob.glob("dozen/*.json")):
            slug = json.load(open(f))["slug"]
            if sys.argv[1:] and slug not in sys.argv[1:]: continue  # optioneel: alleen de genoemde slugs
            pg = b.new_page(viewport={"width": 1200, "height": 630})
            pg.goto(f"http://localhost:8799/{slug}/"); pg.add_style_tag(content=css); pg.wait_for_timeout(1200)
            pg.screenshot(path=f"og/{slug}.png"); pg.close(); print("og", slug)
        b.close()
finally:
    server.terminate()
