/**
 * א.ס. איתם — תשתית תשלומים (אשראי וביט)
 * ------------------------------------------------------------
 * הקובץ הזה הוא קובץ נוסף באותו פרויקט Apps Script של האתר (ליד Code.gs).
 * כל עוד PAYMENT_PROVIDER ריק, התשלומים כבויים: דף התשלום מציג "תשלום מקוון יופעל בקרוב".
 *
 * עקרונות האבטחה:
 *   1. פרטי כרטיס אשראי לא עוברים באתר ולא בשרת הזה בכלל. הלקוח מקליד אותם רק בדף התשלום
 *      המאובטח של חברת הסליקה (PCI-DSS). אצלנו נשמרים רק סכום, סטטוס, מספר אישור ו-4 ספרות אחרונות.
 *   2. קישור תשלום חתום ב-HMAC-SHA256 עם סוד שנמצא רק ב-Script Properties. אי אפשר לנחש קישור
 *      של הזמנה אחרת, ואי אפשר לשנות בו את הסכום. שינוי מחיר בגיליון מבטל את הקישור הקודם.
 *   3. הסכום לתשלום נלקח תמיד מהגיליון, אף פעם לא מהדפדפן.
 *   4. עסקה מסומנת "שולם" רק אחרי בדיקה ישירה מול חברת הסליקה (שרת מול שרת) ובדיקה שהסכום תואם.
 *      הודעה מהדפדפן ("חזרתי מהתשלום") לא נחשבת כאישור.
 *   5. כל הסודות (מפתחות API של חברת הסליקה) רק ב-Script Properties. לא בקוד ולא בגיטהאב.
 *
 * הגדרות (Project Settings → Script Properties):
 *   PAYMENT_PROVIDER   — ריק = כבוי · demo = מצב בדיקה (בלי כסף אמיתי) · grow = Grow (משולם)
 *   SITE_URL           — כתובת האתר, למשל https://www.asitam.co.il (בלי / בסוף)
 *   PAY_METHODS        — אמצעי תשלום פעילים, ברירת מחדל: card,bit
 *   PAY_LINK_SECRET    — נוצר אוטומטית ב-setupPayments(). לא לשתף. החלפה שלו מבטלת את כל הקישורים הקיימים.
 *   GROW_USER_ID, GROW_PAGE_CODE_CARD, GROW_PAGE_CODE_BIT, GROW_ENV — פרטי Grow (ראו המתאם grow למטה). מגיעים מ-Grow, לא לשתף.
 *
 * הפעלה ראשונה: להריץ פעם אחת את setupPayments() מהעורך.
 * מאותו רגע, כשמזינים מחיר בעמודה "הצעת מחיר (₪)" בגיליון ההזמנות, נוצר אוטומטית קישור תשלום
 * בעמודה "קישור לתשלום". את הקישור שולחים ללקוח.
 */

var PAY_SHEET = 'תשלומים';
var PAY_HEADERS = ['מזהה תשלום', 'מספר פנייה', 'נוצר', 'אמצעי', 'סכום (₪)', 'סטטוס', 'חברת סליקה', 'מזהה עסקה', '4 ספרות', 'מספר אישור', 'עודכן', 'חתימת callback', 'טוקן תהליך'];
var COL_PRICE = 'הצעת מחיר (₪)';
var COL_LINK = 'קישור לתשלום';
var COL_PAID = 'שולם';
var COL_STATUS = 'סטטוס';
var METHOD_NAMES = { card: 'כרטיס אשראי', bit: 'ביט' };

/* ================================================================ מתאמי חברות סליקה
 * כל מתאם מממש שתי פונקציות:
 *   createSession(p) → { url, ref }
 *       p = { paymentId, orderId, amount, method, customer: {name, email, phone}, successUrl, cancelUrl, callbackUrl }
 *       מחזיר כתובת של דף תשלום מאובטח אצל חברת הסליקה (שם הלקוח מקליד אשראי או מאשר בביט).
 *   confirm(payment, params) → { status: 'paid'|'failed'|'pending', ref, amount, last4, approval }
 *       חייב לשאול את חברת הסליקה ישירות (UrlFetchApp) מה מצב העסקה. לא לסמוך על params בלבד.
 * hosts: רשימת הדומיינים שמותר להפנות אליהם את הלקוח.
 */
