/* אפליקציית הסטודיו: שלבים, עריכה, AI ושליחת ההזמנה */
(function () {
  "use strict";
  var S = window.STUDIO, R = window.StudioRender, AI = window.StudioAI;
  var $ = function (id) { return document.getElementById(id); };
  var DRAFT_KEY = "asitam-studio-draft";

  function styleFromTemplate(tid, paletteKey, fontsKey) {
    var T = S.TEMPLATES[tid];
    var pk = paletteKey || T.palette;
    return {
      template: tid, palette: pk, colors: Object.assign({}, S.PALETTES[pk]),
      fonts: fontsKey || T.fonts, background: T.background, frame: T.frame, ornament: T.ornament,
      align: "center", textScale: 1, titleScale: 1, seed: 7,
    };
  }

  var state = {
    step: 1, event: null, product: null,
    style: styleFromTemplate("classic-gold"), texts: {}, photo: null,
    textsTouched: false, owner: false, lastOrderEvent: null,
  };
  var history = [];

  // ---------- בדיקת עיצוב שנטען מקובץ או מטיוטה ----------
  // design.json מגיע מלקוחות, ולכן מקבלים ממנו רק ערכים מוכרים. ערך זר היה יכול להריץ קוד בדפדפן של בעל העסק.
  function has(o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }
  function num(v, min, max, def) { return typeof v === "number" && isFinite(v) ? Math.min(max, Math.max(min, v)) : def; }
  function cleanDesign(d) {
    d = d && typeof d === "object" ? d : {};
    var st = d.style && typeof d.style === "object" ? d.style : {}, given = st.colors || {};
    var out = styleFromTemplate(has(S.TEMPLATES, st.template) ? st.template : "classic-gold", has(S.PALETTES, st.palette) ? st.palette : null, has(S.FONTS, st.fonts) ? st.fonts : null);
    if (st.template === "custom") out.template = "custom";
    if (st.palette === "custom") out.palette = "custom";
    Object.keys(out.colors).forEach(function (k) { if (/^#[0-9a-f]{6}$/i.test(given[k])) out.colors[k] = given[k]; });
    if (has(S.BACKGROUNDS, st.background)) out.background = st.background;
    if (has(S.FRAMES, st.frame)) out.frame = st.frame;
    if (has(S.ORNAMENTS, st.ornament)) out.ornament = st.ornament;
    out.align = st.align === "right" ? "right" : "center";
    out.textScale = num(st.textScale, 0.7, 1.3, 1);
    out.titleScale = num(st.titleScale, 0.6, 1.5, 1);
    out.seed = num(st.seed, 0, 1e6, 7);
    var product = has(S.PRODUCTS, d.product) ? d.product : null, texts = {};
    if (product) S.PRODUCTS[product].fields.forEach(function (f) { var t = (d.texts || {})[f[0]]; if (typeof t === "string") texts[f[0]] = t.slice(0, 3000); });
    return {
      event: has(S.EVENTS, d.event) ? d.event : null, product: product, style: out, texts: texts,
      photo: typeof d.photo === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(d.photo) ? d.photo : null,
    };
  }

  // ---------- draft ----------
  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ step: state.step, event: state.event, product: state.product, style: state.style, texts: state.texts, photo: state.photo, textsTouched: state.textsTouched })); }
    catch (e) {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ step: state.step, event: state.event, product: state.product, style: state.style, texts: state.texts, textsTouched: state.textsTouched })); } catch (e2) {}
    }
  }
  function loadDraft() {
    try { var d = JSON.parse(localStorage.getItem(DRAFT_KEY)); if (d && d.event) Object.assign(state, cleanDesign(d), { step: d.step, textsTouched: !!d.textsTouched }); } catch (e) {}
  }

  function design() { return { product: state.product, style: state.style, texts: state.texts, photo: state.photo }; }

  // ---------- step navigation ----------
  function canGo(n) {
    if (n <= 1) return true;
    if (n === 2) return !!state.event;
    return !!(state.event && state.product);
  }
  function goto(n, focus) {
    if (!canGo(n)) return;
    state.step = n;
    ["1", "2", "3", "4", "done"].forEach(function (k) { $("step-" + k).hidden = String(n) !== k; });
    document.querySelectorAll("#stepper button").forEach(function (b) {
      var i = +b.getAttribute("data-goto");
      if (i === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.classList.toggle("done", typeof n === "number" ? i < n : true);
      b.disabled = !canGo(i) || n === "done";
    });
    $("step-nav").hidden = n === "done";
    $("prev").style.visibility = n === 1 ? "hidden" : "visible";
    $("next").hidden = n === 4;
    $("next").textContent = n === 3 ? "המשך לכמות ושליחה" : "הבא";
    $("next").disabled = !canGo(n + 1);
    if (n === 3) { buildTextFields(); refreshStyleUI(); redraw(); }
    if (n === 4) prepareOrder();
    if (focus !== false) {
      var h = document.querySelector("#step-" + n + " [tabindex='-1']");
      if (h) { h.focus({ preventScroll: true }); window.scrollTo({ top: document.querySelector(".studio-hero").offsetTop + (n === 1 ? 0 : 160), behavior: "smooth" }); }
    }
    saveDraft();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto]");
    if (b) goto(+b.getAttribute("data-goto"));
  });
  $("prev").addEventListener("click", function () { goto(state.step - 1); });
  $("next").addEventListener("click", function () { goto(state.step + 1); });

  // ---------- step 1/2: choices ----------
  function buildChoices() {
    var ev = $("event-choices");
    Object.keys(S.EVENTS).forEach(function (k) {
      var E = S.EVENTS[k], id = "ev-" + k;
      ev.insertAdjacentHTML("beforeend",
        '<div class="choice"><input type="radio" name="event" id="' + id + '" value="' + k + '"><label class="card" for="' + id + '">' +
        '<svg aria-hidden="true"><use href="#' + E.icon + '"/></svg><strong>' + E.name + "</strong></label></div>");
    });
    ev.addEventListener("change", function (e) {
      state.event = e.target.value;
      var rec = S.EVENT_TEMPLATES[state.event][0];
      state.style = styleFromTemplate(rec);
      if (state.product && !state.textsTouched) state.texts = S.defaultTexts(state.event, state.product);
      goto(2);
    });
    var pr = $("product-choices");
    Object.keys(S.PRODUCTS).forEach(function (k) {
      var P = S.PRODUCTS[k], id = "pr-" + k, sc = 64 / Math.max(P.w, P.h);
      pr.insertAdjacentHTML("beforeend",
        '<div class="choice"><input type="radio" name="product" id="' + id + '" value="' + k + '"><label class="card" for="' + id + '">' +
        '<span class="shape" aria-hidden="true" style="width:' + Math.round(P.w * sc) + "px;height:" + Math.round(P.h * sc) + "px;" + (P.round ? "border-radius:50%" : "") + '"></span>' +
        "<strong>" + P.name + "</strong><small>" + P.desc + "</small></label></div>");
    });
    pr.addEventListener("change", function (e) {
      var prevTitle = state.texts.title;
      state.product = e.target.value;
      state.texts = S.defaultTexts(state.event, state.product);
      if (state.textsTouched && prevTitle && "title" in state.texts && state.product !== "menu" && state.product !== "thanks") state.texts.title = prevTitle;
      history = [];
      $("ai-variants").innerHTML = ""; $("ai-msg").textContent = "";
      goto(3);
    });
  }
  function syncChoices() {
    if (state.event) { var a = $("ev-" + state.event); if (a) a.checked = true; }
    if (state.product) { var b = $("pr-" + state.product); if (b) b.checked = true; }
  }

  // ---------- preview ----------
  var raf = null;
  function redraw() {
    if (!state.product) return;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      var stage = $("preview-stage");
      var maxW = Math.min(stage.clientWidth - 48, 520), maxH = Math.min(window.innerHeight * 0.68, 640);
      if (maxW < 100) maxW = 300;
      var d = design();
      R.fontsReady(d).then(function () { return R.loadPhoto(d.photo); }).then(function (img) {
        R.renderPreview($("preview"), d, maxW, maxH, { guides: state.guides !== false });
        checkPhotoQuality(img);
        var P = S.PRODUCTS[state.product];
        $("preview-meta").textContent = P.name + " · " + P.desc + " · " + (S.TEMPLATES[state.style.template] ? S.TEMPLATES[state.style.template].name : "עיצוב אישי");
        $("preview").setAttribute("aria-label", "תצוגה מקדימה: " + P.name + ". " + Object.values(state.texts).join(". "));
        saveDraft();
      });
      scheduleThumbs();
    });
  }
  window.addEventListener("resize", function () { if (state.step === 3) redraw(); });

  function pushHistory() {
    history.push(JSON.stringify({ style: state.style, texts: state.texts }));
    if (history.length > 40) history.shift();
    $("undo").disabled = false;
  }
  $("undo").addEventListener("click", function () {
    var h = history.pop(); if (!h) return;
    var o = JSON.parse(h); state.style = o.style; state.texts = o.texts;
    $("undo").disabled = !history.length;
    buildTextFields(); refreshStyleUI(); redraw();
  });

  // ---------- tabs ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[role=tab]"));
  function selectTab(t) {
    tabs.forEach(function (x) {
      var sel = x === t;
      x.setAttribute("aria-selected", String(sel)); x.tabIndex = sel ? 0 : -1;
      $(x.getAttribute("aria-controls")).hidden = !sel;
    });
    if (t.id === "tab-style") scheduleThumbs(true);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { selectTab(t); });
    t.addEventListener("keydown", function (e) {
      var j = null;
      if (e.key === "ArrowLeft") j = (i + 1) % tabs.length;
      if (e.key === "ArrowRight") j = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") j = 0; if (e.key === "End") j = tabs.length - 1;
      if (j != null) { e.preventDefault(); selectTab(tabs[j]); tabs[j].focus(); }
    });
  });

  // ---------- text fields ----------
  var typingTimer = null;
  function buildTextFields() {
    var P = S.PRODUCTS[state.product]; if (!P) return;
    var box = $("text-fields"), html = "";
    P.fields.forEach(function (f) {
      var id = "tf-" + f[0], val = (state.texts[f[0]] || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
      html += '<div class="field"><label for="' + id + '">' + f[1] + "</label>" +
        (f[3] ? '<textarea id="' + id + '" data-key="' + f[0] + '" rows="' + (f[2] === "menu" ? 10 : 2) + '">' + val + "</textarea>"
              : '<input type="text" id="' + id + '" data-key="' + f[0] + '" value="' + val + '">') + "</div>";
    });
    box.innerHTML = html;
    document.querySelectorAll("[data-align]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-align") === (state.style.align || "center"))); });
    $("text-scale").value = state.style.textScale || 1;
    $("title-scale").value = state.style.titleScale || 1;
  }
  $("text-fields").addEventListener("focusin", function (e) { if (e.target.dataset.key) pushHistory(); });
  $("text-fields").addEventListener("input", function (e) {
    var k = e.target.getAttribute("data-key"); if (!k) return;
    state.texts[k] = e.target.value; state.textsTouched = true;
    clearTimeout(typingTimer); typingTimer = setTimeout(redraw, 60);
  });
  document.querySelectorAll("[data-align]").forEach(function (b) {
    b.addEventListener("click", function () { pushHistory(); state.style.align = b.getAttribute("data-align"); buildTextFields(); redraw(); });
  });
  ["text-scale", "title-scale"].forEach(function (id) {
    $(id).addEventListener("pointerdown", pushHistory);
    $(id).addEventListener("input", function () { state.style[id === "text-scale" ? "textScale" : "titleScale"] = +$(id).value; redraw(); });
  });

  // ---------- style UI ----------
  function fillSelect(sel, map, cur) {
    sel.innerHTML = Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? " selected" : "") + ">" + map[k] + "</option>"; }).join("");
  }
  function refreshStyleUI() {
    var st = state.style;
    // templates
    var tg = $("tpl-grid");
    if (!tg.dataset.built || tg.dataset.built !== state.event) {
      var order = (S.EVENT_TEMPLATES[state.event] || []).slice();
      Object.keys(S.TEMPLATES).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
      tg.innerHTML = order.map(function (k) { return '<button type="button" class="tpl" data-tpl="' + k + '" aria-pressed="false"><canvas aria-hidden="true"></canvas>' + S.TEMPLATES[k].name + "</button>"; }).join("");
      tg.dataset.built = state.event;
    }
    tg.querySelectorAll("[data-tpl]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tpl") === st.template)); });
    // palettes
    var sw = $("swatches");
    if (!sw.dataset.built) {
      sw.innerHTML = Object.keys(S.PALETTES).map(function (k) {
        var p = S.PALETTES[k];
        return '<button type="button" class="swatch" data-pal="' + k + '" aria-pressed="false"><span class="dots" aria-hidden="true"><span style="background:' + p.bg + '"></span><span style="background:' + p.accent + '"></span><span style="background:' + p.ink + '"></span><span style="background:' + p.accent2 + '"></span></span>' + p.name + "</button>";
      }).join("");
      sw.dataset.built = "1";
    }
    sw.querySelectorAll("[data-pal]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-pal") === st.palette)); });
    // custom colors
    var labels = { bg: "רקע", bg2: "רקע 2", ink: "טקסט", accent: "הדגשה", accent2: "הדגשה 2" };
    $("color-row").innerHTML = Object.keys(labels).map(function (k) {
      return '<label>' + labels[k] + '<input type="color" data-color="' + k + '" value="' + st.colors[k] + '"></label>';
    }).join("");
    // fonts
    var fl = $("font-list");
    if (!fl.dataset.built) {
      fl.innerHTML = Object.keys(S.FONTS).map(function (k) {
        var f = S.FONTS[k];
        return '<button type="button" class="font-opt" data-font="' + k + '" aria-pressed="false"><span class="s" style="font-family:\'' + f.title + '\';font-weight:' + f.titleW + '">מזל טוב</span><small>' + f.name + "</small></button>";
      }).join("");
      fl.dataset.built = "1";
    }
    fl.querySelectorAll("[data-font]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-font") === st.fonts)); });
    fillSelect($("opt-bg"), S.BACKGROUNDS, st.background);
    fillSelect($("opt-frame"), S.FRAMES, st.frame);
    fillSelect($("opt-orn"), S.ORNAMENTS, st.ornament);
  }
  $("tpl-grid").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tpl]"); if (!b) return;
    pushHistory();
    var keep = { align: state.style.align, textScale: state.style.textScale, titleScale: state.style.titleScale };
    state.style = Object.assign(styleFromTemplate(b.getAttribute("data-tpl")), keep);
    refreshStyleUI(); redraw();
  });
  $("swatches").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pal]"); if (!b) return;
    pushHistory();
    state.style.palette = b.getAttribute("data-pal");
    state.style.colors = Object.assign({}, S.PALETTES[state.style.palette]);
    refreshStyleUI(); redraw();
  });
  $("color-row").addEventListener("focusin", pushHistory);
  $("color-row").addEventListener("input", function (e) {
    var k = e.target.getAttribute("data-color"); if (!k) return;
    state.style.colors[k] = e.target.value; state.style.palette = "custom";
    redraw();
  });
  $("font-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-font]"); if (!b) return;
    pushHistory(); state.style.fonts = b.getAttribute("data-font"); refreshStyleUI(); redraw();
  });
  [["opt-bg", "background"], ["opt-frame", "frame"], ["opt-orn", "ornament"]].forEach(function (p) {
    $(p[0]).addEventListener("change", function () { pushHistory(); state.style[p[1]] = $(p[0]).value; state.style.template = "custom"; refreshStyleUI(); redraw(); });
  });
  $("reshuffle").addEventListener("click", function () { pushHistory(); state.style.seed = Math.floor(Math.random() * 1e6); redraw(); });

  // תמונות ממוזערות של התבניות (עם הטקסטים הנוכחיים)
  var thumbTimer = null;
  function scheduleThumbs(now) {
    if ($("tp-style").hidden) return;
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(function () {
      document.querySelectorAll("#tpl-grid [data-tpl]").forEach(function (b) {
        var st = styleFromTemplate(b.getAttribute("data-tpl"));
        var d = { product: state.product, style: st, texts: state.texts, photo: state.photo };
        R.fontsReady(d).then(function () { R.renderPreview(b.querySelector("canvas"), d, 84, 100); });
      });
    }, now ? 0 : 400);
  }

  // ---------- photo ----------
  // בודקים שלתמונה יש מספיק פיקסלים ל-300DPI בגודל שבו היא מודפסת
  function checkPhotoQuality(img) {
    var msg = $("photo-quality"), mm = R.photoPrintMm();
    if (!img || !mm) { msg.hidden = true; return; }
    var dpi = Math.round(25.4 * Math.min(img.naturalWidth / mm.w, img.naturalHeight / mm.h));
    var ok = dpi >= S.PRINT.dpi;
    msg.hidden = false;
    msg.className = "photo-quality " + (ok ? "ok" : "low");
    msg.textContent = ok
      ? "רזולוציית התמונה מתאימה להדפסה (" + Math.min(dpi, 999) + " DPI בגודל ההדפסה)."
      : "שימו לב: התמונה ברזולוציה נמוכה להדפסה (כ-" + dpi + " DPI, נדרש " + S.PRINT.dpi + "). היא עלולה לצאת מטושטשת. מומלץ להעלות את התמונה המקורית מהמצלמה או מהטלפון, ולא צילום מסך או תמונה מוואטסאפ.";
  }
  $("photo-input").addEventListener("change", function () {
    var f = this.files && this.files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var im = new Image();
      im.onload = function () {
        // שומרים עד 4000 פיקסלים: מספיק ל-300DPI בכל גודל תמונה במוצרים הקטנים
        var max = 4000, k = Math.min(1, max / Math.max(im.width, im.height));
        var cv = document.createElement("canvas"); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        state.photo = cv.toDataURL("image/jpeg", 0.92);
        $("photo-remove").hidden = false;
        redraw();
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(f);
  });
  $("photo-remove").addEventListener("click", function () { state.photo = null; $("photo-input").value = ""; this.hidden = true; redraw(); });

  // ---------- AI ----------
  document.querySelectorAll("[data-idea]").forEach(function (b) {
    b.addEventListener("click", function () {
      var ta = $("ai-prompt"), idea = b.getAttribute("data-idea");
      ta.value = ta.value.trim() ? ta.value.trim() + ", " + idea : idea;
      ta.focus();
    });
  });
  var lastVariants = [];
  $("ai-go").addEventListener("click", function () {
    var btn = this, prompt = $("ai-prompt").value.trim();
    if (!prompt) { $("ai-msg").textContent = "כתבו כמה מילים על האירוע, או לחצו על אחד הרעיונות."; $("ai-prompt").focus(); return; }
    btn.disabled = true; btn.querySelector("span").textContent = "ה-AI מעצב…";
    btn.querySelector("svg").outerHTML = '<span class="spinner" aria-hidden="true"></span>';
    $("ai-msg").textContent = "מעצבים עבורכם הצעות…";
    AI.generate(prompt, state.event, state.product, state.textsTouched ? state.texts : null).then(function (res) {
      lastVariants = res.variants;
      $("ai-msg").textContent = res.message;
      var box = $("ai-variants");
      box.innerHTML = res.variants.map(function (v, i) {
        var nm = S.TEMPLATES[v.template] ? S.TEMPLATES[v.template].name : "הצעה " + (i + 1);
        return '<button type="button" class="variant" data-var="' + i + '" aria-pressed="false"><canvas aria-hidden="true"></canvas>הצעה ' + (i + 1) + ": " + nm + "</button>";
      }).join("");
      res.variants.forEach(function (v, i) {
        var d = { product: state.product, style: variantStyle(v), texts: v.texts, photo: state.photo };
        R.fontsReady(d).then(function () { R.renderPreview(box.querySelectorAll("canvas")[i], d, 110, 140); });
      });
      applyVariant(0);
    }).finally(function () {
      btn.disabled = false; btn.querySelector("span:not(.spinner)").textContent = "צרו עיצובים נוספים";
      var sp = btn.querySelector(".spinner"); if (sp) sp.outerHTML = '<svg aria-hidden="true"><use href="#i-spark"/></svg>';
    });
  });
  function variantStyle(v) {
    var st = styleFromTemplate(v.template, v.palette, v.fonts);
    st.background = v.background; st.frame = v.frame; st.ornament = v.ornament;
    st.seed = Math.floor(Math.random() * 1e6);
    return st;
  }
  function applyVariant(i) {
    var v = lastVariants[i]; if (!v) return;
    pushHistory();
    var keep = { align: state.style.align, textScale: state.style.textScale, titleScale: state.style.titleScale };
    state.style = Object.assign(variantStyle(v), keep);
    state.texts = Object.assign({}, v.texts); state.textsTouched = true;
    document.querySelectorAll("#ai-variants [data-var]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-var") === i)); });
    buildTextFields(); refreshStyleUI(); redraw();
  }
  $("ai-variants").addEventListener("click", function (e) {
    var b = e.target.closest("[data-var]"); if (b) applyVariant(+b.getAttribute("data-var"));
  });

  // ---------- downloads ----------
  function download(url, name) { var a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  $("dl-preview").addEventListener("click", function () {
    var d = design();
    R.fontsReady(d).then(function () { return R.loadPhoto(d.photo); }).then(function () {
      var out = R.renderPrint(d, { dpi: 72, bleed: 0 });
      download(out.canvas.toDataURL("image/jpeg", 0.85), "asitam-" + state.product + "-preview.jpg");
    });
  });
  function buildPdf(d) {
    return R.fontsReady(d).then(function () { return R.loadPhoto(d.photo); }).then(function () {
      // לפי מפרט בית הדפוס: 300DPI עם גלישה מכל צד (S.PRINT)
      var out = R.renderPrint(d);
      var jpg = out.canvas.toDataURL("image/jpeg", 0.95);
      if (jpg.length < 100) { // הדפדפן לא הצליח לצייר בגודל הזה: מנסים קטן יותר
        out = R.renderPrint(d, { maxPixels: 16e6 });
        jpg = out.canvas.toDataURL("image/jpeg", 0.95);
      }
      var JsPDF = window.jspdf && window.jspdf.jsPDF;
      if (!JsPDF) throw new Error("jspdf");
      var pdf = new JsPDF({ orientation: out.widthMm > out.heightMm ? "l" : "p", unit: "mm", format: [out.widthMm, out.heightMm], compress: true });
      pdf.setProperties({ title: "א.ס. איתם — " + S.PRODUCTS[d.product].name, creator: "סטודיו האירועים א.ס. איתם" });
      pdf.addImage(jpg, "JPEG", 0, 0, out.widthMm, out.heightMm, undefined, "FAST");
      var small = R.renderPrint(d, { dpi: 60, bleed: 0 }).canvas.toDataURL("image/jpeg", 0.85);
      return { pdf: pdf, out: out, preview: small };
    });
  }
  $("dl-print").addEventListener("click", function () {
    buildPdf(design()).then(function (r) { r.pdf.save("asitam-" + state.product + "-print.pdf"); });
  });
  $("guides").addEventListener("click", function () {
    state.guides = state.guides === false;
    this.setAttribute("aria-pressed", String(state.guides));
    redraw();
  });
  if (/[?&]owner=1/.test(location.search)) { state.owner = true; $("dl-print").hidden = false; }
  $("owner-file").addEventListener("change", function () {
    var f = this.files && this.files[0]; if (!f) return;
    f.text().then(function (txt) {
      var raw = JSON.parse(txt), d = cleanDesign(raw);
      if (!d.product || !raw.style) throw new Error("bad");
      state.event = d.event || "other"; state.product = d.product; state.style = d.style; state.texts = d.texts; state.photo = d.photo;
      state.owner = true; $("dl-print").hidden = false; syncChoices(); goto(3);
    }).catch(function () { alert("הקובץ אינו קובץ עיצוב תקין"); });
  });

  // ---------- step 4: order ----------
  function prepareOrder() {
    var P = S.PRODUCTS[state.product];
    $("sum-event").textContent = S.EVENTS[state.event].name;
    $("sum-product").textContent = P.name;
    $("sum-size").textContent = P.desc;
    $("qty-presets").innerHTML = P.qty.map(function (q) { return '<button type="button" class="chip" data-qty="' + q + '" aria-pressed="' + (String(q) === $("qty").value) + '">' + q + "</button>"; }).join("");
    if (!$("paper").options.length) {
      $("paper").innerHTML = S.PAPERS.map(function (p) { return "<option>" + p + "</option>"; }).join("");
      $("finish").innerHTML = S.FINISHES.map(function (p) { return "<option>" + p + "</option>"; }).join("");
    }
    $("sides-wrap").hidden = !(state.product === "invitation" || state.product === "magnet" || state.product === "thanks");
    $("demo-note").hidden = window.siteApi.enabled();
    var d = design();
    R.fontsReady(d).then(function () { return R.loadPhoto(d.photo); }).then(function () { R.renderPreview($("summary-canvas"), d, 220, 260); });
    var today = new Date(); today.setDate(today.getDate() + 2);
    $("need-by").min = today.toISOString().slice(0, 10);
  }
  $("qty-presets").addEventListener("click", function (e) {
    var b = e.target.closest("[data-qty]"); if (!b) return;
    $("qty").value = b.getAttribute("data-qty"); updateQty();
  });
  function updateQty() {
    $("sum-qty").textContent = $("qty").value ? $("qty").value + " יח'" : "—";
    document.querySelectorAll("#qty-presets [data-qty]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-qty") === $("qty").value)); });
  }
  $("qty").addEventListener("input", updateQty);
  document.querySelectorAll("input[name=delivery]").forEach(function (r) {
    r.addEventListener("change", function () { $("addr-wrap").hidden = document.querySelector("input[name=delivery]:checked").value !== "משלוח"; });
  });
  $("event-date").addEventListener("change", function () {
    if (!$("need-by").value && this.value) {
      var d = new Date(this.value); d.setDate(d.getDate() - 7);
      var min = new Date($("need-by").min);
      $("need-by").value = (d > min ? d : min).toISOString().slice(0, 10);
    }
  });

  function blobToB64(dataUrl) { return dataUrl.split(",")[1]; }

  $("order-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = this, status = $("order-status");
    status.className = "form-status";
    if (!window.validateForm(form)) return;
    var fd = Object.fromEntries(new FormData(form).entries());
    fd.doubleSided = !!$("sides").checked && !$("sides-wrap").hidden;
    var overlay = $("progress"), main = $("main");
    var busy = function (on) { overlay.hidden = !on; main.inert = on; };
    busy(true); overlay.querySelector(".progress-box").focus();
    $("progress-text").textContent = "מכינים את קובץ הדפוס…";
    var d = design();
    buildPdf(d).then(function (r) {
      var pdfDataUri = r.pdf.output("datauristring");
      var designJson = { event: state.event, product: state.product, style: state.style, texts: state.texts, photo: state.photo, v: 1 };
      var P = S.PRODUCTS[state.product];
      var payload = {
        company_url: fd.company_url || "",
        customer: { name: fd.name, phone: fd.phone, email: fd.email },
        order: {
          event: S.EVENTS[state.event].name, product: P.name, size: P.desc, sizeMm: P.w + "×" + P.h,
          quantity: fd.quantity, paper: fd.paper, finish: fd.finish, doubleSided: fd.doubleSided,
          eventDate: fd.eventDate, needBy: fd.needBy, delivery: fd.delivery, address: fd.address || "", notes: fd.notes || "",
          dpi: r.out.dpi, bleedMm: r.out.bleed, safeMm: r.out.safe, texts: state.texts,
        },
        files: {
          pdf: blobToB64(pdfDataUri.replace(/^data:application\/pdf;filename=[^;]+;/, "data:application/pdf;")),
          preview: blobToB64(r.preview),
          design: JSON.stringify(designJson),
        },
      };
      if (!window.siteApi.enabled()) {
        var url = URL.createObjectURL(r.pdf.output("blob"));
        $("demo-download").href = url; $("demo-download").hidden = false;
        $("done-title").textContent = "העיצוב מוכן (מצב הדגמה)";
        $("done-text").innerHTML = "האתר עדיין לא מחובר לשרת, ולכן שום דבר לא נשלח. כך ייראה קובץ הדפוס שיגיע לבית הדפוס:";
        return { orderId: "DEMO" };
      }
      $("progress-text").textContent = "שולחים לבית הדפוס…";
      return window.siteApi.post("order", payload).then(function (res) {
        $("demo-download").hidden = true;
        $("done-title").textContent = "העיצוב נשלח אלינו!";
        $("done-text").innerHTML = 'מספר הפנייה שלכם: <span class="order-no" id="order-no"></span>';
        $("order-no").textContent = res.orderId;
        return res;
      });
    }).then(function () {
      busy(false);
      state.lastOrderEvent = state.event;
      goto("done");
      $("done-title").focus();
    }).catch(function (err) {
      busy(false);
      $("submit-order").focus();
      var B = (window.SITE_CONFIG || {}).business || {};
      window.showStatus(status, "err", "לא הצלחנו לשלוח את העיצוב (" + (err && err.message === "jspdf" ? "רכיב יצירת ה-PDF לא נטען" : "תקלת תקשורת") + "). נסו שוב בעוד רגע, או התקשרו: <a href='tel:" + B.phoneIntl + "'>" + B.phone + "</a>");
    });
  });

  $("design-another").addEventListener("click", function () {
    state.product = null; state.textsTouched = true;
    document.querySelectorAll("input[name=product]").forEach(function (i) { i.checked = false; });
    goto(2);
  });

  // ---------- init ----------
  buildChoices();
  loadDraft();
  var qp = new URLSearchParams(location.search).get("event");
  if (qp && S.EVENTS[qp]) {
    if (state.event !== qp) { state.event = qp; state.style = styleFromTemplate(S.EVENT_TEMPLATES[qp][0]); state.product = null; state.textsTouched = false; }
    syncChoices(); goto(state.product ? Math.min(state.step || 2, 3) : 2, false);
  } else {
    syncChoices();
    var st = state.step === "done" || state.step === 4 ? 3 : state.step;
    goto(canGo(st) ? st : 1, false);
  }
})();
