/* מנוע הציור של הסטודיו: אותו קוד משמש לתצוגה המקדימה ולקובץ הדפוס */
(function () {
  "use strict";
  var S = window.STUDIO;
  var FONT_SCALE = { "Amatic SC": 1.3, "Karantina": 1.3, "Bellefair": 1.05 };
  var ROLE = {
    kicker: { size: 0.05, lh: 1.35, gap: 0.035, font: "body", color: "accent", weight: 500 },
    title:  { size: 0.14, lh: 1.12, gap: 0.03, font: "title", color: "ink" },
    sub:    { size: 0.062, lh: 1.3, gap: 0.04, font: "body", color: "ink" },
    body:   { size: 0.054, lh: 1.45, gap: 0.035, font: "body", color: "ink" },
    detail: { size: 0.044, lh: 1.4, gap: 0.0, font: "body", color: "ink", alpha: 0.82 },
    number: { size: 0.46, lh: 1.0, gap: 0.03, font: "title", color: "accent" },
    menu:   { size: 0.05, lh: 1.5, gap: 0.04, font: "body", color: "ink" },
    menuHead: { size: 0.068, lh: 1.3, gap: 0.01, font: "title", color: "accent" },
  };

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function alpha(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function fontsOf(design) { return S.FONTS[design.style.fonts] || S.FONTS.classic; }
  function fontStr(design, kind, sizeMm, weight) {
    var f = fontsOf(design);
    var fam = kind === "title" ? f.title : f.body;
    var w = weight || (kind === "title" ? f.titleW : f.bodyW);
    return w + " " + (sizeMm * (FONT_SCALE[fam] || 1)).toFixed(3) + 'px "' + fam + '", "Heebo", sans-serif';
  }

  // ---------- shapes ----------
  function star(ctx, x, y, r, points, inner) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var rr = i % 2 ? r * (inner || 0.45) : r, a = (Math.PI * i) / points - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 0.9, y - s * 0.3, x - s * 0.35, y - s * 0.95, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.35, y - s * 0.95, x + s * 0.9, y - s * 0.3, x, y + s * 0.35);
    ctx.closePath();
  }
  function leaf(ctx, x, y, len, ang, wid) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * (wid || 0.32), len, 0);
    ctx.quadraticCurveTo(len * 0.5, len * (wid || 0.32), 0, 0);
    ctx.fill(); ctx.restore();
  }
  function branch(ctx, x, y, len, ang, r, c1, c2, base) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = c1; ctx.lineWidth = base * 0.006; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.12, len, 0); ctx.stroke();
    var n = 7;
    for (var i = 1; i <= n; i++) {
      var t = i / (n + 1), px = len * t, py = -len * 0.12 * 4 * t * (1 - t) * 0.5;
      var sz = len * (0.24 - t * 0.1) * (0.85 + r() * 0.3);
      ctx.fillStyle = i % 2 ? c1 : c2;
      leaf(ctx, px, py, sz, -0.9 - r() * 0.3, 0.34);
      ctx.fillStyle = i % 2 ? c2 : c1;
      leaf(ctx, px, py, sz, 0.9 + r() * 0.3, 0.34);
    }
    ctx.fillStyle = c1; leaf(ctx, len, 0, len * 0.16, 0, 0.36);
    ctx.restore();
  }
  function archPath(ctx, x0, x1, top, bottom) {
    var r = (x1 - x0) / 2, cx = x0 + r;
    ctx.beginPath();
    ctx.moveTo(x0, bottom);
    ctx.lineTo(x0, top + r);
    ctx.arc(cx, top + r, r, Math.PI, 0, false);
    ctx.lineTo(x1, bottom);
    ctx.closePath();
  }
  function archBox(W, H) { return { x0: W * 0.13, x1: W * 0.87, top: H * 0.09, bottom: H * 0.93 }; }

  // ---------- backgrounds (R = bleed rect) ----------
  var BG = {
    solid: function (ctx, R, W, H, c) { ctx.fillStyle = c.bg; ctx.fillRect(R.x, R.y, R.w, R.h); },
    gradient: function (ctx, R, W, H, c) {
      var g = ctx.createLinearGradient(0, R.y, W * 0.3, R.y + R.h);
      g.addColorStop(0, c.bg); g.addColorStop(1, c.bg2);
      ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
      var rg = ctx.createRadialGradient(W * 0.5, H * 0.35, 0, W * 0.5, H * 0.35, Math.max(W, H) * 0.7);
      rg.addColorStop(0, alpha("#ffffff", 0.12)); rg.addColorStop(1, alpha("#ffffff", 0));
      ctx.fillStyle = rg; ctx.fillRect(R.x, R.y, R.w, R.h);
    },
    watercolor: function (ctx, R, W, H, c, r, base) {
      BG.solid(ctx, R, W, H, c);
      var spots = [[0, 0], [W, H], [W, 0.1 * H], [0, 0.9 * H]];
      spots.forEach(function (s, si) {
        var col = si % 2 ? c.accent2 : c.accent;
        for (var i = 0; i < 9; i++) {
          var x = s[0] + (r() - 0.5) * base * 0.5, y = s[1] + (r() - 0.5) * base * 0.5;
          var rad = base * (0.12 + r() * 0.22) * (si < 2 ? 1 : 0.6);
          var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
          g.addColorStop(0, alpha(col, si < 2 ? 0.28 : 0.18)); g.addColorStop(0.7, alpha(col, 0.08)); g.addColorStop(1, alpha(col, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
        }
      });
    },
    botanical: function (ctx, R, W, H, c, r, base) {
      BG.gradient(ctx, R, W, H, c);
      ctx.globalAlpha = 0.9;
      branch(ctx, W + base * 0.02, -base * 0.02, base * 0.42, Math.PI * 0.7, r, c.accent, c.accent2, base);
      branch(ctx, W + base * 0.02, -base * 0.02, base * 0.32, Math.PI * 0.9, r, c.accent2, c.accent, base);
      branch(ctx, -base * 0.02, H + base * 0.02, base * 0.42, -Math.PI * 0.3, r, c.accent, c.accent2, base);
      branch(ctx, -base * 0.02, H + base * 0.02, base * 0.32, -Math.PI * 0.1, r, c.accent2, c.accent, base);
      ctx.globalAlpha = 1;
    },
    confetti: function (ctx, R, W, H, c, r, base) {
      BG.solid(ctx, R, W, H, c);
      var cols = [c.accent, c.accent2, c.accent3 || c.ink, c.ink];
      for (var i = 0; i < 220 && i < 400; i++) {
        var x = R.x + r() * R.w, y = R.y + r() * R.h;
        if (Math.abs(x - W / 2) < W * 0.34 && Math.abs(y - H / 2) < H * 0.38) continue;
        ctx.fillStyle = alpha(cols[i % 4], 0.85);
        var s = base * (0.01 + r() * 0.018);
        ctx.save(); ctx.translate(x, y); ctx.rotate(r() * Math.PI);
        if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2); ctx.fill(); }
        else if (i % 3 === 1) ctx.fillRect(-s, -s * 0.35, s * 2, s * 0.7);
        else { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s * 0.35; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * 0.5, -s, 0, 0); ctx.quadraticCurveTo(s * 0.5, s, s, 0); ctx.stroke(); }
        ctx.restore();
      }
    },
    stars: function (ctx, R, W, H, c, r, base) {
      BG.gradient(ctx, R, W, H, c);
      for (var i = 0; i < 90; i++) {
        var x = R.x + r() * R.w, y = R.y + r() * R.h;
        if (Math.abs(x - W / 2) < W * 0.32 && Math.abs(y - H / 2) < H * 0.36) continue;
        ctx.fillStyle = alpha(i % 3 ? c.accent : c.accent2, 0.35 + r() * 0.5);
        star(ctx, x, y, base * (0.008 + r() * 0.016), i % 2 ? 5 : 4, i % 2 ? 0.45 : 0.3); ctx.fill();
      }
    },
    balloons: function (ctx, R, W, H, c, r, base) {
      BG.gradient(ctx, R, W, H, c);
      var cols = [c.accent, c.accent2, c.accent3 || c.ink];
      function balloon(x, y, s, col) {
        ctx.strokeStyle = alpha(c.ink, 0.35); ctx.lineWidth = base * 0.003;
        ctx.beginPath(); ctx.moveTo(x, y + s * 1.2); ctx.bezierCurveTo(x - s * 0.3, y + s * 1.8, x + s * 0.3, y + s * 2.2, x, y + s * 2.9); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, s * 0.85, s * 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - s * 0.12, y + s * 1.25); ctx.lineTo(x + s * 0.12, y + s * 1.25); ctx.lineTo(x, y + s * 1.08); ctx.fill();
        ctx.fillStyle = alpha("#ffffff", 0.45); ctx.beginPath(); ctx.ellipse(x - s * 0.32, y - s * 0.42, s * 0.16, s * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      var b = base * 0.075;
      balloon(W * 0.1, H * 0.1, b, cols[0]); balloon(W * 0.22, H * 0.06, b * 0.85, cols[1]); balloon(W * 0.06, H * 0.24, b * 0.7, cols[2]);
      balloon(W * 0.9, H * 0.1, b, cols[1]); balloon(W * 0.78, H * 0.05, b * 0.8, cols[2]); balloon(W * 0.94, H * 0.25, b * 0.7, cols[0]);
    },
    arch: function (ctx, R, W, H, c, r, base) {
      ctx.fillStyle = c.accent; ctx.fillRect(R.x, R.y, R.w, R.h);
      // תבנית נקודות עדינה בחוץ
      ctx.fillStyle = alpha(c.accent2, 0.35);
      var step = base * 0.05;
      for (var y = R.y; y < R.y + R.h; y += step) for (var x = R.x + ((y / step) % 2 ? step / 2 : 0); x < R.x + R.w; x += step) {
        star(ctx, x, y, step * 0.16, 4, 0.4); ctx.fill();
      }
      var a = archBox(W, H);
      ctx.fillStyle = c.bg; archPath(ctx, a.x0, a.x1, a.top, a.bottom); ctx.fill();
    },
    band: function (ctx, R, W, H, c, r, base) {
      BG.solid(ctx, R, W, H, { bg: "#ffffff" === c.bg ? c.bg : c.bg });
      ctx.fillStyle = c.bg2; ctx.fillRect(R.x, R.y, R.w, H * 0.3 - R.y);
      ctx.fillStyle = c.accent; ctx.fillRect(R.x, H * 0.3, R.w, base * 0.012);
      ctx.fillRect(R.x, H - base * 0.04, R.w, R.y + R.h - (H - base * 0.04));
    },
  };

  // ---------- frames (trim rect) ----------
  function frame(ctx, kind, W, H, c, base, round) {
    if (kind === "none") return;
    var lw = base * 0.0045;
    // המסגרת לעולם לא קרובה לקו החיתוך יותר מהשוליים הבטוחים (כולל עובי הקו והקישוטים בפינות)
    var fi = Math.max(base * 0.045, S.PRINT.safeMm + lw + base * 0.02);
    ctx.strokeStyle = c.accent; ctx.fillStyle = c.accent; ctx.lineWidth = lw;
    if (round) {
      var cx = W / 2, cy = H / 2, rr = Math.min(W, H) / 2 - fi;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      if (kind !== "thin") { ctx.lineWidth = lw * 0.6; ctx.beginPath(); ctx.arc(cx, cy, rr - base * 0.02, 0, Math.PI * 2); if (kind === "dots") ctx.setLineDash([lw, base * 0.02]); ctx.stroke(); ctx.setLineDash([]); }
      return;
    }
    if (kind === "thin") { ctx.strokeRect(fi, fi, W - 2 * fi, H - 2 * fi); }
    if (kind === "double" || kind === "ornate") {
      ctx.strokeRect(fi, fi, W - 2 * fi, H - 2 * fi);
      var d = base * 0.016; ctx.lineWidth = lw * 0.55;
      ctx.strokeRect(fi + d, fi + d, W - 2 * (fi + d), H - 2 * (fi + d));
    }
    if (kind === "ornate") {
      var corners = [[fi, fi, 1, 1], [W - fi, fi, -1, 1], [fi, H - fi, 1, -1], [W - fi, H - fi, -1, -1]];
      corners.forEach(function (k) {
        var x = k[0], y = k[1], sx = k[2], sy = k[3], s = base * 0.07;
        ctx.lineWidth = lw * 0.8;
        ctx.beginPath(); ctx.moveTo(x + sx * s * 1.6, y + sy * s * 0.35);
        ctx.bezierCurveTo(x + sx * s * 0.9, y + sy * s * 0.35, x + sx * s * 0.35, y + sy * s * 0.6, x + sx * s * 0.35, y + sy * s * 1.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + sx * s * 0.62, y + sy * s * 0.62, s * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, s * 0.1, 0, Math.PI * 2); ctx.fill();
      });
      ctx.save(); ctx.translate(W / 2, fi); ctx.rotate(Math.PI / 4); ctx.fillRect(-base * 0.012, -base * 0.012, base * 0.024, base * 0.024); ctx.restore();
      ctx.save(); ctx.translate(W / 2, H - fi); ctx.rotate(Math.PI / 4); ctx.fillRect(-base * 0.012, -base * 0.012, base * 0.024, base * 0.024); ctx.restore();
    }
    if (kind === "deco") {
      var g = base * 0.06;
      ctx.lineWidth = lw * 0.8;
      ctx.strokeRect(fi + g * 0.5, fi + g * 0.5, W - 2 * fi - g, H - 2 * fi - g);
      [[fi, fi, 1, 1], [W - fi, fi, -1, 1], [fi, H - fi, 1, -1], [W - fi, H - fi, -1, -1]].forEach(function (k) {
        var x = k[0], y = k[1], sx = k[2], sy = k[3];
        for (var i = 0; i < 3; i++) {
          var o = i * g * 0.28, L = g * (1.9 - i * 0.45);
          ctx.beginPath(); ctx.moveTo(x + sx * o, y + sy * (o + L)); ctx.lineTo(x + sx * o, y + sy * o); ctx.lineTo(x + sx * (o + L), y + sy * o); ctx.stroke();
        }
        ctx.save(); ctx.translate(x + sx * g * 0.5, y + sy * g * 0.5); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-g * 0.08, -g * 0.08, g * 0.16, g * 0.16); ctx.restore();
      });
      [[W / 2, fi + g * 0.5], [W / 2, H - fi - g * 0.5]].forEach(function (p) {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = c.bg; ctx.fillRect(-g * 0.2, -g * 0.2, g * 0.4, g * 0.4);
        ctx.strokeRect(-g * 0.2, -g * 0.2, g * 0.4, g * 0.4);
        ctx.fillStyle = c.accent; ctx.fillRect(-g * 0.08, -g * 0.08, g * 0.16, g * 0.16); ctx.restore();
      });
    }
    if (kind === "rounded") {
      var rad = base * 0.06;
      ctx.beginPath(); ctx.roundRect(fi, fi, W - 2 * fi, H - 2 * fi, rad); ctx.stroke();
      ctx.setLineDash([lw * 0.6, base * 0.014]); ctx.lineWidth = lw * 0.6; ctx.lineCap = "round";
      var d2 = base * 0.018;
      ctx.beginPath(); ctx.roundRect(fi + d2, fi + d2, W - 2 * (fi + d2), H - 2 * (fi + d2), rad * 0.7); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (kind === "dots") {
      var sp = base * 0.025, rd = base * 0.0055;
      for (var x = fi; x <= W - fi + 0.01; x += (W - 2 * fi) / Math.round((W - 2 * fi) / sp)) {
        ctx.beginPath(); ctx.arc(x, fi, rd, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, H - fi, rd, 0, 7); ctx.fill();
      }
      for (var y = fi; y <= H - fi + 0.01; y += (H - 2 * fi) / Math.round((H - 2 * fi) / sp)) {
        ctx.beginPath(); ctx.arc(fi, y, rd, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(W - fi, y, rd, 0, 7); ctx.fill();
      }
    }
    if (kind === "arch") {
      var a = archBox(W, H), o2 = base * 0.022;
      ctx.lineWidth = lw; archPath(ctx, a.x0 + o2, a.x1 - o2, a.top + o2, a.bottom - o2); ctx.stroke();
      ctx.lineWidth = lw * 0.5; archPath(ctx, a.x0 + o2 * 1.8, a.x1 - o2 * 1.8, a.top + o2 * 1.8, a.bottom - o2 * 1.8); ctx.stroke();
    }
  }

  // ---------- ornaments ----------
  function ornament(ctx, kind, cx, y, base, c, r) {
    var w = base * 0.34, h = base * 0.06, mid = y + h / 2;
    ctx.strokeStyle = c.accent; ctx.fillStyle = c.accent; ctx.lineWidth = base * 0.004; ctx.lineCap = "round";
    if (kind === "divider") {
      ctx.beginPath(); ctx.moveTo(cx - w / 2, mid); ctx.lineTo(cx - h * 0.6, mid); ctx.moveTo(cx + h * 0.6, mid); ctx.lineTo(cx + w / 2, mid); ctx.stroke();
      ctx.save(); ctx.translate(cx, mid); ctx.rotate(Math.PI / 4); ctx.fillRect(-h * 0.22, -h * 0.22, h * 0.44, h * 0.44); ctx.restore();
      ctx.beginPath(); ctx.arc(cx - w / 2, mid, h * 0.08, 0, 7); ctx.arc(cx + w / 2, mid, h * 0.08, 0, 7); ctx.fill();
    } else if (kind === "leaves") {
      var len = w * 0.48;
      [-1, 1].forEach(function (dir) {
        ctx.save(); ctx.translate(cx, mid); ctx.scale(dir, 1);
        ctx.beginPath(); ctx.moveTo(h * 0.15, 0); ctx.quadraticCurveTo(len * 0.5, h * 0.25, len, -h * 0.05); ctx.stroke();
        for (var i = 1; i <= 5; i++) {
          var t = i / 6, px = len * t, py = h * 0.25 * 4 * t * (1 - t) * 0.5;
          ctx.fillStyle = i % 2 ? c.accent : c.accent2 || c.accent;
          leaf(ctx, px, py, h * (0.95 - t * 0.35), -0.75, 0.38);
          leaf(ctx, px, py, h * (0.8 - t * 0.3), 0.85, 0.38);
        }
        ctx.restore();
      });
      ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(cx, mid, h * 0.12, 0, 7); ctx.fill();
    } else if (kind === "hearts") {
      heart(ctx, cx, mid + h * 0.05, h * 0.55); ctx.fill();
      ctx.globalAlpha = 0.6; heart(ctx, cx - h * 0.85, mid + h * 0.12, h * 0.32); ctx.fill(); heart(ctx, cx + h * 0.85, mid + h * 0.12, h * 0.32); ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(cx - w / 2, mid); ctx.lineTo(cx - h * 1.35, mid); ctx.moveTo(cx + h * 1.35, mid); ctx.lineTo(cx + w / 2, mid); ctx.stroke();
    } else if (kind === "stars") {
      star(ctx, cx, mid, h * 0.5, 5); ctx.fill();
      star(ctx, cx - h * 1.0, mid + h * 0.05, h * 0.28, 5); ctx.fill(); star(ctx, cx + h * 1.0, mid + h * 0.05, h * 0.28, 5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - w / 2, mid); ctx.lineTo(cx - h * 1.5, mid); ctx.moveTo(cx + h * 1.5, mid); ctx.lineTo(cx + w / 2, mid); ctx.stroke();
    } else if (kind === "flourish") {
      [-1, 1].forEach(function (dir) {
        ctx.save(); ctx.translate(cx, mid); ctx.scale(dir, 1);
        ctx.beginPath(); ctx.moveTo(h * 0.25, 0);
        ctx.bezierCurveTo(w * 0.18, -h * 0.9, w * 0.3, h * 0.7, w * 0.5, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(w * 0.2, -h * 0.1, h * 0.18, 0, Math.PI * 1.6); ctx.stroke();
        ctx.restore();
      });
      ctx.beginPath(); ctx.arc(cx, mid, h * 0.14, 0, 7); ctx.fill();
    }
    return h;
  }

  // ---------- text ----------
  function wrap(ctx, text, maxW) {
    var out = [];
    String(text || "").split("\n").forEach(function (para) {
      var words = para.trim().split(/\s+/), line = "";
      if (!para.trim()) { out.push(""); return; }
      words.forEach(function (w) {
        var test = line ? line + " " + w : w;
        if (line && ctx.measureText(test).width > maxW) { out.push(line); line = w; } else line = test;
      });
      if (line) out.push(line);
    });
    return out;
  }

  function buildItems(design, P) {
    var items = [], t = design.texts || {};
    P.fields.forEach(function (f) {
      var key = f[0], role = f[2], val = (t[key] || "").trim();
      if (role === "menu") {
        val.split("\n").forEach(function (ln) {
          var s = ln.trim();
          if (!s) items.push({ gap: 0.03 });
          else if (s.charAt(0) === "#") items.push({ role: "menuHead", text: s.replace(/^#+\s*/, "") });
          else items.push({ role: "menu", text: s, tight: true });
        });
        items.push({ gap: 0.03 });
        return;
      }
      if (!val) return;
      items.push({ role: role, text: val });
      if ((role === "title" || role === "number") && design.style.ornament !== "none") items.push({ orn: true });
    });
    return items;
  }

  function layout(ctx, design, P, base, box, scale) {
    var total = 0, lines = [];
    var items = buildItems(design, P);
    items.forEach(function (it, idx) {
      if (it.gap != null) { lines.push({ gap: it.gap * base * scale }); total += it.gap * base * scale; return; }
      if (it.orn) { var oh = base * 0.06 * Math.min(1, scale * 1.1); lines.push({ orn: true, h: oh, after: base * 0.03 * scale }); total += oh + base * 0.03 * scale; return; }
      var R = ROLE[it.role], size = R.size * base * scale * (design.style.textScale || 1);
      if (it.role === "title") size *= design.style.titleScale || 1;
      var font = fontStr(design, R.font, size, R.weight);
      ctx.font = font;
      var ls = wrap(ctx, it.text, box.w);
      var lh = size * R.lh;
      var last = idx === items.length - 1;
      var after = it.tight ? size * 0.1 : (last ? 0 : R.gap * base * scale);
      lines.push({ role: it.role, font: font, lines: ls, lh: lh, size: size, after: after, R: R });
      total += ls.length * lh + after;
    });
    return { lines: lines, total: total };
  }

  function drawText(ctx, design, P, W, H, base, box) {
    var c = design.style.colors;
    var scale = 1, L;
    for (var k = 0; k < 30; k++) {
      L = layout(ctx, design, P, base, box, scale);
      if (L.total <= box.h) break;
      scale *= 0.94;
    }
    var y = box.y + (box.h - L.total) / 2;
    var align = design.style.align || "center";
    var x = align === "center" ? box.x + box.w / 2 : box.x + box.w;
    ctx.direction = "rtl";
    ctx.textAlign = align === "center" ? "center" : "right";
    ctx.textBaseline = "alphabetic";
    L.lines.forEach(function (ln) {
      if (ln.gap != null) { y += ln.gap; return; }
      if (ln.orn) {
        ornament(ctx, design.style.ornament, align === "center" ? x : box.x + box.w - base * 0.17, y, base, c);
        y += ln.h + ln.after; return;
      }
      ctx.font = ln.font;
      ctx.fillStyle = c[ln.R.color] || c.ink;
      ctx.globalAlpha = ln.R.alpha || 1;
      ln.lines.forEach(function (s) {
        ctx.fillText(s, x, y + ln.lh * 0.5 + ln.size * 0.36);
        y += ln.lh;
      });
      ctx.globalAlpha = 1;
      y += ln.after;
    });
  }

  // ---------- photo ----------
  var photoCache = { src: null, img: null };
  function getPhoto(src) {
    if (!src) return null;
    if (photoCache.src === src && photoCache.img && photoCache.img.complete) return photoCache.img;
    return null;
  }
  function loadPhoto(src) {
    return new Promise(function (res) {
      if (!src) return res(null);
      if (photoCache.src === src && photoCache.img) return res(photoCache.img);
      var im = new Image();
      im.onload = function () { photoCache = { src: src, img: im }; res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  var lastPhotoMm = null; // גודל מסגרת התמונה בהדפסה, לבדיקת רזולוציה
  function drawPhoto(ctx, img, x, y, w, h, shape, c, base) {
    lastPhotoMm = { w: w, h: h };
    ctx.save();
    ctx.beginPath();
    if (shape === "circle") { ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); }
    else ctx.roundRect(x, y, w, h, base * 0.04);
    ctx.clip();
    var ir = img.width / img.height, br = w / h, sw, sh, sx, sy;
    if (ir > br) { sh = img.height; sw = sh * br; sx = (img.width - sw) / 2; sy = 0; }
    else { sw = img.width; sh = sw / br; sx = 0; sy = (img.height - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = c.accent; ctx.lineWidth = base * 0.008;
    ctx.beginPath();
    if (shape === "circle") ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); else ctx.roundRect(x, y, w, h, base * 0.04);
    ctx.stroke();
  }

  // ---------- print safety ----------
  // טקסט ותמונה נשארים בתוך האזור הבטוח: לפחות safeMm מקו החיתוך
  function clampSafe(box, W, H) {
    var s = S.PRINT.safeMm;
    var x0 = Math.max(box.x, s), y0 = Math.max(box.y, s);
    var x1 = Math.min(box.x + box.w, W - s), y1 = Math.min(box.y + box.h, H - s);
    return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  }
  // קווי עזר בתצוגה המקדימה: קו מקווקו של האזור הבטוח
  function drawGuides(ctx, P, unit) {
    var s = S.PRINT.safeMm, W = P.w, H = P.h;
    ctx.save();
    ctx.lineWidth = 1.2 * unit; ctx.setLineDash([5 * unit, 4 * unit]);
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.beginPath();
    if (P.round) ctx.arc(W / 2, H / 2, Math.min(W, H) / 2 - s, 0, Math.PI * 2); else ctx.rect(s, s, W - 2 * s, H - 2 * s);
    ctx.stroke();
    ctx.lineDashOffset = 4.5 * unit; ctx.strokeStyle = "rgba(0,150,220,.95)";
    ctx.stroke();
    ctx.restore();
  }

  // ---------- main ----------
  function paint(ctx, design, bleed) {
    var P = S.PRODUCTS[design.product];
    var W = P.w, H = P.h, base = Math.min(W, H), c = design.style.colors;
    var r = rng(design.style.seed || 7);
    var R = { x: -bleed, y: -bleed, w: W + 2 * bleed, h: H + 2 * bleed };
    ctx.save();
    if (P.round && !bleed) { ctx.beginPath(); ctx.arc(W / 2, H / 2, base / 2, 0, Math.PI * 2); ctx.clip(); }
    (BG[design.style.background] || BG.solid)(ctx, R, W, H, c, r, base);
    frame(ctx, design.style.frame, W, H, c, base, P.round);

    var m = base * (design.style.background === "botanical" || design.style.background === "balloons" ? 0.16 : design.style.frame === "none" ? 0.09 : 0.125);
    var box = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
    if (P.round) { var ins = base * 0.2; box = { x: ins, y: ins, w: W - 2 * ins, h: H - 2 * ins }; }
    if (design.style.background === "arch" || design.style.frame === "arch") {
      var a = archBox(W, H), rr = (a.x1 - a.x0) / 2;
      box = { x: a.x0 + base * 0.07, y: a.top + rr * 0.42, w: a.x1 - a.x0 - base * 0.14, h: a.bottom - a.top - rr * 0.42 - base * 0.07 };
    }
    if (design.style.background === "band") { box.y = H * 0.06; box.h = H - H * 0.06 - m; }
    box = clampSafe(box, W, H);

    var img = getPhoto(design.photo);
    if (img) {
      if (W > H * 1.15) {
        var pw = box.w * 0.44;
        drawPhoto(ctx, img, box.x + box.w - pw, box.y, pw, box.h, "rect", c, base);
        box = { x: box.x, y: box.y, w: box.w - pw - base * 0.06, h: box.h };
      } else {
        var d = Math.min(box.w * 0.62, box.h * 0.36);
        drawPhoto(ctx, img, box.x + (box.w - d) / 2, box.y, d, d, "circle", c, base);
        box = { x: box.x, y: box.y + d + base * 0.04, w: box.w, h: box.h - d - base * 0.04 };
      }
    }
    drawText(ctx, design, P, W, H, base, box);
    ctx.restore();
  }

  // תצוגה מקדימה בתוך canvas קיים, בהתאמה לגודל המיכל
  function renderPreview(canvas, design, maxW, maxH, opts) {
    var P = S.PRODUCTS[design.product];
    var k = Math.min(maxW / P.w, maxH / P.h);
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(P.w * k * dpr); canvas.height = Math.round(P.h * k * dpr);
    canvas.style.width = Math.round(P.w * k) + "px"; canvas.style.height = Math.round(P.h * k) + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    ctx.clearRect(0, 0, P.w, P.h);
    paint(ctx, design, 0);
    if (opts && opts.guides) drawGuides(ctx, P, 1 / k);
    canvas.style.borderRadius = P.round ? "50%" : "";
  }

  // כמה פיקסלים הדפדפן מסוגל לצייר בבטחה (בטלפונים, ובעיקר באייפון, המגבלה נמוכה)
  function maxCanvasPixels() {
    var ua = navigator.userAgent || "";
    var mobile = /iPhone|iPad|iPod|Android|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
    return mobile ? 16e6 : 64e6;
  }

  // קובץ דפוס לפי מפרט בית הדפוס: 300DPI עם גלישה מכל צד.
  // רק מוצר גדול מאוד בטלפון יוצא ברזולוציה נמוכה יותר; אז out.dpi מראה את הערך בפועל.
  function renderPrint(design, opts) {
    opts = opts || {};
    var P = S.PRODUCTS[design.product];
    var bleed = opts.bleed != null ? opts.bleed : S.PRINT.bleedMm;
    var Wb = P.w + 2 * bleed, Hb = P.h + 2 * bleed;
    var maxPx = opts.maxPixels || maxCanvasPixels();
    var pxPerMm = Math.min((opts.dpi || S.PRINT.dpi) / 25.4, Math.sqrt(maxPx / (Wb * Hb)));
    var cv = document.createElement("canvas");
    cv.width = Math.round(Wb * pxPerMm); cv.height = Math.round(Hb * pxPerMm);
    var ctx = cv.getContext("2d");
    ctx.setTransform(pxPerMm, 0, 0, pxPerMm, bleed * pxPerMm, bleed * pxPerMm);
    paint(ctx, design, bleed);
    return { canvas: cv, widthMm: Wb, heightMm: Hb, bleed: bleed, safe: S.PRINT.safeMm, dpi: Math.round(pxPerMm * 25.4) };
  }

  function fontsReady(design) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var f = fontsOf(design);
    return Promise.all([
      document.fonts.load(f.titleW + ' 40px "' + f.title + '"', "אבגabc"),
      document.fonts.load(f.bodyW + ' 20px "' + f.body + '"', "אבגabc"),
      document.fonts.load('500 20px "' + f.body + '"', "אבג"),
    ]).catch(function () {});
  }

  window.StudioRender = { photoPrintMm: function () { return lastPhotoMm; }, renderPreview: renderPreview, renderPrint: renderPrint, fontsReady: fontsReady, loadPhoto: loadPhoto };
})();