var PAY_PROVIDERS = {

  // מצב בדיקה: דף תשלום מדומה באתר עצמו, בלי כסף אמיתי. לבדיקת כל התהליך לפני חיבור חברת סליקה.
  demo: {
    label: 'מצב בדיקה',
    methods: ['card', 'bit'],
    hosts: [],          // הדף המדומה נמצא באתר עצמו (SITE_URL)
    createSession: function (p) {
      return { url: siteUrl_() + '/pay.html#o=' + p.orderId + '&t=' + p.token + '&demo=' + p.paymentId, ref: 'DEMO-' + p.paymentId };
    },
    confirm: function (payment, params) {
      // במצב בדיקה ה"חברה" היא השרת עצמו: params.result מגיע רק מ-payDemo_ שבודק את החתימה.
      return { status: params.result === 'approve' ? 'paid' : 'failed', ref: payment.ref, amount: payment.amount,
        last4: payment.method === 'card' ? '0000' : '', approval: params.result === 'approve' ? 'TEST' : '' };
    },
  },

  /* Grow (משולם) — אשראי וביט בדף התשלום המאובטח של Grow.
   * תיעוד: https://developers.grow.business/reference/introduction
   * Script Properties:
   *   GROW_USER_ID        — מזהה העסק (userId) שמקבלים מ-Grow
   *   GROW_PAGE_CODE_CARD — pageCode של דף התשלום באשראי
   *   GROW_PAGE_CODE_BIT  — pageCode של דף התשלום בביט (ב-Grow לכל אמצעי תשלום יש pageCode משלו)
   *   GROW_ENV            — sandbox (ברירת מחדל, סביבת בדיקות) או live אחרי ש-Grow מאשרים מעבר לייצור
   * ביט: ל-Grow אין סביבת בדיקה לביט. תשלום בביט הוא תמיד כסף אמיתי.
   */
  grow: {
    label: 'Grow',
    methods: ['card', 'bit'],
    hosts: [],
    hostSuffixes: ['meshulam.co.il', 'grow.link', 'grow.business'],
    createSession: function (p) {
      var pageCode = growPageCode_(p.method);
      var payload = {
        pageCode: pageCode,
        userId: growProp_('GROW_USER_ID'),
        chargeType: '1',
        sum: Number(p.amount).toFixed(2),
        successUrl: p.successUrl,
        cancelUrl: p.cancelUrl,
        notifyUrl: p.callbackUrl,
        description: 'הזמנה ' + p.orderId,
        cField1: p.paymentId,
        cField2: p.orderId,
      };
      var name = growText_(p.customer.name);
      if (name.split(' ').length >= 2) payload['pageField[fullName]'] = name;
      var phone = String(p.customer.phone || '').replace(/\D/g, '').replace(/^972/, '0');
      if (/^05\d{8}$/.test(phone)) payload['pageField[phone]'] = phone;
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.customer.email || ''))) payload['pageField[email]'] = String(p.customer.email);
      var j = growCall_('createPaymentProcess', payload);
      var d = j.data || {};
      if (!d.url || !d.processId || !d.processToken) throw new Error('Grow: תשובה לא צפויה ביצירת תשלום');
      return { url: String(d.url), ref: String(d.processId), token: String(d.processToken) };
    },
    confirm: function (payment, params) {
      var pageCode = growPageCode_(payment.method === METHOD_NAMES.bit ? 'bit' : 'card');
      var cb = growFlatten_(params);
      var fromCallback = !!(cb.processId || cb.transactionId);
      if (fromCallback) {
        // ההודעה חייבת להתאים לתהליך שאנחנו יצרנו (processToken ידוע רק לנו ול-Grow)
        if (String(cb.processId) !== payment.ref || !safeEqual_(String(cb.processToken || ''), payment.procToken)) return { status: 'pending' };
        if (cb.customFields_cField1 && cb.customFields_cField1 !== payment.id) return { status: 'pending' };
      }
      // בדיקה ישירה מול Grow, בלי לסמוך על ההודעה בלבד
      var tx = null;
      try {
        var info = growCall_('getPaymentProcessInfo', { pageCode: pageCode, processId: payment.ref, processToken: payment.procToken });
        tx = growPaidTx_(info.data);
      } catch (err) { console.warn('Grow getPaymentProcessInfo: ' + err); }
      if (!tx && fromCallback && growIsPaid_(cb)) tx = cb;   // ההודעה כבר אומתה ב-k הסודי וב-processToken
      if (!tx) return { status: 'pending' };
      if (fromCallback) {
        // Grow דורשים לאשר קבלה של כל עסקה מוצלחת. לא משנה את העסקה עצמה.
        try { var a = { pageCode: pageCode }; Object.keys(cb).forEach(function (k) { if (k.indexOf('_') < 0 && k !== 'pay_cb') a[k] = cb[k]; });
          growCall_('approveTransaction', a); } catch (err) { console.warn('Grow approveTransaction: ' + err); }
      }
      return { status: 'paid', ref: String(tx.transactionId || payment.ref), amount: Number(tx.sum),
        last4: tx.cardSuffix || '', approval: tx.asmachta || '' };
    },
  },
};

