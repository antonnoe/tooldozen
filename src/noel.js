/* Kerstroute Pour Noël. Geen opslag, geen netwerkverkeer: groet en voornaam blijven in de browser van de schenker.
   De voornaam reist alleen achter # in de link en wordt altijd als platte tekst getoond (textContent), met een maximale lengte. */
(function () {
  "use strict";
  var MAX = 24;
  function schoon(t) {
    return Array.from(String(t || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim()).slice(0, MAX).join("").trim();
  }
  var body = document.body;

  function geef() {
    var knop = document.getElementById("geef"), v = document.querySelector("dialog.ngroet");
    if (!knop || !v) return;
    var groet = document.getElementById("groet"), naam = document.getElementById("naam"), wa = document.getElementById("wa"), mail = document.getElementById("mail"), kopie = document.getElementById("kopie"), melding = document.getElementById("melding");
    var basis = (body.dataset.basis || "").replace(/\/$/, ""), slug = body.dataset.slug;
    var standaard = melding.textContent;
    groet.value = body.dataset.groet || "";
    function link() { var n = schoon(naam.value); return basis + "/noel/" + slug + "/" + (n ? "#" + encodeURIComponent(n) : ""); }
    function tekst() {
      var n = schoon(naam.value);
      return groet.value.trim() + (n ? "\n" + n : "") + "\n\nPak het uit:\n" + link();
    }
    function bijwerken() {
      wa.href = "https://wa.me/?text=" + encodeURIComponent(tekst());
      mail.href = "mailto:?subject=" + encodeURIComponent("Een cadeau voor je") + "&body=" + encodeURIComponent(tekst());
    }
    groet.addEventListener("input", bijwerken); naam.addEventListener("input", bijwerken);
    knop.addEventListener("click", function () { melding.textContent = standaard; bijwerken(); if (v.showModal) v.showModal(); else v.setAttribute("open", ""); groet.focus(); });
    document.getElementById("sluit").addEventListener("click", function () { v.close(); knop.focus(); });
    v.addEventListener("click", function (e) { if (e.target === v) v.close(); });
    kopie.addEventListener("click", function () {
      var t = tekst();
      var ok = function () { melding.textContent = "Gekopieerd. Plak het in je eigen bericht."; };
      var mis = function () { melding.textContent = "Kopiëren lukte niet. Selecteer de groet en kopieer hem zelf."; };
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, mis);
      else { try { groet.select(); document.execCommand("copy") ? ok() : mis(); } catch (e) { mis(); } }
    });
    bijwerken();
  }

  function ontvang() {
    var uit = document.getElementById("uit"); if (!uit) return;
    var n = "";
    try { n = schoon(decodeURIComponent(location.hash.slice(1))); } catch (e) { n = ""; }
    if (n) {
      document.getElementById("titel").textContent = "Een cadeau van " + n;
      document.getElementById("van").textContent = "Van " + n + ", voor jou";
    }
    var papier = document.getElementById("papier"), doos = document.getElementById("doos");
    uit.addEventListener("click", function () {
      var klaar = function () {
        papier.hidden = true; doos.hidden = false;
        window.dispatchEvent(new Event("resize"));
        var h = document.getElementById("titel2"); h.focus({ preventScroll: true }); window.scrollTo(0, 0);
      };
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return klaar();
      papier.classList.add("weg"); setTimeout(klaar, 350);
    });
  }
  function start() { if (body.classList.contains("noel-geef")) geef(); if (body.classList.contains("noel-ontvang")) ontvang(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
