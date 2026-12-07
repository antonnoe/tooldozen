/* Tooldozen: draaien, kantelen en schalen. De inhoud staat al als gewone HTML in de pagina (goed voor zoekmachines); dit script voegt alleen beweging toe. */
(function () {
  "use strict";
  var KANTEN = { voor: [0, 0], achter: [0, 180], links: [0, 90], rechts: [0, -90], boven: [-90, 0], onder: [90, 0], schuin: [-16, -32] };
  var ingebed = false;
  try { ingebed = window.self !== window.top; } catch (e) { ingebed = true; }

  function schaal(doos, max) {
    var ouder = doos.parentElement;
    var breed = ouder ? ouder.clientWidth : 760;
    var s = Math.min(max || 1, breed / 760);
    doos.style.setProperty("--s", String(s));
  }

  var paneel = null, paneelStop = null, paneelVan = null;
  function hoogteMelden() {
    if (!ingebed) return;
    var h = Math.ceil(document.body.getBoundingClientRect().height);
    /* Staat het cadeauvenster open, dan moet de frame minstens tot onder het venster reiken. */
    if (venster && venster.open) h = Math.max(h, Math.ceil(venster.getBoundingClientRect().bottom + window.pageYOffset + 24));
    /* Zelfde voor het grote doosvenster in de inbedkast. */
    if (paneel) h = Math.max(h, Math.ceil(paneel.getBoundingClientRect().bottom + window.pageYOffset + 24));
    try { parent.postMessage({ bron: "tooldozen", type: "hoogte", hoogte: h }, "*"); } catch (e) {}
  }

  function maakDraaibaar(doos) {
    var blok = doos.querySelector(".doos-blok");
    var podium = doos.querySelector(".doos-podium");
    var hint = doos.querySelector(".draai-hint");
    var knoppen = doos.parentElement.querySelectorAll(".doos-knoppen button");
    var ax = -16, ay = -32, sleep = null;

    function zet() { blok.style.transform = "rotateX(" + ax + "deg) rotateY(" + ay + "deg)"; }
    /* Langzaam draaien bij binnenkomst, zodat zichtbaar is dat de doos draait. Stopt bij de eerste aanraking. */
    var auto = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var vorige = null;
    function draai(t) {
      if (!auto) return;
      if (vorige !== null) { ay -= Math.min(t - vorige, 100) * 0.012; zet(); }
      vorige = t;
      requestAnimationFrame(draai);
    }
    function stopAuto() { if (!auto) return; auto = false; blok.classList.remove("sleept"); }
    if (auto) { blok.classList.add("sleept"); requestAnimationFrame(draai); }
    var stopFn = function () { auto = false; };
    function hintWeg() { if (hint) hint.classList.add("weg"); }
    function markeer(id) {
      knoppen.forEach(function (k) { k.setAttribute("aria-pressed", k.dataset.kant === id ? "true" : "false"); });
    }

    knoppen.forEach(function (k) {
      k.addEventListener("click", function () {
        stopAuto();
        var doel = KANTEN[k.dataset.kant];
        var verschil = ((doel[1] - ay) % 360 + 540) % 360 - 180;
        ax = doel[0]; ay = ay + verschil; zet(); markeer(k.dataset.kant); hintWeg();
      });
    });

    podium.addEventListener("pointerdown", function (e) {
      stopAuto();
      if (e.target.closest("a")) return;
      sleep = { x: e.clientX, y: e.clientY, ax: ax, ay: ay };
      blok.classList.add("sleept");
      try { podium.setPointerCapture(e.pointerId); } catch (err) {}
      hintWeg();
    });
    podium.addEventListener("pointermove", function (e) {
      if (!sleep) return;
      ax = Math.max(-90, Math.min(90, sleep.ax - (e.clientY - sleep.y) * 0.4));
      ay = sleep.ay + (e.clientX - sleep.x) * 0.4;
      zet(); markeer("");
    });
    function los() { if (!sleep) return; sleep = null; blok.classList.remove("sleept"); }
    podium.addEventListener("pointerup", los);
    podium.addEventListener("pointercancel", los);
    return stopFn;
  }

  var MAANDEN = ["januari","februari","maart","april","mei","juni","juli","augustus","september","oktober","november","december"];
  function datumNL(iso) { var p = iso.split("-"); return Number(p[2]) + " " + MAANDEN[Number(p[1]) - 1] + " " + p[0]; }
  /* Actuele datums uit de repo van de tool; lukt het niet, dan blijft de waarde van de laatste build staan. */
  function ververs(doos) {
    var repo = doos.dataset.repo; if (!repo || !window.fetch) return;
    var url = "/api/stand?repo=" + encodeURIComponent(repo) + (doos.dataset.peil ? "&peil=" + encodeURIComponent(doos.dataset.peil) : "");
    fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      ["wijziging", "peil"].forEach(function (k) {
        if (!d[k] || !/^\d{4}-\d{2}-\d{2}$/.test(d[k])) return;
        doos.querySelectorAll('[data-stand="' + k + '"]').forEach(function (el) { el.textContent = datumNL(d[k]); });
      });
    }).catch(function () {});
  }

  /* Verborgen dozen: de Cockpit bepaalt welke dozen uit de kast staan. Alleen op / en /embed/kast/. Faalt het ophalen (of na 4 s), dan blijft alles zichtbaar. */
  function verbergVerborgen() {
    var kast = document.querySelector("ul.kast"); if (!kast || !window.fetch) return;
    var stop = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (stop) stop.abort(); }, 4000);
    fetch("https://antonnoe-antons-cockpit-private.vercel.app/api/tooldozen/zichtbaar", stop ? { signal: stop.signal } : {})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        clearTimeout(timer);
        if (!d || !Array.isArray(d.verborgen)) return;
        d.verborgen.forEach(function (slug) {
          if (typeof slug !== "string") return;
          kast.querySelectorAll("li[data-slug]").forEach(function (li) { if (li.dataset.slug === slug) li.style.display = "none"; });
        });
        hoogteMelden();
      }).catch(function () { clearTimeout(timer); });
  }


  /* Geef dit cadeau: tool doorsturen. Op een telefoon het deelmenu, anders een eenvoudig venster met bewerkbaar bericht. */
  var venster = null;
  function cadeauLink(url) { return url + (url.indexOf("?") === -1 ? "?" : "&") + "cadeau=1"; }
  function cadeauBericht(k) {
    var link = cadeauLink(k.dataset.url);
    var gratis = k.dataset.premium === "1" ? "een tool" : "een gratis tool";
    return "Ik dacht aan je. Dit is " + gratis + " van Infofrankrijk: " + k.dataset.naam + ", " + k.dataset.kop.replace(/\.$/, "") + ". " + link;
  }
  function kopieer(tekst, tekstvak) {
    var oud = function () { return new Promise(function (ok, fout) {
      var t = tekstvak || document.createElement("textarea");
      if (!tekstvak) { t.value = tekst; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); }
      t.focus(); t.select();
      var gelukt = false;
      try { gelukt = document.execCommand("copy"); } catch (e) {}
      if (!tekstvak) document.body.removeChild(t);
      gelukt ? ok() : fout(new Error("kopieren mislukt"));
    }); };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) return navigator.clipboard.writeText(tekst).catch(oud);
    return oud();
  }
  function maakVenster() {
    var v = document.createElement("dialog");
    v.className = "cadeau-venster";
    v.setAttribute("aria-labelledby", "cadeau-titel");
    v.innerHTML = '<button type="button" class="cadeau-sluit">Sluiten</button><h2 id="cadeau-titel"></h2><label for="cadeau-tekst">Je bericht (pas het gerust aan)</label><textarea id="cadeau-tekst" rows="5"></textarea>' +
      '<div class="cadeau-keuzes"><a class="c-wa" target="_blank" rel="noopener">WhatsApp</a><a class="c-mail" target="_blank" rel="noopener">E-mail</a><a class="c-fb" target="_blank" rel="noopener">Facebook</a><button type="button" class="c-kopie">Kopieer de link</button></div>' +
      '<p class="cadeau-melding" role="status" aria-live="polite"></p>';
    document.body.appendChild(v);
    v.querySelector(".cadeau-sluit").addEventListener("click", function () { v.close(); });
    v.addEventListener("click", function (e) { if (e.target === v) v.close(); });
    v.addEventListener("close", hoogteMelden);
    v.addEventListener("keydown", function (e) { if (e.key === "Escape") v.close(); });
    return v;
  }
  function openVenster(k) {
    if (!venster) venster = maakVenster();
    var v = venster, tekst = v.querySelector("textarea"), link = cadeauLink(k.dataset.url), melding = v.querySelector(".cadeau-melding");
    v.querySelector("h2").textContent = "Geef " + k.dataset.naam + " cadeau";
    tekst.value = cadeauBericht(k); melding.textContent = "";
    function zetLinks() {
      var t = encodeURIComponent(tekst.value);
      v.querySelector(".c-wa").href = "https://wa.me/?text=" + t;
      v.querySelector(".c-mail").href = "mailto:?subject=" + encodeURIComponent("Een gratis tool van Infofrankrijk: " + k.dataset.naam) + "&body=" + t;
      v.querySelector(".c-fb").href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link);
    }
    zetLinks(); tekst.oninput = zetLinks; tekst.onmouseup = hoogteMelden;
    v.querySelector(".c-kopie").onclick = function () {
      kopieer(link).then(function () { melding.textContent = "Gekopieerd"; }, function () { melding.textContent = "Kopiëren lukte niet, selecteer de link in het bericht."; });
    };
    /* In een iframe valt een gecentreerd venster buiten beeld: direct onder de knop tonen, niet-modaal, en de hoogte melden. */
    v.style.top = ""; v.style.margin = ""; v.classList.toggle("in-frame", ingebed);
    if (ingebed) {
      v.style.top = Math.round(k.getBoundingClientRect().bottom + window.pageYOffset + 8) + "px";
      v.show();
      hoogteMelden();
      tekst.focus({ preventScroll: true });
      v.scrollIntoView({ block: "nearest" });
      setTimeout(hoogteMelden, 60);
    } else {
      if (typeof v.showModal === "function") v.showModal(); else v.setAttribute("open", "");
      tekst.focus();
    }
  }
  function geefCadeau(k) {
    if (navigator.share) {
      var link = cadeauLink(k.dataset.url);
      navigator.share({ title: k.dataset.naam + ", van Infofrankrijk", text: cadeauBericht(k).replace(" " + link, ""), url: link })
        .catch(function (e) { if (!e || e.name !== "AbortError") openVenster(k); });
    } else openVenster(k);
  }
  function cadeauStart() {
    document.querySelectorAll("[data-cadeau]").forEach(function (k) { k.addEventListener("click", function () { geefCadeau(k); }); });
    var zweef = document.querySelector(".knop-cadeau-zweef"), gewone = document.querySelector(".cadeau-rij .knop-cadeau");
    if (zweef && gewone && window.IntersectionObserver) {
      new IntersectionObserver(function (items) { zweef.hidden = items[0].isIntersecting; }).observe(gewone);
    }
  }

  /* Inbedkast: een klik op een doos opent een groot, niet-modaal paneel binnen de iframe (een gecentreerd modaal venster valt in een iframe buiten beeld). De grote doos wordt pas bij het openen opgehaald uit /embed/<slug>/, zodat de kastpagina licht blijft. */
  function sluitVenster() { if (venster && venster.open) venster.close(); }
  function sluitPaneel() {
    sluitVenster();
    if (!paneel) return;
    if (paneelStop) paneelStop();
    var van = paneelVan;
    paneel.remove(); paneel = null; paneelStop = null; paneelVan = null;
    hoogteMelden();
    if (van) van.focus({ preventScroll: true });
  }
  function openPaneel(li) {
    var a = li.querySelector("a"), cadeauKnop = li.querySelector("[data-cadeau]");
    if (!a) return;
    sluitVenster();
    sluitPaneel();
    var slug = li.dataset.slug, naam = cadeauKnop ? cadeauKnop.dataset.naam : slug, url = a.getAttribute("href");
    var p = document.createElement("div");
    p.className = "groot-paneel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", naam);
    p.innerHTML = '<button type="button" class="groot-sluit" aria-label="Sluiten">Sluiten</button><div class="groot-inhoud" aria-live="polite"><p class="groot-laden">Even laden...</p></div>' +
      '<div class="groot-acties"><a class="knop-open" target="_top"></a></div>';
    var open = p.querySelector(".knop-open"); open.href = url; open.textContent = "Open " + naam;
    if (cadeauKnop) {
      var g = document.createElement("button"); g.type = "button"; g.className = "knop-cadeau";
      ["naam", "kop", "url", "premium"].forEach(function (k) { g.dataset[k] = cadeauKnop.dataset[k]; });
      g.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="1"></rect><path d="M3 13h18M12 9v12"></path><path d="M12 9C10 5 6 5 6 7.5S9 9 12 9zM12 9c2-4 6-4 6-1.5S15 9 12 9z"></path></svg>Geef dit cadeau';
      g.addEventListener("click", function () { geefCadeau(g); });
      p.querySelector(".groot-acties").appendChild(g);
    }
    p.querySelector(".groot-sluit").addEventListener("click", sluitPaneel);
    p.style.top = Math.max(0, Math.round(li.getBoundingClientRect().top + window.pageYOffset - 8)) + "px";
    document.body.appendChild(p);
    paneel = p; paneelVan = a;
    if (window.ResizeObserver) new ResizeObserver(hoogteMelden).observe(p);
    hoogteMelden();
    p.querySelector(".groot-sluit").focus({ preventScroll: true });
    p.scrollIntoView({ block: "nearest" });
    function toon(doosPlek) {
      if (paneel !== p) return;
      var binnen = p.querySelector(".groot-inhoud");
      binnen.innerHTML = ""; binnen.appendChild(doosPlek);
      var d = doosPlek.querySelector(".doos");
      schaal(d, 1.6); ververs(d);
      var stop = maakDraaibaar(d);
      paneelStop = stop;
      hoogteMelden(); p.scrollIntoView({ block: "nearest" }); setTimeout(hoogteMelden, 80);
    }
    function mislukt() {
      if (paneel !== p) return;
      p.querySelector(".groot-inhoud").innerHTML = '<p class="groot-laden">De doos laadde niet. Gebruik de knop hieronder om de tool te openen.</p>';
      hoogteMelden();
    }
    if (!window.fetch || !window.DOMParser) return mislukt();
    fetch("/embed/" + encodeURIComponent(slug) + "/").then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (t) {
      var plek = new DOMParser().parseFromString(t, "text/html").querySelector(".doos-plek");
      if (!plek) return mislukt();
      toon(document.importNode(plek, true));
    }).catch(mislukt);
  }
  function paneelStart() {
    var kast = document.querySelector(".kast-ingebed ul.kast"); if (!kast) return;
    kast.addEventListener("click", function (e) {
      var a = e.target.closest("li > a"); if (!a) return;
      e.preventDefault(); openPaneel(a.parentElement);
    });
    kast.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.key !== "Spacebar") return;
      var a = e.target.closest && e.target.closest("li > a"); if (!a || e.target !== a) return;
      e.preventDefault(); openPaneel(a.parentElement);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !paneel || (venster && venster.open)) return;
      sluitPaneel();
    }, true);
  }

  function start() {
    verbergVerborgen();
    cadeauStart();
    paneelStart();
    var dozen = document.querySelectorAll(".doos");
    dozen.forEach(function (d) {
      schaal(d); ververs(d);
      if (d.dataset.modus !== "kast") maakDraaibaar(d);
    });
    window.addEventListener("resize", function () { dozen.forEach(schaal); hoogteMelden(); });
    hoogteMelden();
    if (ingebed && window.ResizeObserver) new ResizeObserver(hoogteMelden).observe(document.body);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
