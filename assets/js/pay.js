/* דף תשלום: מציג את פרטי ההזמנה ומעביר לדף התשלום המאובטח של חברת הסליקה.
 * הסכום תמיד מגיע מהשרת (מהגיליון), ואישור תשלום נקבע רק בשרת. הדף לא נוגע בפרטי אשראי. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "asitam_pay";
  var nf = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS" });

  // הטוקן מגיע אחרי # (לא נשלח לשרתים). שומרים אותו ללשונית הזו בלבד ומנקים מהכתובת.
  var q = {};
  location.hash.replace(/^#/, "").split("&").forEach(function (kv) {
    var i = kv.indexOf("="); if (i > 0) q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
  });
  var ref = null;
  if (q.o && q.t) {
    ref = { o: String(q.o).replace(/\D/g, ""), t: String(q.t).replace(/[^\w-]/g, "") };
    try { sessionStorage.setItem(KEY, JSON.stringify(ref)); } catch (e) {}
    if (history.replaceState) history.replaceState(null, "", location.pathname);
  } else {
    try { ref = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { ref = null; }
  }
  var demoId = q.demo && /^[0-9a-f]{24}$/.test(q.demo) ? q.demo : "";
  var back = q.back === "1";

  function show(id, on) { $(id).hidden = !on; }
  function status(id, text, on) { var el = $(id); if (text != null) el.textContent = text; el.classList.toggle("show", on !== false); }
  function fail(msg) { status("pay-loading", null, false); status("pay-error", msg); }
  function api(action, extra) {
    var data = { o: ref.o, t: ref.t };
    Object.keys(extra || {}).forEach(function (k) { data[k] = extra[k]; });
    return window.siteApi.post(action, data);
  }
  function busy(on) { document.querySelectorAll(".pay button").forEach(function (b) { b.disabled = on; }); }

  function paidView(method) {
    show("pay-methods", false); show("pay-demo", false); status("pay-soon", null, false);
    status("pay-done", "התשלום התקבל. תודה! " + (method ? "(" + method + ") " : "") + "נעדכן אתכם כשההזמנה מוכנה.");
  }

  function render(info) {
    status("pay-loading", null, false);
    show("pay-box", true);
    $("pay-hello").textContent = info.firstName ? "שלום " + info.firstName + ", אלה פרטי ההזמנה שלך:" : "אלה פרטי ההזמנה:";
    $("pay-order").textContent = info.orderId;
    $("pay-product").textContent = [info.product, info.quantity ? info.quantity + " יח'" : ""].filter(Boolean).join(" · ");
    $("pay-amount").textContent = nf.format(info.amount);
    if (info.paid) return paidView();
    if (!info.enabled) return status("pay-soon");
    show("pay-methods", true);
    info.methods.forEach(function (m) { var b = document.querySelector('[data-method="' + m + '"]'); if (b) b.hidden = false; });
    if (info.demo && demoId) { show("pay-methods", false); show("pay-demo", true); }
  }

  function checkStatus() {
    return api("pay_status").then(function (s) {
      if (s.paid) return paidView(s.method);
      if (s.status === "נכשל") status("pay-error", "התשלום לא הושלם. אפשר לנסות שוב או לבחור אמצעי תשלום אחר.");
      else if (s.status === "ממתין") status("pay-error", "התשלום עדיין בבדיקה. אם חויבתם, נעדכן אתכם בהקדם.");
    });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-method],[data-demo]");
    if (!b || !ref) return;
    status("pay-error", "", false); busy(true);
    if (b.dataset.method) {
      api("pay_start", { method: b.dataset.method }).then(function (r) {
        // השרת כבר בדק שהכתובת שייכת לחברת הסליקה; כאן רק מוודאים שהיא מאובטחת
        if (!/^https:\/\//.test(r.url)) throw new Error("כתובת תשלום לא תקינה");
        location.href = r.url;
        if (/#/.test(r.url) && r.url.split("#")[0] === location.href.split("#")[0]) location.reload();
      }).catch(function (err) { busy(false); status("pay-error", err.message); });
    } else {
      api("pay_demo", { paymentId: demoId, result: b.dataset.demo }).then(function (s) {
        busy(false); show("pay-demo", false);
        if (s.paid) return paidView(s.method);
        show("pay-methods", true); status("pay-error", "התשלום נדחה (מצב בדיקה).");
      }).catch(function (err) { busy(false); status("pay-error", err.message); });
    }
  });

  if (!ref || !ref.o || !ref.t) return fail("חסרים פרטים בקישור. השתמשו בקישור שקיבלתם מאיתנו, או התקשרו 03-9515333.");
  if (!window.siteApi || !window.siteApi.enabled()) return fail("התשלום המקוון לא זמין כרגע. התקשרו אלינו: 03-9515333.");
  api("pay_init").then(function (info) {
    render(info);
    if (back && !info.paid) return checkStatus();
  }).catch(function (err) { fail(err.message === "Failed to fetch" ? "אין חיבור לשרת. נסו שוב בעוד רגע." : err.message); });
})();
