/* Rendu d'une vidéo JolofMaths à partir d'une chronologie (window.TL).
   Toute l'animation passe par l'API Web Animations, en pause : seek(t) place
   chaque animation au temps t, ce qui rend chaque image exacte et reproductible. */
"use strict";
const NS = "http://www.w3.org/2000/svg";
const V = document.getElementById("v");
const MACROS = {
  "\\gold": "\\textcolor{##f6c445}{#1}", "\\blu": "\\textcolor{##6cb8ff}{#1}",
  "\\cor": "\\textcolor{##ff7b6e}{#1}", "\\mnt": "\\textcolor{##4fd69c}{#1}",
  "\\dim": "\\textcolor{##8fa89f}{#1}",
};
const tex = (s, display = false) => katex.renderToString(s, { throwOnError: true, displayMode: display, macros: { ...MACROS } });
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
/* texte riche : $latex$ et **gras** */
const rich = s => {
  const M = []; const h = s.replace(/\$([^$]+)\$/g, (_, m) => { M.push(tex(m)); return `\u0001${M.length - 1}\u0001`; });
  return h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\u0001(\d+)\u0001/g, (_, i) => M[i]);
};
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const sv = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

/* ---------- animations ---------- */
const anims = [];
const pending = []; /* animations à créer après la mise en page */
const EASE = "cubic-bezier(.2,.8,.2,1)";
function at(fn) { pending.push(fn); }
function play(e, frames, t, dur, opt = {}) {
  const a = e.animate(frames, { delay: t * 1000, duration: dur * 1000, fill: opt.fill || "both", easing: opt.easing || EASE, composite: opt.composite || "replace" });
  a.pause(); anims.push(a); return a;
}
function show(e, t, kind = "rise", dur = 0.5) {
  const K = {
    rise: [{ opacity: 0, transform: "translateY(28px)" }, { opacity: 1, transform: "none" }],
    fade: [{ opacity: 0 }, { opacity: 1 }],
    pop: [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.08)", offset: .7 }, { opacity: 1, transform: "scale(1)" }],
    left: [{ opacity: 0, transform: "translateX(-40px)" }, { opacity: 1, transform: "none" }],
    right: [{ opacity: 0, transform: "translateX(60px)" }, { opacity: 1, transform: "none" }],
    zoom: [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }],
  };
  play(e, K[kind], t, dur);
}
function hide(e, t, dur = 0.35) { play(e, [{ opacity: 1 }, { opacity: 0 }], t, dur, { fill: "forwards", easing: "ease-in" }); }
function draw(path, t, dur = 0.9) {
  at(() => {
    const L = Math.ceil(path.getTotalLength ? path.getTotalLength() : 1000) + 2;
    path.style.strokeDasharray = L;
    play(path, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, dur, { easing: "cubic-bezier(.45,.05,.25,1)" });
  });
}
function svgPop(e, t, dur = 0.5) {
  e.style.transformBox = "fill-box"; e.style.transformOrigin = "center";
  show(e, t, "pop", dur);
}
/* anime un élément de figure selon data-anim */
function reveal(e, t) {
  const k = e.dataset.anim || (e instanceof SVGElement && ["path", "line", "polyline"].includes(e.tagName) && e.getAttribute("fill") === "none" ? "draw" : "fade");
  const d = parseFloat(e.dataset.dur || 0);
  if (k === "draw") draw(e, t, d || 0.9);
  else if (k === "pop") svgPop(e, t, d || 0.5);
  else if (k === "move") {
    show(e, t, "fade", 0.3);
    play(e, [{ transform: "translateX(0)" }, { transform: `translateX(${e.dataset.dx}px)` }], t, d || 2, { easing: "cubic-bezier(.4,0,.3,1)", composite: "add" });
  } else if (k === "grow") { e.style.transformBox = "fill-box"; e.style.transformOrigin = "left center"; play(e, [{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "scaleX(1)" }], t, d || 0.7); }
  else show(e, t, k, d || 0.5);
}

