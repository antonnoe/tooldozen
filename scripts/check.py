# Controleert of er tekst buiten een kant van een doos valt. Gebruik: node build.mjs && python3 scripts/check.py
import glob, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen(["python3", "-m", "http.server", "8798", "-d", "dist"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
fouten = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ["CHROME"]) if os.environ.get("CHROME") else p.chromium.launch()
        for f in sorted(glob.glob("dozen/*.json")):
            slug = json.load(open(f))["slug"]
            pg = b.new_page(viewport={"width": 1280, "height": 900})
            pg.goto(f"http://localhost:8798/{slug}/", wait_until="networkidle"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300)
            te_vol = pg.evaluate("""() => [...document.querySelectorAll('.kant')].filter(k => { k.style.transform = 'none'; const r = k.getBoundingClientRect(); const uit = [...k.querySelectorAll('h2,h3,p,li,span,strong,a')].some(e => { if (e.closest('.zegel')) return false; const q = e.getBoundingClientRect(); return q.height > 0 && (q.bottom > r.bottom - 1 || q.right > r.right - 1); }); k.style.transform = ''; return uit || k.scrollHeight > k.clientHeight + 1; }).map(k => k.getAttribute('aria-label'))""")
            for k in te_vol: fouten.append(f"{slug}: tekst valt buiten de kant '{k}'")
            pg.close()
        b.close()
finally:
    server.terminate()
print("\n".join(fouten) or "Alle kanten passen.")
sys.exit(1 if fouten else 0)
