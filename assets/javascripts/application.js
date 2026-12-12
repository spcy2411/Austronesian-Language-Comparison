"use strict";

var querySelector = document.querySelector.bind(document);

document.addEventListener("DOMContentLoaded", function () {
  var loading = querySelector(".js-is-loading");
  var svg = Snap("#svg");
  svg.attr({ viewBox: [100, 290, 760, 400] }); // crop to the region with our countries

  var popup = querySelector(".js-popup");
  var audio = querySelector(".js-audio-city");
  var langName = querySelector(".js-lang-name");
  var countryName = querySelector(".js-popup-country");
  var wordTitle = querySelector(".js-popup-word");
  var textEl = querySelector(".js-popup-text");
  var errorMsg = querySelector(".js-popup-error");
  var wordPicker = querySelector(".js-word-picker");
  var langPicker = querySelector(".js-lang-picker");

  var HIGHLIGHT = "#FFC107"; // amber
  var words = [];
  var languages = [];
  var texts = {}; // texts[wordId][languageId] -> text shown in the popup
  var currentWord = null;
  var currentLang = null;
  var ring = null; // marker drawn around very small countries (e.g. Palau)

  function getEl(lang) {
    return svg.select("#" + lang.country);
  }

  // ---- Highlight -----------------------------------------------------
  function clearHighlight() {
    languages.forEach(function (l) {
      var el = getEl(l);
      if (el) el.animate({ fill: l.color }, 300);
    });
    if (ring) { ring.remove(); ring = null; }
    Array.prototype.forEach.call(langPicker.children, function (btn) {
      btn.classList.remove("active");
      btn.setAttribute("aria-pressed", "false");
    });
  }

  function highlight(lang) {
    clearHighlight();
    var el = getEl(lang);
    if (el) {
      el.animate({ fill: HIGHLIGHT }, 400);
      if (lang.ring) {
        // ring === true  -> circle the whole (tiny/scattered) country
        // ring === {x, y, rx, ry} -> circle one spot on the map (e.g. Ambon)
        var r = lang.ring, cx, cy, rx, ry;
        if (r === true) {
          var box = el.getBBox();
          cx = box.cx; cy = box.cy; rx = box.width / 2 + 12; ry = box.height / 2 + 12;
        } else {
          cx = r.x; cy = r.y; rx = r.rx; ry = r.ry;
        }
        ring = el.parent().ellipse(cx, cy, rx, ry)
          .attr({ fill: "none", stroke: "#E53935", strokeWidth: 2, "pointer-events": "none" });
      }
    }
    Array.prototype.forEach.call(langPicker.children, function (btn) {
      var active = btn.getAttribute("data-id") === lang.id;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active);
    });
  }

  // ---- Popup ---------------------------------------------------------
  // Audio files live at assets/audio/<word id>/<language id>.wav
  // e.g. assets/audio/dog/palauan.wav
  function selectLanguage(lang) {
    if (!currentWord) return;
    currentLang = lang;
    highlight(lang);
    wordTitle.textContent = currentWord.label;
    langName.textContent = lang.label;
    countryName.textContent = lang.countryName;
    textEl.textContent = (texts[currentWord.id] || {})[lang.id] || "";
    errorMsg.hidden = true;
    audio.pause();
    audio.setAttribute("src", "assets/audio/" + currentWord.id + "/" + lang.id + ".wav");
    audio.load();
    popup.hidden = false;
    audio.play().catch(function (err) {
      console.error("Playback failed for " + audio.src + ":", err);
    });
  }

  function closePopup() {
    audio.pause();
    popup.hidden = true;
    currentLang = null;
    clearHighlight();
  }

  audio.addEventListener("error", function () {
    errorMsg.hidden = false;
  });
  querySelector(".js-popup-close").addEventListener("click", closePopup);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !popup.hidden) closePopup();
  });

  // ---- Word picker ---------------------------------------------------
  function selectWord(word) {
    currentWord = word;
    closePopup();
    Array.prototype.forEach.call(wordPicker.children, function (btn) {
      var active = btn.getAttribute("data-id") === word.id;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active);
    });
  }

  function makeButton(parent, id, text, onClick) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "word-btn";
    btn.textContent = text;
    btn.setAttribute("data-id", id);
    btn.addEventListener("click", onClick);
    parent.appendChild(btn);
  }

  // ---- Map -----------------------------------------------------------
  function getJSON(url) {
    return fetch(url).then(function (res) { return res.json(); });
  }

  Snap.load("assets/images/map.svg", function (map) {
    loading.classList.add("hidden");
    svg.append(map);

    Promise.all([
      getJSON("assets/javascripts/data/words.json"),
      getJSON("assets/javascripts/data/languages.json"),
      getJSON("assets/javascripts/data/texts.json").catch(function () { return {}; })
    ]).then(function (data) {
      words = data[0];
      languages = data[1];
      texts = data[2];

      words.forEach(function (word) {
        makeButton(wordPicker, word.id, word.label, function () { selectWord(word); });
      });

      languages.forEach(function (lang, i) {
        makeButton(langPicker, lang.id, lang.label, function () { selectLanguage(lang); });

        var el = getEl(lang);
        if (!el) return;

        //var label = svg.text(lang.labelPosition.x, lang.labelPosition.y, lang.label).attr({
        //  fontSize: lang.fontSize + "rem",
        //  fill: "#333",
        //  cursor: "pointer"
        //});
        //label.click(function () { selectLanguage(lang); }); // click the language name
        // Clicking the country shape only works when the country has a single
        // language (e.g. Palau). Indonesia and Micronesia have several, so
        // use the language names / buttons there.
        var shared = languages.filter(function (l) { return l.country === lang.country; }).length > 1;
        if (!shared) {
          el.attr({ cursor: "pointer" });
          el.click(function () { selectLanguage(lang); });
        }

        el.animate({ fill: lang.color, stroke: "#333" }, 1000 + 100 * i, mina.bounce);
      });

      if (words.length) selectWord(words[0]);
    }).catch(function (err) { console.error(err); });
  });
});
