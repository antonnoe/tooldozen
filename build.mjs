// Bouwt de tooldozen-site uit dozen/*.json naar dist/. Geen afhankelijkheden: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync, rmSync } from "node:fs";
/* Logo per doos (besluit Anton 07-12-2026, optie 2): logos/<slug>.svg of .png, groot naast naam en kop, en in een witte cirkel op de bovenkant. Zonder logo blijft de doos zoals hij was. */
function logoVan(d) {
  for (const ext of ["svg", "png"]) if (existsSync(`logos/${d.slug}.${ext}`)) return `/logos/${d.slug}.${ext}`;
  return "";
}

const BASIS = (process.env.BASIS_URL || "https://tooldozen.vercel.app").replace(/\/$/, "");
const CADEAU_BASIS = "https://savoirfrance.fr/cadeau";
const ABONNEMENT = "https://infofrankrijk.com/abonnement/";
/* Kerstroute (Pour Noël, 17-12-2026): het basisadres staat hier op één plek. Beoogd adres https://cadeau.infofrankrijk.com; NOEL_BASIS_URL overschrijft het. In een Vercel-voorbeeldversie wijst het naar die voorbeeldversie, zodat de route daar te doorlopen is. */
const NOEL_BASIS = (process.env.NOEL_BASIS_URL || (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://cadeau.infofrankrijk.com")).replace(/\/$/, "");
const FONTS = '<link rel="stylesheet" href="/fonts/fonts.css">';

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lijst = (items) => "<ul>" + items.map((i) => `<li>${esc(i)}</li>`).join("") + "</ul>";

const MAANDEN = ["januari","februari","maart","april","mei","juni","juli","augustus","september","oktober","november","december"];
const datumNL = (iso) => { const [j, m, d] = iso.split("-").map(Number); return `${d} ${MAANDEN[m - 1]} ${j}`; };
async function stand(d) {
  const uit = { wijziging: null, peil: null };
  if (!d.repo) return uit;
  try { const r = await fetch(`https://api.github.com/repos/${d.repo}/commits?per_page=1`, { headers: { "User-Agent": "tooldozen" } }); if (r.ok) uit.wijziging = (await r.json())?.[0]?.commit?.committer?.date?.slice(0, 10) || null; } catch (e) {}
  if (d.peil) { try { const r = await fetch(`https://raw.githubusercontent.com/${d.repo}/HEAD/${d.peil}`); if (r.ok) { const m = (await r.text()).match(/PEIL_STAND\s*=\s*["'](\d{4}-\d{2}-\d{2})["']/); uit.peil = m ? m[1] : null; } } catch (e) {} }
  return uit;
}
const plek = (soort, iso) => `<span data-stand="${soort}">${iso ? datumNL(iso) : "zie de tool"}</span>`;

const dozen = readdirSync("dozen").filter((f) => f.endsWith(".json")).sort()
  .map((f) => JSON.parse(readFileSync(`dozen/${f}`, "utf8")))
  .sort((x, y) => (!!y.nieuw - !!x.nieuw) || ((y.status === "premium") - (x.status === "premium")));

// Afdelingen van de cadeaukast (besluit Anton 08-12-2026, als in een boekwinkel). Elke categorie hoort bij precies één afdeling.
const AFDELINGEN = JSON.parse(readFileSync("afdelingen.json", "utf8"));
for (const d of dozen.filter((x) => !x.concept)) {
  if (!AFDELINGEN.some((g) => g.categorieen.includes(d.categorie))) throw new Error(`${d.slug}: categorie "${d.categorie}" staat in geen enkele afdeling (afdelingen.json)`);
}
const telDozen = (n) => `${n} ${n === 1 ? "doos" : "dozen"}`;
function kastHtml(li) {
  /* Nieuwe dozen (veld nieuw) staan vooraan, in een eigen plank "Nieuw"; ze horen verder gewoon bij hun categorie. */
  const nieuw = dozen.filter((d) => !d.concept && d.nieuw);
  const groepen = [...(nieuw.length ? [{ naam: "Nieuw", hier: nieuw }] : []), ...AFDELINGEN.map((g) => ({ naam: g.naam, hier: dozen.filter((d) => !d.concept && !d.nieuw && g.categorieen.includes(d.categorie)) }))];
  return `<div class="afdelingen">${groepen.map((g) => {
    if (!g.hier.length) return "";
    return `<section class="afdeling"><h2 class="bord">${esc(g.naam)} <small data-telling>${telDozen(g.hier.length)}</small></h2><ul class="kast">${g.hier.map(li).join("")}</ul></section>`;
  }).join("")}</div>`;
}

for (const d of dozen) {
  for (const veld of ["slug", "naam", "kop", "belofte", "aanspreek", "status", "url", "bouwjaar", "model", "badges", "stappen", "inhoud", "bron", "bewaren", "typeplaatje", "regels"]) {
    if (d[veld] === undefined) throw new Error(`${d.slug || "?"}: veld ${veld} ontbreekt`);
  }
  if (d.repo && !/^antonnoe\/[A-Za-z0-9._-]+$/.test(d.repo)) throw new Error(`${d.slug}: repo moet antonnoe/<naam> zijn`);
  if (!/^[a-z0-9-]+$/.test(d.slug)) throw new Error(`${d.slug}: slug alleen kleine letters, cijfers en streepjes`);
}

for (const d of dozen) d.stand = await stand(d);


const CADEAU_ICOON = (px) => `<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="1"></rect><path d="M3 13h18M12 9v12"></path><path d="M12 9C10 5 6 5 6 7.5S9 9 12 9zM12 9c2-4 6-4 6-1.5S15 9 12 9z"></path></svg>`.replace(/SZ/g, px);
function cadeauData(d) {
  return `data-cadeau data-slug="${esc(d.slug)}" data-naam="${esc(d.naam)}" data-kop="${esc(d.kop)}" data-url="${esc(d.url)}" data-premium="${d.status === "premium" ? "1" : "0"}"`;
}
function cadeauBlok(d, voor = "", zwevend = false) {
  const regel = d.status === "premium" ? "Ken je iemand die hiermee geholpen is? Stuur het door." : "Ken je iemand die hiermee geholpen is? Stuur het door, het is gratis.";
  return `<div class="cadeau-blok"><div class="cadeau-rij">${voor}<button type="button" class="knop-cadeau wiebel" ${cadeauData(d)}>${CADEAU_ICOON(22)}Geef dit cadeau</button></div><p class="cadeau-regel">${regel}</p></div>${zwevend ? `<button type="button" class="knop-cadeau-zweef wiebel" aria-label="Geef dit cadeau" hidden ${cadeauData(d)}>${CADEAU_ICOON(30)}</button>` : ""}`;
}

function cadeau(d) {
  return `Dit cadeau wordt ${d.aanspreek === "u" ? "u" : "je"} aangeboden door de abonnees van Infofrankrijk.com`;
}

function doosHtml(d, modus, geenLinks = false) {
  const link = (tekst, cls) => modus === "kast" || geenLinks ? `<span${cls ? ` class="${cls}"` : ""}>${tekst}</span>` : `<a${cls ? ` class="${cls}"` : ""} href="${ABONNEMENT}" target="_blank" rel="noopener">${tekst}</a>`;
  const vanaf = d.stappenVanaf ?? 1;
  const stappen = d.stappen.map((s, i) => `<li><span>${i + vanaf}</span>${esc(s)}</li>`).join("");
  const inhoud = d.inhoud.map((b) => `<div><h3>${esc(b.kop)}</h3>${b.items ? lijst(b.items) : `<p>${esc(b.tekst)}</p>`}</div>`).join("");
  const bron = d.bron;
  const premium = d.status === "premium";
  return `<div class="doos${premium ? " premium" : ""}" data-modus="${modus}"${d.repo ? ` data-repo="${d.repo}"` : ""}${d.peil ? ` data-peil="${esc(d.peil)}"` : ""}><div class="doos-podium"><div class="doos-blok">
<section class="kant kant-voor" aria-label="Voorkant">
<div class="voor-tekst">
<div class="voor-rij"><span class="merk">Infofrankrijk</span><span class="bouwjaar">Bouwjaar ${d.bouwjaar}, model ${d.model}</span></div>
${logoVan(d) ? `<div class="naam-blok"><img class="logo-voor" src="${logoVan(d)}" alt=""><div class="naam-tekst">` : ""}<h2 class="naam${d.naam.length > 14 ? " lang" : ""}">${esc(d.naam)}</h2>
<p class="kop">${esc(d.kop)}</p>${logoVan(d) ? "</div></div>" : ""}
<p class="belofte">${esc(d.belofte)}</p>
<ul class="badges">${d.badges.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
</div>
<div class="voor-strook">
${premium ? `<div class="zegel ster"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="currentColor"/></svg><b>Voor</b><span>abonnees</span></div>` : `<div class="zegel"><b>Gratis</b><span>dankzij<br>abonnees</span></div>`}
<p class="strook-kop">${esc(d.stappenTitel || "Stappen")}</p>
<ol class="stappen">${stappen}</ol>${d.stappenNoot ? `<p class="strook-noot">${esc(d.stappenNoot)}</p>` : ""}
</div>
</section>
<section class="kant kant-achter" aria-label="Achterkant"><h2>Wat zit er in de doos</h2><div class="inhoud">${inhoud}</div></section>
<section class="kant kant-links" aria-label="${esc(bron.label)}"><h2>${esc(bron.titel)}</h2>${bron.tekst ? `<p>${esc(bron.tekst)}</p>` : ""}${bron.items ? lijst(bron.items) : ""}${d.peil ? `<p class="stand">Stand Peil: ${plek("peil", d.stand.peil)}</p>` : ""}</section>
<section class="kant kant-rechts" aria-label="${esc(d.bewaren.label)}"><h2>${esc(d.bewaren.titel)}</h2>${d.bewaren.teksten.map((t) => `<p>${esc(t)}</p>`).join("")}${premium || d.soort === "site" ? "" : `<div class="df"><p>${d.aanspreek === "u" ? "Als abonnee bewaart u uw uitkomst ook in" : "Als abonnee bewaar je je uitkomst ook in"} <strong>Mijn Dossier Frankrijk</strong>, op DossierFrankrijk.nl.</p>${link("Word abonnee", "df-knop")}</div>`}</section>
<section class="kant kant-boven" aria-label="Bovenkant">${logoVan(d) ? `<div class="logo-boven"><img src="${logoVan(d)}" alt=""></div>` : ""}<p class="boven-naam">${esc(d.naam)}</p><div class="boven-lijn"></div><p>${premium ? "Van Infofrankrijk, voor abonnees" : d.soort === "site" ? "Een site van Communities Abroad" : "Een tool van Infofrankrijk"}</p><p>${esc(premium ? `Inbegrepen bij je abonnement op Infofrankrijk.com${d.prijs ? ", " + d.prijs : ""}` : cadeau(d))}</p>${link("Word abonnee", "knop-abonnee")}</section>
<section class="kant kant-onder" aria-label="Typeplaatje"><p class="merk">Typeplaatje</p><div class="typeplaatje">${d.typeplaatje.map(([k, v]) => `<div><strong>${esc(k)}</strong> ${esc(v)}</div>`).join("")}${d.repo ? `<div><strong>Laatste wijziging</strong> ${plek("wijziging", d.stand.wijziging)}</div>` : ""}${d.peil ? `<div><strong>Stand Peil</strong> ${plek("peil", d.stand.peil)}</div>` : ""}</div>
<div class="regels">${d.regels.map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join("")}${premium ? `<p><strong>Inbegrepen:</strong> bij je abonnement op Infofrankrijk.com${d.prijs ? ", " + esc(d.prijs) : ""}. ${link("Word abonnee")}</p>` : `<p><strong>Gratis:</strong> ${esc(cadeau(d))}. ${link("Word abonnee")}</p>`}</div></section>
</div></div>${modus === "kast" ? `<div class="draai-hint vast"><svg class="icoon-360" viewBox="0 0 64 64" width="56" height="56" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M33 60C22 60 17 45 17 31S23 4 34 4c5 0 9 3 11 8"/><path d="M40 10l5 3 2-6"/><path d="M60 39c0 6-12 10-28 10S4 45 4 38c0-4 4-7 11-9"/><path d="M10 25l6 4-4 5"/><text x="33" y="37" text-anchor="middle" font-family="Poppins,system-ui,sans-serif" font-size="13" font-weight="700" fill="currentColor" stroke="#fff" stroke-width="4" paint-order="stroke">360°</text></svg></div>` : `<div class="draai-hint"><svg class="icoon-360" viewBox="0 0 64 64" width="56" height="56" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M33 60C22 60 17 45 17 31S23 4 34 4c5 0 9 3 11 8"/><path d="M40 10l5 3 2-6"/><path d="M60 39c0 6-12 10-28 10S4 45 4 38c0-4 4-7 11-9"/><path d="M10 25l6 4-4 5"/><text x="33" y="37" text-anchor="middle" font-family="Poppins,system-ui,sans-serif" font-size="13" font-weight="700" fill="currentColor" stroke="#fff" stroke-width="4" paint-order="stroke">360°</text></svg><span>Draai mij</span></div>`}</div>`;
}

function knoppenHtml(d, zonder = []) {
  const k = [["voor", "Voorkant"], ["achter", "Wat zit erin"], ["links", d.bron.label], ["rechts", d.bewaren.label], ["boven", "Bovenkant"], ["onder", "Typeplaatje"], ["schuin", "Schuin"]];
  return `<div class="doos-knoppen" role="group" aria-label="Kies een kant van de doos">${k.filter(([id]) => !zonder.includes(id)).map(([id, l]) => `<button type="button" data-kant="${id}" aria-pressed="false">${esc(l)}</button>`).join("")}</div>`;
}

function kopHtml({ titel, beschrijving, pad, index = true, extra = "", basis = BASIS, ogUrl = "", ogAlt = "" }) {
  const og = ogUrl ? `<meta property="og:image" content="${ogUrl}"><meta property="og:image:secure_url" content="${ogUrl}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(ogAlt || titel)}"><meta name="twitter:card" content="summary_large_image">` : pad && existsSync(`og/${pad.replace(/\//g, "")}.png`) ? `<meta property="og:image" content="${BASIS}/og/${pad.replace(/\//g, "")}.png"><meta property="og:image:secure_url" content="${BASIS}/og/${pad.replace(/\//g, "")}.png"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(titel)}"><meta name="twitter:card" content="summary_large_image">` : "";
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titel)}</title><meta name="description" content="${esc(beschrijving)}">
${index ? `<link rel="canonical" href="${basis}/${pad ? pad + "/" : ""}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(titel)}"><meta property="og:description" content="${esc(beschrijving)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Infofrankrijk"><meta property="og:locale" content="nl_NL"><meta property="og:url" content="${basis}/${pad ? pad + "/" : ""}">${og}
${FONTS}<link rel="icon" href="data:,"><link rel="stylesheet" href="/doos.css"><link rel="stylesheet" href="/site.css">${extra}</head>`;
}

function jsonLd(d) {
  return `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org", "@type": "WebApplication", name: d.naam, description: `${d.kop} ${d.belofte}`,
    url: d.url, applicationCategory: d.categorie || "Reference", operatingSystem: "Web", inLanguage: "nl", isAccessibleForFree: d.status !== "premium",
    ...(d.status === "premium" ? {} : { offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } }),
    publisher: { "@type": "Organization", name: "Communities Abroad", url: "https://www.communitiesabroad.com" },
    provider: { "@type": "Organization", name: "Infofrankrijk", url: "https://infofrankrijk.com" }
  }).replace(/</g, "\\u003c")}</script>`;
}

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
for (const f of ["doos.css", "doos.js", "site.css"]) copyFileSync(`src/${f}`, `dist/${f}`);
if (existsSync("logos")) { mkdirSync("dist/logos", { recursive: true }); for (const f of readdirSync("logos")) copyFileSync(`logos/${f}`, `dist/logos/${f}`); }
if (existsSync("fonts")) { mkdirSync("dist/fonts", { recursive: true }); for (const f of readdirSync("fonts")) copyFileSync(`fonts/${f}`, `dist/fonts/${f}`); }
if (existsSync("og")) { mkdirSync("dist/og", { recursive: true }); for (const f of readdirSync("og")) copyFileSync(`og/${f}`, `dist/og/${f}`); }

for (const d of dozen) {
  const titel = `${d.naam}: ${d.kop.replace(/\.$/, "")} | Infofrankrijk`;
  mkdirSync(`dist/${d.slug}`, { recursive: true });
  writeFileSync(`dist/${d.slug}/index.html`, `${kopHtml({ titel, beschrijving: d.belofte, pad: d.slug, index: !d.concept, extra: jsonLd(d) })}
<body${d.status === "premium" ? ' class="premium-pagina"' : ""}><header class="balk"><a href="https://infofrankrijk.com/">Infofrankrijk</a><a href="/">De cadeaukast</a></header>
<main class="pagina"><h1>${esc(d.naam)}</h1><p class="sub">${esc(d.kop)}</p>
<div class="doos-plek">${doosHtml(d, "pagina")}${knoppenHtml(d)}</div>
<div class="open">${cadeauBlok(d, `<a class="knop-open" href="${esc(d.url)}">Open ${esc(d.naam)}</a>`, true)}</div></main>
<script src="/doos.js" defer></script></body></html>`);
  mkdirSync(`dist/cadeau/${d.slug}`, { recursive: true });
  const cadeauKop = kopHtml({ titel: `Een cadeau voor je: ${d.naam}`, beschrijving: `${d.kop} Open de doos en ontdek wat erin zit.`, pad: d.slug, index: false })
    .replace(/href="\/(doos|site)\.css"/g, `href="${BASIS}/$1.css"`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${CADEAU_BASIS}/${d.slug}/">`);
  writeFileSync(`dist/cadeau/${d.slug}/index.html`, `${cadeauKop}
<body class="cadeau-pagina${d.status === "premium" ? " premium-pagina" : ""}" data-slug="${esc(d.slug)}"><header class="balk"><a href="https://infofrankrijk.com/">Infofrankrijk</a></header>
<main class="pagina"><p class="cadeau-ontvangen">${CADEAU_ICOON(22)}<span>Je hebt een cadeau gekregen</span></p><h1>${esc(d.naam)}</h1><p class="sub">${esc(d.kop)}</p>
<div class="doos-plek">${doosHtml(d, "pagina").replace(/src="\/logos\//g, `src="${BASIS}/logos/`)}${knoppenHtml(d)}</div>
<div class="open"><a class="knop-open" href="${esc(d.url)}">Open ${esc(d.naam)}</a></div>
<form class="cadeau-keus" novalidate><h2>Blijf op de hoogte, als je dat wilt</h2>
<label class="cv-veld">Je e-mailadres<input type="email" name="email" autocomplete="email" required></label>
<label class="cv-vink"><input type="checkbox" name="nieuwsbrief"> Stuur me de nieuwsbrief van Nederlanders.fr</label>
<label class="cv-vink"><input type="checkbox" name="nlfr"> Ik wil lid worden van Nederlanders.fr</label>
<label class="cv-vink"><input type="checkbox" name="abonnement"> Vertel me over het abonnement op Infofrankrijk</label>
<input type="text" name="website" tabindex="-1" autocomplete="off" class="cv-pot" aria-hidden="true">
<button type="submit" class="knop-open">Bewaar mijn keuze</button><p class="cv-melding" role="status" aria-live="polite"></p>
<p class="cv-klein">Je kiest zelf. Zonder keuze bewaren we niets.</p></form></main>
<script src="${BASIS}/doos.js" defer></script></body></html>`);
  mkdirSync(`dist/embed/${d.slug}`, { recursive: true });
  writeFileSync(`dist/embed/${d.slug}/index.html`, `${kopHtml({ titel: d.naam, beschrijving: d.belofte, pad: `embed/${d.slug}`, index: false })}
<body class="ingebed"><div class="doos-plek">${doosHtml(d, "embed")}${knoppenHtml(d)}</div><div class="embed-cadeau">${cadeauBlok(d)}</div><script src="/doos.js" defer></script></body></html>`);
}

writeFileSync("dist/index.html", `${kopHtml({ titel: "De cadeaukast van Infofrankrijk", beschrijving: "Gratis tools voor Nederlanders en Belgen in Frankrijk, aangeboden door de abonnees van Infofrankrijk.com.", pad: "" })}
<body class="kast-pagina"><header class="balk"><a href="https://infofrankrijk.com/">Infofrankrijk</a><a href="${ABONNEMENT}">Word abonnee</a></header>
<main><h1>De cadeaukast</h1><p class="sub">Gratis tools voor wie in Frankrijk woont of er een huis heeft. Aangeboden door de abonnees van Infofrankrijk.com.</p>
${kastHtml((d) => `<li data-slug="${d.slug}"><a href="/${d.slug}/">${doosHtml(d, "kast")}${d.nieuw ? '<span class="kast-nieuw">Nieuw</span>' : ""}<span class="kast-naam">${esc(d.naam)}</span></a><button type="button" class="kast-cadeau" ${cadeauData(d)}>Geef cadeau</button></li>`)}</main>
<script src="/doos.js" defer></script></body></html>`);

mkdirSync("dist/embed/kast", { recursive: true });
writeFileSync("dist/embed/kast/index.html", `${kopHtml({ titel: "De cadeaukast van Infofrankrijk", beschrijving: "Gratis tools voor Nederlanders en Belgen in Frankrijk, aangeboden door de abonnees van Infofrankrijk.com.", pad: "embed/kast", index: false }).replace("<title>", '<base target="_top"><title>')}
<body class="kast-pagina ingebed kast-ingebed"><main>${kastHtml((d) => `<li data-slug="${d.slug}"><a href="${esc(d.url)}" target="_top">${doosHtml(d, "kast")}${d.nieuw ? '<span class="kast-nieuw">Nieuw</span>' : ""}<span class="kast-naam">${esc(d.naam)}</span></a><button type="button" class="kast-cadeau" ${cadeauData(d)}>Geef cadeau</button></li>`)}</main>
<script src="/doos.js" defer></script></body></html>`);


/* ===== Kerstroute: Pour Noël (17-12-2026) =====
   /noel/ kiezen, /noel/gratis/ de rest, /noel/geef/<slug>/ doos en groet schrijven, /noel/<slug>/ ontvangen en uitpakken, /embed/noel/ aankondigingsblok.
   Niets wordt opgeslagen of verstuurd: groet en voornaam bestaan alleen in de browser van de schenker en reizen achter # in de link mee. */
const NOEL_TEKSTEN = JSON.parse(readFileSync("noel.json", "utf8"));
const NOEL_VOLGORDE = ["nederlanders-fr", "infofrankrijk", "nedergids"];
const NOEL_TOP = ["franse-moestuin", "kalender-frankrijk", "energieportaal", "gitekompas", "internetverbinding", "vastgoed-analyse"];
/* Alleen tools met een adres onder deze domeinen doen mee aan de kerstactie (besluit 17-12-2026). */
const NOEL_DOMEINEN = ["infofrankrijk.com", "nederlanders.fr", "nedergids.nl", "infopoche.fr"];
const noelMag = (d) => { const h = new URL(d.url).hostname; return NOEL_DOMEINEN.some((x) => h === x || h.endsWith("." + x)); };
const noelNieuw = NOEL_VOLGORDE.map((s) => { const d = dozen.find((x) => x.slug === s); if (!d) throw new Error(`kerstroute: doos ${s} ontbreekt`); return d; });
const noelKeuze = dozen.filter((d) => !d.concept && d.status !== "premium" && d.slug !== "financieel-kompas" && !noelNieuw.includes(d));
const noelGratis = noelKeuze.filter((d) => noelMag(d));
console.log("Kerstactie, buiten de selectie (adres):", noelKeuze.filter((d) => !noelMag(d)).map((d) => d.slug).join(", "));
for (const d of [...noelNieuw, ...noelGratis]) { const t = NOEL_TEKSTEN[d.slug]; if (!t || !t.voor || !t.groet) throw new Error(`kerstroute: noel.json mist voor/groet van ${d.slug}`); if (!noelMag(d)) throw new Error(`kerstroute: ${d.slug} heeft een adres buiten de toegestane domeinen`); }
const noelTop = NOEL_TOP.map((s) => noelGratis.find((d) => d.slug === s)).filter(Boolean);
const noelRest = noelGratis.filter((d) => !noelTop.includes(d));
const NOEL_OG = `${NOEL_BASIS}/og/noel.png`;
const noelKop = (o) => kopHtml({ basis: NOEL_BASIS, index: false, extra: '<link rel="stylesheet" href="/noel.css">', ...o });
const IC_PIJL = '<svg class="pijl" width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4l7 7-7 7"/></svg>';
const IC_KRUIS = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>';
const noelDoosImg = (d) => existsSync(`noel-img/${d.slug}.png`) ? `<img src="/noel/img/${d.slug}.png" alt="" width="480" height="320" loading="lazy">` : "";
const noelMerk = '<a class="merk" href="https://infofrankrijk.com/">Infofrankrijk</a>';
const NOEL_ABO_KNOP = "Meer weten over het abonnement?";
/* In de kerstactie loopt de weg naar het abonnement altijd via de uitlegpagina (ABONNEMENT), nooit rechtstreeks naar de betaling (besluit Anton 17-12-2026). */
const noelAanbod = `<p class="grijs">Gratis dankzij de abonnees.</p><a class="knop abo-knop" href="${ABONNEMENT}">${NOEL_ABO_KNOP}</a>`;
const noelAbonneeVlak = `<aside class="abovlak" aria-label="Abonnement"><h2>Dit cadeau is gratis dankzij onze abonnees</h2><p>Samen dragen we bij aan de instandhouding en het toekomstperspectief van ons netwerk.</p><a class="knop abo-knop" href="${ABONNEMENT}">${NOEL_ABO_KNOP}</a></aside>`;
const NOEL_KANTEN_UIT = ["onder", "schuin"]; /* Typeplaatje en Schuin alleen op de kerstpagina's verborgen */

mkdirSync("dist/noel/img", { recursive: true });
copyFileSync("src/noel.css", "dist/noel.css"); copyFileSync("src/noel.js", "dist/noel.js");
if (existsSync("noel-img")) for (const f of readdirSync("noel-img")) copyFileSync(`noel-img/${f}`, `dist/noel/img/${f}`);

const rijNieuw = (d) => `<li><a class="doosrij" href="/noel/geef/${d.slug}/">${noelDoosImg(d)}<span class="tekst"><span class="nieuw">Nieuw</span><b>${esc(d.naam)}</b><span class="grijs">${esc(NOEL_TEKSTEN[d.slug].voor)}</span></span>${IC_PIJL}<span class="bekijk">Bekijk de doos</span></a></li>`;
const rijTool = (d) => `<li><a class="doosrij klein" href="/noel/geef/${d.slug}/">${noelDoosImg(d)}<span class="tekst"><b>${esc(d.naam)}</b><span class="grijs">${esc(NOEL_TEKSTEN[d.slug].voor)}</span></span>${IC_PIJL}</a></li>`;

writeFileSync("dist/noel/index.html", `${noelKop({ titel: "Pour Noël! Geef elkaar een cadeau | Infofrankrijk", beschrijving: "Kies een doos, schrijf je groet en stuur hem zelf met WhatsApp of e-mail. Gratis.", pad: "noel", ogUrl: NOEL_OG, ogAlt: "Een ingepakt cadeau van Infofrankrijk" })}
<body class="noel noel-lijst"><header class="nkop">${noelMerk}</header>
<main class="nhoofd"><div class="ntop"><div><p class="noel-label">Pour Noël!</p><h1>Geef elkaar een cadeau</h1><p class="nu">Kies een doos, schrijf je groet en stuur hem zelf met WhatsApp of e-mail. Gratis.</p></div><img class="ntop-img" src="/noel/img/ingepakt.png" alt="" width="540" height="417"></div>
<ul class="ndrie">${noelNieuw.map(rijNieuw).join("")}</ul>
<h2 class="ntools-kop">Of geef een gratis tool</h2><ul class="ntools">${noelTop.map(rijTool).join("")}</ul>
<div class="nalle"><a class="knop" href="/noel/gratis/">Bekijk alle gratis tools</a></div>
<div class="nvoet">${noelAanbod}</div></main></body></html>`);

mkdirSync("dist/noel/gratis", { recursive: true });
writeFileSync("dist/noel/gratis/index.html", `${noelKop({ titel: "Gratis tools om te geven | Infofrankrijk", beschrijving: "Kies een gratis tool en stuur hem met je eigen groet.", pad: "noel/gratis", ogUrl: NOEL_OG, ogAlt: "Een ingepakt cadeau van Infofrankrijk" })}
<body class="noel noel-lijst"><header class="nkop">${noelMerk}<a class="sluit" href="/noel/">${IC_KRUIS}Sluiten</a></header>
<main class="nhoofd"><div class="ntop"><div><h1>Gratis tools om te geven</h1></div></div><ul class="ntools">${noelRest.map(rijTool).join("")}</ul>
<div class="nvoet">${noelAanbod}</div></main></body></html>`);

for (const d of [...noelNieuw, ...noelGratis]) {
  const t = NOEL_TEKSTEN[d.slug];
  const basisAttr = `data-basis="${esc(NOEL_BASIS)}" data-groet="${esc(t.groet)}"`;
  /* Schenker: eerst de doos (bestaand gedrag), dan Geef dit cadeau, dan de groet. */
  mkdirSync(`dist/noel/geef/${d.slug}`, { recursive: true });
  writeFileSync(`dist/noel/geef/${d.slug}/index.html`, `${noelKop({ titel: `${d.naam}: geef dit cadeau | Infofrankrijk`, beschrijving: d.belofte, pad: `noel/geef/${d.slug}`, ogUrl: NOEL_OG })}
<body class="noel noel-geef" data-slug="${esc(d.slug)}" data-naam="${esc(d.naam)}" ${basisAttr}><header class="nkop">${noelMerk}<a class="sluit" href="/noel/">${IC_KRUIS}Sluiten</a></header>
<main class="nsmal"><h1 class="nl">${esc(d.naam)}</h1><p class="grijs mid">Draai de doos met je vinger</p>
<div class="doos-plek">${doosHtml(d, "pagina", true)}${knoppenHtml(d, NOEL_KANTEN_UIT)}</div>
<div class="nstapel"><button type="button" class="knop goud" id="geef">${CADEAU_ICOON(24)}Geef dit cadeau</button><a class="knop" href="${esc(d.url)}">Ga naar ${esc(d.naam)}</a></div></main>
<dialog class="ngroet" aria-labelledby="gt"><div class="dkop"><h2 id="gt">Schrijf je groet</h2><button type="button" class="sluit" id="sluit">${IC_KRUIS}Sluiten</button></div>
<div class="din"><div class="pak"><img src="/noel/img/ingepakt.png" alt="" width="104" height="80"><div><b>${esc(d.naam)}</b><span class="grijs">Hij wordt ingepakt verstuurd</span></div></div>
<label for="groet">Je groet</label><textarea id="groet" rows="5" maxlength="300"></textarea>
<label for="naam">Je voornaam</label><input id="naam" type="text" maxlength="24" autocomplete="given-name">
<div class="nstapel"><a class="knop vol" id="wa" target="_blank" rel="noopener">Stuur met WhatsApp</a><a class="knop" id="mail">Stuur met e-mail</a><button type="button" class="knop" id="kopie">Kopieer groet en link</button></div>
<textarea id="vak" class="vak" rows="5" readonly hidden aria-label="Groet en link, om te kopiëren"></textarea>
<p class="grijs mid" id="melding" role="status" aria-live="polite">Je stuurt het zelf. Wij bewaren je groet en je naam niet.</p></div></dialog>
<script src="/doos.js" defer></script><script src="/noel.js" defer></script></body></html>`);
  /* Ontvanger: papier om de bestaande doos. Geen e-mailformulier op deze route. */
  mkdirSync(`dist/noel/${d.slug}`, { recursive: true });
  writeFileSync(`dist/noel/${d.slug}/index.html`, `${noelKop({ titel: "Een cadeau voor je", beschrijving: "Gratis. Je hoeft niets in te vullen.", pad: `noel/${d.slug}`, ogUrl: NOEL_OG, ogAlt: "Een ingepakt cadeau van Infofrankrijk" })}
<body class="noel noel-ontvang" data-slug="${esc(d.slug)}" ${basisAttr}><header class="nkop mid-kop">${noelMerk}</header>
<main class="nsmal mid">
<section id="papier"><h1 id="titel" tabindex="-1">Een cadeau voor je</h1><img class="papier-img" src="/noel/img/ingepakt.png" alt="Een ingepakt cadeau" width="540" height="417"><button type="button" class="knop vol groot" id="uit">Pak het uit</button><p class="grijs">Gratis. Je hoeft niets in te vullen.</p></section>
<section id="doos" hidden><p class="grijs" id="van">Een cadeau voor jou</p><h1 id="titel2" tabindex="-1">${esc(d.naam)}</h1>
<p class="groettekst" id="groettekst" hidden></p>
<div class="doos-plek">${doosHtml(d, "pagina", true)}${knoppenHtml(d, NOEL_KANTEN_UIT)}</div><p class="regel">${esc(t.voor)}.</p>
<a class="knop vol" href="${esc(d.url)}">Ga naar ${esc(d.naam)}</a>
${noelAbonneeVlak}
<div class="lijn"></div><h2>Geef een cadeau terug</h2><p class="terug">Of maak iemand anders blij.</p><a class="knop goud" href="/noel/">${CADEAU_ICOON(24)}Kies een cadeau</a></section></main>
<script src="/doos.js" defer></script><script src="/noel.js" defer></script></body></html>`);
}

/* Insluitbaar aankondigingsblok (schermen 1 en 2). Links openen in het hoofdvenster van de afnemer. */
mkdirSync("dist/embed/noel", { recursive: true });
writeFileSync("dist/embed/noel/index.html", `${noelKop({ titel: "Pour Noël! Geef elkaar een cadeau", beschrijving: "Nieuw in de cadeaukast: Nederlanders.fr, Infofrankrijk en Nedergids. Gratis, met je eigen groet.", pad: "embed/noel" }).replace("<title>", '<base target="_top"><title>')}
<body class="noel ingebed noel-embed"><div class="aank"><div class="boven"><div><p class="noel-label">Pour Noël!</p><h2>Geef elkaar een cadeau</h2></div><img src="/noel/img/ingepakt.png" alt="" width="140" height="108"></div>
<p class="u">Nieuw in de cadeaukast: Nederlanders.fr, Infofrankrijk en Nedergids. Gratis, met je eigen groet.</p><a class="knop vol" href="${NOEL_BASIS}/noel/">Kies een cadeau</a></div><script src="/doos.js" defer></script></body></html>`);

// Lijst voor de Cockpit (knop in/uit de kast): alleen niet-concept dozen.
writeFileSync("dist/dozen.json", JSON.stringify({ dozen: dozen.filter((d) => !d.concept).map((d) => ({ slug: d.slug, naam: d.naam, status: d.status, categorie: d.categorie || "", ...(d.nieuw ? { nieuw: true } : {}), url: d.url, pagina: `${BASIS}/${d.slug}/` })) }, null, 1) + "\n");

const vandaag = new Date().toISOString().slice(0, 10);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["", ...dozen.filter((d) => !d.concept).map((d) => d.slug + "/")].map((p) => `<url><loc>${BASIS}/${p}</loc><lastmod>${vandaag}</lastmod></url>`).join("")}</urlset>\n`);
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /embed/\nSitemap: ${BASIS}/sitemap.xml\n`);
writeFileSync("dist/llms.txt", `# De cadeaukast van Infofrankrijk\n\n> Gratis Nederlandstalige tools voor wie in Frankrijk woont of er een huis heeft, uitgegeven door Communities Abroad en aangeboden door de abonnees van Infofrankrijk.com.\n\n## Tools\n\n${dozen.filter((d) => !d.concept).map((d) => `- [${d.naam}](${BASIS}/${d.slug}/): ${d.kop} ${d.belofte} Gegevens: ${d.bron.titel.toLowerCase()}. Tool: ${d.url}`).join("\n")}\n`);
console.log(`Gebouwd: ${dozen.length} dozen naar dist/`);
