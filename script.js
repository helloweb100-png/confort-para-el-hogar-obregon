/* =========================================================
   Confort para el Hogar Obregón · motor de la página
   Vanilla JS, sin librerías. Si algo falla, la página queda visible y estática.
   ========================================================= */

// Número de WhatsApp (10 dígitos, sin 52). Única fuente de verdad.
const WHATSAPP_NUMBER = "6441910101";

(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.__ok = false;

  // Estado «animaciones activas»: si algo se rompe, se quita y todo queda visible.
  root.classList.add("js");
  if (reduce) root.classList.add("rm"); else root.classList.add("a");
  function safeMode() { root.classList.remove("a"); root.classList.add("safe"); showLoaderOff(); }
  window.addEventListener("error", function () { if (!window.__ok) safeMode(); });
  setTimeout(function () { if (!window.__ok) safeMode(); }, 4500);

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var fmt = new Intl.NumberFormat("es-MX");
  var vh = window.innerHeight, vw = window.innerWidth;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- WhatsApp ---------- */
  function buildWaLink(texto) {
    var n = String(WHATSAPP_NUMBER || "").replace(/\D/g, "");
    if (!n) return "#";
    if (n.length === 10) n = "52" + n;
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(texto || "");
  }
  if (!String(WHATSAPP_NUMBER || "").replace(/\D/g, "")) {
    root.classList.add("no-wa");
  } else {
    $$("[data-wa]").forEach(function (a) {
      a.setAttribute("href", buildWaLink(a.getAttribute("data-wa")));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  }

  /* ---------- Cargador ---------- */
  var loader = $("#loader");
  var t0 = performance.now();
  var loaderDone = false;
  function showLoaderOff() {
    if (loaderDone) return;
    loaderDone = true;
    root.classList.add("ready");
    if (loader) {
      loader.classList.add("out");
      setTimeout(function () { loader.style.display = "none"; }, 900);
    }
  }
  var minMs = reduce ? 300 : 1200;
  window.addEventListener("load", function () {
    setTimeout(showLoaderOff, Math.max(0, minMs - (performance.now() - t0)));
  });
  setTimeout(showLoaderOff, reduce ? 600 : 2200);

  /* ---------- Menú móvil ---------- */
  var burger = $("#burger"), menu = $("#menu");
  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (burger) { burger.setAttribute("aria-expanded", String(open)); burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú"); }
    if (menu) menu.setAttribute("aria-hidden", String(!open));
  }
  if (burger) burger.addEventListener("click", function () { setMenu(!root.classList.contains("menu-open")); });
  if (menu) menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  window.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  /* ---------- Dividir texto en palabras ---------- */
  function splitWords(el) {
    var k = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            var s = document.createElement("span");
            s.className = "w"; s.style.setProperty("--k", k++); s.textContent = p;
            frag.appendChild(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) { walk(n); }
      });
    }
    walk(el);
    return $$(".w", el);
  }
  var manWords = $("[data-split]") ? splitWords($("[data-split]")) : [];
  var portalWords = $("#portal-t") ? splitWords($("#portal-t")) : [];

  /* ---------- Revelados con respaldo por geometría ---------- */
  var revealEls = $$(".rv,.mask,.panel");
  function reveal(el) { if (!el.classList.contains("in")) el.classList.add("in"); }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
    revealEls.forEach(function (el) { io.observe(el); });
  }
  function revealByGeometry() {
    for (var i = 0; i < revealEls.length; i++) {
      var el = revealEls[i];
      if (el.classList.contains("in")) continue;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.94 && r.bottom > 0) reveal(el);
    }
  }
  setTimeout(revealByGeometry, 2000);
  setTimeout(revealByGeometry, 3200);

  /* ---------- Tween numérico ---------- */
  function tween(from, to, dur, cb) {
    if (reduce || from === to) { cb(to); return; }
    var s = performance.now();
    (function step(now) {
      var t = clamp((now - s) / dur, 0, 1), e = 1 - Math.pow(1 - t, 3);
      cb(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(step);
    })(s);
  }

  /* ---------- Hero: aire (canvas), parallax y ticker ---------- */
  var hero = $("#inicio");
  var heroVisible = true;
  var pointer = { x: -999, y: -999, nx: 0, ny: 0, cx: 0, cy: 0 };
  var depthEls = $$("[data-depth]");
  var sp = $(".sp");
  var scrollTilt = 0;

  function initAire() {
    var c = $("#aire");
    if (!c || reduce || !c.getContext) return;
    var ctx = c.getContext("2d");
    var w = 0, h = 0, dpr = 1, ps = [], last = performance.now(), running = false;

    function mk(i, initial) {
      var cold = i % 3 !== 0;
      if (cold) {
        return { t: 0, x: Math.random() * w, y: Math.random() * h, len: 20 + Math.random() * 40, v: 30 + Math.random() * 55, ph: Math.random() * 6.28, amp: 6 + Math.random() * 14, ox: 0, oy: 0 };
      }
      return { t: 1, x: w * (0.4 + Math.random() * 0.6), y: initial ? Math.random() * h : h + Math.random() * 30, r: 1.5 + Math.random() * 2.5, v: 20 + Math.random() * 35, ph: Math.random() * 6.28, ox: 0, oy: 0 };
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = hero.clientWidth; h = hero.clientHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(110, w / 12));
      ps = []; for (var i = 0; i < n; i++) ps.push(mk(i, true));
    }
    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        var dx = p.x + p.ox - pointer.x, dy = p.y + p.oy - pointer.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 120 && d > 0.1) { var f = (1 - d / 120) * 60 * dt * 6; p.ox += dx / d * f; p.oy += dy / d * f; }
        p.ox *= 0.94; p.oy *= 0.94;
        if (p.t === 0) {
          p.x += p.v * dt;
          if (p.x > w + p.len) { p.x = -p.len; p.y = Math.random() * h; }
          var yy = p.y + Math.sin(p.x * 0.012 + p.ph) * p.amp;
          var ang = Math.atan(Math.cos(p.x * 0.012 + p.ph) * p.amp * 0.012);
          var x1 = p.x + p.ox, y1 = yy + p.oy;
          ctx.strokeStyle = "rgba(30,58,109,.28)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - Math.cos(ang) * p.len, y1 - Math.sin(ang) * p.len); ctx.stroke();
        } else {
          p.y -= p.v * dt; p.x += Math.sin(p.y * 0.02 + p.ph) * 0.3 + p.v * 0.12 * dt;
          var a = clamp(p.y / h * 1.5, 0, 1) * 0.55;
          if (p.y < -10 || a <= 0.01) { p.x = w * (0.4 + Math.random() * 0.6); p.y = h + Math.random() * 30; }
          ctx.fillStyle = "rgba(255,183,3," + a.toFixed(3) + ")";
          ctx.beginPath(); ctx.arc(p.x + p.ox, p.y + p.oy, p.r, 0, 6.283); ctx.fill();
        }
      }
      // parallax suave con el puntero
      pointer.cx = lerp(pointer.cx, pointer.nx, 0.07); pointer.cy = lerp(pointer.cy, pointer.ny, 0.07);
      for (var j = 0; j < depthEls.length; j++) {
        var dep = parseFloat(depthEls[j].getAttribute("data-depth")) || 0;
        depthEls[j].style.transform = "translate3d(" + (pointer.cx * dep * 16).toFixed(2) + "px," + (pointer.cy * dep * 12).toFixed(2) + "px,0)";
      }
      if (sp) { sp.style.setProperty("--rx", (pointer.cy * -8 + scrollTilt).toFixed(2) + "deg"); sp.style.setProperty("--rz", (pointer.cx * 8).toFixed(2) + "deg"); }
      requestAnimationFrame(frame);
    }
    function start() { if (running || document.hidden || !heroVisible) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
    function stop() { running = false; }
    resize();
    window.addEventListener("resize", function () { resize(); });
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
      var sr = $("#scene").getBoundingClientRect();
      pointer.nx = clamp((e.clientX - (sr.left + sr.width / 2)) / (vw / 2), -1, 1);
      pointer.ny = clamp((e.clientY - (sr.top + sr.height / 2)) / (vh / 2), -1, 1);
    });
    hero.addEventListener("pointerleave", function () { pointer.x = pointer.y = -999; pointer.nx = pointer.ny = 0; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; heroVisible ? start() : stop(); }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    start();
  }
  initAire();

  // Ticker de abonos
  (function () {
    var items = [["Lavadora MABE 22 kg", 1126], ["Refri Whirlpool 11 pies", 878], ["Refri Whirlpool 14 pies c/dispensador", 1033], ["Refri MABE 13 pies sin dispensador", 1079], ["Lavadora Whirlpool 24 kg", 1264]];
    var nameEl = $("#tkName"), numEl = $("#tkNum");
    if (!nameEl || !numEl || reduce) return;
    var i = 0, cur = items[0][1];
    setInterval(function () {
      if (!heroVisible || document.hidden) return;
      i = (i + 1) % items.length;
      nameEl.style.opacity = "0";
      setTimeout(function () { nameEl.textContent = items[i][0]; nameEl.style.opacity = "1"; }, 250);
      var from = cur; cur = items[i][1];
      tween(from, cur, 800, function (v) { numEl.textContent = fmt.format(Math.round(v)); });
    }, 3200);
    nameEl.style.transition = "opacity .25s";
  })();

  // Botones magnéticos
  if (finePointer && !reduce) {
    $$(".mag").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        var x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1) * 8;
        var y = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1) * 8;
        b.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- Marquesina: velocidad ligada al scroll ---------- */
  var rows = $$(".marq").map(function (el) {
    var t = $(".marq__t", el), g = $(".marq__g", el);
    return { el: el, t: t, g: g, dir: parseFloat(el.getAttribute("data-dir")) || -1, x: 0, w: 1 };
  });
  var marcas = $("#marcas"), marcasVisible = false, boost = 0, scrollDelta = 0;
  function measureMarq() { rows.forEach(function (r) { r.w = r.g.getBoundingClientRect().width || 1; if (r.dir > 0 && r.x === 0) r.x = -r.w; }); }
  if (!reduce) {
    measureMarq();
    window.addEventListener("resize", measureMarq);
    window.addEventListener("load", measureMarq);
    if ("IntersectionObserver" in window && marcas) new IntersectionObserver(function (en) { marcasVisible = en[0].isIntersecting; }).observe(marcas);
    else marcasVisible = true;
    var lastT = performance.now();
    (function loop(now) {
      var dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      boost = lerp(boost, clamp(Math.abs(scrollDelta) / 14, 0, 7), 0.12);
      scrollDelta = 0;
      if (marcasVisible && !document.hidden) {
        rows.forEach(function (r) {
          if (r.el.matches(":hover")) return;
          r.x += r.dir * (60 * (1 + boost)) * dt;
          if (r.dir < 0 && r.x <= -r.w) r.x += r.w;
          if (r.dir > 0 && r.x >= 0) r.x -= r.w;
          r.t.style.transform = "translate3d(" + r.x.toFixed(1) + "px,0,0)";
        });
      }
      requestAnimationFrame(loop);
    })(lastT);
  }

  /* ---------- Catálogo ---------- */
  var cat = $("#equipos"), catScene = $("#catScene"), catTrack = $("#catTrack"), catVp = $("#catVp");
  var cards = $$(".card[data-p]"), lastCard = $(".card--last");
  var plIdx = 3, filter = "all", plTxt = ["1 año", "2 años", "3 años", "4 años"], hs = false, catDist = 0;
  function cardLink(c) {
    var prices = c.getAttribute("data-p").split(",").map(Number);
    var msg = "Hola, vi su página. Me interesa " + c.getAttribute("data-type").toLowerCase() + " " + c.getAttribute("data-name") + " a " + plTxt[plIdx] + " (abono bimestral de $" + fmt.format(prices[plIdx]) + "). ¿Me ayudan con mi crédito en el recibo de CFE?";
    var a = $("[data-card]", c);
    if (a && !root.classList.contains("no-wa")) { a.setAttribute("href", buildWaLink(msg)); a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); }
  }
  function paintCards(animate) {
    cards.forEach(function (c) {
      var prices = c.getAttribute("data-p").split(",").map(Number), to = prices[plIdx];
      var el = $(".num", c), from = parseFloat(el.getAttribute("data-v")) || parseInt(el.textContent.replace(/\D/g, ""), 10) || to;
      el.setAttribute("data-v", to);
      if (animate) tween(from, to, 500, function (v) { el.textContent = "$" + fmt.format(Math.round(v)); });
      else el.textContent = "$" + fmt.format(to);
      $(".pl", c).textContent = plTxt[plIdx];
      cardLink(c);
    });
  }
  function visibleCards() { return cards.filter(function (c) { return !c.classList.contains("is-off"); }).length + 1; }
  function setupHS() {
    if (!cat || !catTrack) return;
    var want = window.innerWidth >= 1024 && !reduce && root.classList.contains("a");
    cat.classList.toggle("hs", want);
    hs = want;
    if (want) {
      catTrack.style.transform = "translate3d(0,0,0)";
      catDist = Math.max(0, catTrack.scrollWidth - window.innerWidth);
      catScene.style.height = (catDist + window.innerHeight) + "px";
    } else {
      catScene.style.height = ""; catTrack.style.transform = "";
    }
    var t = $("#catT"); if (t) t.textContent = String(visibleCards()).padStart(2, "0");
  }
  $$(".seg button").forEach(function (b) {
    b.addEventListener("click", function () {
      plIdx = parseInt(b.getAttribute("data-pl"), 10);
      $$(".seg button").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
      paintCards(true);
    });
  });
  $$(".chips button").forEach(function (b) {
    b.addEventListener("click", function () {
      filter = b.getAttribute("data-f");
      $$(".chips button").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
      cards.forEach(function (c) { c.classList.toggle("is-off", filter !== "all" && c.getAttribute("data-type") !== filter); });
      if (catVp) catVp.scrollLeft = 0;
      setupHS(); onScroll();
    });
  });
  paintCards(false);
  if (finePointer && !reduce) {
    $$(".card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        c.style.setProperty("--ry", ((px - 0.5) * 12).toFixed(2) + "deg");
        c.style.setProperty("--rx", ((0.5 - py) * 12).toFixed(2) + "deg");
        c.style.setProperty("--mx", (px * 100).toFixed(0) + "%"); c.style.setProperty("--my", (py * 100).toFixed(0) + "%");
      });
      c.addEventListener("pointerleave", function () { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
    });
  }
  if (catVp) catVp.addEventListener("scroll", function () {
    if (hs) return;
    var max = catVp.scrollWidth - catVp.clientWidth, p = max > 0 ? catVp.scrollLeft / max : 0;
    var bar = $("#catBar"); if (bar) bar.style.setProperty("--cp", p.toFixed(3));
  }, { passive: true });

  /* ---------- FAQ ---------- */
  $$(".qa button").forEach(function (b) {
    b.addEventListener("click", function () {
      var qa = b.closest(".qa"), open = !qa.classList.contains("open");
      qa.classList.toggle("open", open);
      b.setAttribute("aria-expanded", String(open));
    });
  });

  /* ---------- Horario en vivo ---------- */
  var SCHEDULE = { 0: [], 1: [[9, 13], [15, 18]], 2: [[9, 13], [15, 18]], 3: [[9, 13], [15, 18]], 4: [[9, 13], [15, 18]], 5: [[9, 13], [15, 18]], 6: [[9, 13]] };
  var DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  function nowSonora() {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Hermosillo", weekday: "short", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
      var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
      var map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return { d: map[o.weekday], m: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
    } catch (e) { var n = new Date(); return { d: n.getDay(), m: n.getHours() * 60 + n.getMinutes() }; }
  }
  function updateStatus() {
    var board = $("#board"), st = $("#statusT"); if (!board || !st) return;
    var n = nowSonora(), open = (SCHEDULE[n.d] || []).some(function (r) { return n.m >= r[0] * 60 && n.m < r[1] * 60; });
    $$(".board__rows li").forEach(function (li) { li.classList.toggle("today", li.getAttribute("data-days").split(",").indexOf(String(n.d)) > -1); });
    board.classList.toggle("closed", !open);
    if (open) { st.textContent = "Abierto ahora"; return; }
    var txt = "";
    for (var k = 0; k < 8; k++) {
      var d = (n.d + k) % 7, slots = SCHEDULE[d] || [];
      for (var s = 0; s < slots.length; s++) {
        if (k > 0 || slots[s][0] * 60 > n.m) { txt = (k === 0 ? "hoy" : k === 1 ? "mañana" : "el " + DAYS[d]) + " a las " + slots[s][0] + ":00"; break; }
      }
      if (txt) break;
    }
    st.textContent = "Cerrado ahora · abrimos " + txt;
  }
  updateStatus(); setInterval(updateStatus, 60000);
  function flap(el) {
    if (reduce || !el) return;
    var fin = el.textContent, chars = "0123456789:–· ", n = 0;
    var iv = setInterval(function () {
      n++;
      el.textContent = fin.split("").map(function (ch, i) { return i < n / 2 || ch === " " ? ch : chars[Math.floor(Math.random() * chars.length)]; }).join("");
      if (n > fin.length * 2) { clearInterval(iv); el.textContent = fin; }
    }, 35);
  }
  var board = $("#board"), flapped = false;
  if (board && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en, o) {
      if (en[0].isIntersecting && !flapped) { flapped = true; flap($(".board__rows li.today .t")); o.disconnect(); }
    }, { threshold: 0.4 }).observe(board);
  }

  /* ---------- Formulario → WhatsApp ---------- */
  var form = $("#form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nombre = form.nombre.value.trim(), interes = form.interes.value, msg = form.mensaje.value.trim();
    var err = $("#e-nombre"), fld = form.nombre.closest(".fld");
    if (nombre.length < 2) { err.textContent = "Cuéntanos tu nombre para saludarte."; fld.classList.add("bad"); form.nombre.focus(); return; }
    err.textContent = ""; fld.classList.remove("bad");
    var texto = "Hola, soy " + nombre + ". Me interesa: " + interes + ". " + (msg ? msg + ". " : "") + "Quiero conocer mi opción de crédito en el recibo de CFE.";
    if (root.classList.contains("no-wa")) return;
    window.open(buildWaLink(texto), "_blank", "noopener");
    var ok = $("#formOk"); if (ok) ok.hidden = false;
  });
  if (form) form.nombre.addEventListener("input", function () { $("#e-nombre").textContent = ""; form.nombre.closest(".fld").classList.remove("bad"); });

  /* ---------- Botón flotante: burbuja ---------- */
  var fab = $("#fab"), bubbleShown = false;
  function showBubble() {
    if (bubbleShown || !fab) return; bubbleShown = true;
    fab.classList.add("say"); setTimeout(function () { fab.classList.remove("say"); }, 5000);
  }
  setTimeout(showBubble, 4000);

  /* ---------- Pista del panel Solar ---------- */
  var girosEl = $("#giros"), panelSolar = $("#panelSolar");
  if (girosEl && panelSolar && "IntersectionObserver" in window && !reduce) {
    var peekDone = false;
    new IntersectionObserver(function (en, o) {
      if (en[0].isIntersecting && !peekDone) {
        peekDone = true; o.disconnect();
        setTimeout(function () { panelSolar.classList.add("peek"); setTimeout(function () { panelSolar.classList.remove("peek"); }, 1600); }, 1200);
      }
    }, { threshold: 0.5 }).observe(girosEl);
  }

  /* ---------- Motor de scroll (un solo rAF) ---------- */
  var sections = $$("[data-tone]");
  var hdr = $("#hdr"), lastY = window.scrollY, ticking = false;
  var manifiesto = $("#manifiesto"), como = $("#como"), portal = $("#portal"), stacks = $$(".stack");
  var rlEls = $$(".rl"), steps = $$(".step"), dots4 = $$(".dots4 i"), stN = $("#stN"), rcNum = $("#rcNum"), rcDone = false, curStep = -1;
  var frio = $("#frio"), thermoK = $("#thermoK");
  var parEls = $$("[data-par]");
  var foot = $(".foot"), wordmark = $("#wordmark"), totopRing = $("#totopRing"), totop = $("#totop");
  var finalBig = $(".final__big"), finalSec = $("#contacto");
  var pFrame = $("#portalFrame"), pImg = $("#portalImg");
  var scene = $("#scene");
  var tone = "";

  function sceneP(el) {
    var r = el.getBoundingClientRect(), span = r.height - vh;
    if (span <= 10) return 1;
    return clamp(-r.top / span, 0, 1);
  }
  var ease3 = function (t) { return 1 - Math.pow(1 - t, 3); };

  function update() {
    ticking = false;
    var y = window.scrollY, dy = y - lastY; lastY = y; scrollDelta += dy;
    vh = window.innerHeight; vw = window.innerWidth;
    var docH = document.documentElement.scrollHeight - vh;

    // progreso y header
    root.style.setProperty("--scroll", docH > 0 ? (y / docH).toFixed(4) : 0);
    if (hdr) {
      if (y > 200 && dy > 6 && !root.classList.contains("menu-open")) hdr.classList.add("hide");
      else if (dy < -6 || y < 120) hdr.classList.remove("hide");
    }

    // temperatura (tono de fondo)
    var mid = vh * 0.5, found = tone;
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { found = sections[i].getAttribute("data-tone"); break; }
    }
    if (found && found !== tone) { tone = found; document.body.setAttribute("data-tone", tone); }

    // hero: la escena sube más lento + inclinación del panel
    if (scene && heroVisible && !reduce) {
      scene.style.setProperty("--sy", (y * 0.12).toFixed(1));
      scrollTilt = clamp(y / vh, 0, 1) * 8;
      if (sp && !sp.style.getPropertyValue("--rx")) sp.style.setProperty("--rx", scrollTilt + "deg");
    }

    // manifiesto
    if (manifiesto && manWords.length) {
      var pm = sceneP(manifiesto), n = manWords.length, lim = pm * 1.15 * n;
      for (var a = 0; a < n; a++) manWords[a].classList.toggle("on", a < lim);
    }

    // recibo
    if (como) {
      var pc = sceneP(como);
      rlEls.forEach(function (el) { el.classList.toggle("on", pc >= parseFloat(el.getAttribute("data-at"))); });
      var si = pc < 0.25 ? 0 : pc < 0.5 ? 1 : pc < 0.75 ? 2 : 3;
      if (si !== curStep) {
        curStep = si;
        steps.forEach(function (s, k) { s.classList.toggle("on", k === si); });
        dots4.forEach(function (d, k) { d.classList.toggle("on", k === si); });
        if (stN) stN.textContent = "0" + (si + 1);
      }
      if (pc >= 0.77 && !rcDone) { rcDone = true; tween(0, 1126, 1000, function (v) { rcNum.textContent = fmt.format(Math.round(v)); }); }
    }

    // catálogo horizontal
    if (hs && catScene) {
      var rc = catScene.getBoundingClientRect(), spn = rc.height - vh, pcat = spn > 0 ? clamp(-rc.top / spn, 0, 1) : 0;
      catTrack.style.transform = "translate3d(" + (-pcat * catDist).toFixed(1) + "px,0,0)";
      var bar = $("#catBar"); if (bar) bar.style.setProperty("--cp", pcat.toFixed(3));
      var cn = $("#catN"); if (cn) cn.textContent = String(Math.round(pcat * (visibleCards() - 1)) + 1).padStart(2, "0");
    }

    // frío: termómetro
    if (frio && thermoK) {
      var rf = frio.getBoundingClientRect();
      thermoK.parentElement.parentElement.style.setProperty("--t", clamp((vh - rf.top) / (vh + rf.height), 0, 1).toFixed(3));
    }

    // parallax vertical (ventanas y fondos)
    for (var q = 0; q < parEls.length; q++) {
      var pe = parEls[q], pr = pe.parentElement.getBoundingClientRect();
      if (pr.bottom < -100 || pr.top > vh + 100) continue;
      var off = clamp((pr.top + pr.height / 2 - vh / 2) / vh, -1, 1), f = parseFloat(pe.getAttribute("data-par")) || 1;
      pe.style.setProperty("--py", (-off * 6 * f).toFixed(2) + "%");
    }

    // portal solar
    if (portal && pFrame) {
      var pp = sceneP(portal), e = ease3(clamp(pp / 0.6, 0, 1));
      if (root.classList.contains("a")) {
        pFrame.style.clipPath = "inset(" + (22 * (1 - e)).toFixed(2) + "% " + (24 * (1 - e)).toFixed(2) + "% " + (22 * (1 - e)).toFixed(2) + "% " + (24 * (1 - e)).toFixed(2) + "% round " + (32 * (1 - e)).toFixed(1) + "px)";
        pImg.style.transform = "scale(" + (1.3 - 0.3 * e).toFixed(3) + ")";
      }
      portal.classList.toggle("s1", pp > 0.15);
      portal.classList.toggle("s2", pp > 0.5);
      portal.classList.toggle("s3", pp > 0.8);
    }

    // pilas solares
    if (stacks.length) {
      stacks.forEach(function (s, k) {
        var inner = s.firstElementChild;
        if (k === stacks.length - 1) return;
        var nextTop = stacks[k + 1].getBoundingClientRect().top;
        var myTop = 84 + k * 18;
        var h = s.getBoundingClientRect().height || 400;
        var qd = clamp(1 - (nextTop - myTop) / h, 0, 1);
        inner.style.setProperty("--ss", (1 - 0.06 * qd).toFixed(4));
        inner.style.setProperty("--sb", (1 - 0.28 * qd).toFixed(3));
      });
    }

    // CTA final: parallax del texto gigante
    if (finalSec && finalBig) {
      var rfi = finalSec.getBoundingClientRect();
      finalSec.style.setProperty("--fy", ((rfi.top + rfi.height / 2 - vh / 2) * -0.15).toFixed(1));
      finalBig.style.setProperty("--fy", ((rfi.top + rfi.height / 2 - vh / 2) * -0.15).toFixed(1));
    }

    // footer: wordmark que se llena + botón subir
    if (wordmark) {
      var rw = wordmark.getBoundingClientRect();
      wordmark.style.setProperty("--fill", clamp((vh - rw.top) / (vh * 0.7), 0, 1).toFixed(3) * 100 + "%");
    }
    if (totopRing && docH > 0) totopRing.style.strokeDashoffset = (138.2 * (1 - y / docH)).toFixed(1);

    revealByGeometry();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { vh = window.innerHeight; vw = window.innerWidth; setupHS(); onScroll(); });
  window.addEventListener("load", function () { setupHS(); onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setupHS(); onScroll(); });
  if (totop) totop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });

  setupHS();
  update();
  window.__ok = true;
})();
