/* Tooldozen: draaien, kantelen en schalen. De inhoud staat al als gewone HTML in de pagina (goed voor zoekmachines); dit script voegt alleen beweging toe. */
(function () {
  "use strict";
  var KANTEN = { voor: [0, 0], achter: [0, 180], links: [0, 90], rechts: [0, -90], boven: [-90, 0], onder: [90, 0], schuin: [-16, -32] };
  var ingebed = false;
  try { ingebed = window.self !== window.top; } catch (e) { ingebed = true; }

  function schaal(doos) {
    var ouder = doos.parentElement;
    var breed = ouder ? ouder.clientWidth : 760;
    var s = Math.min(1, breed / 760);
    doos.style.setProperty("--s", String(s));
  }

  function hoogteMelden() {
    if (!ingebed) return;
    var h = Math.ceil(document.body.getBoundingClientRect().height);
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

  function start() {
    verbergVerborgen();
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