/* ================================================================ הגדרה */

/** להריץ פעם אחת מהעורך. בטוח להריץ שוב. */
function setupPayments() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PAY_LINK_SECRET')) props.setProperty('PAY_LINK_SECRET', randomHex_(32));
  if (!props.getProperty('PAY_METHODS')) props.setProperty('PAY_METHODS', 'card,bit');
  var orders = getSheet_();
  ensureCols_(orders, [COL_LINK, COL_PAID]);
  paySheet_();
  // יצירת קישור אוטומטית כשבעל העסק מזין מחיר
  var ssId = orders.getParent().getId();
  var exists = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'onOrdersEdit'; });
  if (!exists) ScriptApp.newTrigger('onOrdersEdit').forSpreadsheet(ssId).onEdit().create();
  Logger.log('תשלומים: ' + (props.getProperty('PAYMENT_PROVIDER') || 'כבוי (PAYMENT_PROVIDER ריק)'));
  if (!props.getProperty('SITE_URL')) Logger.log('חסר SITE_URL ב-Script Properties: בלי זה אי אפשר לבנות קישורי תשלום.');
}

/** טריגר: הזנת מחיר בגיליון ההזמנות יוצרת (או מעדכנת) את קישור התשלום. */
function onOrdersEdit(e) {
  var sh = e.range.getSheet();
  if (sh.getSheetId() !== getSheet_().getSheetId() || e.range.getRow() < 2) return;
  var map = headerIndex_(sh);
  if (e.range.getColumn() > map[COL_PRICE] || e.range.getLastColumn() < map[COL_PRICE]) return;
  for (var r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
    var id = String(sh.getRange(r, map['מספר פנייה']).getValue());
    var amount = parseAmount_(sh.getRange(r, map[COL_PRICE]).getValue());
    sh.getRange(r, map[COL_LINK]).setValue(id && amount ? paymentLink(id) : '');
  }
}

/** מחזיר קישור תשלום להזמנה לפי המחיר שבגיליון. אפשר להריץ ידנית: paymentLink('100023'). */
function paymentLink(orderId) {
  var o = findOrder_(orderId);
  if (!o) throw new Error('הזמנה ' + orderId + ' לא נמצאה');
  if (!o.amount) throw new Error('אין מחיר בעמודה "' + COL_PRICE + '"');
  // הטוקן בחלק שאחרי # : הוא לא נשלח לשרתים ולא נרשם ביומנים של אתרים אחרים
  return siteUrl_() + '/pay.html#o=' + o.id + '&t=' + linkToken_(o.id, o.amount);
}

/* ================================================================ פעולות מהאתר */

function paymentAction_(action, d) {
  rateLimit_('pay', 2000);
  if (action === 'pay_init') return payInit_(d);
  if (action === 'pay_start') return payStart_(d);
  if (action === 'pay_status') return payStatus_(d);
  if (action === 'pay_demo') return payDemo_(d);
  return { ok: false, error: 'unknown action' };
}

function payInit_(d) {
  var o = authOrder_(d);
  var p = provider_();
  return {
    ok: true, orderId: o.id, amount: o.amount, product: o.product, quantity: o.quantity,
    firstName: String(o.name || '').split(' ')[0],          // רק שם פרטי: לא חושפים טלפון/דוא"ל בדף
    paid: !!o.paidAt, enabled: !!p, demo: providerName_() === 'demo',
    methods: p ? allowedMethods_(p) : [],
  };
}