/* ---------- figures ---------- */
const FIG = {
  plot(s) {
    const W = s.w || 820, H = s.h || 460, [x0, x1] = s.xr, [y0, y1] = s.yr;
    const X = x => (x - x0) / (x1 - x0) * W, Y = y => H - (y - y0) / (y1 - y0) * H;
    const svg = sv("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    const ax = sv("g", { stroke: "rgba(255,255,255,.35)", "stroke-width": 3, fill: "none" }, svg);
    sv("path", { d: `M0 ${Y(0)} H${W - 4} M${W - 18} ${Y(0) - 10} L${W - 4} ${Y(0)} L${W - 18} ${Y(0) + 10}` }, ax);
    if (x0 < 0 && x1 > 0 && !s.noY) sv("path", { d: `M${X(0)} ${H} V4 M${X(0) - 10} 18 L${X(0)} 4 L${X(0) + 10} 18` }, ax);
    for (const tk of s.ticks || []) sv("line", { x1: X(tk), x2: X(tk), y1: Y(0) - 9, y2: Y(0) + 9 }, ax);
    const pathOf = (f, a = x0, b = x1) => {
      const fn = new Function("x", "return " + f); let d = "";
      for (let i = 0; i <= 240; i++) { const x = a + (b - a) * i / 240; d += (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(Math.max(y0 - 3, Math.min(y1 + 3, fn(x)))).toFixed(1); }
      return d;
    };
    for (const f of s.fills || []) {
      const p = sv("path", { d: pathOf(f.f, f.a, f.b) + `L${X(f.b)} ${Y(0)} L${X(f.a)} ${Y(0)} Z`, fill: f.color, opacity: .28 }, svg);
      p.dataset.anim = "fade"; if (f.step) p.dataset.step = f.step;
    }
    for (const c of s.curves || []) {
      const p = sv("path", { d: pathOf(c.f, c.a, c.b), fill: "none", stroke: c.color || "#fff", "stroke-width": c.w || 6, "stroke-linecap": "round" }, svg);
      if (c.step) p.dataset.step = c.step; p.dataset.dur = c.dur || 1.2;
    }
    for (const g of s.segs || []) {
      const p = sv("line", { x1: X(g.x1), y1: Y(g.y1), x2: X(g.x2), y2: Y(g.y2), stroke: g.color, "stroke-width": g.w || 8, "stroke-linecap": "round", "stroke-dasharray": g.dash || null, fill: "none" }, svg);
      p.dataset.anim = g.dash ? "fade" : "draw"; if (g.step) p.dataset.step = g.step;
    }
    for (const q of s.pts || []) {
      const g = sv("g", {}, svg); if (q.step) g.dataset.step = q.step; g.dataset.anim = "pop";
      sv("circle", { cx: X(q.x), cy: Y(q.y), r: q.r || 13, fill: q.color || "#f6c445", stroke: "#06261d", "stroke-width": 4 }, g);
      if (q.label) { const ty = q.pos === "t" ? Y(q.y) - 30 : Y(q.y) + 58; const tx = sv("text", { x: X(q.x) + (q.dx || 0), y: ty, "text-anchor": "middle", fill: q.color || "#f6c445", "font-size": q.size || 38 }, g); tx.textContent = q.label; }
    }
    for (const t of s.texts || []) {
      const e = sv("text", { x: X(t.x), y: Y(t.y), "text-anchor": t.anchor || "middle", fill: t.color || "#fff", "font-size": t.size || 40, "font-weight": t.weight || 700 }, svg);
      e.textContent = t.t; e.dataset.anim = "pop"; if (t.step) e.dataset.step = t.step;
    }
    const d = el("div", "fig"); d.appendChild(svg); return d;
  },
  trio() {
    const d = el("div", "fig"); d.style.display = "flex"; d.style.gap = "26px";
    const cas = [["2*(x-1.6)**2-0.9", "\\Delta>0", "2 solutions", "#4fd69c", [0.93, 2.27]], ["2*(x-1.6)**2", "\\Delta=0", "1 solution", "#f6c445", [1.6]], ["2*(x-1.6)**2+0.8", "\\Delta<0", "aucune", "#ff7b6e", []]];
    cas.forEach(([f, lab, sous, col, rac], i) => {
      const box = el("div"); box.style.cssText = "width:290px;text-align:center"; box.dataset.step = "t" + (i + 1); box.dataset.anim = "rise";
      const p = FIG.plot({ w: 290, h: 260, xr: [0, 3.2], yr: [-1.4, 3.4], noY: true, curves: [{ f, color: col, w: 6 }], pts: rac.map(x => ({ x, y: 0, color: col, r: 11 })) });
      p.querySelectorAll("[data-step]").forEach(n => delete n.dataset.step);
      box.appendChild(p);
      box.appendChild(el("div", null, `<div style="font-size:44px;margin-top:10px">${tex(lab)}</div><div style="font-size:34px;font-weight:700;color:${col}">${sous}</div>`));
      d.appendChild(box);
    });
    return d;
  },
  card(s) { const d = el("div", "fig carte", rich(s.html)); return d; },
  duo(s) {
    const d = el("div", "fig duo");
    s.items.forEach((h, i) => { const c = el("div", null, rich(h)); c.dataset.step = "d" + (i + 1); c.dataset.anim = "rise"; d.appendChild(c); });
    return d;
  },
  pause() {
    const d = el("div", "fig"); d.style.cssText = "display:flex;align-items:center;gap:30px;padding:22px 44px 22px 26px;border-radius:80px;background:rgba(246,196,69,.14);border:3px solid rgba(246,196,69,.5)";
    d.innerHTML = `<svg width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="46" fill="#f6c445"/><rect x="31" y="26" width="11" height="44" rx="4" fill="#0c3a2d"/><rect x="54" y="26" width="11" height="44" rx="4" fill="#0c3a2d"/></svg><span style="font-size:50px;font-weight:800;color:#f6c445">Mets pause et essaie</span>`;
    d.dataset.pulse = "1"; return d;
  },
  timer() {
    const d = el("div", "fig"); const svg = sv("svg", { width: 230, height: 230, viewBox: "0 0 230 230" }); d.appendChild(svg);
    sv("circle", { cx: 115, cy: 115, r: 96, fill: "none", stroke: "rgba(255,255,255,.14)", "stroke-width": 16 }, svg);
    const r = sv("path", { d: "M115 19 A96 96 0 1 1 114.9 19", fill: "none", stroke: "#f6c445", "stroke-width": 16, "stroke-linecap": "round" }, svg);
    r.dataset.dur = 5; r.dataset.step = "go";
    for (let i = 5; i >= 0; i--) {
      const t = sv("text", { x: 115, y: 142, "text-anchor": "middle", fill: "#fff", "font-size": 84, "font-weight": 800 }, svg);
      t.textContent = i ? i + "" : "✓"; t.dataset.timer = 5 - i;
    }
    return d;
  },
  signs() {
    const d = el("div", "fig");
    const c = (h, step, cls) => `<td${cls ? ` class="${cls}"` : ""}${step ? ` data-step="${step}" data-anim="pop"` : ""}>${h}</td>`;
    d.innerHTML = `<table class="signes"><tr>${c(tex("x"), "", "ent")}${c(tex("-\\infty"))}${c("")}${c(tex("-\\tfrac12"), "", "or")}${c("")}${c(tex("3"), "", "or")}${c("")}${c(tex("+\\infty"))}</tr>
      <tr>${c(tex("f(x)"), "", "ent")}${c("")}${c("−", "s1", "corail")}${c("0", "s0")}${c("+", "s2", "menthe")}${c("0", "s0")}${c("−", "s1", "corail")}${c("")}</tr></table>`;
    d.querySelectorAll('td.corail,td.menthe').forEach(t => { t.style.fontWeight = 800; t.style.fontSize = "60px"; });
    return d;
  },
};

/* ---------- soulignement façon feutre : deux traits effilés, tracés l'un après l'autre ---------- */
function stroke(x0, y0, x1, y1, bend, T) {
  const P = u => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - bend * 4 * u * (1 - u); return [x, y]; };
  const top = [], bot = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, [x, y] = P(u), [xa, ya] = P(Math.min(1, u + .01)), [xb, yb] = P(Math.max(0, u - .01));
    let nx = -(ya - yb), ny = xa - xb; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
    const h = T * (.45 + .55 * Math.pow(Math.sin(Math.PI * u), .35)) / 2;
    top.push(`${(x + nx * h).toFixed(1)} ${(y + ny * h).toFixed(1)}`); bot.unshift(`${(x - nx * h).toFixed(1)} ${(y - ny * h).toFixed(1)}`);
  }
  return "M" + top.join(" L") + " L" + bot.join(" L") + " Z";
}
function brush(w, col = "#f6c445") {
  const svg = sv("svg", { width: w, height: 40, viewBox: `0 0 ${w} 40` });
  const a = sv("path", { d: stroke(6, 13, w * .82, 9, 4, 11), fill: col }, svg);
  const b = sv("path", { d: stroke(w * .28, 27, w - 5, 20, 3, 11), fill: col }, svg);
  return [svg, [a, b]];
}
/* révèle les deux traits de gauche à droite */
function brushIn([a, b], t) {
  play(a, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, .38, { easing: "cubic-bezier(.5,0,.3,1)" });
  play(b, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t + .28, .38, { easing: "cubic-bezier(.5,0,.3,1)" });
}

