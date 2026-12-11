# CLAUDE.md

## eerst kijken of een andere sessie bezig is

Vóór elk werk in deze repo (bouwen, keuren, pushen), ook als de vraag alleen "status" is:

1. `git fetch --depth 5 origin '+refs/heads/*:refs/remotes/origin/*'`, dan `git for-each-ref --sort=-committerdate refs/remotes/origin --format='%(committerdate:iso) %(refname:short)' | head` en `git log origin/main --since=24.hours --format='%h %ci %s %(trailers:key=Claude-Session,valueonly)'`.
2. Staan er in de afgelopen 24 uur commits van een andere sessie (een andere Claude-Session-link dan de jouwe), op main of op een tak, doe dan niets en meld Anton eerst welke sessie het werk leidt, met de link. Oude takken zonder recente commits, merge-commits van Anton en geautomatiseerde commits (cron, bots, dependabot) tellen niet mee.
3. Een vraag of "status" is geen opdracht om te bouwen.

Aanleiding: op 9-12-2026 bouwden twee chats tegelijk aan recht-infofrankrijk en maakten elkaars werk kapot. Deze regel geldt voor elke sessie, in of buiten een claude.ai-project.


Repo: tooldozen

## Wat dit is
De tooldozen van Infofrankrijk: elke gratis tool krijgt een draaibare doos met zes kanten, plus de cadeaukast met alle dozen naast elkaar. Statisch, zonder framework en zonder afhankelijkheden. Uitgever: Communities Abroad.