function payStart_(d) {
  var o = authOrder_(d);
  if (o.paidAt) return { ok: false, error: 'ההזמנה כבר שולמה' };
  var p = provider_();
  if (!p) return { ok: false, error: 'תשלום מקוון עדיין לא פעיל' };
  var method = String(d.method || '');
  if (allowedMethods_(p).indexOf(method) < 0) return { ok: false, error: 'אמצעי תשלום לא זמין' };

  var paymentId = randomHex_(12);
  var cbSecret = randomHex_(24);
  var base = siteUrl_() + '/pay.html#o=' + o.id + '&t=' + d.t;
  var session = p.createSession({
    paymentId: paymentId, orderId: o.id, token: d.t, amount: o.amount, method: method,
    customer: { name: o.name, email: o.email, phone: o.phone },
    successUrl: base + '&back=1', cancelUrl: base + '&back=1',
    callbackUrl: ScriptApp.getService().getUrl() + '?pay_cb=' + paymentId + '&k=' + cbSecret,
  });
  if (!safeRedirect_(session.url, p)) throw new Error('כתובת תשלום לא מורשית');

  paySheet_().appendRow([paymentId, o.id, new Date(), METHOD_NAMES[method] || method, o.amount, 'ממתין', providerName_(),
    session.ref || '', '', '', new Date(), sha256_(cbSecret), session.token || '']);
  return { ok: true, url: session.url };
}

function payStatus_(d) {
  var o = authOrder_(d);
  var last = lastPayment_(o.id);
  if (!o.paidAt && last && last.status === 'ממתין') {
    // הלקוח חזר מדף התשלום: בודקים מול חברת הסליקה (לא סומכים על הדפדפן)
    var p = provider_();
    if (p && providerName_() !== 'demo') { try { applyResult_(last, p.confirm(last, {})); } catch (err) { console.warn(err); } }
    o = findOrder_(o.id); last = lastPayment_(o.id);
  }
  return { ok: true, paid: !!o.paidAt, status: last ? last.status : '', method: last ? last.method : '' };
}

/** מצב בדיקה בלבד: "חברת סליקה" מדומה מאשרת או דוחה. */
function payDemo_(d) {
  if (providerName_() !== 'demo') return { ok: false, error: 'not in demo mode' };
  var o = authOrder_(d);
  var pay = findPayment_(String(d.paymentId || ''));
  if (!pay || pay.orderId !== o.id) return { ok: false, error: 'תשלום לא נמצא' };
  applyResult_(pay, PAY_PROVIDERS.demo.confirm(pay, { result: d.result === 'approve' ? 'approve' : 'decline' }));
  return payStatus_(d);
}

/** הודעה מחברת הסליקה (callback/webhook). נקרא מ-doPost/doGet כשיש pay_cb בכתובת. */
function paymentCallback_(e) {
  var pay = findPayment_(String(e.parameter.pay_cb || ''));
  // בדיקת הסוד החד-פעמי של התשלום הזה (נשמר אצלנו רק כ-hash)
  if (!pay || !safeEqual_(sha256_(String(e.parameter.k || '')), pay.cbHash)) return { ok: false };
  var p = provider_();
  if (!p) return { ok: false };
  var params = {};
  Object.keys(e.parameter || {}).forEach(function (k) { if (k !== 'k') params[k] = e.parameter[k]; });
  try { if (e.postData && e.postData.contents) params._body = e.postData.contents; } catch (err) {}
  applyResult_(pay, p.confirm(pay, params));   // confirm חייב לבדוק מול חברת הסליקה עצמה
  return { ok: true };
}

/* ================================================================ עדכון תוצאה */

function applyResult_(pay, res) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    pay = findPayment_(pay.id);                       // קריאה מחדש בתוך הנעילה
    if (!pay || pay.status === 'שולם') return;        // פעם אחת בלבד, גם אם ההודעה חוזרת
    var status = res.status === 'paid' ? 'שולם' : res.status === 'failed' ? 'נכשל' : 'ממתין';
    if (status === 'שולם' && Math.abs(Number(res.amount) - Number(pay.amount)) > 0.009) {
      status = 'סכום לא תואם';                        // לא מסמנים כשולם: בעל העסק בודק ידנית
    }
    var sh = paySheet_(), r = pay.row;
    sh.getRange(r, 6).setValue(status);
    if (res.ref) sh.getRange(r, 8).setValue(String(res.ref));
    sh.getRange(r, 9).setValue(res.last4 ? "'" + String(res.last4).replace(/\D/g, '').slice(-4) : '');
    sh.getRange(r, 10).setValue(res.approval ? String(res.approval).slice(0, 30) : '');
    sh.getRange(r, 11).setValue(new Date());

    if (status === 'שולם' || status === 'סכום לא תואם') {
      var o = findOrder_(pay.orderId);
      var osh = getSheet_(), map = headerIndex_(osh);
      if (status === 'שולם') {
        osh.getRange(o.row, map[COL_PAID]).setValue(new Date());
        osh.getRange(o.row, map[COL_STATUS]).setValue('שולם');
      }
      var owner = PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL') || DEFAULT_OWNER;
      var subj = (status === 'שולם' ? 'התקבל תשלום' : 'בדיקה נדרשת: סכום תשלום לא תואם') + ' · ' + orderSubject_(o.id, o.name);
      MailApp.sendEmail(owner, subj, 'הזמנה ' + o.id + ' · ' + o.name + '\nסכום: ₪' + pay.amount + '\nאמצעי: ' + pay.method +
        '\nסטטוס: ' + status + (providerName_() === 'demo' ? '\n(מצב בדיקה, לא כסף אמיתי)' : ''), { name: 'האתר — תשלומים' });
    }
  } finally { lock.releaseLock(); }
}

