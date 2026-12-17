/* Kerstroute Pour Noël. Geen opslag, geen netwerkverkeer: groet en voornaam blijven in de browser van de schenker en reizen achter # in de link mee.
   Vorm van de link: #<voornaam> of #<voornaam>~<groet> (UTF-8, base64url, alleen als de groet is aangepast); #<voornaam>~ betekent: bewust zonder groet.
   De ontvanger ziet beide altijd als platte tekst (textContent), met een maximale lengte. Een kapotte link geeft gewoon de standaardgroet. */
(function () {
  "use strict";
  var MAXNAAM = 24, MAXGROET = 300;
  var body = document.body;
  function kort(t, max) { return Array.from(t).slice(0, max).join(""); }
  function schoonNaam(t) { return kort(String(t || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim(), MAXNAAM).trim(); }
  function schoonGroet(t) {
    return kort(String(t || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(), MAXGROET).trim();
  }
  function b64e(s) { var by = new TextEncoder().encode(s), bin = ""; by.forEach(function (b) { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function b64d(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(a);
  }

  function geef() {
    var knop = document.getElementById("geef"), v = document.querySelector("dialog.ngroet");
    if (!knop || !v) return;
    var groet = document.getElementById("groet"), naam = document.getElementById("naam"), wa = document.getElementById("wa"), mail = document.getElementById("mail"), kopie = document.getElementById("kopie"), melding = document.getElementById("melding"), vak = document.getElementById("vak");
    var basis = (body.dataset.basis || "").replace(/\/$/, ""), slug = body.dataset.slug, standaardGroet = schoonGroet(body.dataset.groet || "");
    var standaard = melding.textContent;
    groet.value = standaardGroet;
    function link() {
      var n = schoonNaam(naam.value), g = schoonGroet(groet.value), h = "";
      if (g !== standaardGroet) h = (n ? encodeURIComponent(n) : "") + "~" + (g ? b64e(g) : "");
      else if (n) h = encodeURIComponent(n);
      return basis + "/noel/" + slug + "/" + (h ? "#" + h : "");
    }
    function tekst() {
      var n = schoonNaam(naam.value), g = schoonGroet(groet.value);
      var staatErAl = n && g.toLowerCase().indexOf(n.toLowerCase()) !== -1;
      var delen = [];
      if (g) delen.push(g + (n && !staatErAl ? "\n" + n : "")); else if (n) delen.push(n);
      delen.push("Pak het uit:\n" + link());
      return delen.join("\n\n");
    }
    function bijwerken() {
      var t = tekst();
      wa.href = "https://wa.me/?text=" + encodeURIComponent(t);
      mail.href = "mailto:?subject=" + encodeURIComponent("Een cadeau voor je") + "&body=" + encodeURIComponent(t);
    }
    function terug() { vak.hidden = true; melding.textContent = standaard; }
    groet.addEventListener("input", function () { bijwerken(); if (!vak.hidden) terug(); });
    naam.addEventListener("input", function () { bijwerken(); if (!vak.hidden) terug(); });
    knop.addEventListener("click", function () { terug(); bijwerken(); if (v.showModal) v.showModal(); else v.setAttribute("open", ""); groet.focus(); });
    document.getElementById("sluit").addEventListener("click", function () { v.close(); knop.focus(); });
    v.addEventListener("click", function (e) { if (e.target === v) v.close(); });
    /* Kopiëren met terugval die altijd werkt: klembord-API, dan execCommand, dan de tekst zichtbaar en geselecteerd tonen. */
    function gelukt() { vak.hidden = true; melding.textContent = "Gekopieerd. Plak het in je eigen bericht."; }
    function toon(t) {
      vak.hidden = false; vak.value = t; vak.focus(); vak.select(); try { vak.setSelectionRange(0, t.length); } catch (e) {}
      melding.textContent = "Kopiëren lukte niet vanzelf. De tekst staat hierboven geselecteerd: kopieer hem met je toetsenbord, of druk lang op de tekst.";
    }
    function oud(t) {
      var ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.setAttribute("aria-hidden", "true");
      ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
      v.appendChild(ta); ta.focus(); ta.select(); try { ta.setSelectionRange(0, t.length); } catch (e) {}
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove(); kopie.focus();
      if (ok) gelukt(); else toon(t);
    }
    kopie.addEventListener("click", function () {
      var t = tekst();
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        try { navigator.clipboard.writeText(t).then(gelukt, function () { oud(t); }); } catch (e) { oud(t); }
      } else oud(t);
    });
    bijwerken();
  }

  function ontvang() {
    var uit = document.getElementById("uit"); if (!uit) return;
    var h = location.hash.slice(1), i = h.indexOf("~"), deelNaam = i < 0 ? h : h.slice(0, i), deelGroet = i < 0 ? null : h.slice(i + 1);
    var n = ""; try { n = schoonNaam(decodeURIComponent(deelNaam)); } catch (e) { n = ""; }
    var g = schoonGroet(body.dataset.groet || "");
    if (deelGroet !== null) {
      if (deelGroet === "") g = "";
      else { try { var d = schoonGroet(b64d(deelGroet)); if (d) g = d; } catch (e) { /* kapotte link: standaardgroet */ } }
    }
    if (n) {
      document.getElementById("titel").textContent = "Een cadeau van " + n;
      document.getElementById("van").textContent = "Van " + n + ", voor jou";
    }
    var gt = document.getElementById("groettekst");
    if (g) { gt.textContent = g; gt.hidden = false; }
    var papier = document.getElementById("papier"), doos = document.getElementById("doos");
    uit.addEventListener("click", function () {
      var klaar = function () {
        papier.hidden = true; doos.hidden = false;
        window.dispatchEvent(new Event("resize"));
        document.getElementById("titel2").focus({ preventScroll: true }); window.scrollTo(0, 0);
      };
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return klaar();
      papier.classList.add("weg"); setTimeout(klaar, 350);
    });
  }
  function start() { if (body.classList.contains("noel-geef")) geef(); if (body.classList.contains("noel-ontvang")) ontvang(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
