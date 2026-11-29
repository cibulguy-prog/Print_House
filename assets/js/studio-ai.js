/* AI של הסטודיו: Claude דרך השרת (Apps Script), ובלעדיו — מנוע מקומי שמבין מילות מפתח בעברית */
(function () {
  "use strict";
  var S = window.STUDIO;

  var COLOR_WORDS = [
    [/זהב|גולד|שמנת|קרם|שנהב/, "ivory-gold"],
    [/ירוק|זית|מרווה|טבע|כפרי|אקליפטוס/, "sage"],
    [/ורוד|פודרה|אפרסק|סומק|בלאש/, "blush"],
    [/כחול|נייבי|כחול כהה|מלכותי/, "navy-gold"],
    [/שחור|יוקרה|יוקרתי/, "black-gold"],
    [/בורדו|יין|אדום|חינה|מרוקאי/, "burgundy"],
    [/טרקוטה|כתום|חמרה|חום|בוהו|מדבר/, "terracotta"],
    [/תכלת|שמיים|בייבי|כחול בהיר|ים תיכון/, "sky"],
    [/צבעוני|שמח|קשת|מסיבה|ילדים/, "rainbow"],
    [/סגול|לבנדר|לילך/, "lavender"],
    [/אמרלד|ירוק כהה|בקבוק/, "emerald"],
    [/שחור.?לבן|מינימל|נקי|פשוט/, "mono"],
  ];
  var STYLE_WORDS = [
    [/כפרי|בוטני|פרחוני|פרחים|עלים|גן|טבע|אקליפטוס/, ["botanical", "lavender"]],
    [/בוהו|מדבר|טרקוטה|צבעי מים|אקוורל/, ["boho"]],
    [/קלאסי|מסורתי|זהב|מעוטר/, ["classic-gold"]],
    [/מודרני|מינימל|נקי|פשוט/, ["modern"]],
    [/יוקרה|יוקרתי|שחור|גטסבי|ארט.?דקו/, ["noir", "emerald"]],
    [/רומנטי|לבבות|אהבה|ורוד/, ["romance"]],
    [/מסיבה|שמח|צבעוני|כיף|ילדים|קונפטי/, ["party", "balloons"]],
    [/בלונים|בלון/, ["balloons"]],
    [/מרוקאי|מזרחי|חינה|קשת/, ["hina"]],
    [/עדין|תינוק|בייבי/, ["baby"]],
    [/כחול|מלכותי|כוכב/, ["royal"]],
    [/עסקי|חברה|כנס|תאגיד/, ["corporate"]],
  ];
  var FONT_WORDS = [
    [/מודרני|נקי|מינימל/, "modern"], [/ילדים|שובב|כיף/, "playful"], [/מסורתי|תורני|דתי/, "traditional"],
    [/יוקרה|אלגנט|עדין/, "elegant"], [/נועז|בולט|חזק/, "bold"],
  ];

  function extract(prompt) {
    var p = " " + prompt + " ", out = {};
    var names = p.match(/(?:של|ל)\s*([א-ת]{2,})\s*(?:ו-?|&|\+)\s*([א-ת]{2,})/) || p.match(/\s([א-ת]{2,})\s*(?:&|\+)\s*([א-ת]{2,})/);
    if (names) out.couple = names[1] + " & " + names[2];
    var single = p.match(/(?:של|ל)\s*([א-ת]{2,})\s+(?:בת|בן)\s+(\d{1,3})/);
    if (single) out.single = single[1] + " " + (p.indexOf(" בת ") > -1 ? "בת " : "בן ") + single[2];
    var one = !out.couple && !out.single && p.match(/(?:מצוות?|הולדת|ברית|בריתה)\s+(?:של|ל)\s*([א-ת]{2,})/);
    if (one) out.name = one[1];
    var date = p.match(/(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?/);
    if (date) out.date = date[1] + "." + date[2] + (date[3] ? "." + date[3] : "");
    var place = p.match(/ב(?:אולם|גן|גני|מסעדת|מסעדה|בית|חוות|אחוזת|מתחם|וילה|יקב)\s+([^,.\n]+)/);
    if (place) out.place = place[0].slice(1).trim();
    var time = p.match(/(?:בשעה|שעה)\s*(\d{1,2}[:.]\d{2})/);
    if (time) out.time = time[1].replace(".", ":");
    return out;
  }

  function localDesign(prompt, event, product, current) {
    var text = prompt || "";
    // הצבע שהוזכר ראשון בטקסט קובע
    var palette = null, best = Infinity;
    COLOR_WORDS.forEach(function (cw) { var m = text.search(cw[0]); if (m > -1 && m < best) { best = m; palette = cw[1]; } });
    var picks = [];
    STYLE_WORDS.forEach(function (sw) { if (sw[0].test(text)) sw[1].forEach(function (t) { if (picks.indexOf(t) < 0) picks.push(t); }); });
    (S.EVENT_TEMPLATES[event] || S.EVENT_TEMPLATES.other).forEach(function (t) { if (picks.indexOf(t) < 0) picks.push(t); });
    var fontsPick = null;
    FONT_WORDS.forEach(function (fw) { if (!fontsPick && fw[0].test(text)) fontsPick = fw[1]; });

    var info = extract(text);
    var texts = Object.assign({}, current || S.defaultTexts(event, product));
    var who = info.couple || info.single || info.name;
    if (who) {
      if ("title" in texts && product !== "menu" && product !== "thanks") texts.title = who;
      if (product === "menu") texts.kicker = who;
      if (product === "thanks" || product === "tablenum") texts.footer = who;
    }
    if (info.date) {
      if (product === "invitation") texts.date = info.date + (info.time ? "\nקבלת פנים " + info.time : "");
      else if ("date" in texts) texts.date = info.date;
      else if (product === "sticker") texts.sub = info.date;
    }
    if (info.place && "details" in texts) texts.details = info.place;

    var variants = picks.slice(0, 4).map(function (tid, i) {
      var T = S.TEMPLATES[tid];
      var pal = i === 0 && palette ? palette : (i === 1 && palette && tid !== "modern" ? palette : T.palette);
      return {
        template: tid, palette: pal, fonts: i === 0 && fontsPick ? fontsPick : T.fonts,
        background: T.background, frame: T.frame, ornament: T.ornament, texts: texts,
      };
    });
    var msg = "הכנתי " + variants.length + " הצעות לפי התיאור" + (palette ? ", בצבעי " + S.PALETTES[palette].name : "") + (who ? ", עם השם " + who : "") + ". אפשר לבחור אחת ולהמשיך לערוך.";
    return { variants: variants, message: msg, source: "local" };
  }

  function sanitize(v, event, product, current) {
    var P = S.PRODUCTS[product], T = S.TEMPLATES[v.template] || S.TEMPLATES["classic-gold"];
    var texts = Object.assign({}, current || S.defaultTexts(event, product));
    P.fields.forEach(function (f) { if (v.texts && typeof v.texts[f[0]] === "string" && v.texts[f[0]].trim()) texts[f[0]] = v.texts[f[0]].slice(0, 600); });
    return {
      template: S.TEMPLATES[v.template] ? v.template : "classic-gold",
      palette: S.PALETTES[v.palette] ? v.palette : T.palette,
      fonts: S.FONTS[v.fonts] ? v.fonts : T.fonts,
      background: S.BACKGROUNDS[v.background] ? v.background : T.background,
      frame: S.FRAMES[v.frame] ? v.frame : T.frame,
      ornament: S.ORNAMENTS[v.ornament] ? v.ornament : T.ornament,
      texts: texts,
    };
  }

  function generate(prompt, event, product, current) {
    if (!window.siteApi || !window.siteApi.enabled()) {
      return new Promise(function (res) { setTimeout(function () { res(localDesign(prompt, event, product, current)); }, 700); });
    }
    var P = S.PRODUCTS[product];
    return window.siteApi.post("ai_design", {
      prompt: prompt, event: event, eventName: S.EVENTS[event].name, product: product, productName: P.name,
      fields: P.fields.map(function (f) { return { key: f[0], label: f[1], multiline: !!f[3] }; }),
      current: current || {},
      options: {
        templates: Object.keys(S.TEMPLATES).map(function (k) { return k + " (" + S.TEMPLATES[k].name + ")"; }),
        palettes: Object.keys(S.PALETTES).map(function (k) { return k + " (" + S.PALETTES[k].name + ")"; }),
        fonts: Object.keys(S.FONTS).map(function (k) { return k + " (" + S.FONTS[k].name + ")"; }),
        backgrounds: Object.keys(S.BACKGROUNDS), frames: Object.keys(S.FRAMES), ornaments: Object.keys(S.ORNAMENTS),
      },
    }).then(function (res) {
      var vs = (res.variants || []).slice(0, 4).map(function (v) { return sanitize(v, event, product, current); });
      if (!vs.length) throw new Error("empty");
      return { variants: vs, message: res.message || "", source: "claude" };
    }).catch(function () {
      var r = localDesign(prompt, event, product, current);
      r.message = "שירות ה-AI לא זמין כרגע, אז הכנתי הצעות בעצמי. " + r.message;
      return r;
    });
  }

  window.StudioAI = { generate: generate, localDesign: localDesign };
})();