/* ================================================================ Grow */

function growProp_(k) {
  var v = String(PropertiesService.getScriptProperties().getProperty(k) || '').trim();
  if (!v) throw new Error('חסר ' + k + ' ב-Script Properties');
  return v;
}
function growPageCode_(method) { return growProp_(method === 'bit' ? 'GROW_PAGE_CODE_BIT' : 'GROW_PAGE_CODE_CARD'); }
function growBase_() {
  var env = String(PropertiesService.getScriptProperties().getProperty('GROW_ENV') || 'sandbox').trim();
  return env === 'live' ? 'https://secure.meshulam.co.il/api/light/server/1.0/' : 'https://sandbox.meshulam.co.il/api/light/server/1.0/';
}
/** Grow לא מקבלים תווים מיוחדים בשדות */
function growText_(s) { return String(s || '').replace(/[^\u0590-\u05FFa-zA-Z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }

function growCall_(method, payload) {
  var res = UrlFetchApp.fetch(growBase_() + method, { method: 'post', payload: payload, muteHttpExceptions: true });
  var j; try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('Grow ' + method + ': HTTP ' + res.getResponseCode()); }
  if (Number(j.status) !== 1) throw new Error('Grow ' + method + ': ' + (j.err && (j.err.message || JSON.stringify(j.err)) || 'שגיאה'));
  return j;
}

/** הודעת Grow מגיעה כטופס (data[asmachta]=...) או כ-JSON. מחזיר אובייקט שטוח: asmachta, customFields_cField1 ... */
function growFlatten_(params) {
  var out = {};
  var put = function (k, v) {
    k = String(k).replace(/^data\[/, '').replace(/\]\[/g, '_').replace(/[\[\]]/g, '');
    if (v !== null && typeof v === 'object') Object.keys(v).forEach(function (kk) { put(k + '_' + kk, v[kk]); });
    else out[k] = String(v == null ? '' : v);
  };
  Object.keys(params || {}).forEach(function (k) { if (k !== '_body') put(k, params[k]); });
  if (params && params._body && !out.processId) {
    try { var j = JSON.parse(params._body); Object.keys(j.data || j).forEach(function (k) { put(k, (j.data || j)[k]); }); } catch (e) {}
  }
  return out;
}

/** statusCode 2 = שולם ב-Grow */
function growIsPaid_(t) { return t && (String(t.statusCode) === '2' || String(t.status) === 'שולם'); }

/** מוצא בתשובת getPaymentProcessInfo עסקה ששולמה (המבנה בתיעוד לא מפורט, לכן בודקים כמה צורות) */
function growPaidTx_(data) {
  if (!data) return null;
  var list = [].concat(data.transactions || [], data.transaction || [], [data]);
  for (var i = 0; i < list.length; i++) if (growIsPaid_(list[i]) && list[i].sum != null) return list[i];
  return null;
}

/* ================================================================ עזרים */

function authOrder_(d) {
  var id = String(d.o || '').replace(/\D/g, '').slice(0, 10);
  var t = String(d.t || '');
  var o = id && t ? findOrder_(id) : null;
  // אותה הודעה בכל מקרה, כדי שלא יהיה אפשר לברר אילו מספרי הזמנה קיימים
  if (!o || !o.amount || !safeEqual_(t, linkToken_(o.id, o.amount))) throw new Error('קישור התשלום לא תקין או שפג תוקפו. פנו אלינו ונשלח קישור חדש.');
  return o;
}

function findOrder_(id) {
  var sh = getSheet_(), map = headerIndex_(sh), last = sh.getLastRow();
  if (last < 2) return null;
  var vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
  for (var i = 0; i < vals.length; i++) {
    var v = vals[i];
    if (String(v[map['מספר פנייה'] - 1]) !== String(id)) continue;
    var g = function (h) { return map[h] ? v[map[h] - 1] : ''; };
    return { row: i + 2, id: String(id), name: String(g('שם')), phone: String(g('טלפון')), email: String(g('דוא"ל')),
      product: String(g('מוצר')), quantity: g('כמות'), amount: parseAmount_(g(COL_PRICE)), paidAt: g(COL_PAID) || '' };
  }
  return null;
}

function findPayment_(pid) {
  if (!/^[0-9a-f]{24}$/.test(pid)) return null;
  var all = payments_();
  for (var i = 0; i < all.length; i++) if (all[i].id === pid) return all[i];
  return null;
}

function lastPayment_(orderId) {
  var list = payments_().filter(function (p) { return p.orderId === String(orderId); });
  return list.length ? list[list.length - 1] : null;
}

function payments_() {
  var sh = paySheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, PAY_HEADERS.length).getValues().map(function (v, i) {
    return { row: i + 2, id: String(v[0]), orderId: String(v[1]), method: String(v[3]), amount: Number(v[4]), status: String(v[5]),
      provider: String(v[6]), ref: String(v[7]), cbHash: String(v[11]), procToken: String(v[12] || '') };
  });
}

function paySheet_() {
  var ss = getSheet_().getParent();
  var sh = ss.getSheetByName(PAY_SHEET);
  if (!sh) {
    sh = ss.insertSheet(PAY_SHEET);
    sh.appendRow(PAY_HEADERS);
    sh.setFrozenRows(1); sh.setRightToLeft(true);
    sh.getRange(1, 1, 1, PAY_HEADERS.length).setFontWeight('bold').setBackground('#14183a').setFontColor('#ffffff');
    sh.hideColumns(PAY_HEADERS.length - 1, 2);   // עמודות טכניות שלא מעניינות את בעל העסק
  }
  return sh;
}

function ensureCols_(sh, names) {
  var map = headerIndex_(sh), lastCol = sh.getLastColumn();
  names.forEach(function (n) {
    if (map[n]) return;
    lastCol++;
    sh.getRange(1, lastCol).setValue(n).setFontWeight('bold').setBackground('#14183a').setFontColor('#ffffff');
  });
}

function headerIndex_(sh) {
  var row = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0], m = {};
  row.forEach(function (h, i) { if (h !== '' && !m[h]) m[String(h)] = i + 1; });
  return m;
}

