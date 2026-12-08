/*
 * הגדרות האתר — הקובץ היחיד שבעל העסק צריך לערוך.
 *
 * API_URL: כתובת ה-Web App של Google Apps Script (ראו README.md, שלב 2).
 *   כל עוד הכתובת ריקה, האתר עובד ב"מצב הדגמה": ה-AI פועל מקומית בדפדפן
 *   והזמנות לא נשלחות (מוצגת הודעה מתאימה).
 */
window.SITE_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbySOw9x85R7kOUmLTpt6rHyG9BFUApDJ1yluHeneQz3g3cw8p3B9tUaujhC1Ivx1PZf/exec",

  business: {
    name: "א.ס. איתם סחר בע\"מ",
    phone: "03-9515333",
    phoneIntl: "+97239515333",
    fax: "03-9614448",
    email: "Miki@as-itam.co.il",
    whatsapp: "", // לדוגמה: "972501234567" — ריק = הכפתור לא יוצג
    address: "אליהו איתן 3, בית גירון, א.ת. החדש, ראשון לציון 7570305",
    mapsQuery: "אליהו איתן 3 ראשון לציון",
  },

  // שעות פעילות. 0 = ראשון ... 6 = שבת. null = סגור.
  hours: [
    ["07:30", "19:30"],
    ["07:30", "19:30"],
    ["07:30", "19:30"],
    ["07:30", "19:30"],
    ["07:30", "19:30"],
    ["09:00", "13:00"],
    null,
  ],
};