/* ---------- construction ---------- */
function build(TL) {
  const T_hookEnd = TL.hook.t1, T_outro = TL.outro.t0, T = TL.total;
  play(V.querySelector(".fond"), [{ transform: "translate(0,0) scale(1)" }, { transform: "translate(-90px,60px) scale(1.06)" }], 0, T, { easing: "ease-in-out" });

  /* accroche */
  const ac = el("div", "accroche"); V.appendChild(ac);
  ac.appendChild(el("div", "logo", `<span class="ico">∂</span><span>Jolof<b>Maths</b></span>`));
  ac.appendChild(el("div", "kick", esc(TL.kicker)));
  const h1 = el("h1"); ac.appendChild(h1);
  const hw = TL.hook.words;
  TL.hook.title.split(" ").forEach((w, i) => { const s = el("span", "mot", esc(w)); h1.appendChild(s); h1.appendChild(document.createTextNode(" ")); const wt = hw[Math.min(i, hw.length - 1)].t; show(s, Math.min(wt, 0.02 + i * 0.12), "rise", .4); });
  const yb = 505 + h1.offsetHeight + 4;
  if (TL.hook.math) { const eq = el("div", "eq", tex(TL.hook.math, true)); eq.style.top = Math.max(930, yb + 40) + "px"; ac.appendChild(eq); if (TL.hook.size) eq.style.fontSize = TL.hook.size + "px"; show(eq, Math.min(1.0, T_hookEnd * 0.4), "zoom", .7); }
  const [bsv, bp] = brush(320); bsv.style.cssText = `position:absolute;left:76px;top:${yb}px`; ac.appendChild(bsv); brushIn(bp, 0.6);
  show(ac.querySelector(".logo"), 0, "fade", .3); show(ac.querySelector(".kick"), 0, "fade", .3);
  hide(ac, T_hookEnd - 0.1, .4);

  /* en-tête */
  const tete = el("div", "tete", `<div class="logo"><span class="ico">∂</span><span>Jolof<b>Maths</b></span></div><div class="info">${esc(TL.header)}</div>`);
  const barre = el("div", "barre", "<i></i>");
  V.appendChild(tete); V.appendChild(barre);
  show(tete, T_hookEnd + .1, "fade", .5); show(barre, T_hookEnd + .1, "fade", .5);
  play(barre.firstChild, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], T_hookEnd, T_outro - T_hookEnd, { easing: "linear" });
  hide(tete, T_outro - .2); hide(barre, T_outro - .2);

  /* scènes */
  for (const sc of TL.scenes) buildScene(sc);

  /* sous-titres */
  const st = el("div", "st"); V.appendChild(st);
  for (const b of [TL.hook, ...TL.scenes.flatMap(s => s.beats), TL.outro]) captions(st, b);

  buildOutro(TL.outro);
}