## Opbouw
- dozen/<slug>.json: de inhoud van één doos. Eén bestand per tool, de enige plek waar die tekst staat.
- src/doos.css, src/doos.js: de doos zelf (draaien, kantelen, schalen). De inhoud staat als gewone HTML in de pagina; het script voegt alleen beweging toe.
- src/site.css: toolpagina's en cadeaukast.
- build.mjs: bouwt dist/ (node build.mjs). Controleert de verplichte velden.
- scripts/check.py: controleert na een build of er tekst buiten een kant valt (wacht op lettertypen en logo's, en meet ook afgekapte inhoud). Verplicht na elke wijziging aan een doos; zakt de controle, dan tekst inkorten (niet kleiner zetten). De badges op de voorkant staan op één rij: wat niet past, valt weg (besluit 08-12-2026, de onderkant viel bij veel dozen over de rand).
- scripts/og.py: maakt de deelplaatjes og/<slug>.png (1200x630) na een build. Plaatjes worden meegecommit.
- api/stand.js: actuele datum van de laatste wijziging en de Peil-stand, rechtstreeks uit de repo van de tool (veld repo, en peil voor het bestand met PEIL_STAND). doos.js ververst die datums in de pagina; de build vult ze alvast in. Geen sleutel nodig.
- vercel.json: build en frame-ancestors voor /embed/.

## Wat er gebouwd wordt
- /<slug>/: toolpagina met doos, knoppen per kant, knop naar de tool, metadata, JSON-LD (WebApplication), deelplaatje. Voor Google en voor delen op het forum, Facebook en LinkedIn.
- Op de toolpagina en in de embed draait de doos bij binnenkomst langzaam (12 graden per seconde) en stopt bij de eerste aanraking of knop; uit bij prefers-reduced-motion. Reden: een testgebruiker zag niet dat de doos zelf te draaien is.
- /embed/<slug>/: alleen de doos, voor een iframe boven de tool op Infofrankrijk en in Infopoche. Meldt zijn hoogte met postMessage {bron:"tooldozen",type:"hoogte",hoogte}. Niet geïndexeerd.
- /embed/kast/: de hele cadeaukast als iframe, zonder kop en voet, noindex, niet in sitemap of llms.txt. Meldt zijn hoogte met postMessage {bron:"tooldozen",type:"hoogte",hoogte} bij laden en bij elke verandering (ResizeObserver). Alle links openen in het hoofdvenster (target="_top"). Toegestane afnemers (frame-ancestors in vercel.json, voor alle /embed/): infofrankrijk.com (ook www en subdomeinen), savoirfrance.fr (ook www), savoirfrance.vercel.app, infopoche.fr, nederlanders.fr en ning.com. Afnemers gebruiken /embed/kast/; / meldt zijn hoogte niet.
- /: de cadeaukast in afdelingen, als in een boekwinkel (besluit Anton 08-12-2026): per afdeling een houten kast met een bord met naam en aantal dozen. De afdelingen en welke categorieën erin horen staan op één plek, afdelingen.json; een doos waarvan het veld categorie in geen afdeling staat, laat de build falen. Volgorde binnen een afdeling: premium vooraan. Dozen per plank: 2 op mobiel, 4 vanaf 900 px, vanaf 1200 px twee kasten naast elkaar met 2 per plank, in /embed/kast/ vanaf 1800 px 3 per plank. Verbergt de Cockpit dozen, dan past doos.js de telling op het bord aan en verdwijnt een lege afdeling.
- Geef dit cadeau (besluit Anton 07-12-2026, "Geef iemand dit waardevolle cadeau", de belangrijkste knop): gouden knop (#d4af37, tekst #3a1c00, cadeau-icoon, af en toe een wiebel, uit bij prefers-reduced-motion) naast "Open <naam>" op /<slug>/, met de regel "Ken je iemand die hiermee geholpen is? Stuur het door, het is gratis." en een zwevende ronde knop (64 px) die verschijnt zodra de gewone knop uit beeld is (IntersectionObserver). In /embed/<slug>/ dezelfde knop onder de doos, zonder zwevende knop. In de kast (/ en /embed/kast/) een label-knop "Geef cadeau" onder de naam, een eigen <button> naast de <a> van de doos. Klik: link is het doosveld url met ?cadeau=1 (of &cadeau=1); met navigator.share direct het deelmenu, anders (of bij een fout, zoals in een iframe) een <dialog> met bewerkbaar bericht en WhatsApp, E-mail, Facebook en Kopieer de link (links met target="_blank"). Premium: bericht en regel zonder "gratis". De code staat in doos.js (cadeauStart) en build.mjs (cadeauBlok), de stijl in site.css.
- Grote doos in /embed/kast/ (besluit opdrachtgever 07-12-2026: de bezoeker blijft op de site van de afnemer en ziet eerst de doos): een klik op een doos (of Enter/Spatie) opent een niet-modaal paneel (div.groot-paneel, position absolute binnen de iframe, boven aan de plek van de doos; een modaal venster valt in een iframe buiten beeld). Inhoud wordt lazy opgehaald uit /embed/<slug>/ (fetch, .doos-plek), dus geen extra gewicht op de kastpagina, en draaibaar gemaakt met maakDraaibaar (langzame draaiing bij openen, knoppen per kant). Eronder "Open <naam>" (url, target _top) en "Geef dit cadeau" (zelfde geefCadeau, link url?cadeau=1). Sluiten rechtsboven (44 px), Esc sluit (is het cadeauvenster open, dan sluit Esc eerst dat), focus terug naar de doos. Hoogte: max(inhoud, onderkant paneel + 24) via dezelfde postMessage. Mislukt het ophalen, dan blijft de knop Open staan. De <a> blijft een gewone link naar de tool (zonder script werkt die). Op / (tooldozen.vercel.app) linkt een doos nog naar /<slug>/.
- sitemap.xml, robots.txt, llms.txt (voor zoeken met AI).
- dist/dozen.json: lijst van niet-concept dozen (slug, naam, status, url, pagina), voor de Cockpit (tab Tooldozen, knop In de kast / Uit de kast).
- Verborgen dozen (besluit Anton 07-12-2026): elke kast-<li> heeft data-slug. Op / en /embed/kast/ haalt doos.js (verbergVerborgen, timeout 4 s) {verborgen:[slug,...]} op uit https://antonnoe-antons-cockpit-private.vercel.app/api/tooldozen/zichtbaar en zet die <li>'s op display:none; daarna meldt hij de hoogte opnieuw. Faalt het ophalen, dan blijft alles zichtbaar. De doospagina /<slug>/ en /embed/<slug>/ blijven bestaan, ook voor een verborgen doos; sitemap en llms.txt blijven ongewijzigd.

- Geef dit cadeau stuurt de doos, niet de tool (besluit Anton 08-12-2026, "het is juist die verpakking die het leuk maakt"). Link: https://savoirfrance.fr/cadeau/<slug>/ (savoirfrance zet die door naar /cadeau/<slug>/ hier; assets daar absoluut naar BASIS). Daar: "Je hebt een cadeau gekregen (van <naam>)", de doos, Open <naam>, en een keuze van de ontvanger zelf (nieuwsbrief, lid Nederlanders.fr, abonnement; standaard uit) naar POST Cockpit /api/cadeau/aanmelding. Het venster heeft: e-mail (formulier, POST Cockpit /api/cadeau, Cockpit bewaart gever, ontvanger en keuzes van de gever en verstuurt één cadeaumail zonder reclame), WhatsApp, Facebook, LinkedIn, Signal en meer (navigator.share; in een iframe mag dat meestal niet, dan een link naar /<slug>/?geef=1 in een nieuw tabblad, die het venster daar meteen opent), Kopieer de link, Kopieer de doos als plaatje met link (voor forums zoals Nederlanders.fr, waar een iframe niet mag: opgemaakte inhoud met het deelplaatje og/<slug>.png en de link, kopiëren via een geselecteerd contenteditable-blok) en Kopieer de embedcode. Deelpagina's hebben og:image met breedte, hoogte en alt, og:site_name, og:locale en twitter:card (08-12-2026, voor Facebook en LinkedIn). /embed/<slug>/ mag overal worden ingesloten (frame-ancestors *), /embed/kast/ alleen bij de afnemers. Het adres van een ontvanger dient alleen voor de bezorging; benaderen alleen na een eigen keuze (AVG).

## Vaste indeling van de zes kanten
Voor: naam, kop, belofte, badges, Gratis-zegel, stappen. Achter: wat zit er in de doos. Links: waar de gegevens vandaan komen (Peil als de tool Peil gebruikt, anders de officiële bronnen). Rechts: hoe de gebruiker zijn werk bewaart, plus op elke doos het blok "Als abonnee bewaar je je uitkomst ook in Mijn Dossier Frankrijk, op DossierFrankrijk.nl" met Word abonnee (besluit Anton 06-12-2026; build zet dit er zelf op). Op elke doos het 360°-icoon (build zet dit er zelf op). Boven: "Dit cadeau wordt u/je aangeboden door de abonnees van Infofrankrijk.com" en Word abonnee. Onder: typeplaatje met bouwjaar en model.

## Regels
- HARD (besluit Anton 07-12-2026): service in a box. Een klik op een doos, waar de doos ook staat (kast, embed, Infofrankrijk, SavoirFrance), opent altijd eerst de doos zelf. Pas vanuit de doos gaat de bezoeker met Open naar de tool. Wie wil veranderen wat een klik doet of wat de bezoeker ziet, legt dat eerst voor aan Anton en bouwt pas na zijn akkoord, ook als het een bijwerking van een andere opdracht is.
- Datums en de Peil-stand staan nooit met de hand in een doos: ze komen live uit de repo van de tool, anders verouderen ze bij elke update.
- Alleen wat de tool echt kan. Elke tekst in een doos is nagelopen tegen de repo van de tool (CLAUDE.md, README, code) en de live pagina. Een koppeling (zoals Bewaar in DossierFrankrijk) komt pas op de doos als ze werkt; geen "binnenkort".
- Altijd je, nooit u (besluit Anton 06-12-2026, geldt voor alles). Veld aanspreek is dus altijd je.
- Bedragen, percentages en datums uit Peil alleen zoals de tool ze uit Peil haalt; geen losse getallen.
- Huisstijl: Poppins en Mulish, bordeaux #800000, goud #d4af37. Kopjes met kleine letters, komma's in plaats van lange streepjes.
- Premiumdozen (status premium, voor abonnees): zwart-bordeaux met bladgoud en glans, gouden sterzegel "Voor abonnees", bovenkant "Inbegrepen bij je abonnement", geen Mijn Dossier-blok. Een doos met concept: true is een mock-up: wel een eigen pagina, maar noindex en niet in de cadeaukast, sitemap of llms.txt, tot Anton akkoord geeft. Premiumdozen staan vooraan in de kast.
- Veld repo is optioneel (privé-repo's): zonder repo geen datum van laatste wijziging.