function providerName_() { return String(PropertiesService.getScriptProperties().getProperty('PAYMENT_PROVIDER') || '').trim(); }
function provider_() { return PAY_PROVIDERS[providerName_()] || null; }
function allowedMethods_(p) {
  var want = String(PropertiesService.getScriptProperties().getProperty('PAY_METHODS') || 'card,bit').split(',').map(function (s) { return s.trim(); });
  return p.methods.filter(function (m) { return want.indexOf(m) >= 0; });
}

function siteUrl_() {
  var u = String(PropertiesService.getScriptProperties().getProperty('SITE_URL') || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(u)) throw new Error('SITE_URL חסר או לא מתחיל ב-https:// (Script Properties)');
  return u;
}

function safeRedirect_(url, p) {
  var m = /^https:\/\/([^\/:?#]+)(?:[\/?#]|$)/.exec(String(url || ''));
  if (!m) return false;
  var host = m[1].toLowerCase(), site = /^https:\/\/([^\/:?#]+)/.exec(siteUrl_())[1].toLowerCase();
  if (host === site || (p.hosts || []).indexOf(host) >= 0) return true;
  return (p.hostSuffixes || []).some(function (s) { return host === s || host.slice(-(s.length + 1)) === '.' + s; });
}

function parseAmount_(v) {
  var n = typeof v === 'number' ? v : Number(String(v || '').replace(/[^\d.]/g, ''));
  return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

function linkToken_(orderId, amount) {
  var secret = PropertiesService.getScriptProperties().getProperty('PAY_LINK_SECRET');
  if (!secret) throw new Error('יש להריץ setupPayments() פעם אחת');
  var sig = Utilities.computeHmacSha256Signature(String(orderId) + '|' + Math.round(Number(amount) * 100), secret);
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '').slice(0, 32);
}

function sha256_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

// השוואה בזמן קבוע: לא חושפת דרך מדידת זמנים כמה תווים נכונים
function safeEqual_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0 && a.length > 0;
}

function randomHex_(bytes) {
  var s = '';
  while (s.length < bytes * 2) s += Utilities.getUuid().replace(/-/g, '');
  return s.slice(0, bytes * 2);
}