function buildScene(sc) {
  const S = el("div", "scene"); V.appendChild(S);
  show(S, sc.t0, "fade", .35); hide(S, sc.t1 - .15, .35);
  const ti = el("div", "titre", esc(sc.title)); S.appendChild(ti);
  show(ti, sc.t0 + .05, "right", .5);
  at(() => { const [b, p] = brush(Math.max(150, Math.min(ti.offsetWidth * .63, 430))); ti.appendChild(b); brushIn(p, sc.t0 + .35); });
  const flux = el("div", "flux"); S.appendChild(flux);
  if (sc.top) flux.style.top = sc.top + "px";
  if (sc.gap != null) flux.style.gap = sc.gap + "px";
  const ids = {};
  let puce = null;
  for (const b of sc.beats) for (const a of b.do || []) {
    const t = a.t;
    if (a.m != null || a.txt != null) {
      const e = el("div", "ligne " + (a.cls || ""), a.m != null ? tex(a.m, false) : rich(a.txt)); if (a.txt != null) e.classList.add("txt");
      flux.appendChild(e); show(e, t, a.anim || "rise", .5); if (a.id) ids[a.id] = e;
    } else if (a.fig) {
      const f = FIG[a.fig.type](a.fig); flux.appendChild(f); if (a.id) ids[a.id] = f;
      if (a.fig.mt) f.style.marginTop = a.fig.mt + "px";
      show(f, t, "fade", .45);
      f.querySelectorAll("[data-step],path[fill=none]:not([data-step]),line:not([data-step])").forEach(n => { if (!n.dataset.step && !n.closest("[data-step]")) reveal(n, t + .1); });
      f.querySelectorAll("[data-timer]").forEach(n => n.style.opacity = 0);
      if (f.dataset.pulse) { play(f, [{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], t + .5, 1.1, { easing: "ease-in-out", fill: "none" }); play(f, [{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], t + 1.6, 1.1, { easing: "ease-in-out", fill: "none" }); }
    } else if (a.show) {
      S.querySelectorAll(`[data-step="${a.show}"]`).forEach(n => reveal(n, t));
      S.querySelectorAll("[data-timer]").forEach(n => { if (a.show !== "go") return; const k = +n.dataset.timer; play(n, [{ opacity: 0 }, { opacity: 1 }], t + k, .12, { fill: "forwards" }); if (k < 5) play(n, [{ opacity: 1 }, { opacity: 0 }], t + k + 1, .05, { fill: "forwards" }); });
    } else if (a.chip) {
      const c = el("div", "puce " + (a.kind || "or"), rich(a.chip)); S.appendChild(c);
      show(c, t, "rise", .45); if (puce) hide(puce, t - .05, .2); puce = c;
    } else if (a.box || a.strike || a.dim || a.pulse) {
      const id = a.box || a.strike || a.dim || a.pulse;
      at(() => decorate(S, ids[id], a, t));
    }
  }
}

/* position sans les transformations en cours (les animations sont au temps 0) */
function rect(e, root) {
  let left = 0, top = 0, n = e;
  while (n && n !== root) { left += n.offsetLeft; top += n.offsetTop; n = n.offsetParent; }
  return { left, top, width: e.offsetWidth, height: e.offsetHeight, right: left + e.offsetWidth };
}
function decorate(S, target, a, t) {
  if (!target) throw new Error("cible inconnue " + JSON.stringify(a));
  if (a.dim) { play(target, [{ opacity: 1 }, { opacity: .38 }], t, .4, { fill: "forwards" }); return; }
  if (a.pulse) { play(target, [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], t, .7, { fill: "none", easing: "ease-in-out" }); return; }
  const k = target.querySelector(".katex") || target;
  const r = rect(a.whole ? target : k, S);
  const pad = a.box ? 18 : 10, x = r.left - pad, y = r.top - pad * .6, w = r.width + pad * 2, h = r.height + pad * 1.2;
  const svg = sv("svg", { width: 1080, height: 1920, style: "position:absolute;left:0;top:0;pointer-events:none;overflow:visible" }); S.appendChild(svg);
  if (a.box) {
    /* ellipse tracée à la main : un tour et un peu plus, rayon légèrement variable */
    const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + Math.max(24, w * .07), ry = h / 2 * 1.28 + 12;
    let d = "";
    for (let i = 0; i <= 90; i++) { const th = -1.9 + i / 90 * (2 * Math.PI + .5), k = 1 + .025 * Math.sin(i / 90 * 5.3); d += (i ? "L" : "M") + (cx + rx * k * Math.cos(th)).toFixed(1) + " " + (cy + ry * k * Math.sin(th) - i * .12).toFixed(1); }
    const p = sv("path", { d, fill: "none", stroke: "#f6c445", "stroke-width": 6, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    draw(p, t, .8);
  } else {
    const p = sv("path", { d: `M${x} ${y + h * .75} L${x + w} ${y + h * .25}`, fill: "none", stroke: "#ff7b6e", "stroke-width": 8, "stroke-linecap": "round" }, svg);
    draw(p, t, .45);
    play(k, [{ opacity: 1 }, { opacity: .5 }], t + .2, .3, { fill: "forwards" });
  }
}

/* découpe en blocs de quelques mots, mot par mot */
function captions(st, b) {
  const W = b.words; if (!W || !W.length) return;
  const blocs = []; let cur = [];
  W.forEach((w, i) => {
    cur.push(w);
    const len = cur.map(x => x.w).join(" ").length;
    const punct = /[.,:;?!]$/.test(w.w);
    const next = W[i + 1];
    if (!next || len > 26 || (punct && len > 8) || /[.?!]$/.test(w.w)) { blocs.push(cur); cur = []; }
  });
  blocs.forEach((bl, i) => {
    const d = el("div", "bloc"); st.appendChild(d);
    const t0 = bl[0].t, t1 = i + 1 < blocs.length ? blocs[i + 1][0].t : b.t1 + .2;
    bl.forEach(w => {
      const s = el("span", "m", esc(w.w)); d.appendChild(s);
      play(s, [{ color: "rgba(255,255,255,.38)" }, { color: "#ffffff" }], w.t, .12, { easing: "linear" });
    });
    play(d, [{ opacity: 0, transform: "translateY(16px) scale(.97)" }, { opacity: 1, transform: "none" }], t0 - .06, .22);
    play(d, [{ opacity: 1 }, { opacity: 0 }], t1 - .04, .06, { fill: "forwards" });
  });
}

function buildOutro(o) {
  const F = el("div", "fin"); V.appendChild(F);
  const w = k => (o.words.find(x => x.w.toLowerCase().includes(k)) || o.words[0]).t;
  const logo = el("div", "logo", `<span class="ico">∂</span><span>Jolof<b>Maths</b></span>`);
  const slogan = el("div", "slogan", "Cours en ligne gratuits,<br>exercices corrigés");
  const pill = el("div", "pill", "falloubeye.com");
  const prof = el("div", "profil", `<div class="av">∂</div><div><div class="nom">@jolofmaths</div><div class="bio">Maths du collège au lycée</div><div class="lien"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#f6c445" stroke-width="2.6" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>falloubeye.com</div></div>`);
  const dit = el("div", "dit", "Le lien du site est<br><span>dans la bio TikTok</span>");
  [logo, slogan, pill, prof, dit].forEach(e => F.appendChild(e));
  show(F, o.t0 - .1, "fade", .3);
  show(logo, o.t0, "pop", .6); show(slogan, o.t0 + .35, "rise", .5);
  show(pill, w("maths") - .1, "pop", .55);
  const tb = Math.max(w("lien"), w("maths") + .8) - .1;
  show(prof, tb, "rise", .6); show(dit, w("bio") - .15, "rise", .5);
  /* flèche dessinée vers le lien de la bio */
  at(() => {
    const L = prof.querySelector(".lien"), r = rect(L, F);
    const svg = sv("svg", { width: 1080, height: 1920, style: "position:absolute;left:0;top:0;overflow:visible" }); F.appendChild(svg);
    const ex = r.right + 24, ey = r.top + r.height / 2;
    const p = sv("path", { d: `M${ex + 150} ${ey + 190} C ${ex + 170} ${ey + 80}, ${ex + 110} ${ey + 10}, ${ex + 10} ${ey}`, fill: "none", stroke: "#f6c445", "stroke-width": 7, "stroke-linecap": "round" }, svg);
    const h = sv("path", { d: `M${ex + 40} ${ey - 26} L${ex + 6} ${ey} L${ex + 40} ${ey + 24}`, fill: "none", stroke: "#f6c445", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    const tb2 = w("bio");
    draw(p, tb2, .6); draw(h, tb2 + .55, .25);
    play(L, [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], tb2 + .8, .6, { fill: "none" });
  });
}

window.ready = (async () => {
  await document.fonts.ready;
  await document.fonts.load("800 60px Poppins"); await document.fonts.load("500 30px Poppins");
  build(window.TL);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  pending.splice(0).forEach(f => f());
  pending.splice(0).forEach(f => f());
  return anims.length;
})();
window.seek = t => { const ms = t * 1000; for (const a of anims) a.currentTime = ms; };
