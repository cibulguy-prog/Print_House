/* קטלוג הסטודיו: אירועים, מוצרים, פלטות, גופנים, תבניות וטקסטים ברירת מחדל */
(function () {
  "use strict";

  var EVENTS = {
    wedding:   { name: "חתונה", icon: "i-rings" },
    barmitzva: { name: "בר מצווה", icon: "i-star" },
    batmitzva: { name: "בת מצווה", icon: "i-flower" },
    birthday:  { name: "יום הולדת", icon: "i-cake" },
    brit:      { name: "ברית / בריתה", icon: "i-baby" },
    hina:      { name: "חינה", icon: "i-arch" },
    corporate: { name: "אירוע חברה", icon: "i-briefcase" },
    other:     { name: "אירוע אחר", icon: "i-confetti" },
  };

  // מידות במ"מ. fields: מפתח, תווית, תפקיד טיפוגרפי, האם רב-שורתי
  var PRODUCTS = {
    invitation: {
      name: "הזמנה", desc: "A5 · ‏14.8×21 ס\"מ", w: 148, h: 210,
      qty: [50, 100, 200, 300, 500],
      fields: [
        ["kicker", "שורת פתיחה", "kicker"],
        ["title", "שמות / כותרת ראשית", "title"],
        ["sub", "שורת משנה", "sub"],
        ["date", "תאריך ושעה", "body", true],
        ["details", "מקום האירוע", "body", true],
        ["footer", "שורת סיום (הורים / אישור הגעה)", "detail", true],
      ],
    },
    menu: {
      name: "תפריט", desc: "‏10×21 ס\"מ", w: 100, h: 210,
      qty: [50, 100, 150, 250, 400],
      fields: [
        ["kicker", "שורה עליונה", "kicker"],
        ["title", "כותרת", "title"],
        ["body", "המנות (שורה שמתחילה ב-# היא כותרת)", "menu", true],
        ["footer", "שורה תחתונה", "detail"],
      ],
    },
    tablenum: {
      name: "מספרי שולחן", desc: "‏10×15 ס\"מ", w: 100, h: 150,
      qty: [10, 20, 30, 40, 60],
      fields: [
        ["kicker", "מילה מעל המספר", "kicker"],
        ["number", "מספר לדוגמה", "number"],
        ["footer", "שורה תחתונה", "detail"],
      ],
    },
    welcome: {
      name: "שלט כניסה", desc: "‏50×70 ס\"מ", w: 500, h: 700,
      qty: [1, 2, 3],
      fields: [
        ["kicker", "ברכה", "kicker"],
        ["title", "שמות / כותרת", "title"],
        ["sub", "שורת משנה", "sub"],
        ["date", "תאריך", "body"],
      ],
    },
    magnet: {
      name: "מגנט לאירוע", desc: "‏9×6.5 ס\"מ", w: 90, h: 65,
      qty: [100, 200, 300, 400, 500],
      fields: [
        ["title", "כותרת", "title"],
        ["date", "תאריך", "body"],
        ["footer", "שורה תחתונה", "detail"],
      ],
    },
    thanks: {
      name: "כרטיס תודה", desc: "‏10×15 ס\"מ", w: 100, h: 150,
      qty: [50, 100, 200, 300],
      fields: [
        ["title", "כותרת", "title"],
        ["body", "טקסט", "body", true],
        ["footer", "חתימה", "sub"],
      ],
    },
    sticker: {
      name: "מדבקה עגולה", desc: "קוטר 6 ס\"מ", w: 60, h: 60, round: true,
      qty: [50, 100, 200, 500],
      fields: [
        ["title", "כותרת", "title"],
        ["sub", "שורה שנייה", "sub"],
      ],
    },
  };

  var PALETTES = {
    "ivory-gold": { name: "שמנת וזהב",   bg: "#fbf6ec", bg2: "#f0e3c8", ink: "#3b2f1e", accent: "#b08433", accent2: "#e7d2a2" },
    "sage":       { name: "ירוק מרווה",   bg: "#f5f4ec", bg2: "#e1e8d3", ink: "#2c3828", accent: "#6b7f4f", accent2: "#c5d3a9" },
    "blush":      { name: "ורוד עתיק",    bg: "#fdf4f2", bg2: "#f5dad4", ink: "#4a2b30", accent: "#b9707b", accent2: "#ecc2ba" },
    "navy-gold":  { name: "כחול וזהב",    bg: "#14213d", bg2: "#22356a", ink: "#f6e6b8", accent: "#d4af37", accent2: "#3c5591" },
    "black-gold": { name: "שחור וזהב",    bg: "#141312", bg2: "#2b2621", ink: "#f5e7c4", accent: "#c9a24a", accent2: "#4b4134" },
    "burgundy":   { name: "בורדו",        bg: "#f8f1ea", bg2: "#ead5c9", ink: "#4b1420", accent: "#7c1d32", accent2: "#d9a6a0" },
    "terracotta": { name: "טרקוטה",       bg: "#f8efe5", bg2: "#ebd2bb", ink: "#4a2a1a", accent: "#c0623a", accent2: "#e5b47f" },
    "sky":        { name: "תכלת",         bg: "#f2f8fc", bg2: "#d4e9f6", ink: "#1c3a52", accent: "#3d8fc4", accent2: "#a9d2ec" },
    "rainbow":    { name: "צבעוני שמח",   bg: "#fffaf0", bg2: "#fff0d4", ink: "#2b2350", accent: "#ff4f8b", accent2: "#ffb703", accent3: "#22b8e6" },
    "lavender":   { name: "לבנדר",        bg: "#f7f4fb", bg2: "#e5daf3", ink: "#3a2a55", accent: "#8a6bbf", accent2: "#cfbbe9" },
    "emerald":    { name: "אמרלד",        bg: "#0f3b32", bg2: "#18584b", ink: "#f4ead2", accent: "#d6b56a", accent2: "#2b7a66" },
    "mono":       { name: "שחור-לבן",     bg: "#ffffff", bg2: "#efefef", ink: "#151515", accent: "#151515", accent2: "#c4c4c4" },
  };

  var FONTS = {
    classic:     { name: "קלאסי",     title: "Frank Ruhl Libre", titleW: 700, body: "Heebo", bodyW: 400 },
    elegant:     { name: "אלגנטי",    title: "Bellefair",        titleW: 400, body: "Assistant", bodyW: 400 },
    modern:      { name: "מודרני",    title: "Rubik",            titleW: 700, body: "Rubik", bodyW: 400 },
    playful:     { name: "שובב",      title: "Amatic SC",        titleW: 700, body: "Varela Round", bodyW: 400 },
    bold:        { name: "נועז",      title: "Suez One",         titleW: 400, body: "Assistant", bodyW: 400 },
    traditional: { name: "מסורתי",    title: "David Libre",      titleW: 700, body: "David Libre", bodyW: 400 },
    display:     { name: "תצוגה",     title: "Karantina",        titleW: 700, body: "Heebo", bodyW: 300 },
    friendly:    { name: "ידידותי",   title: "Secular One",      titleW: 400, body: "Varela Round", bodyW: 400 },
  };

  var BACKGROUNDS = {
    solid: "חלק", gradient: "מעבר צבע", watercolor: "צבעי מים", botanical: "בוטני", confetti: "קונפטי",
    stars: "כוכבים", balloons: "בלונים", arch: "קשת מזרחית", band: "פס עליון",
  };
  var FRAMES = { none: "ללא", thin: "קו דק", double: "קו כפול", deco: "ארט דקו", rounded: "מעוגלת", dots: "נקודות", ornate: "מעוטרת", arch: "קשת" };
  var ORNAMENTS = { none: "ללא", divider: "מפריד יהלום", leaves: "ענף עלים", hearts: "לבבות", stars: "כוכבים", flourish: "סלסול" };

  var TEMPLATES = {
    "classic-gold": { name: "זהב קלאסי",       background: "gradient",   frame: "ornate",  ornament: "divider",  palette: "ivory-gold", fonts: "classic" },
    "botanical":    { name: "בוטני רענן",       background: "botanical",  frame: "thin",    ornament: "leaves",   palette: "sage",       fonts: "elegant" },
    "modern":       { name: "מודרני נקי",       background: "solid",      frame: "none",    ornament: "divider",  palette: "mono",       fonts: "modern" },
    "boho":         { name: "בוהו טרקוטה",      background: "watercolor", frame: "rounded", ornament: "leaves",   palette: "terracotta", fonts: "elegant" },
    "royal":        { name: "כחול מלכותי",      background: "gradient",   frame: "deco",    ornament: "stars",    palette: "navy-gold",  fonts: "classic" },
    "romance":      { name: "רומנטי",           background: "watercolor", frame: "double",  ornament: "hearts",   palette: "blush",      fonts: "elegant" },
    "party":        { name: "מסיבה",            background: "confetti",   frame: "rounded", ornament: "stars",    palette: "rainbow",    fonts: "playful" },
    "hina":         { name: "קשת חינה",         background: "arch",       frame: "arch",    ornament: "flourish", palette: "burgundy",   fonts: "bold" },
    "noir":         { name: "שחור יוקרתי",      background: "solid",      frame: "deco",    ornament: "divider",  palette: "black-gold", fonts: "display" },
    "baby":         { name: "תכלת עדין",        background: "watercolor", frame: "dots",    ornament: "stars",    palette: "sky",        fonts: "friendly" },
    "emerald":      { name: "אמרלד וזהב",       background: "gradient",   frame: "deco",    ornament: "leaves",   palette: "emerald",    fonts: "elegant" },
    "balloons":     { name: "בלונים",           background: "balloons",   frame: "none",    ornament: "none",     palette: "rainbow",    fonts: "bold" },
    "lavender":     { name: "לבנדר פרחוני",     background: "botanical",  frame: "double",  ornament: "flourish", palette: "lavender",   fonts: "traditional" },
    "corporate":    { name: "עסקי",             background: "band",       frame: "none",    ornament: "none",     palette: "navy-gold",  fonts: "modern" },
  };

  var EVENT_TEMPLATES = {
    wedding:   ["classic-gold", "botanical", "romance", "boho", "noir", "emerald", "modern", "lavender"],
    barmitzva: ["royal", "noir", "classic-gold", "modern", "emerald", "party"],
    batmitzva: ["romance", "lavender", "botanical", "party", "classic-gold", "boho"],
    birthday:  ["party", "balloons", "modern", "noir", "romance", "baby"],
    brit:      ["baby", "botanical", "classic-gold", "lavender", "modern", "romance"],
    hina:      ["hina", "noir", "boho", "classic-gold", "emerald", "romance"],
    corporate: ["corporate", "modern", "noir", "royal", "emerald", "classic-gold"],
    other:     ["classic-gold", "botanical", "party", "modern", "romance", "royal"],
  };

  var PAPERS = ["כרומו מט 350 גרם", "כרומו מבריק 350 גרם", "נייר ממוחזר / קראפט", "נייר פנינה (מטאלי)", "נייר כותנה יוקרתי", "לא בטוח/ה — המליצו לי"];
  var FINISHES = ["ללא", "למינציה מט", "למינציה מבריקה", "הטבעת זהב / כסף (פויל)", "חיתוך פינות מעוגלות", "לא בטוח/ה — המליצו לי"];

  // טקסטים ברירת מחדל
  var EV_LINES = {
    wedding:   { kicker: "בשמחה ובהתרגשות נתכבד להזמינכם", title: "נועה & איתי", sub: "לחגוג עימנו את חתונתנו", footer: "הורי הכלה · הורי החתן", thanks: "תודה שחגגתם איתנו!", sticker: "נועה & איתי" },
    barmitzva: { kicker: "בשמחה רבה נתכבד להזמינכם", title: "יונתן", sub: "לחגוג את בר המצווה של בננו", footer: "משפחת כהן", thanks: "תודה שבאתם לשמוח איתנו!", sticker: "יונתן · בר מצווה" },
    batmitzva: { kicker: "בשמחה רבה נתכבד להזמינכם", title: "מאיה", sub: "לחגוג את בת המצווה של בתנו", footer: "משפחת לוי", thanks: "תודה שחגגתם איתי!", sticker: "מאיה · בת מצווה" },
    birthday:  { kicker: "בואו לחגוג איתנו!", title: "רוני בת 6", sub: "מסיבת יום הולדת", footer: "נשמח לאישור הגעה", thanks: "תודה שבאתם לחגוג!", sticker: "רוני 6" },
    brit:      { kicker: "בשמחה ובהודיה לבורא עולם", title: "ברית מילה", sub: "לבננו היקר", footer: "ההורים המאושרים", thanks: "תודה שחגגתם איתנו", sticker: "ברוך הבא" },
    hina:      { kicker: "בשמחה נזמינכם לערב", title: "החינה של שירן & דניאל", sub: "ערב של שמחה, מסורת וריקודים", footer: "המשפחות המאושרות", thanks: "תודה שחגגתם איתנו", sticker: "חינה · שירן & דניאל" },
    corporate: { kicker: "הנהלת החברה מתכבדת להזמינכם", title: "ערב הוקרה שנתי", sub: "לעובדים ולשותפים", footer: "נא לאשר הגעה", thanks: "תודה על שנה מצוינת", sticker: "ערב הוקרה 2026" },
    other:     { kicker: "בשמחה נזמינכם", title: "האירוע שלנו", sub: "ערב של שמחה ואהבה", footer: "נשמח לראותכם", thanks: "תודה שבאתם!", sticker: "תודה!" },
  };

  function defaultTexts(event, product) {
    var L = EV_LINES[event] || EV_LINES.other;
    var date = "יום חמישי, 11 ביוני 2026\nקבלת פנים 19:30";
    var place = "גני האירועים, ראשון לציון";
    switch (product) {
      case "invitation": return { kicker: L.kicker, title: L.title, sub: L.sub, date: date, details: place, footer: L.footer };
      case "menu": return {
        kicker: L.title, title: "תפריט",
        body: "# ראשונות\nסלט עלים עם אגסים ואגוזים\nקרפצ'יו בקר עם שמן כמהין\n\n# עיקריות\nפילה מוסר ברוטב לימון\nאנטריקוט על הגריל\n\n# קינוחים\nפונדנט שוקולד\nסורבה פירות יער",
        footer: "בתיאבון!" };
      case "tablenum": return { kicker: "שולחן", number: "12", footer: L.title };
      case "welcome": return { kicker: "ברוכים הבאים", title: L.title, sub: L.sub, date: "11.06.2026" };
      case "magnet": return { title: L.sticker, date: "11.06.2026", footer: "תודה שחגגתם איתנו" };
      case "thanks": return { title: "תודה!", body: L.thanks + "\nהנוכחות שלכם הפכה את היום שלנו למיוחד.", footer: L.title };
      case "sticker": return { title: L.sticker, sub: "11.06.26" };
    }
    return {};
  }

  // מפרט קבצים לדפוס של בית הדפוס: 300DPI, גלישה (בליד) של 3–5 מ"מ מכל צד,
  // וטקסט ומסגרות במרחק 3–5 מ"מ לפחות מקו החיתוך. הסטודיו עובד לפי הערכים המחמירים.
  var PRINT = { dpi: 300, bleedMm: 3, safeMm: 5 };

  window.STUDIO = {
    PRINT: PRINT, EVENTS: EVENTS, PRODUCTS: PRODUCTS, PALETTES: PALETTES, FONTS: FONTS, BACKGROUNDS: BACKGROUNDS,
    FRAMES: FRAMES, ORNAMENTS: ORNAMENTS, TEMPLATES: TEMPLATES, EVENT_TEMPLATES: EVENT_TEMPLATES,
    PAPERS: PAPERS, FINISHES: FINISHES, defaultTexts: defaultTexts,
  };
})();
