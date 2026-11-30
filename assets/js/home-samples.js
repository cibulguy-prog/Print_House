/* דף הבית: שלוש דוגמאות אמיתיות מהסטודיו, מצוירות באותו מנוע שמפיק את קובץ הדפוס */
(function () {
  "use strict";
  var box = document.querySelector("[data-samples]");
  var S = window.STUDIO, R = window.StudioRender;
  if (!box || !S || !R) return;
  function style(tid) {
    var T = S.TEMPLATES[tid];
    return { template: tid, palette: T.palette, colors: Object.assign({}, S.PALETTES[T.palette]), fonts: T.fonts,
      background: T.background, frame: T.frame, ornament: T.ornament, align: "center", textScale: 1, titleScale: 1, seed: 7 };
  }
  var items = [
    { cls: "sm-b", product: "menu", event: "wedding", tpl: "botanical", h: .86 },
    { cls: "sm-a", product: "invitation", event: "wedding", tpl: "classic-gold", h: .74 },
    { cls: "sm-c", product: "tablenum", event: "barmitzva", tpl: "noir", h: .4 },
  ];
  function draw() {
    var H = box.clientHeight || 480, W = box.clientWidth || 460;
    items.forEach(function (it) {
      var cv = it.el || (it.el = box.appendChild(document.createElement("canvas")));
      cv.className = it.cls; cv.setAttribute("aria-hidden", "true");
      var d = { product: it.product, style: style(it.tpl), texts: S.defaultTexts(it.event, it.product), photo: null };
      R.fontsReady(d).then(function () { R.renderPreview(cv, d, W * .62, H * it.h); });
    });
  }
  draw();
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 200); });
})();
