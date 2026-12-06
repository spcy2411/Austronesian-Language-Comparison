"use strict";

var querySelector = document.querySelector.bind(document);

document.addEventListener("DOMContentLoaded", function () {
  var loading = querySelector(".js-is-loading");
  var svg = Snap("#svg");
  svg.attr({ viewBox: [0, 0, 1000, 1000] });

  var popup = querySelector(".js-popup");
  var audio = querySelector(".js-audio-city");
  var title = querySelector(".js-path-name");
  var errorMsg = querySelector(".js-popup-error");

  function openPopup(name, file) {
    title.textContent = name;
    errorMsg.hidden = true;
    audio.pause();
    audio.setAttribute("src", "assets/audio/" + file + ".wav");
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

            svg.text(item.textPositon.x, item.textPositon.y, item.text).attr({
              fontSize: item.fontSize + "rem",
              fill: "#333",
              "pointer-events": "none"
            });

            el.attr({ cursor: "pointer" });
            el.click(function () {
              el.animate({ fill: "white" }, 400);
              paths.forEach(function (p) {
                var other = svg.select(p.selector);
                if (other && other !== el && !p.isClicked) {
                  other.attr({ fill: p.color });
                }
              });
              openPopup(item.text, item.selector.slice(1));
            });

            el.animate({ fill: item.color, stroke: "#333" }, 1000 + 100 * i, mina.bounce);
          });
        })
        .catch(function (err) { console.error(err); });
    }

    loading.classList.add("hidden");
    svg.append(map);
    loadPaths();
  });
});
