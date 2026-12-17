# Kerstroute: maakt de doosplaatjes voor /noel/ (noel-img/<slug>.png, 480x320) en het berichtplaatje og/noel.png (1200x630).
# Gebruik: node build.mjs && python3 scripts/noel.py   (vereist Python-playwright, Pillow en Chromium; CHROME=pad optioneel)
import json, os, glob, subprocess, time, io
from PIL import Image
from playwright.sync_api import sync_playwright
slugs = []
for f in sorted(glob.glob("dozen/*.json")):
    d = json.load(open(f))
    if d.get("noel") or (not d.get("concept") and d.get("status") != "premium" and d["slug"] != "financieel-kompas"): slugs.append(d["slug"])
os.makedirs("noel-img", exist_ok=True)
server = subprocess.Popen(["python3", "-m", "http.server", "8797", "-d", "dist"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
css = ".draai-hint,.doos-knoppen,.embed-cadeau{display:none!important}html,body{background:transparent!important}.doos-plek{padding:0!important}"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ["CHROME"]) if os.environ.get("CHROME") else p.chromium.launch()
        for slug in slugs:
            c = b.new_context(viewport={"width": 760, "height": 700}, reduced_motion="reduce", device_scale_factor=1)
            pg = c.new_page(); pg.goto(f"http://localhost:8797/embed/{slug}/", wait_until="networkidle"); pg.add_style_tag(content=css); pg.wait_for_timeout(500)
            png = pg.screenshot(omit_background=True); c.close()
            im = Image.open(io.BytesIO(png)).convert("RGBA"); im = im.crop(im.getbbox())
            im.thumbnail((470, 310), Image.LANCZOS)
            canvas = Image.new("RGBA", (480, 320), (0, 0, 0, 0)); canvas.paste(im, ((480 - im.width) // 2, (320 - im.height) // 2), im)
            canvas.save(f"noel-img/{slug}.png", optimize=True); print("doos", slug)
        pg = b.new_page(viewport={"width": 1200, "height": 630})
        pg.set_content('<link rel="stylesheet" href="http://localhost:8797/fonts/fonts.css"><style>body{margin:0;width:1200px;height:630px;background:#F3E7E4;display:flex;align-items:center;font-family:Mulish,sans-serif;color:#231F1C}.t{padding:0 0 0 80px;flex:1}.k{font:700 34px Poppins;color:#800000}h1{font:600 76px/1.1 Poppins;margin:14px 0 22px}p{font-size:34px;margin:0;color:#6E655D}.m{position:absolute;left:80px;bottom:48px;font:600 30px Poppins;color:#800000}img{width:520px;margin-right:70px}</style><div class="t"><div class="k">Pour Noël!</div><h1>Een cadeau<br>voor je</h1><p>Gratis. Je hoeft niets in te vullen.</p></div><img src="http://localhost:8797/noel/img/ingepakt.png"><div class="m">Infofrankrijk</div>')
        pg.wait_for_timeout(1200); pg.screenshot(path="og/noel.png"); print("og noel")
        b.close()
finally:
    server.terminate()
