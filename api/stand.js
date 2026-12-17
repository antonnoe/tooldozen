// Actuele stand van een tool, rechtstreeks uit zijn eigen repo: datum van de laatste wijziging en, als de tool Peil gebruikt, de Peil-stand.
// Zo verouderen de data op de doos nooit. Gecachet (6 uur vers, daarna nog een dag als reserve), zonder sleutel.
const REPO = /^antonnoe\/[A-Za-z0-9._-]{1,100}$/;
const PAD = /^[A-Za-z0-9._/-]{1,200}$/;
const STAND = /PEIL_STAND\s*=\s*["'](\d{4}-\d{2}-\d{2})["']/;

async function metTijd(url, ms = 6000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { signal: c.signal, headers: { "User-Agent": "tooldozen" } }); } finally { clearTimeout(t); }
}

export default async function handler(req, res) {
  // Openbare gegevens, alleen lezen, geen cookies: elke herkomst mag ze ophalen (de doos staat ook via een iframe op eigen domein, zoals infofrankrijk-next).
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET");
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  const { repo = "", peil = "" } = req.query || {};
  if (!REPO.test(repo) || (peil && (!PAD.test(peil) || peil.includes("..")))) {
    res.status(400).json({ fout: "ongeldige vraag" });
    return;
  }
  const uit = { wijziging: null, peil: null };
  try {
    const r = await metTijd(`https://api.github.com/repos/${repo}/commits?per_page=1`);
    if (r.ok) { const d = await r.json(); uit.wijziging = d?.[0]?.commit?.committer?.date?.slice(0, 10) || null; }
  } catch (e) { /* stil: de pagina houdt dan de waarde van de laatste build */ }
  if (peil) {
    try {
      const r = await metTijd(`https://raw.githubusercontent.com/${repo}/HEAD/${peil}`);
      if (r.ok) { const m = (await r.text()).match(STAND); uit.peil = m ? m[1] : null; }
    } catch (e) { /* idem */ }
  }
  res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
  res.status(200).json(uit);
}
