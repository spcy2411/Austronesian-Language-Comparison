"use strict";

var querySelector = document.querySelector.bind(document);

document.addEventListener("DOMContentLoaded", function () {
  var loading = querySelector(".js-is-loading");
  var svg = Snap("#svg");
  svg.attr({ viewBox: [0, 0, 1000, 1000] });

  var popup = querySelector(".js-popup");
  var audio = querySelector(".js-audio-city");
  var title = querySelector(".js-path-name");
  var wordTitle = querySelector(".js-popup-word");
  var errorMsg = querySelector(".js-popup-error");
  var picker = querySelector(".js-word-picker");

  var words = [];
  var currentWord = null; // { id, label }

  // ---- Popup ---------------------------------------------------------
  // Audio files live at assets/audio/<word id>/<country id>.wav
  // e.g. assets/audio/water/PH.wav
  function openPopup(countryName, countryId) {
    if (!currentWord) return;
    wordTitle.textContent = currentWord.label;
    title.textContent = countryName;
    errorMsg.hidden = true;
    audio.pause();
    audio.setAttribute("src", "assets/audio/" + currentWord.id + "/" + countryId + ".wav");
    audio.load();
    popup.hidden = false;
    audio.play().catch(function (err) {
      console.error("Playback failed for " + audio.src + ":", err);
    });
  }

  function closePopup() {
    audio.pause();
    popup.hidden = true;
  }

  audio.addEventListener("error", function () {
    errorMsg.hidden = false;
  });
  querySelector(".js-popup-close").addEventListener("click", closePopup);
  popup.addEventListener("click", function (e) {
    if (e.target === popup) closePopup(); // click on backdrop
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !popup.hidden) closePopup();
  });

  // ---- Word picker ---------------------------------------------------
  function selectWord(word) {
    currentWord = word;
    closePopup();
    Array.prototype.forEach.call(picker.children, function (btn) {
      var active = btn.getAttribute("data-id") === word.id;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active);
    });
  }

  function loadWords() {
    return fetch("assets/javascripts/data/words.json")
      .then(function (res) { return res.json(); })
      .then(function (list) {
        words = list;
        words.forEach(function (word) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "word-btn";
          btn.textContent = word.label;
          btn.setAttribute("data-id", word.id);
          btn.addEventListener("click", function () { selectWord(word); });
          picker.appendChild(btn);
        });
        if (words.length) selectWord(words[0]);
      })
      .catch(function (err) { console.error(err); });
  }

  // ---- Map -----------------------------------------------------------
  Snap.load("assets/images/map.svg", function (map) {
    function loadPaths() {
      fetch("assets/javascripts/data/path.json")
        .then(function (res) { return res.json(); })
        .then(function (paths) {
          paths.forEach(function (item, i) {
            // Ensure an id selector ("PH" -> "#PH")
            if (item.selector.charAt(0) !== "#") item.selector = "#" + item.selector;
            var el = svg.select(item.selector);
            if (!el) return; // not in this map

            var countryId = item.selector.slice(1);
            var label = svg.text(item.textPositon.x, item.textPositon.y, item.text).attr({
              fontSize: item.fontSize + "rem",
              fill: "#333",
              cursor: "pointer"
            });

            function onSelect() {
              el.animate({ fill: "white" }, 400);
              paths.forEach(function (p) {
                var other = svg.select(p.selector);
                if (other && other !== el && !p.isClicked) {
                  other.attr({ fill: p.color });
                }
              });
              openPopup(item.text, countryId);
            }

            el.attr({ cursor: "pointer" });
            el.click(onSelect);      // click the country shape
            label.click(onSelect);   // or the country name

            el.animate({ fill: item.color, stroke: "#333" }, 1000 + 100 * i, mina.bounce);
          });
        })
        .catch(function (err) { console.error(err); });
    }

    loading.classList.add("hidden");
    svg.append(map);
    loadPaths();
  });

  loadWords();
});
