/* התנהגויות משותפות לכל דפי האתר */
(function () {
  "use strict";
  var CFG = window.SITE_CONFIG || {};
  document.documentElement.classList.remove("no-js");

  // ---------- API ----------
  window.siteApi = {
    enabled: function () { return !!CFG.API_URL; },
    post: function (action, payload) {
      if (!CFG.API_URL) return Promise.reject(new Error("demo"));
      // text/plain כדי להימנע מ-CORS preflight מול Google Apps Script
      return fetch(CFG.API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: action, data: payload }),
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || "שגיאה בשרת");
        return res;
      });
    },
  };

  // ---------- storage helpers ----------
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  window.siteStore = store;

  // ---------- header ----------
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); toggle.focus(); }
    });
  }

  // ---------- business details ----------
  var B = CFG.business || {};
  document.querySelectorAll("[data-biz]").forEach(function (el) {
    var k = el.getAttribute("data-biz");
    if (B[k]) el.textContent = B[k];
  });
  document.querySelectorAll("[data-tel]").forEach(function (el) { if (B.phoneIntl) el.href = "tel:" + B.phoneIntl; });
  document.querySelectorAll("[data-mail]").forEach(function (el) { if (B.email) el.href = "mailto:" + B.email; });
  var wa = document.querySelector(".fab-wa");
  if (wa) {
    if (B.whatsapp) wa.href = "https://wa.me/" + B.whatsapp; else wa.remove();
  }
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // ---------- hours ----------
  var DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  function nowInIsrael() {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
      var map = {}; parts.forEach(function (p) { map[p.type] = p.value; });
      var wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(map.weekday);
      return { day: wd, minutes: parseInt(map.hour, 10) * 60 + parseInt(map.minute, 10) };
    } catch (e) { var d = new Date(); return { day: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() }; }
  }
  function toMin(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function openStatus() {
    var H = CFG.hours || [], n = nowInIsrael(), today = H[n.day];
    if (today && n.minutes >= toMin(today[0]) && n.minutes < toMin(today[1])) {
      return { open: true, text: "פתוח עכשיו · עד " + today[1] };
    }
    if (today && n.minutes < toMin(today[0])) return { open: false, text: "סגור · נפתח היום ב-" + today[0] };
    for (var i = 1; i <= 7; i++) {
      var d = (n.day + i) % 7;
      if (H[d]) return { open: false, text: "סגור · נפתח ב" + (i === 1 ? "מחר" : "יום " + DAYS[d]) + " ב-" + H[d][0] };
    }
    return { open: false, text: "סגור" };
  }
  document.querySelectorAll("[data-open-badge]").forEach(function (el) {
    var s = openStatus();
    el.textContent = s.text;
    el.classList.add(s.open ? "is-open" : "is-closed");
  });
  // טבלת שעות מקובצת: ימים רצופים עם אותן שעות מוצגים בשורה אחת
  document.querySelectorAll("[data-hours-table]").forEach(function (tbl) {
    var H = CFG.hours || [], today = nowInIsrael().day, body = "", i = 0;
    var key = function (d) { return H[d] ? H[d][0] + "–" + H[d][1] : "סגור"; };
    while (i < 7) {
      var j = i; while (j + 1 < 7 && key(j + 1) === key(i)) j++;
      var label = i === j ? DAYS[i] : DAYS[i] + "–" + DAYS[j];
      body += '<tr class="' + (today >= i && today <= j ? "today" : "") + '"><th scope="row">' + label + "</th><td>" + key(i) + "</td></tr>";
      i = j + 1;
    }
    tbl.querySelector("tbody").innerHTML = body;
  });

  // ---------- accessibility panel ----------
  var A11Y_MODES = ["contrast", "links", "readable", "still", "gray", "cursor"];
  var a11y = store("asitam-a11y") || { fs: 1, modes: [] };
  function applyA11y() {
    document.documentElement.style.setProperty("--fs", a11y.fs);
    A11Y_MODES.forEach(function (m) { document.documentElement.classList.toggle("a11y-" + m, a11y.modes.indexOf(m) > -1); });
    document.querySelectorAll("[data-a11y]").forEach(function (b) {
      var m = b.getAttribute("data-a11y");
      if (A11Y_MODES.indexOf(m) > -1) b.setAttribute("aria-pressed", String(a11y.modes.indexOf(m) > -1));
    });
    store("asitam-a11y", a11y);
  }
  applyA11y();
  var fab = document.querySelector(".fab-a11y"), panel = document.getElementById("a11y-panel");
  if (fab && panel) {
    fab.addEventListener("click", function () {
      var show = panel.hidden;
      panel.hidden = !show;
      fab.setAttribute("aria-expanded", String(show));
      if (show) panel.querySelector("button").focus();
    });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { panel.hidden = true; fab.setAttribute("aria-expanded", "false"); fab.focus(); } });
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a11y]"); if (!b) return;
      var m = b.getAttribute("data-a11y");
      if (m === "bigger") a11y.fs = Math.min(1.5, +(a11y.fs + 0.1).toFixed(2));
      else if (m === "smaller") a11y.fs = Math.max(0.9, +(a11y.fs - 0.1).toFixed(2));
      else if (m === "reset") a11y = { fs: 1, modes: [] };
      else if (m === "close") { panel.hidden = true; fab.setAttribute("aria-expanded", "false"); fab.focus(); return; }
      else {
        var i = a11y.modes.indexOf(m);
        if (i > -1) a11y.modes.splice(i, 1); else a11y.modes.push(m);
      }
      applyA11y();
    });
  }

  // ---------- reveal on scroll ----------
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }

  // ---------- הדגשת הפרק הנוכחי בתפריט ----------
  var navLinks = [].slice.call(document.querySelectorAll('.main-nav a[href^="#"]'));
  if (navLinks.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) { var t = document.querySelector(a.getAttribute("href")); if (t) spy.observe(t); });
  }

  // ---------- קטלוג: סינון לפי קטגוריה ותצוגה מוגדלת ----------
  var gallery = document.querySelector("[data-gallery]");
  if (gallery) {
    var fBtns = [].slice.call(document.querySelectorAll(".cf-btn"));
    var setFilter = function (cat) {
      fBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.filter === cat ? "true" : "false"); });
      gallery.querySelectorAll("li").forEach(function (li) { li.hidden = cat !== "all" && li.dataset.cat !== cat; });
    };
    fBtns.forEach(function (b) { b.addEventListener("click", function () { setFilter(b.dataset.filter); }); });
    document.querySelectorAll("[data-cat-link]").forEach(function (a) {
      a.addEventListener("click", function () { setFilter(a.dataset.catLink); });
    });

    var lb = document.getElementById("lightbox");
    if (lb && typeof lb.showModal === "function") {
      var lbImg = lb.querySelector("img"), lbCap = lb.querySelector("figcaption"), cur = 0;
      var visible = function () { return [].slice.call(gallery.querySelectorAll("li:not([hidden]) .g-item")); };
      var show = function (i) {
        var items = visible(); if (!items.length) return;
        cur = (i + items.length) % items.length;
        var a = items[cur];
        lbImg.src = a.getAttribute("href");
        lbImg.width = +a.dataset.w; lbImg.height = +a.dataset.h;
        lbImg.alt = a.querySelector("img").alt;
        lbCap.textContent = a.dataset.caption;
      };
      gallery.addEventListener("click", function (e) {
        var a = e.target.closest(".g-item"); if (!a) return;
        e.preventDefault(); show(visible().indexOf(a)); lb.showModal();
      });
      lb.querySelector(".lb-close").addEventListener("click", function () { lb.close(); });
      lb.querySelector(".lb-prev").addEventListener("click", function () { show(cur - 1); });
      lb.querySelector(".lb-next").addEventListener("click", function () { show(cur + 1); });
      lb.addEventListener("click", function (e) { if (e.target === lb) lb.close(); });
      lb.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") show(cur + 1);
        if (e.key === "ArrowRight") show(cur - 1);
      });
    }
  }

  // ---------- form validation helper ----------
  window.validateForm = function (form) {
    var firstBad = null;
    form.querySelectorAll("[required], input[type=email]").forEach(function (inp) {
      var ok = inp.type === "checkbox" ? inp.checked : (!inp.required || inp.value.trim() !== "") && inp.checkValidity();
      inp.setAttribute("aria-invalid", ok ? "false" : "true");
      var errId = inp.id + "-err", err = document.getElementById(errId);
      if (!ok) {
        if (!err) {
          err = document.createElement("div"); err.className = "error-msg"; err.id = errId;
          (inp.closest(".field") || inp.parentNode).appendChild(err);
        }
        err.textContent = inp.getAttribute("data-error") || "שדה חובה";
        inp.setAttribute("aria-describedby", errId);
        if (!firstBad) firstBad = inp;
      } else if (err) { err.remove(); inp.removeAttribute("aria-describedby"); }
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  };
  window.showStatus = function (el, kind, html) {
    el.className = "form-status show " + kind;
    el.innerHTML = html;
    el.setAttribute("role", kind === "err" ? "alert" : "status");
  };

  // ---------- contact form ----------
  var cf = document.getElementById("contact-form");
  if (cf) {
    cf.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("contact-status");
      if (!window.validateForm(cf)) return;
      var data = Object.fromEntries(new FormData(cf).entries());
      var btn = cf.querySelector("button[type=submit]");
      if (!window.siteApi.enabled()) {
        var body = "שם: " + data.name + "\nטלפון: " + data.phone + "\nאימייל: " + (data.email || "") + "\n\n" + data.message;
        window.location.href = "mailto:" + B.email + "?subject=" + encodeURIComponent("פנייה מהאתר — " + data.name) + "&body=" + encodeURIComponent(body);
        window.showStatus(status, "info", "פתחנו עבורכם הודעת דוא\"ל מוכנה. אפשר גם להתקשר: <a href='tel:" + B.phoneIntl + "'>" + B.phone + "</a>");
        return;
      }
      btn.disabled = true; btn.textContent = "שולח…";
      window.siteApi.post("contact", data).then(function () {
        cf.reset();
        window.showStatus(status, "ok", "תודה! הפנייה התקבלה ונחזור אליכם בהקדם.");
      }).catch(function () {
        window.showStatus(status, "err", "לא הצלחנו לשלוח כרגע. נשמח אם תתקשרו: <a href='tel:" + B.phoneIntl + "'>" + B.phone + "</a>");
      }).finally(function () { btn.disabled = false; btn.textContent = "שליחה"; });
    });
  }
})();
