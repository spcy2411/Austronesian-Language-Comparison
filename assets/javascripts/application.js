"use strict";

var querySelector = document.querySelector.bind(document);

document.addEventListener("DOMContentLoaded", function () {
  var loading = querySelector(".js-is-loading");
  var svg = Snap("#svg");
  svg.attr({ viewBox: [0, 0, 1000, 1000] });

  Snap.load("assets/images/map.svg", function (map) {
    var audio = querySelector(".js-audio-city");

    function bindClick(selector, name) {
      var file = selector.replace(/^#/, ""); // "#PH" or "PH" -> "PH"
      svg.select(selector).click(function () {

        audio.classList.remove("animate-name");

        setTimeout(function () {
          audio.pause();
          audio.setAttribute("src", "assets/audio/" + file + ".wav");
          audio.load();
          audio.play().catch(function (err) {
            console.error("Playback failed for " + audio.src + ":", err);
          });
          audio.classList.add("animate-name");
          querySelector(".js-path-name").textContent = " / " + name;
        }, 500);
      });
    }

    function loadPaths() {
      fetch("assets/javascripts/data/path.json")
        .then(function (res) { return res.json(); })
        .then(function (paths) {
          paths.map(function (item, i) {
            // Ensure an id selector ("PH" -> "#PH")
            if (item.selector.charAt(0) !== "#") item.selector = "#" + item.selector;
            svg.text(item.textPositon.x, item.textPositon.y, item.text).attr({
              fontSize: item.fontSize + "rem",
              fill: "#333"
            });

            svg.select(item.selector).click(function () {
              svg.select(item.selector).animate({ fill: "white" }, 400);
              paths.forEach(function (p) {
                if (!p.isClicked) {
                  svg.select(p.selector).attr({ fill: p.color });
                }
              });
            });

            bindClick(item.selector, item.text);

            svg.select(item.selector).animate(
              { fill: item.color, stroke: "#333" },
              1000 + 100 * i,
              mina.bounce
            );
          });
        })
        .catch(function (err) { console.error(err); });
    }

    loading.classList.add("hidden");
    svg.append(map);
    loadPaths();
  });
});
