/* J2shape — échauffement et étirements guidés.
   Le bonhomme : squelette 2D (profil ou face) animé en direct (SVG) : poses clés en angles absolus
   (0° = vers le bas, 90° = vers l'avant / la droite de l'écran, 180° = vers le haut), interpolées en douceur,
   cinématique inverse à 2 os pour les mains et les pieds posés (rien ne glisse), point fixe (« pin »).
   Routines minutées (préparation 5 s, effort, changement de côté), lecteur plein écran #/go/<id> avec bips,
   vibration, voix (option), écran gardé allumé ; fiches « comment faire » avec les muscles.
   db.mob = { log: [{ t, id, s }], len: 'c'|'n'|'l', voice: bool, dis: id de la séance dont la carte « étirements » est masquée } */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
function MB() {
  const d = D();
  if (d.mob && Array.isArray(d.mob.log)) return d.mob;
  const o = d.mob && typeof d.mob === 'object' ? d.mob : {};
  d.mob = { log: Array.isArray(o.log) ? o.log : [], len: ['c', 'n', 'l'].includes(o.len) ? o.len : 'n', voice: !!o.voice, dis: o.dis || '' };
  return d.mob;
}

/* ============ 1. le bonhomme ============ */
const L = { th: 36, sh: 35, ft: 12, to: 46, ua: 27, fa: 26, hd: 18, hr: 10, sw: 14, hw: 7.5 };
const FL = 187, AY = FL - 5, Y0 = AY - L.th - L.sh;   /* sol, cheville pied à plat, bassin debout */
const RAD = Math.PI / 180;
const dv = (a, n) => [Math.sin(a * RAD) * n, Math.cos(a * RAD) * n];
const ad = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (a, b, u) => a + (b - a) * u;
const wrap = d => ((d % 360) + 540) % 360 - 180;
const ez = u => (1 - Math.cos(Math.PI * u)) / 2;
const SIDE0 = { x: 100, y: Y0, t: 180, c: 0, h: 0, sw: 1, hw: 1, a: [4, 10], b: [-4, 6], l: [0, 0, 90], r: [0, 0, 90] };
const FRONT0 = { x: 100, y: Y0, t: 180, c: 0, h: 0, sw: 1, hw: 1, a: [7, 4], b: [7, 4], l: [3, 3, 90], r: [3, 3, 90] };
const st = o => ({ ...SIDE0, ...o });
const fs = o => ({ ...FRONT0, ...o });
const NUM = ['x', 'y', 't', 'c', 'h', 'sw', 'hw'], LB = ['a', 'b', 'l', 'r'];

/* 2 os : base B, cible T, longueurs, sens du coude / genou → angles des deux os */
function ik2(B, T, l1, l2, bend) {
  const dx = T[0] - B[0], dy = T[1] - B[1], d = Math.max(1e-6, Math.hypot(dx, dy));
  const dc = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, d));
  const a0 = Math.atan2(dx, dy) / RAD;
  const al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc)))) / RAD;
  const a1 = a0 + bend * al, j = ad(B, dv(a1, l1));
  return [a1, Math.atan2(T[0] - j[0], T[1] - j[1]) / RAD];
}
/* pose → articulations. Vue de face : les membres b / r (côté gauche de l'écran) sont écrits en miroir (angle positif = vers l'extérieur) */
function solve(m, p) {
  const F = m.v === 'f', sg = lb => (F && (lb === 'b' || lb === 'r') ? -1 : 1);
  const A = {}; for (const lb of LB) A[lb] = p[lb].map(v => v * sg(lb));
  const td = dv(p.t, 1), fr = [-td[1], td[0]];   /* axe du buste (bassin → cou) et « devant » (vue de face : droite de l'écran) */
  const J = {};
  const limb = (lb, base, a1, a2, a3) => {
    const leg = lb === 'l' || lb === 'r', j1 = ad(base, dv(a1, leg ? L.th : L.ua)), j2 = ad(j1, dv(a2, leg ? L.sh : L.fa));
    if (leg) { J[lb + 'k'] = j1; J[lb + 'a'] = j2; J[lb + 't'] = ad(j2, dv(a3, F ? 7 : L.ft)); }
    else { J[lb + 'e'] = j1; J[lb + 'w'] = j2; }
    J['_' + lb] = [a1, a2];
  };
  const build = root => {
    J.h = root; J.n = ad(root, td, L.to);
    J.hl = F ? ad(root, [L.hw * p.hw, 0]) : root; J.hr = F ? ad(root, [-L.hw * p.hw, 0]) : root;
    J.sa = F ? ad(J.n, fr, L.sw * p.sw) : J.n; J.sb = F ? ad(J.n, fr, -L.sw * p.sw) : J.n;
    J.hd = ad(J.n, dv(p.t + p.h, L.hd));
    limb('l', J.hl, A.l[0], A.l[1], A.l[2]); limb('r', J.hr, A.r[0], A.r[1], A.r[2]);
    limb('a', J.sa, A.a[0], A.a[1]); limb('b', J.sb, A.b[0], A.b[1]);
  };
  build([p.x, p.y]);
  if (m.pin) { const q = J[m.pin[0]]; build([p.x + m.pin[1] - q[0], p.y + m.pin[2] - q[1]]); }
  const tgt = s => (typeof s[0] === 'string' ? ad(ad(J[s[0]], fr, s[1] || 0), td, s[2] || 0) : s);
  const solveLimb = lb => {
    const T = p.ik && p.ik[lb]; if (!T) return;
    const w = p.w && p.w[lb] != null ? p.w[lb] : 1; if (w <= 0) return;
    const leg = lb === 'l' || lb === 'r', base = { a: J.sa, b: J.sb, l: J.hl, r: J.hr }[lb];
    const bd = ((m.bend && m.bend[lb]) || (leg || F ? 1 : -1)) * sg(lb);
    const [i1, i2] = ik2(base, tgt(T), leg ? L.th : L.ua, leg ? L.sh : L.fa, bd), [f1, f2] = J['_' + lb];
    limb(lb, base, f1 + wrap(i1 - f1) * w, f2 + wrap(i2 - f2) * w, A[lb][2]);
  };
  solveLimb('l'); solveLimb('r');
  const late = lb => { const T = p.ik && p.ik[lb]; return T && typeof T[0] === 'string' && /^[ab][ew]$/.test(T[0]); };
  for (const lb of ['a', 'b']) if (!late(lb)) solveLimb(lb);
  for (const lb of ['a', 'b']) if (late(lb)) solveLimb(lb);
  J.c = ad(ad(J.h, td, L.to / 2), [td[1], -td[0]], p.c);   /* point de contrôle du dos (arrondi / creusé) */
  return J;
}
function mixT(a, b, u) {
  if (typeof a[0] === 'string' || typeof b[0] === 'string') return a[0] === b[0] ? [a[0], lerp(a[1] || 0, b[1] || 0, u), lerp(a[2] || 0, b[2] || 0, u)] : (u < .5 ? a : b);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
}
function mix(A, B, u) {
  if (A === B) return A;
  const o = { ik: {}, w: {} };
  for (const k of NUM) o[k] = lerp(A[k], B[k], u);
  for (const k of LB) o[k] = A[k].map((v, i) => lerp(v, B[k][i], u));
  for (const k of LB) {
    const ta = A.ik && A.ik[k], tb = B.ik && B.ik[k]; if (!ta && !tb) continue;
    o.ik[k] = !ta ? tb : !tb ? ta : mixT(ta, tb, u);
    o.w[k] = lerp(ta ? (A.w && A.w[k] != null ? A.w[k] : 1) : 0, tb ? (B.w && B.w[k] != null ? B.w[k] : 1) : 0, u);
  }
  return o;
}
/* m.S = [[pose, ms], …] : de la pose précédente à celle-ci en ms (la 1re part de la dernière : boucle) */
function prep(m) {
  if (m.T) return m;
  m.T = []; let t = 0; for (const e of m.S) { m.T.push(t); t += e[1]; } m.cyc = Math.max(1, t);
  if (m.hold) { const i = m.S.findIndex(e => e[0] === m.hold[0]); m.tin = i < 0 ? 0 : m.T[i] + m.S[i][1]; }
  return m;
}
function seqAt(m, t) {
  const S = m.S, n = S.length; t = ((t % m.cyc) + m.cyc) % m.cyc;
  for (let i = 0; i < n; i++) {
    const ms = S[i][1];
    if (t < m.T[i] + ms || i === n - 1) {
      const u = ms ? Math.min(1, Math.max(0, (t - m.T[i]) / ms)) : 1;
      return mix(m.P[S[(i + n - 1) % n][0]], m.P[S[i][0]], m.lin ? u : ez(u));
    }
  }
  return m.P[0];
}
/* demo = la boucle complète ; hold = entrer dans la position puis la tenir en respirant (lecteur, étirements) */
function poseAt(m, t, mode) {
  prep(m);
  if (mode === 'hold' && m.hold) {
    if (t < m.tin) return seqAt(m, t);
    return mix(m.P[m.hold[0]], m.P[m.hold[1]], (1 - Math.cos((t - m.tin) / 4400 * 2 * Math.PI)) / 2);
  }
  if (mode === 'still') return m.P[m.key != null ? m.key : (m.hold ? m.hold[0] : 0)];
  return seqAt(m, t);
}

/* ---------- dessin ---------- */
const f1 = v => Math.round(v * 10) / 10;
const pl = (...P) => 'M' + P.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L');
const PARTS = { s: ['b', 'r', 't', 'hd', 'ol', 'l', 'oa', 'a'], f: ['t', 'sb', 'hb', 'r', 'l', 'hd', 'ob', 'b', 'oa', 'a'] };
function geo(m, Jt) {
  const g = {
    a: pl(Jt.sa, Jt.ae, Jt.aw), b: pl(Jt.sb, Jt.be, Jt.bw),
    l: pl(Jt.hl, Jt.lk, Jt.la, Jt.lt), r: pl(Jt.hr, Jt.rk, Jt.ra, Jt.rt),
    t: `M${f1(Jt.h[0])} ${f1(Jt.h[1])}Q${f1(Jt.c[0])} ${f1(Jt.c[1])} ${f1(Jt.n[0])} ${f1(Jt.n[1])}`,
    sb: pl(Jt.sa, Jt.sb), hb: pl(Jt.hl, Jt.hr)
  };
  const hl = { a: [], b: [], l: [], r: [], t: [] };
  for (const s of m.hi || []) {
    const k = s[0], n = +s[1];
    if (k === 't') hl.t.push(g.t);
    else if (k === 'a' || k === 'b') hl[k].push(n === 1 ? pl(Jt['s' + k], Jt[k + 'e']) : pl(Jt[k + 'e'], Jt[k + 'w']));
    else hl[k].push(n === 1 ? pl(k === 'l' ? Jt.hl : Jt.hr, Jt[k + 'k']) : n === 2 ? pl(Jt[k + 'k'], Jt[k + 'a']) : pl(Jt[k + 'a'], Jt[k + 't']));
  }
  for (const k in hl) g['x' + k] = hl[k].join('');
  g.oa = g.a; g.ob = g.b; g.ol = g.l;
  return g;
}
const propsSvg = m => `<line class="m-fl" x1="6" y1="${FL + 1.5}" x2="194" y2="${FL + 1.5}"/>${m.mat ? `<rect class="m-mat" x="16" y="${FL - 2}" width="168" height="5" rx="2.5"/>` : ''}${m.wall ? `<rect class="m-wall" x="${m.wall[1] > 0 ? m.wall[0] : m.wall[0] - 9}" y="26" width="9" height="${FL - 26}" rx="2"/>` : ''}${m.mat ? '' : '<ellipse class="m-sd" cx="100" cy="188.5" rx="24" ry="3"/>'}`;
/* cadrage : carré autour de tout le mouvement (sol en bas), calculé une fois par mouvement */
const JK = ['h', 'n', 'hd', 'sa', 'sb', 'ae', 'aw', 'be', 'bw', 'hl', 'hr', 'lk', 'la', 'lt', 'rk', 'ra', 'rt'];
function box(m) {
  if (m.bx) return m.bx;
  prep(m);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (x, y, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  const ts = [...Array(24)].map((_, k) => k * m.cyc / 24); if (m.hold) ts.push(m.tin + 2200);
  for (const t of ts) { const Jt = solve(m, poseAt(m, t, t > m.cyc ? 'hold' : 'demo')); for (const k of JK) if (Jt[k]) add(Jt[k][0], Jt[k][1], k === 'hd' ? L.hr + 2 : 7); }
  if (m.wall) add(m.wall[1] > 0 ? m.wall[0] + 9 : m.wall[0] - 9, y1);
  y1 = Math.max(y1, FL + 2);
  const s = Math.min(200, Math.max(x1 - x0, y1 - y0, 118) + 16), cx = (x0 + x1) / 2;
  const x = Math.max(0, Math.min(200 - s, cx - s / 2)), y = Math.max(0, Math.min(200 - s, y1 + 6 - s));
  return (m.bx = [f1(x), f1(y), f1(s)]);
}
function figSvg(id, o = {}) {
  const m = MV[id]; if (!m) return '';
  const [bx, by, bs] = box(m), vb = `${o.side ? f1(200 - bx - bs) : bx} ${by} ${bs} ${bs}`;
  const p = poseAt(m, o.t || 0, o.mode || 'demo'), Jt = solve(m, p), g = geo(m, Jt), F = m.v === 'f';
  const part = k => k === 'hd' ? `<circle class="p-hd" cx="${f1(Jt.hd[0])}" cy="${f1(Jt.hd[1])}" r="${L.hr}"/>`
    : k[0] === 'o' ? `<path class="o o-${k[1]}" d="${g[k]}"/>`
    : `<path class="p-${k}${!F && (k === 'b' || k === 'r') ? ' far' : ''}" d="${g[k]}"/>${'ablrt'.includes(k) ? `<path class="hl x-${k}" d="${g['x' + k]}"/>` : ''}`;
  /* m.back : bras dessinés derrière la tête (vue de face, ex. avant-bras derrière la nuque) */
  let order = F && m.back ? ['t', 'sb', 'hb', 'r', 'l', ...m.back.flatMap(k => ['o' + k, k]), 'hd', ...['b', 'a'].filter(k => !m.back.includes(k)).flatMap(k => ['o' + k, k])] : PARTS[F ? 'f' : 's'];
  if (m.noO) order = order.filter(k => k[0] !== 'o' || k === 'o');   /* bras posés le long du buste (pont) : pas de contour, il couperait le buste */
  return `<svg class="mvf${o.cls ? ' ' + o.cls : ''}" viewBox="${vb}" data-mv="${id}" data-mode="${o.mode || 'demo'}"${o.side ? ' data-side="1"' : ''}${o.paused ? ' data-paused="1"' : ''} role="img" aria-label="${esc(m.n)}"><g${o.side ? ' transform="matrix(-1 0 0 1 200 0)"' : ''}>${propsSvg(m)}<g class="fg">${order.map(part).join('')}</g></g></svg>`;
}
/* animation : seulement les bonshommes visibles, une image par rafraîchissement d'écran */
const SV = new WeakMap(), vis = new Set();
let raf = 0;
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); } kick(); }, { rootMargin: '60px' }) : null;
function stOf(el) {
  let s = SV.get(el);
  if (!s) {
    const m = MV[el.dataset.mv]; if (!m) return null;
    const q = k => el.querySelector('.' + k);
    s = { m, t0: performance.now(), mode: el.dataset.mode || 'demo', paused: el.dataset.paused === '1', pAt: 0, el: {}, sd: el.querySelector('.m-sd'), gap: el.classList.contains('s') ? 32 : 15, last: 0 };
    for (const k of ['a', 'b', 'l', 'r', 't', 'sb', 'hb']) s.el[k] = q('p-' + k);
    for (const k of ['a', 'b', 'l']) s.el['o' + k] = q('o-' + k);
    for (const k of ['a', 'b', 'l', 'r', 't']) s.el['x' + k] = q('x-' + k);
    s.hd = q('p-hd');
    if (s.paused) s.pAt = s.t0;
    SV.set(el, s);
  }
  return s;
}
function drawEl(el, now) {
  const s = stOf(el); if (!s) return;
  if (now - s.last < s.gap) return;   /* 30 images/s pour les vignettes, 60 pour les grands : assez fluide, moins de batterie */
  s.last = now;
  const t = (s.paused ? s.pAt : now) - s.t0;
  const Jt = solve(s.m, poseAt(s.m, t, s.mode)), g = geo(s.m, Jt);
  for (const k in s.el) { const n = s.el[k]; if (n) { const d = g[k] || ''; if (n.getAttribute('d') !== d) n.setAttribute('d', d); } }
  if (s.hd) { s.hd.setAttribute('cx', f1(Jt.hd[0])); s.hd.setAttribute('cy', f1(Jt.hd[1])); }
  if (s.sd) { const x0 = Math.min(Jt.la[0], Jt.ra[0]), x1 = Math.max(Jt.la[0], Jt.ra[0]); s.sd.setAttribute('cx', f1((x0 + x1) / 2 + 3)); s.sd.setAttribute('rx', f1(18 + (x1 - x0) / 2)); }
}
function frame(now) {
  raf = 0;
  for (const el of vis) { if (!el.isConnected) { vis.delete(el); if (io) io.unobserve(el); continue; } drawEl(el, now); }
  kick();
}
function kick() { if (!raf && vis.size && !document.hidden) raf = requestAnimationFrame(frame); }
function scan() { document.querySelectorAll('svg.mvf:not([data-io])').forEach(el => { el.dataset.io = '1'; if (io) io.observe(el); else vis.add(el); }); kick(); }
document.addEventListener('visibilitychange', kick);
function figCtl(el, o) {   /* lecteur : pause / reprise / redémarrage d'un bonhomme */
  const s = el && stOf(el); if (!s) return;
  const now = performance.now();
  if (o.pause === true && !s.paused) { s.paused = true; s.pAt = now; }
  if (o.pause === false && s.paused) { s.t0 += now - s.pAt; s.paused = false; }
}

/* ============ 2. les mouvements ============ */
/* g : w échauffement / s étirement ; d : durée conseillée (s) ; uni : un côté puis l'autre ; z : [muscles visés, secondaires]
   (codes de la fiche exercice) ; c : 3 étapes ; x : à éviter ; rep : rythme (s par répétition) pour « ≈ N fois » */
const HIP = ['h', 4, -2];
function plank(phi, hx) {   /* pompes : corps droit de la cheville à la tête, incliné de phi° */
  const ax = 40, ay = 176, c = Math.cos(phi * RAD), s = Math.sin(phi * RAD);
  return st({ x: ax + 71 * c, y: ay - 71 * s, t: 90 + phi, h: 4, l: [phi - 90, phi - 90, phi], r: [phi - 90, phi - 90, phi], ik: { a: [hx, AY], b: [hx - 3, AY] } });
}
const circle = [...Array(9)].map((_, i) => st({ a: [i * 90, i * 90], b: [i * 90 - 10, i * 90 - 10] }));
const hipC = [...Array(8)].map((_, i) => { const a = i * 45 * RAD; return fs({ x: 100 + 9 * Math.cos(a), y: Y0 + 4 + 2.5 * Math.sin(a), t: 180 + 7 * Math.cos(a), ik: { l: [119, AY], r: [81, AY], a: ['hl', 6, 6], b: ['hr', -6, 6] } }); });
const SHUF = [[54, 90], [76, 90], [76, 112], [98, 112], [98, 134], [98, 112], [76, 112], [76, 90]].map(([r, l]) => fs({ x: (r + l) / 2, y: Y0 + 9, a: [26, 16], b: [26, 16], ik: { l: [l, AY], r: [r, AY] } }));
const twist = d => fs({ y: Y0 + 1, sw: d ? 0.42 : 1, ik: { l: [113, AY], r: [87, AY], a: [100 + d * 30, 84], b: [100 + d * 24, 87] } });
/* v30 : nouveaux mouvements */
const CHEST = ['n', 2, -16], CHEST2 = ['n', -2, -16];   /* mains jointes devant la poitrine (vue de face) */
const latL = (x, y, o = {}) => fs({ x, y, ...o, ik: { l: [142, AY], r: [58, AY], a: CHEST, b: CHEST2, ...(o.ik || {}) } });   /* fente latérale : pieds à 58 et 142 */
const climb = (near, mid) => { const p = plank(23.7, 147); return { ...p, [near ? 'l' : 'r']: mid ? [-5, -110, -20] : [62, -78, 10] }; };   /* mountain climbers : un genou sous la poitrine (mid : à mi-chemin, pied levé pour ne pas traverser le sol) */
/* chenille : pieds fixes (52), mains qui avancent pas à pas jusqu'à la planche */
const chen = (x, y, t, h, ha, hb) => { const g = Math.atan2(52 - x, AY - y) / RAD; return st({ x, y, t, h, l: [g, g, 90], r: [g, g, 90], ik: { l: [52, AY], r: [52, AY], a: [ha, AY], b: [hb, AY] } }); };   /* jambes déjà orientées vers les pieds : les transitions ne passent pas sous le sol */
const chenP = () => { const p = plank(23.7, 159); return { ...p, x: p.x + 12, ik: { a: [159, AY], b: [156, AY] } }; };   /* planche, chevilles à 52 */
const BD0 = { x: 88, y: 146, t: 110, h: 0, l: [0, -90, -90], r: [0, -90, -90] };   /* à quatre pattes (genoux à 88, mains à 131) */
const DB0 = { t: -90, h: -11, a: [180, 180], b: [178, 178], l: [180, 90, 180], r: [178, 88, 178] };   /* dead bug : bras au plafond, jambes à 90° */
const GUARD = { a: [28, 160], b: [22, 156] }, BOXF = { l: [114, AY], r: [86, AY] };
const LIE = { t: -90, h: -11, a: [88, 90], b: [88, 91] };   /* allongé sur le dos, tête à gauche */
const MV = {
  marche: { n: 'Montées de genoux', g: 'w', d: 40, rep: 1, z: ['qu gl', 'ca ab'], c: 'Monte un genou à hauteur de hanche, puis l’autre, sur place.|Balance les bras comme pour courir.|Reste sur l’avant des pieds, rythme tranquille au début puis plus vif.', x: 'Te pencher en arrière ou taper fort des talons.',
    v: 's', P: [st({ l: [80, 6, 70], a: [-32, 58], b: [42, 128], t: 178 }), st({ a: [10, 96], b: [10, 96] }), st({ r: [80, 6, 70], a: [42, 128], b: [-32, 58], t: 178 })], S: [[0, 260], [1, 240], [2, 260], [1, 240]] },
  jj: { n: 'Jumping jacks', g: 'w', d: 30, rep: 1, z: ['ca fd', 'qu ad gl'], c: 'Saute en écartant les pieds et en levant les bras au-dessus de la tête.|Reviens pieds serrés, bras le long du corps.|Atterris en souplesse sur l’avant des pieds.', x: 'Sans sauter, c’est bien aussi : écarte une jambe puis l’autre en levant les bras.',
    v: 'f', P: [fs({}), fs({ y: Y0 - 9, a: [95, 100], b: [95, 100], l: [9, 9, 90], r: [9, 9, 90] }), fs({ y: Y0 + 3, a: [165, 172], b: [165, 172], l: [17, 17, 90], r: [17, 17, 90] })], S: [[0, 170], [1, 170], [2, 170], [2, 110], [1, 170], [0, 170]] },
  bras: { n: 'Grands cercles de bras', g: 'w', d: 30, z: ['fd', 'ch ub bd'], c: 'Debout, bras tendus.|Fais de grands cercles vers l’avant, le plus amples possible.|À la moitié du temps, change de sens : vers l’arrière.', x: 'Cambrer le dos : serre un peu le ventre.',
    v: 's', lin: 1, P: circle, S: [[0, 0], ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => [i, 330]), ...[7, 6, 5, 4, 3, 2, 1, 0].map(i => [i, 330])] },
  ouvre: { n: 'Ouvre-ferme les bras', g: 'w', d: 30, rep: 1.4, z: ['ch bd', 'fd ub'], c: 'Ouvre grand les bras sur les côtés.|Croise-les devant toi comme pour te faire un câlin.|Change le bras du dessus à chaque fois, sans forcer.', x: 'Lancer les bras trop fort au début.',
    v: 'f', P: [fs({ a: [92, 97], b: [92, 97] }), fs({ a: [-60, -82], b: [-54, -76] })], S: [[0, 120], [1, 580], [1, 90], [0, 580]] },
  buste: { n: 'Rotations du buste', g: 'w', d: 30, rep: 2.6, z: ['ob', 'ab lb'], c: 'Pieds écartés, genoux souples, mains devant la poitrine.|Tourne le buste d’un côté puis de l’autre, les bras suivent.|Le bassin reste face à toi, regarde devant.', x: 'Tourner d’un coup sec : le mouvement reste fluide.',
    v: 'f', P: [twist(0), twist(1), twist(-1)], S: [[0, 120], [1, 560], [1, 120], [0, 520], [2, 560], [2, 120], [0, 520]] },
  hanches: { n: 'Cercles de hanches', g: 'w', d: 30, rep: 2.1, z: ['lb ob', 'gl ab'], c: 'Mains sur les hanches, pieds écartés.|Dessine de grands cercles avec le bassin.|À la moitié du temps, tourne dans l’autre sens.', x: 'Bouger les épaules : le haut du corps reste calme.',
    v: 'f', lin: 1, P: hipC, S: [[0, 260], ...[1, 2, 3, 4, 5, 6, 7].map(i => [i, 260])] },
  squat: { n: 'Squats', g: 'w', d: 40, rep: 2.6, z: ['qu gl', 'ha ad'], c: 'Pieds largeur d’épaules, pointes un peu ouvertes.|Descends les fesses en arrière comme pour t’asseoir, dos droit, bras devant.|Remonte en poussant dans les talons.', x: 'Laisser les genoux rentrer vers l’intérieur ou les talons décoller.',
    v: 's', pin: ['la', 100, AY], P: [st({ a: [6, 12], b: [2, 8] }), st({ t: 142, h: 22, l: [80, -26, 90], r: [80, -26, 90], a: [86, 90], b: [82, 86] })], S: [[0, 300], [1, 1000], [1, 200], [0, 850]] },
  fente: { n: 'Fentes avant alternées', g: 'w', d: 40, rep: 4.6, z: ['qu gl', 'ha ad'], c: 'Fais un grand pas en avant.|Descends jusqu’à ce que le genou arrière frôle le sol, buste droit.|Pousse sur le pied avant pour revenir, puis change de jambe.', x: 'Genou avant qui rentre vers l’intérieur ou part loin devant les orteils.',
    v: 's', P: [
      st({ x: 92, ik: { l: [92, AY], r: [92, AY], a: HIP, b: HIP } }),
      st({ x: 101, y: Y0 + 2, l: [0, 0, 80], ik: { l: [122, AY - 14], r: [92, AY], a: HIP, b: HIP } }),
      st({ x: 113, y: Y0 + 14, r: [0, 0, 40], ik: { l: [158, AY], r: [92, AY - 3], a: HIP, b: HIP } }),
      st({ x: 123, y: 142, t: 177, r: [0, 0, 40], ik: { l: [158, AY], r: [92, AY - 3], a: HIP, b: HIP } }),
      st({ x: 101, y: Y0 + 2, r: [0, 0, 80], ik: { r: [122, AY - 14], l: [92, AY], a: HIP, b: HIP } }),
      st({ x: 113, y: Y0 + 14, l: [0, 0, 40], ik: { r: [158, AY], l: [92, AY - 3], a: HIP, b: HIP } }),
      st({ x: 123, y: 142, t: 177, l: [0, 0, 40], ik: { r: [158, AY], l: [92, AY - 3], a: HIP, b: HIP } })],
    S: [[0, 250], [1, 280], [2, 250], [3, 420], [3, 180], [2, 380], [1, 250], [0, 280], [4, 280], [5, 250], [6, 420], [6, 180], [5, 380], [4, 250], [0, 280]] },
  pompes: { n: 'Pompes', g: 'w', d: 30, rep: 2.1, mat: 1, z: ['ch', 'tr fd ab'], c: 'Mains sous les épaules, corps gainé de la tête aux pieds.|Descends la poitrine près du sol, coudes vers l’arrière.|Trop dur ? Pose les genoux : c’est un échauffement, pas un record.', x: 'Creuser le bas du dos ou laisser les fesses en l’air.',
    v: 's', P: [plank(23.7, 147), plank(8, 147)], S: [[0, 260], [1, 900], [1, 120], [0, 760]], bend: { a: 1, b: 1 } },
  jambe: { n: 'Balancés de jambe', g: 'w', d: 20, uni: 1, rep: 1.3, z: ['ha gl', 'qu ad'], c: 'Debout sur une jambe, tiens-toi à un mur ou une machine si besoin.|Balance l’autre jambe tendue d’avant en arrière, de plus en plus haut.|Le buste reste droit.', x: 'Lancer la jambe à fond dès le début.',
    v: 's', pin: ['ra', 98, AY], P: [st({ t: 176, l: [-36, -30, 50], ik: { a: HIP, b: HIP } }), st({ t: 184, l: [72, 68, 150], ik: { a: HIP, b: HIP } })], S: [[0, 640], [1, 640]] },
  jambel: { n: 'Balancés de jambe sur le côté', g: 'w', d: 20, uni: 1, rep: 1.3, z: ['ad gl', 'qu'], c: 'Debout sur une jambe, bras écartés (ou une main sur un mur).|Balance l’autre jambe sur le côté, puis devant toi en croisant.|Mouvement souple, de plus en plus ample.', x: 'Pencher tout le buste à chaque balancé.',
    v: 'f', pin: ['ra', 93, AY], P: [fs({ t: 178, l: [-24, -24, 90], r: [2, 2, 90], a: [70, 82], b: [70, 82] }), fs({ t: 187, l: [42, 42, 90], r: [2, 2, 90], a: [72, 84], b: [68, 80] })], S: [[0, 600], [1, 600]] },
  pointes: { n: 'Montées sur la pointe des pieds', g: 'w', d: 20, rep: 1.5, hi: ['l2', 'r2'], z: ['ca', ''], c: 'Debout, pieds largeur de hanches.|Monte sur la pointe des pieds le plus haut possible.|Redescends lentement, sans laisser les talons tomber.', x: 'Aller trop vite : c’est le contrôle qui compte.',
    v: 's', pin: ['lt', 112, AY], P: [st({}), st({ l: [0, 0, 38], r: [0, 0, 38] })], S: [[0, 260], [1, 420], [1, 300], [0, 520]] },
  pont: { n: 'Pont fessier', g: 'w', d: 30, rep: 2.9, mat: 1, z: ['gl', 'ha lb'], c: 'Allongé sur le dos, genoux pliés, pieds à plat près des fesses.|Pousse dans les talons et monte le bassin : genoux, hanches et épaules alignés.|Serre les fessiers une seconde en haut, redescends doucement.', x: 'Cambrer le bas du dos en haut : ce sont les fessiers qui poussent.',
    v: 's', pin: ['n', 48, FL - 6.5], P: [st({ t: -90, h: -11, a: [88, 90], b: [88, 91], ik: { l: [124, AY], r: [122, AY] } }), st({ t: -62, h: -39, a: [88, 90], b: [88, 91], ik: { l: [124, AY], r: [122, AY] } })], S: [[0, 380], [1, 800], [1, 900], [0, 800]], noO: 1 },
  chat: { n: 'Chat-vache', g: 'w', d: 30, rep: 3.8, mat: 1, z: ['lb ub', 'ab'], c: 'À quatre pattes : mains sous les épaules, genoux sous les hanches.|Expire en arrondissant le dos, menton vers la poitrine (le chat).|Inspire en creusant le dos et en levant la tête (la vache).', x: 'Aller trop loin en creusant : bouge sans douleur.',
    v: 's', pin: ['lk', 84, FL - 5], P: [st({ t: 112, c: 11, h: -42, l: [0, -90, -90], r: [0, -90, -90], ik: { a: [129, AY], b: [126, AY] } }), st({ t: 108, c: -9, h: 26, l: [0, -90, -90], r: [0, -90, -90], ik: { a: [129, AY], b: [126, AY] } })], S: [[0, 1500], [0, 400], [1, 1500], [1, 400]] },
  talons: { n: 'Talons-fesses', g: 'w', d: 30, rep: 0.8, z: ['ha', 'qu ca'], c: 'Cours sur place en ramenant les talons vers les fesses.|Les genoux restent pointés vers le sol.|Bras qui accompagnent, rythme vif.', x: 'Se pencher en avant.',
    v: 's', P: [st({ y: Y0 - 3, l: [-6, -164, -140], a: [44, 130], b: [-30, 58] }), st({ a: [8, 98], b: [8, 98] }), st({ y: Y0 - 3, r: [-6, -164, -140], a: [-30, 58], b: [44, 130] })], S: [[0, 200], [1, 190], [2, 200], [1, 190]] },
  chasses: { n: 'Pas chassés', g: 'w', d: 30, rep: 1.8, z: ['qu ad', 'gl ca'], c: 'Genoux fléchis, buste un peu penché, bras prêts.|Déplace-toi sur le côté sans croiser les pieds : un pied rejoint l’autre.|Quelques pas d’un côté, puis de l’autre.', x: 'Te redresser : reste bas, comme un gardien.',
    v: 'f', P: SHUF, S: SHUF.map((_, i) => [i, 230]) },
  bonjour: { n: 'Bonjour (charnière de hanche)', g: 'w', d: 30, rep: 3, z: ['ha lb', 'gl'], c: 'Mains derrière la tête, genoux légèrement fléchis.|Penche le buste en avant en poussant les fesses en arrière, dos bien plat.|Remonte en serrant les fessiers.', x: 'Arrondir le dos : descends seulement tant qu’il reste plat.',
    v: 's', pin: ['la', 104, AY], P: [st({ l: [6, -4, 90], r: [6, -4, 90], ik: { a: ['hd', -8, 2], b: ['hd', -6, 4] } }), st({ t: 100, h: 16, l: [22, -7, 90], r: [22, -7, 90], ik: { a: ['hd', -8, 2], b: ['hd', -6, 4] } })], S: [[0, 350], [1, 1250], [1, 250], [0, 1100]], bend: { a: 1, b: 1 } },

  st_pecs: { n: 'Pectoraux (mains dans le dos)', g: 's', d: 30, z: ['ch', 'fd bi'], c: 'Croise les doigts dans ton dos, bras tendus.|Monte doucement les bras vers l’arrière en ouvrant la poitrine.|Épaules basses, regarde devant, respire.', x: 'Te pencher en avant pour monter plus haut.',
    v: 's', P: [st({ a: [-10, -10], b: [-12, -12] }), st({ t: 174, a: [-58, -56], b: [-60, -58] }), st({ t: 172, a: [-66, -64], b: [-68, -66] })], S: [[0, 600], [1, 1200], [2, 1800], [1, 1100], [0, 1200]], hold: [1, 2], hi: ['a1'] },
  st_epaule: { n: 'Épaule (bras croisé)', g: 's', d: 25, uni: 1, z: ['bd', 'ub tp'], c: 'Passe un bras tendu devant ta poitrine.|Avec l’autre main, ramène-le vers toi, au niveau du coude.|Épaule basse, le buste ne tourne pas.', x: 'Tirer sur le coude d’un coup.',
    v: 'f', P: [fs({}), fs({ a: [-84, -88], ik: { b: ['ae', -11, -1] } }), fs({ a: [-92, -95], ik: { b: ['ae', -11, -1] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['a1'], bend: { b: -1 } },
  st_triceps: { n: 'Triceps (main dans le dos)', g: 's', d: 25, uni: 1, z: ['tr', 'ub'], c: 'Lève un bras, plie le coude : la main descend derrière ta tête, entre les omoplates.|Pour aller plus loin, pousse doucement le coude avec l’autre main.|Dos droit, ventre serré, sans cambrer.', x: 'Pousser la tête en avant.',
    v: 'f', back: ['a'], P: [fs({}), fs({ a: [170, -25] }), fs({ a: [176, -18] })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['a1'] },
  st_cote: { n: 'Côtés (inclinaison)', g: 's', d: 20, uni: 1, z: ['ob ub', 'tr'], c: 'Debout, pieds écartés, lève un bras au-dessus de la tête.|Penche-toi sur le côté opposé, comme si on tirait ta main vers le haut.|Sens tout le côté s’étirer, respire, puis change.', x: 'Te pencher en avant : reste bien de face.',
    v: 'f', P: [fs({ l: [6, 6, 90], r: [6, 6, 90] }), fs({ t: 195, c: -6, l: [6, 6, 90], r: [6, 6, 90], a: [192, 212], ik: { b: ['hr', -5, 4] } }), fs({ t: 200, c: -8, l: [6, 6, 90], r: [6, 6, 90], a: [198, 220], ik: { b: ['hr', -5, 4] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_quadri: { n: 'Quadriceps debout', g: 's', d: 25, uni: 1, wall: [150, 1], z: ['qu', ''], c: 'Debout sur une jambe, une main sur un mur pour l’équilibre.|Attrape ta cheville et ramène le talon vers la fesse.|Genoux serrés, bassin un peu en avant.', x: 'Écarter le genou ou cambrer le dos.',
    v: 's', pin: ['ra', 100, AY], P: [st({ ik: { b: [149, 90] } }), st({ l: [-4, -168, -150], ik: { a: ['la', -2, 1], b: [149, 90] } }), st({ l: [-11, -170, -150], ik: { a: ['la', -2, 1], b: [149, 90] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['l1'] },
  st_ischio: { n: 'Ischio-jambiers debout', g: 's', d: 25, uni: 1, z: ['ha', 'ca lb'], c: 'Pose un talon devant toi, jambe tendue, pointe du pied vers le haut.|Plie l’autre genou et penche le buste en avant, dos bien plat.|Tu dois sentir l’arrière de la cuisse : pas besoin de toucher tes pieds.', x: 'Arrondir le dos pour descendre plus bas.',
    v: 's', P: [st({ x: 108, y: 119, l: [0, 0, 150], ik: { l: [142, AY], r: [94, AY] } }), st({ x: 100, y: 124, t: 125, h: 16, l: [0, 0, 150], ik: { l: [142, AY], r: [94, AY], a: [122, 148], b: [120, 150] } }), st({ x: 98, y: 125, t: 118, h: 18, l: [0, 0, 150], ik: { l: [142, AY], r: [94, AY], a: [124, 152], b: [122, 154] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['l1'] },
  st_psoas: { n: 'Avant de la hanche (fente au sol)', g: 's', d: 25, uni: 1, mat: 1, z: ['qu', 'ab'], c: 'Un genou au sol, l’autre pied devant, genou à 90°.|Serre les fesses et avance doucement le bassin.|Buste droit : ça tire en haut de la cuisse de derrière.', x: 'Cambrer le dos au lieu d’avancer le bassin.',
    v: 's', pin: ['rk', 84, FL - 5], P: [st({ r: [0, -90, -90], ik: { l: [146, AY], a: ['lk', -6, 4], b: ['lk', -8, 4] } }), st({ t: 184, r: [-24, -90, -90], ik: { l: [146, AY], a: ['lk', -6, 4], b: ['lk', -8, 4] } }), st({ t: 185, r: [-30, -90, -90], ik: { l: [146, AY], a: ['lk', -6, 4], b: ['lk', -8, 4] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['r1'] },
  st_genou: { n: 'Genou à la poitrine', g: 's', d: 25, uni: 1, mat: 1, z: ['gl lb', 'ha'], c: 'Allongé sur le dos, jambes tendues.|Ramène un genou vers ta poitrine avec les deux mains.|L’autre jambe reste au sol, relâche les épaules.', x: 'Décoller la tête et les épaules du sol.',
    v: 's', pin: ['n', 52, FL - 6.5], P: [st({ t: -90, h: -11, a: [88, 90], b: [88, 91], l: [90, 90, 175], r: [90, 90, 175] }), st({ t: -90, h: -11, l: [220, 80, 140], r: [90, 90, 175], ik: { a: ['lk', 4, 0], b: ['lk', 4, -2] } }), st({ t: -90, h: -11, l: [214, 76, 140], r: [90, 90, 175], ik: { a: ['lk', 4, 0], b: ['lk', 4, -2] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_mollet: { n: 'Mollet contre le mur', g: 's', d: 20, uni: 1, wall: [168, 1], z: ['ca', 'ha'], c: 'Mains contre un mur, une jambe tendue loin derrière.|Talon arrière collé au sol, pied bien droit.|Penche-toi vers le mur jusqu’à sentir le mollet.', x: 'Laisser le talon arrière se décoller.',
    v: 's', P: [st({ x: 110, y: 114, t: 176, r: [0, 0, 90], ik: { l: [128, AY], r: [89, AY], a: [165, 78], b: [165, 82] } }), st({ x: 122, y: 118, t: 160, ik: { l: [128, AY], r: [89, AY], a: [165, 78], b: [165, 82] } }), st({ x: 125, y: 119, t: 157, ik: { l: [128, AY], r: [89, AY], a: [165, 78], b: [165, 82] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2], hi: ['r2'] },
  st_enfant: { n: 'Posture de l’enfant', g: 's', d: 40, mat: 1, z: ['ub lb', 'bd'], c: 'À genoux, gros orteils qui se touchent.|Assieds-toi sur les talons et allonge les bras loin devant toi.|Front vers le sol, relâche tout et respire lentement dans le dos.', x: 'Forcer si les genoux font mal : écarte-les un peu.',
    v: 's', pin: ['lk', 112, FL - 5], P: [st({ t: 112, l: [0, -90, -90], r: [0, -90, -90], ik: { a: [170, AY], b: [167, AY] } }), st({ t: 86, c: 6, h: -10, l: [64, -90, -90], r: [64, -90, -90], ik: { a: [170, AY], b: [167, AY] } }), st({ t: 87, c: 7, h: -11, l: [67, -90, -90], r: [67, -90, -90], ik: { a: [171, AY], b: [168, AY] } })], S: [[0, 600], [1, 1600], [2, 1800], [1, 1000], [0, 1400]], hold: [1, 2] },
  st_cobra: { n: 'Cobra', g: 's', d: 30, mat: 1, z: ['ab', 'ch'], c: 'Allongé sur le ventre, mains sous les épaules.|Pousse doucement pour lever la poitrine, bassin collé au sol.|Épaules basses, loin des oreilles : aucune douleur dans le dos.', x: 'Monter trop haut en forçant sur le bas du dos.',
    v: 's', pin: ['h', 94, FL - 6.5], P: [st({ t: 90, h: 11, l: [-90, -90, -90], r: [-90, -90, -90], ik: { a: [134, AY], b: [131, AY] } }), st({ t: 124, c: -7, h: 26, l: [-90, -90, -90], r: [-90, -90, -90], ik: { a: [134, AY], b: [131, AY] } }), st({ t: 128, c: -8, h: 24, l: [-90, -90, -90], r: [-90, -90, -90], ik: { a: [134, AY], b: [131, AY] } })], S: [[0, 600], [1, 1500], [2, 1800], [1, 1000], [0, 1400]], hold: [1, 2] },
  st_papillon: { n: 'Papillon (intérieur des cuisses)', g: 's', d: 40, mat: 1, hi: ['l1', 'r1'], z: ['ad', 'gl'], c: 'Assis, plantes des pieds l’une contre l’autre, talons près de toi.|Tiens tes pieds et laisse les genoux descendre vers le sol.|Dos droit ; pour aller plus loin, penche-toi un peu en avant.', x: 'Appuyer fort sur les genoux avec les coudes.',
    v: 'f', P: [fs({ y: 170, l: [112, -56, -20], r: [112, -56, -20], ik: { a: ['la', 0, 3], b: ['ra', 0, 3] } }), fs({ y: 170, l: [97, -69, -20], r: [97, -69, -20], ik: { a: ['la', 0, 3], b: ['ra', 0, 3] } }), fs({ y: 170, l: [92, -72, -20], r: [92, -72, -20], ik: { a: ['la', 0, 3], b: ['ra', 0, 3] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_cou: { n: 'Cou (inclinaison)', g: 's', d: 15, uni: 1, z: ['ne tp', ''], c: 'Assis ou debout, épaules basses.|Penche doucement la tête sur le côté, oreille vers l’épaule.|Ta main peut poser un léger poids sur la tête, sans tirer.', x: 'Tirer sur la tête ou monter l’épaule.',
    v: 'f', P: [fs({}), fs({ h: -24, b: [11, 7], ik: { a: ['hd', -7, 5] } }), fs({ h: -29, b: [12, 8], ik: { a: ['hd', -7, 5] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_pince: { n: 'Pince assise', g: 's', d: 30, mat: 1, hi: ['l1'], z: ['ha', 'lb ca'], c: 'Assis, jambes tendues devant toi, pointes de pieds vers le haut.|Grandis-toi, puis penche le buste vers tes pieds, dos long.|Pose les mains où tu peux (genoux, tibias) et respire.', x: 'Arrondir le dos pour toucher les pieds à tout prix.',
    v: 's', P: [st({ x: 66, y: FL - 9, l: [90, 90, 170], r: [90, 90, 170], a: [12, 30], b: [8, 26] }), st({ x: 66, y: FL - 9, t: 116, c: 5, h: -8, l: [90, 90, 170], r: [90, 90, 170], ik: { a: [128, 172], b: [126, 173] } }), st({ x: 66, y: FL - 9, t: 110, c: 6, h: -10, l: [90, 90, 170], r: [90, 90, 170], ik: { a: [132, 174], b: [130, 175] } })], S: [[0, 600], [1, 1400], [2, 1800], [1, 1000], [0, 1300]], hold: [1, 2] },
  /* ---- v30 : échauffement ---- */
  fente_lat: { n: 'Fentes latérales', g: 'w', d: 40, rep: 1.8, z: ['qu gl ad', 'ha'], c: 'Pieds très écartés, pointes un peu ouvertes, mains devant la poitrine.|Plie une jambe en poussant les fesses en arrière, l’autre reste tendue.|Reviens au centre et descends de l’autre côté.', x: 'Laisser le genou plié rentrer vers l’intérieur ou le talon décoller.',
    v: 'f', P: [latL(100, 120), latL(114, 130), latL(86, 130)], S: [[0, 300], [1, 700], [1, 300], [0, 600], [2, 700], [2, 300], [0, 600]] },
  fente_arr: { n: 'Fentes arrière', g: 'w', d: 40, rep: 4.6, z: ['qu gl', 'ha ad'], c: 'Debout, mains sur les hanches.|Recule une jambe d’un grand pas et descends : le genou arrière frôle le sol.|Pousse sur le pied avant pour revenir, puis change de jambe.', x: 'Le genou avant qui part loin devant les orteils : recule assez loin.',
    v: 's', P: [
      st({ x: 108, ik: { l: [108, AY], r: [108, AY], a: HIP, b: HIP } }),
      st({ x: 106, y: Y0 + 2, r: [0, 0, 20], ik: { l: [108, AY], r: [88, AY - 12], a: HIP, b: HIP } }),
      st({ x: 90, y: Y0 + 14, r: [0, 0, 40], ik: { l: [108, AY], r: [42, AY - 3], a: HIP, b: HIP } }),
      st({ x: 73, y: 142, t: 177, r: [0, 0, 40], ik: { l: [108, AY], r: [42, AY - 3], a: HIP, b: HIP } }),
      st({ x: 106, y: Y0 + 2, l: [0, 0, 20], ik: { r: [108, AY], l: [88, AY - 12], a: HIP, b: HIP } }),
      st({ x: 90, y: Y0 + 14, l: [0, 0, 40], ik: { r: [108, AY], l: [42, AY - 3], a: HIP, b: HIP } }),
      st({ x: 73, y: 142, t: 177, l: [0, 0, 40], ik: { r: [108, AY], l: [42, AY - 3], a: HIP, b: HIP } })],
    S: [[0, 250], [1, 280], [2, 300], [3, 420], [3, 180], [2, 380], [1, 250], [0, 280], [4, 280], [5, 300], [6, 420], [6, 180], [5, 380], [4, 250], [0, 280]] },
  climber: { n: 'Mountain climbers', g: 'w', d: 30, rep: 0.6, mat: 1, z: ['ab qu', 'fd ch gl'], c: 'En planche, mains sous les épaules, bras tendus.|Ramène un genou vers la poitrine, puis l’autre, comme si tu courais.|Fesses basses, dos plat ; doucement au début.', x: 'Lever les fesses ou laisser le dos se creuser.',
    v: 's', P: [plank(23.7, 147), climb(1), climb(0), climb(1, 1), climb(0, 1)], S: [[3, 140], [1, 160], [3, 140], [0, 160], [4, 140], [2, 160], [4, 140], [0, 160]] },
  chenille: { n: 'Chenille (marche des mains)', g: 'w', d: 40, rep: 7.6, mat: 1, z: ['ha ab', 'ch fd ca lb'], c: 'Debout, penche-toi et pose les mains au sol devant tes pieds (plie les genoux si besoin).|Avance les mains une par une jusqu’à la planche.|Reviens en marchant avec les mains, puis redresse-toi doucement.', x: 'Laisser le dos se creuser en planche : serre le ventre.',
    v: 's', P: [st({ x: 52, ik: { l: [52, AY], r: [52, AY] } }), chen(48, 112, 44, -10, 90, 87), chen(51, 111, 48, -10, 112, 87), chen(56, 112, 52, -8, 112, 109), chen(66, 114, 58, -8, 140, 109), chen(80, 120, 72, -4, 140, 137), chen(96, 132, 90, 0, 159, 137), chenP()],
    S: [[0, 400], [1, 900], [2, 380], [3, 380], [4, 380], [5, 380], [6, 380], [7, 450], [7, 500], [6, 380], [5, 380], [4, 380], [3, 380], [2, 380], [1, 380], [0, 900]] },
  birddog: { n: 'Bras-jambe opposés', g: 'w', d: 40, rep: 2.8, mat: 1, z: ['lb gl', 'ab bd'], c: 'À quatre pattes, mains sous les épaules, genoux sous les hanches.|Tends un bras devant toi et la jambe opposée derrière, à l’horizontale.|Tiens 2 secondes, reviens, puis change de côté.', x: 'Cambrer le dos ou lever la jambe trop haut.',
    v: 's', P: [st({ ...BD0, ik: { l: [53, AY], r: [51, AY], a: [131, AY], b: [128, AY] } }),
      st({ ...BD0, t: 106, a: [96, 96], r: [-92, -92, -2], ik: { l: [53, AY], b: [128, AY] } }),
      st({ ...BD0, t: 106, b: [96, 96], l: [-92, -92, -2], ik: { r: [51, AY], a: [131, AY] } })],
    S: [[0, 500], [1, 900], [1, 800], [0, 800], [2, 900], [2, 800], [0, 800]] },
  deadbug: { n: 'Dead bug (insecte)', g: 'w', d: 40, rep: 2.6, mat: 1, z: ['ab', 'ob qu'], c: 'Allongé sur le dos, bras tendus vers le plafond, genoux pliés à 90° au-dessus des hanches.|Descends un bras derrière la tête et tends la jambe opposée, sans toucher le sol.|Reviens et change de côté : le bas du dos reste collé au sol.', x: 'Le bas du dos qui se décolle : descends moins bas.',
    v: 's', pin: ['n', 78, FL - 6.5], P: [st(DB0), st({ ...DB0, a: [260, 260], r: [96, 96, 186] }), st({ ...DB0, b: [260, 260], l: [96, 96, 186] })],   /* 260 (pas -100) : le bras passe par le haut */
    S: [[0, 500], [1, 1000], [1, 500], [0, 900], [2, 1000], [2, 500], [0, 900]] },
  boxe: { n: 'Boxe dans le vide', g: 'w', d: 30, rep: 0.4, z: ['bd ch', 'tr ab ca'], c: 'Pieds décalés, genoux souples, poings devant le menton.|Lance un poing droit devant toi, puis l’autre, en tournant un peu les épaules.|Reviens toujours en garde, sur l’avant des pieds.', x: 'Bloquer le coude d’un coup sec : garde-le un peu souple.',
    v: 's', P: [st({ y: Y0 + 3, t: 178, ...GUARD, ik: BOXF }), st({ y: Y0 + 1, t: 176, a: [90, 90], b: GUARD.b, ik: BOXF }), st({ y: Y0 + 1, t: 172, a: GUARD.a, b: [90, 90], ik: BOXF })],
    S: [[0, 200], [1, 150], [0, 220], [2, 150]] },
  ytw: { n: 'Bras en Y, T, W', g: 'w', d: 30, rep: 4.7, z: ['bd ub tp', 'fd'], c: 'Debout, genoux souples, ventre serré.|Monte les bras en Y, ouvre-les en T, puis plie les coudes en W.|Serre les omoplates à chaque position, sans hausser les épaules.', x: 'Cambrer le dos pour monter les bras plus haut.',
    v: 'f', P: [fs({}), fs({ a: [150, 152], b: [150, 152] }), fs({ a: [92, 92], b: [92, 92] }), fs({ a: [52, 162], b: [52, 162] })],
    S: [[0, 400], [1, 700], [1, 600], [2, 600], [2, 600], [3, 600], [3, 600], [0, 600]] },
  portail: { n: 'Ouverture de hanche', g: 'w', d: 25, uni: 1, rep: 2.4, z: ['ad gl', 'ab'], c: 'Debout sur une jambe, mains sur les hanches (ou une main sur un mur).|Monte le genou devant toi, puis ouvre-le sur le côté comme une porte.|Redescends doucement et recommence.', x: 'Pencher tout le buste : le mouvement vient de la hanche.',
    v: 'f', pin: ['ra', 92, AY], P: [fs({ r: [2, 2, 90], l: [3, 3, 90], ik: { a: ['hl', 6, 6], b: ['hr', -6, 6] } }), fs({ t: 184, r: [2, 2, 90], l: [82, 2, 90], ik: { a: ['hl', 6, 6], b: ['hr', -6, 6] } })],
    S: [[0, 500], [1, 800], [1, 400], [0, 700]] },
  /* ---- v30 : étirements ---- */
  st_adduct: { n: 'Adducteurs (fente latérale)', g: 's', d: 25, uni: 1, hi: ['r1'], z: ['ad', 'ha gl'], c: 'Pieds très écartés, pointes un peu ouvertes.|Plie une jambe et descends sur le côté : l’autre reste tendue.|Tu sens l’intérieur de la cuisse tendue : tiens et respire.', x: 'Laisser le genou plié rentrer vers l’intérieur.',
    v: 'f', P: [latL(100, 120), latL(116, 132), latL(118, 136)], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_chien: { n: 'Chien tête en bas', g: 's', d: 30, mat: 1, hi: ['l1', 'l2'], z: ['ha ca', 'bd ub lb'], c: 'À quatre pattes, orteils repliés, mains un peu devant les épaules.|Pousse le bassin vers le haut et l’arrière : ton corps fait un V à l’envers.|Talons vers le sol, tête entre les bras ; plie un peu les genoux si ça tire trop.', x: 'Arrondir le dos pour poser les talons à tout prix.',
    v: 's', P: [st({ x: 90, y: 146, t: 105, h: 0, l: [0, -90, 40], r: [0, -90, 40], ik: { l: [56, 176], r: [54, 176], a: [150, AY], b: [147, AY] } }),
      st({ x: 78, y: 115, t: 47, h: 0, l: [0, 0, 90], r: [0, 0, 90], ik: { l: [56, AY], r: [54, AY], a: [150, AY], b: [147, AY] } }),
      st({ x: 76, y: 113, t: 44, h: 2, l: [0, 0, 90], r: [0, 0, 90], ik: { l: [56, AY], r: [54, AY], a: [150, AY], b: [147, AY] } })],
    S: [[0, 600], [1, 1400], [2, 1800], [1, 1000], [0, 1300]], hold: [1, 2] },
  st_squat: { n: 'Squat profond (accroupi)', g: 's', d: 30, z: ['ad gl', 'qu ca lb'], c: 'Pieds un peu plus larges que les épaules, pointes ouvertes.|Descends le plus bas possible, talons au sol, mains jointes devant toi.|Pousse doucement les genoux vers l’extérieur avec les coudes, dos long.', x: 'Décoller les talons : écarte un peu plus les pieds.',
    v: 's', pin: ['la', 100, AY], P: [st({ a: [6, 12], b: [2, 8] }), st({ t: 158, h: 14, l: [104, -30, 90], r: [104, -30, 90], ik: { a: ['n', 16, -22], b: ['n', 14, -22] } }), st({ t: 160, h: 14, l: [108, -33, 90], r: [108, -33, 90], ik: { a: ['n', 16, -22], b: ['n', 14, -22] } })],
    S: [[0, 600], [1, 1400], [2, 1800], [1, 1000], [0, 1300]], hold: [1, 2] },
  st_ischio_sol: { n: 'Ischios allongé (jambe en l’air)', g: 's', d: 25, uni: 1, mat: 1, hi: ['l1'], z: ['ha', 'ca lb'], c: 'Allongé sur le dos, une jambe tendue au sol.|Monte l’autre jambe tendue et tiens-la derrière la cuisse avec les deux mains.|Rapproche-la doucement de toi, pointe du pied vers ton visage.', x: 'Plier le genou pour tirer plus, ou décoller la tête du sol.',
    v: 's', pin: ['n', 52, FL - 6.5], P: [st({ ...LIE, l: [90, 90, 175], r: [90, 90, 175] }), st({ ...LIE, l: [178, 178, 268], r: [90, 90, 175], ik: { a: ['lk', -18, 0], b: ['lk', -18, 2] } }), st({ ...LIE, l: [192, 192, 282], r: [90, 90, 175], ik: { a: ['lk', -18, 0], b: ['lk', -18, 2] } })],
    S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_fessier: { n: 'Fessier allongé (jambe croisée)', g: 's', d: 25, uni: 1, mat: 1, hi: ['l1'], bend: { l: -1 }, z: ['gl', 'lb ha'], c: 'Allongé sur le dos, genoux pliés.|Pose une cheville sur le genou opposé, puis ramène cette jambe vers toi en tenant l’arrière de la cuisse.|Tu sens la fesse de la jambe croisée : tiens et respire.', x: 'Décoller la tête ou les épaules du sol.',
    v: 's', pin: ['n', 52, FL - 6.5], P: [st({ ...LIE, l: [153, 16, 90], r: [151, 15, 90] }), st({ ...LIE, l: [146, -95, -5], r: [204, 112, 200], ik: { l: ['rk', 1, 2], a: ['h', 16, 7], b: ['h', 16, 9] } }), st({ ...LIE, l: [148, -95, -5], r: [210, 118, 206], ik: { l: ['rk', 1, 2], a: ['h', 18, 8], b: ['h', 18, 10] } }), st({ ...LIE, l: [172, 40, 130], r: [158, 30, 100] })],
    S: [[0, 600], [3, 700], [1, 1100], [2, 1800], [1, 1000], [3, 700], [0, 1000]], hold: [1, 2] },   /* 3 : pied levé avant de croiser (sinon il passe sous le sol) */
  st_biceps: { n: 'Biceps (main au mur)', g: 's', d: 25, uni: 1, wall: [44, -1], hi: ['a1', 'a2'], z: ['bi fo', 'ch bd'], c: 'Dos à un mur, pose la paume à plat derrière toi, à hauteur d’épaule.|Bras tendu, tourne doucement le buste vers l’avant.|Tu sens l’avant du bras et l’épaule : tiens et respire.', x: 'Forcer sur le coude ou hausser l’épaule.',
    v: 's', P: [st({}), st({ ik: { a: [48, 66] } }), st({ t: 177, ik: { a: [48, 66] } })], S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_dos_rond: { n: 'Haut du dos (dos rond)', g: 's', d: 25, z: ['ub', 'bd tp'], c: 'Debout, genoux souples, croise les doigts devant toi, bras tendus.|Pousse les mains loin devant et arrondis le haut du dos, comme pour enlacer un gros ballon.|Rentre le menton et respire dans ton dos.', x: 'Hausser les épaules vers les oreilles.',
    v: 's', P: [st({ ik: { l: [100, AY], r: [100, AY] } }), st({ x: 96, y: Y0 + 3, t: 176, c: 8, h: -36, a: [94, 94], b: [92, 92], ik: { l: [100, AY], r: [100, AY] } }), st({ x: 94, y: Y0 + 4, t: 175, c: 11, h: -42, a: [97, 97], b: [95, 95], ik: { l: [100, AY], r: [100, AY] } })],
    S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_nuque: { n: 'Nuque (menton vers la poitrine)', g: 's', d: 20, bend: { a: 1, b: 1 }, z: ['ne', 'tp ub'], c: 'Debout ou assis, dos droit, mains croisées derrière la tête.|Laisse le menton descendre vers la poitrine.|Les mains posent juste leur poids, sans tirer : respire.', x: 'Tirer sur la tête ou arrondir tout le dos.',
    v: 's', P: [st({ ik: { a: ['hd', -8, 2], b: ['hd', -6, 4] } }), st({ h: -34, ik: { a: ['hd', -8, 2], b: ['hd', -6, 4] } }), st({ h: -42, ik: { a: ['hd', -8, 2], b: ['hd', -6, 4] } })],
    S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_genoux2: { n: 'Les deux genoux à la poitrine', g: 's', d: 30, mat: 1, z: ['lb gl', ''], c: 'Allongé sur le dos.|Ramène les deux genoux vers ta poitrine et entoure-les avec tes bras.|Relâche les épaules ; tu peux te balancer doucement de gauche à droite.', x: 'Décoller la tête du sol.',
    v: 's', pin: ['n', 52, FL - 6.5], P: [st({ ...LIE, l: [153, 16, 90], r: [151, 15, 90] }), st({ ...LIE, l: [220, 80, 140], r: [216, 78, 140], ik: { a: ['lk', 4, 0], b: ['lk', 4, -2] } }), st({ ...LIE, l: [214, 76, 140], r: [210, 74, 140], ik: { a: ['lk', 4, 0], b: ['lk', 4, -2] } })],
    S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] },
  st_ecart: { n: 'Jambes écartées, vers un pied', g: 's', d: 25, uni: 1, mat: 1, hi: ['l1'], z: ['ha ad', 'ob lb'], c: 'Assis, jambes tendues et bien écartées, pointes de pieds vers le haut.|Grandis-toi, puis penche le buste vers un pied, un bras au-dessus de la tête.|Garde le dos long : tu sens l’arrière de la cuisse et le côté du ventre.', x: 'Arrondir le dos ou plier le genou pour aller plus loin.',
    v: 'f', P: [fs({ y: 170, l: [80, 80, 170], r: [80, 80, 170], a: [30, 20], b: [30, 20] }), fs({ y: 170, t: 150, l: [80, 80, 170], r: [80, 80, 170], ik: { a: [160, 178], b: [150, 112] } }), fs({ y: 170, t: 144, l: [80, 80, 170], r: [80, 80, 170], ik: { a: [164, 179], b: [154, 110] } })],
    S: [[0, 600], [1, 1300], [2, 1800], [1, 1000], [0, 1200]], hold: [1, 2] }
};
for (const id in MV) MV[id].id = id;

/* ---------- routines ---------- */
const RT = [   /* k : rubrique de la liste (CATS) */
  { id: 'w-express', g: 'w', k: 'muscu', n: 'Échauffement express', s: 'Tout le corps, avant n’importe quelle séance', sig: 'jj', it: [['marche', 40], ['jj', 30], ['bras', 30], ['hanches', 30], ['squat', 40], ['fente', 40], ['pompes', 30], ['buste', 30]] },
  { id: 'w-haut', g: 'w', k: 'muscu', n: 'Haut du corps', s: 'Avant pecs, dos, épaules, bras', sig: 'bras', it: [['marche', 30], ['jj', 40], ['bras', 40], ['ytw', 30], ['ouvre', 30], ['buste', 30], ['chat', 30], ['pompes', 30]] },
  { id: 'w-bas', g: 'w', k: 'muscu', n: 'Bas du corps', s: 'Avant jambes et fessiers', sig: 'squat', it: [['marche', 40], ['jambe', 20], ['hanches', 30], ['bonjour', 30], ['squat', 40], ['fente_lat', 30], ['fente', 40], ['pont', 30], ['pointes', 20]] },
  { id: 'w-gainage', g: 'w', k: 'muscu', n: 'Gainage et abdos', s: 'Réveille le ventre et le bas du dos', sig: 'deadbug', it: [['chat', 30], ['birddog', 40], ['deadbug', 40], ['pont', 30], ['climber', 30], ['chenille', 40]] },
  { id: 'w-complet', g: 'w', k: 'muscu', n: 'Échauffement complet', s: 'Tout le corps, avant une grosse séance', sig: 'chenille', it: [['marche', 40], ['jj', 30], ['bras', 30], ['ytw', 30], ['buste', 30], ['hanches', 30], ['chenille', 40], ['squat', 40], ['fente_lat', 40], ['fente_arr', 40], ['pompes', 30], ['climber', 30]] },
  { id: 'w-sport', g: 'w', k: 'sport', n: 'Foot, futsal', s: 'Avant un match ou un entraînement', sig: 'chasses', it: [['marche', 30], ['talons', 30], ['chasses', 30], ['fente_lat', 30], ['portail', 20], ['jambe', 15], ['jambel', 15], ['fente', 30], ['jj', 30]] },
  { id: 'w-course', g: 'w', k: 'sport', n: 'Avant de courir', s: 'Footing, fractionné, tapis', sig: 'talons', it: [['marche', 40], ['talons', 30], ['jambe', 20], ['jambel', 15], ['fente_arr', 30], ['pointes', 20], ['squat', 30]] },
  { id: 'w-combat', g: 'w', k: 'sport', n: 'Sports de combat', s: 'Boxe, MMA, judo, lutte…', sig: 'boxe', it: [['jj', 30], ['boxe', 30], ['bras', 30], ['buste', 30], ['chasses', 30], ['climber', 30], ['boxe', 30]] },
  { id: 'w-matin', g: 'w', k: 'maison', n: 'Réveil du matin', s: 'Doux, sans sauter, à la maison', sig: 'chat', it: [['chat', 40], ['birddog', 40], ['buste', 30], ['hanches', 30], ['ytw', 30], ['bonjour', 30], ['squat', 30]] },
  { id: 's-apres', g: 's', k: 'muscu', n: 'Étirements après la séance', s: 'Tout le corps, pour bien récupérer', sig: 'st_ischio', it: [['st_pecs', 30], ['st_epaule', 25], ['st_quadri', 25], ['st_ischio', 25], ['st_psoas', 25], ['st_mollet', 20], ['st_enfant', 40]] },
  { id: 's-haut', g: 's', k: 'muscu', n: 'Haut du corps', s: 'Pecs, épaules, bras, dos', sig: 'st_triceps', it: [['st_pecs', 30], ['st_epaule', 25], ['st_triceps', 25], ['st_biceps', 25], ['st_cote', 20], ['st_cou', 15], ['st_enfant', 40]] },
  { id: 's-bas', g: 's', k: 'muscu', n: 'Bas du corps', s: 'Cuisses, fessiers, mollets', sig: 'st_quadri', it: [['st_quadri', 25], ['st_ischio', 25], ['st_psoas', 25], ['st_fessier', 25], ['st_adduct', 25], ['st_papillon', 40], ['st_mollet', 20]] },
  { id: 's-foot', g: 's', k: 'sport', n: 'Après le foot', s: 'Foot, futsal : cuisses, hanches, mollets', sig: 'st_adduct', it: [['st_quadri', 25], ['st_ischio', 25], ['st_adduct', 25], ['st_psoas', 25], ['st_fessier', 25], ['st_mollet', 20]] },
  { id: 's-course', g: 's', k: 'sport', n: 'Après la course', s: 'Mollets, cuisses, hanches', sig: 'st_chien', it: [['st_mollet', 25], ['st_quadri', 25], ['st_ischio', 25], ['st_psoas', 25], ['st_chien', 30], ['st_fessier', 25]] },
  { id: 's-dos', g: 's', k: 'jour', n: 'Dos détendu', s: 'Dos raide, journée assis, le soir', sig: 'st_enfant', it: [['chat', 40], ['st_enfant', 40], ['st_cobra', 30], ['st_genou', 20], ['st_pince', 30], ['st_cote', 20]] },
  { id: 's-bureau', g: 's', k: 'jour', n: 'Cou et épaules', s: 'Journée assis, écrans, cours', sig: 'st_nuque', it: [['st_nuque', 20], ['st_cou', 15], ['st_epaule', 25], ['st_dos_rond', 25], ['st_pecs', 30], ['st_biceps', 20], ['st_cote', 20]] },
  { id: 's-soir', g: 's', k: 'jour', n: 'Le soir, au calme', s: 'Au sol, pour se détendre avant de dormir', sig: 'st_genoux2', it: [['st_genoux2', 30], ['st_ischio_sol', 25], ['st_fessier', 25], ['st_papillon', 40], ['st_enfant', 40], ['st_cou', 15]] },
  { id: 's-souple', g: 's', k: 'jour', n: 'Souplesse des hanches', s: 'Pour descendre plus bas au squat', sig: 'st_squat', it: [['st_squat', 30], ['st_papillon', 40], ['st_adduct', 25], ['st_ecart', 25], ['st_psoas', 25], ['st_fessier', 25]] }
];
const CATS = { w: [['muscu', 'Avant la muscu'], ['sport', 'Avant le sport'], ['maison', 'À la maison']], s: [['muscu', 'Après la muscu'], ['sport', 'Après le sport'], ['jour', 'Au quotidien']] };
const RTB = Object.fromEntries(RT.map(r => [r.id, r]));
const fullN = rt => (/^(Échauffement|Étirements)/.test(rt.n) ? rt.n : (rt.g === 'w' ? 'Échauffement · ' : 'Étirements · ') + rt.n.charAt(0).toLowerCase() + rt.n.slice(1));
const PREP0 = 8, PREP = 5, SWITCH = 4;
const LEN = { c: 0.7, n: 1, l: 1.4 }, LENL = [['c', 'Court'], ['n', 'Normal'], ['l', 'Long']];
const secOf = s => Math.max(10, Math.round(s * LEN[MB().len] / 5) * 5);
function phases(rt) {
  const out = [];
  rt.it.forEach(([id, s], i) => {
    const m = MV[id], ms = secOf(s) * 1000;
    out.push({ k: 'prep', i, ms: (i ? PREP : PREP0) * 1000 });
    if (m.uni) out.push({ k: 'work', i, side: 0, ms }, { k: 'sw', i, ms: SWITCH * 1000 }, { k: 'work', i, side: 1, ms });
    else out.push({ k: 'work', i, side: 0, ms });
  });
  return out;
}
const totalS = rt => phases(rt).reduce((n, p) => n + p.ms, 0) / 1000;
const fmt = s => { s = Math.round(s); if (s < 60) return s + ' s'; const m = Math.floor(s / 60), r = s % 60; return m + ' min' + (r ? ' ' + String(r).padStart(2, '0') : ''); };
const aboutMin = s => '≈ ' + Math.max(1, Math.round(s / 60)) + ' min';
const sayDur = s => { s = Math.round(s); if (s < 60) return s + ' secondes'; const m = Math.floor(s / 60), r = s % 60; return m + (m > 1 ? ' minutes' : ' minute') + (r ? ' ' + r : ''); };
const itemTime = (id, s) => { const m = MV[id], v = secOf(s); return m.uni ? `2 × ${fmt(v)}` : fmt(v); };
const itemSub = (id, s) => { const m = MV[id], v = secOf(s); return m.uni ? 'un côté puis l’autre' : m.rep ? `≈ ${Math.max(4, Math.round(v / m.rep))} fois` : m.g === 's' ? 'tiens la position' : ''; };
const lastOf = id => { const L = MB().log; for (let i = L.length - 1; i >= 0; i--) if (L[i].id === id) return L[i]; return null; };
const agoTxt = t => J.ago ? J.ago(t) : '';
const UP = new Set(['pecs', 'dos', 'epaules', 'biceps', 'triceps', 'avbras']), LO = new Set(['quadri', 'ischios', 'fessiers', 'mollets']);
function pickFor(items, g) {
  const L = items || [];
  if (L.length && J.isCar && L.every(it => J.isCar(J.exById(it.ex)))) return g === 'w' ? 'w-course' : 's-course';   /* que du cardio */
  let up = 0, lo = 0;
  for (const it of items || []) { const m = J.exById(it.ex).muscle; if (UP.has(m)) up++; else if (LO.has(m)) lo++; }
  const k = up + lo ? (up / (up + lo) >= 0.7 ? 'haut' : lo / (up + lo) >= 0.7 ? 'bas' : '') : '';
  return g === 'w' ? (k ? 'w-' + k : 'w-express') : (k ? 's-' + k : 's-apres');
}

/* ============ 3. pages ============ */
const fig = (id, cls = 's', o = {}) => `<span class="mv-fig ${cls}">${figSvg(id, { cls: cls === 'big' ? '' : 's', ...o })}</span>`;
const rtMeta = rt => `${aboutMin(totalS(rt))} · ${plural(rt.it.length, 'mouvement')}`;
function rtCard(rt) {
  const last = lastOf(rt.id);
  return `<div class="card mv-rt"><button class="mv-rt-b" data-act="nav" data-to="mob/r/${rt.id}">${fig(rt.sig)}<span class="t"><b>${esc(rt.n)}</b><span>${rtMeta(rt)}</span><span>${esc(rt.s)}${last ? ` · <i class="ok">fait ${esc(agoTxt(last.t))}</i>` : ''}</span></span></button>
    <button class="mv-gb" data-act="mvGo" data-id="${rt.id}" aria-label="Démarrer ${esc(rt.n)}">${PLAY}</button></div>`;
}
const BASICS = ['Avant la séance : 5 min d’échauffement. Le cœur monte un peu, les articulations bougent, les muscles se réveillent. Ensuite, 1 ou 2 séries légères du premier exercice.',
  'Après la séance : les étirements, quand les muscles sont chauds. 20 à 30 s par position, en respirant, sans à-coups.',
  'Juste avant de soulever lourd, évite les longs étirements immobiles (plus de 30 s) : ils font perdre un peu de force. Avant : on bouge. Après : on s’étire.',
  'Ça doit tirer, jamais faire mal. Une douleur ? Tu arrêtes ce mouvement.'];
function vMob(a, b) {
  if (a === 'r') { const rt = RTB[b]; if (rt) return vRoutine(rt); history.replaceState(null, '', '#/mob'); a = ''; }
  const tab = a === 's' || a === 'm' ? a : 'w';
  let h = J.head('Échauffement & étirements', '', { back: true, small: 'Échauffement', sub: 'Guidés pas à pas : un minuteur et un bonhomme qui montre chaque mouvement.' })
    + `<div class="seg segw mv-seg">${[['w', 'Échauffement'], ['s', 'Étirements'], ['m', 'Mouvements']].map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="navr" data-to="mob${k === 'w' ? '' : '/' + k}">${l}</button>`).join('')}</div>`
    + J.hook('tip', 'mob');
  if (tab === 'm') {
    const L = Object.values(MV);
    h += `<p class="mv-intro">Touche un mouvement pour voir comment le faire et les muscles qui travaillent.</p>
      <div class="sec"><span class="lb ink">Pour s’échauffer</span><span class="dim" style="font-size:12.5px">${L.filter(m => m.g === 'w').length}</span></div><div class="mv-grid">${L.filter(m => m.g === 'w').map(tile).join('')}</div>
      <div class="sec"><span class="lb ink">Pour s’étirer</span><span class="dim" style="font-size:12.5px">${L.filter(m => m.g === 's').length}</span></div><div class="mv-grid">${L.filter(m => m.g === 's').map(tile).join('')}</div>`;
  } else {
    h += tab === 'w' ? '<p class="mv-intro"><b>Avant la séance.</b> 5 minutes qui bougent tout le corps : moins de risques de blessure, plus de force dès la première série.</p>'
      : '<p class="mv-intro"><b>Après la séance</b> (ou le soir). Tiens chaque position en respirant : le minuteur te dit quand changer.</p>';
    for (const [k, l] of CATS[tab]) { const L = RT.filter(r => r.g === tab && r.k === k); if (L.length) h += `<div class="sec mv-cat"><span class="lb ink">${l}</span><span class="dim" style="font-size:12.5px">${L.length}</span></div><div class="stack">${L.map(rtCard).join('')}</div>`; }
    if (tab === 'w') h += `<div class="card mv-cardio"><b class="h2">Ou du cardio</b><p>5 à 10 min de tapis, vélo, rameur ou elliptique, à un rythme où tu peux encore parler. Il se note dans ta séance avec les réglages de la machine : vitesse, inclinaison, niveau…</p>
      <button class="btn wide lt" data-act="carWu">${D().active && !D().active.editing ? 'Ajouter du cardio à ma séance' : 'Commencer ma séance par du cardio'}</button></div>`;
  }
  h += `<div class="card mv-basics"><b class="h2">Les bases</b><ul>${BASICS.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  J.after(scan);
  return h;
}
const tile = m => `<button class="mv-tile" data-act="mvHow" data-id="${m.id}">${fig(m.id)}<b>${esc(m.n)}</b><small>${m.uni ? fmt(m.d) + ' par côté' : fmt(m.d)}</small></button>`;
function vRoutine(rt) {
  const T = totalS(rt), last = lastOf(rt.id), mb = MB();
  let h = J.head(esc(rt.n), '', { back: true, sub: `${aboutMin(T)} · ${plural(rt.it.length, 'mouvement')} · ${rt.g === 'w' ? 'échauffement' : 'étirements'}` });
  h += `<p class="mv-intro">${esc(rt.s)}.${last ? ` Dernière fois : ${esc(agoTxt(last.t))}.` : ''}</p>
    <button class="btn wide mv-start" data-act="mvGo" data-id="${rt.id}">Démarrer · ${fmt(T)}</button>
    <div class="mv-len"><span class="lb">Durée</span><div class="seg">${LENL.map(([k, l]) => `<button class="${mb.len === k ? 'on' : ''}" data-act="mvLen" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="sec"><span class="lb ink">Au programme</span><span class="dim" style="font-size:12.5px">touche pour voir comment faire</span></div>
    <div class="card mv-list">${rt.it.map(([id, s], i) => `<button class="mv-row" data-act="mvHow" data-id="${id}" data-s="${s}"><span class="n">${i + 1}</span>${fig(id)}<span class="t"><b>${esc(MV[id].n)}</b><span>${itemTime(id, s)}${itemSub(id, s) ? ' · ' + itemSub(id, s) : ''}</span></span>${ic('right')}</button>`).join('')}</div>
    <p class="src">Entre deux mouvements, 5 s pour te mettre en place : le bonhomme te montre le suivant. Bips à 3, 2, 1.</p>`;
  J.after(scan);
  return h;
}
function howSheet(id, s) {
  const m = MV[id]; if (!m) return;
  const z = m.z || ['', ''], card = J.exinfo && J.exinfo.zoneCard ? J.exinfo.zoneCard(z[0], z[1], m.g === 's' ? ['Ça étire', 'Aussi'] : ['Ça travaille', 'Aussi']) : '';
  const v = s ? secOf(+s) : m.d;
  J.openSheet(`<div class="sh"><b class="h2">${esc(m.n)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="mv-big">${figSvg(id, {})}</div>
    <p class="mv-pills"><span class="pill">${m.g === 's' ? 'Étirement' : 'Échauffement'}</span><span class="pill">${m.uni ? fmt(v) + ' par côté' : fmt(v)}</span>${m.rep && !m.uni ? `<span class="pill">≈ ${Math.max(4, Math.round(v / m.rep))} fois</span>` : ''}</p>
    <div class="card how"><b class="h2">Comment faire</b><ol>${m.c.split('|').map(c => `<li>${esc(c)}</li>`).join('')}</ol>${m.x ? `<p class="how-err"><span aria-hidden="true">⚠️</span><span><b>À éviter :</b> ${esc(m.x)}</span></p>` : ''}</div>${card}`);
  scan();
}

/* ============ 4. le lecteur (plein écran) ============ */
const PLAY = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>';
const PAUSE = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5h2.6v13H8zM13.4 5.5H16v13h-2.6z" fill="currentColor" stroke="none"/></svg>';
const PREV = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 6v12L9 12z" fill="currentColor" stroke="none"/><path d="M6.5 6v12"/></svg>';
const NEXT = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6v12L15 12z" fill="currentColor" stroke="none"/><path d="M17.5 6v12"/></svg>';
const VOICE = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5h3.5L12.5 6v12L8 14.5H4.5z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 7a7 7 0 0 1 0 10"/></svg>';
let G = null, gT = 0, wl = null;
const beep = k => { if (J.beep) J.beep(k); }, buzz = p => { if (J.buzz) J.buzz(p); };
let frV = null;
function say(txt) {
  if (!MB().voice || !('speechSynthesis' in window)) return;
  try {
    const ss = window.speechSynthesis; ss.cancel();
    const u = new SpeechSynthesisUtterance(txt); u.lang = 'fr-FR'; u.rate = 1.05;
    if (!frV) frV = ss.getVoices().find(v => /^fr(-|_|$)/i.test(v.lang)) || null;
    if (frV) u.voice = frV;
    ss.speak(u);
  } catch (e) { /* pas de voix */ }
}
async function wakeOn(on) {
  try {
    if (on && !wl && 'wakeLock' in navigator && document.visibilityState === 'visible') { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    else if (!on && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; }
}
function start(id, from) {
  const rt = RTB[id]; if (!rt) return;
  if (J.unlockAudio) J.unlockAudio();
  G = { id, rt, L: phases(rt), pi: 0, t0: Date.now(), pAt: 0, pTot: 0, start: Date.now(), from: from || '', pip: '', done: false };
  wakeOn(true); startTick();
  say(`${rt.n}. Premier mouvement : ${MV[rt.it[0][0]].n}.`);
  if (J.route[0] === 'go' && J.route[1] === id) J.render(); else J.go('go/' + id);
}
const leftMs = () => { const ph = G.L[G.pi]; return ph.ms - ((G.pAt || Date.now()) - G.t0); };
function enter(pi) {
  G.pi = pi; G.t0 = Date.now(); G.pip = '';
  if (G.pAt) G.pAt = G.t0;
  const ph = G.L[pi], m = MV[G.rt.it[ph.i][0]];
  if (ph.k === 'work') { beep('go'); buzz([180]); if (ph.side === 1) say('Deuxième côté.'); }
  else if (ph.k === 'sw') { beep('ding'); buzz([60, 80, 60]); say('Change de côté.'); }
  else if (ph.k === 'prep' && pi > 0) { say(`Ensuite : ${m.n}, ${sayDur(secOf(G.rt.it[ph.i][1]))}${m.uni ? ' de chaque côté' : ''}.`); }
  J.render();
}
function finish() {
  const now = Date.now(), act = Math.round((now - G.start - G.pTot) / 1000);
  G.done = true; G.end = now; G.act = act;
  const mb = MB(); if (act >= 20) { mb.log.push({ t: now, id: G.id, s: act }); mb.log = mb.log.slice(-200); }   /* tout passé en 2 s : ne compte pas comme fait */
  J.save(true); beep('end'); buzz([120, 80, 120, 80, 260]); say(G.rt.g === 'w' ? 'Bravo, tu es échauffé !' : 'Bravo, c’est fini. Bonne récup !');
  stopTick(); wakeOn(false); J.render();
}
function startTick() { if (!gT) gT = setInterval(gTick, 200); }
function stopTick() { if (gT) { clearInterval(gT); gT = 0; } }
function gTick() {
  if (!G || G.done) { stopTick(); return; }
  if (J.route[0] !== 'go' || J.route[1] !== G.id) { if (!G.pAt) pauseNow(); stopTick(); return; }   /* on a quitté le lecteur : pause */
  if (G.pAt) return;
  const left = leftMs(), ph = G.L[G.pi];
  const s = Math.ceil(left / 1000);
  if (s <= 3 && s >= 1 && ph.k !== 'sw' && G.pip !== G.pi + '|' + s) { G.pip = G.pi + '|' + s; beep('pip'); buzz(40); }
  if (left <= 0) { if (G.pi + 1 >= G.L.length) finish(); else enter(G.pi + 1); return; }
  paint(left);
}
function paint(left) {
  const ph = G.L[G.pi], t = $('[data-go="t"]'); if (!t) return;
  const v = ph.k === 'work' ? fmtClock(left) : String(Math.max(1, Math.ceil(left / 1000)));
  if (t.textContent !== v) t.textContent = v;
  const f = $('[data-go="f"]'); if (f) f.style.width = Math.max(0, Math.min(100, (1 - left / ph.ms) * 100)).toFixed(1) + '%';
}
const fmtClock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function pauseNow() { if (!G || G.done || G.pAt) return; G.pAt = Date.now(); figCtl($('.gp-fig svg'), { pause: true }); if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch (e) { /* rien */ } }
function resume() { if (!G || !G.pAt) return; const d = Date.now() - G.pAt; G.t0 += d; G.pTot += d; G.pAt = 0; wakeOn(true); startTick(); J.render(); }
document.addEventListener('visibilitychange', () => {
  if (!G || G.done) return;
  if (document.hidden) { if (!G.pAt) { pauseNow(); if (J.route[0] === 'go') J.render(); } }
  else if (J.route[0] === 'go') wakeOn(true);
});
function vGo(id) {
  const rt = RTB[id]; if (!rt) { history.replaceState(null, '', '#/mob'); return vMob(); }
  J.after(scan);
  if (!G || G.id !== id) {   /* page rechargée : on repart d'un geste (le son et l'écran allumé en ont besoin) */
    return `<div class="gp ph-ready">${topBar(rt, '')}
      <div class="gp-fig">${figSvg(rt.it[0][0], {})}</div>
      <div class="gp-info"><p class="lb">${rt.g === 'w' ? 'Échauffement' : 'Étirements'} · ${aboutMin(totalS(rt))}</p><h1 class="gp-h">${esc(rt.n)}</h1><p class="gp-cue1">${plural(rt.it.length, 'mouvement')} : ${rt.it.map(x => esc(MV[x[0]].n)).join(', ')}.</p></div>
      <button class="btn wide" data-act="mvGo" data-id="${rt.id}">C’est parti</button></div>`;
  }
  if (G.done) return doneView();
  const ph = G.L[G.pi], [mid, sec] = rt.it[ph.i], m = MV[mid], n = rt.it.length;
  const paused = !!G.pAt, left = leftMs();
  const lab = ph.k === 'prep' ? 'Prépare-toi' : ph.k === 'sw' ? 'Change de côté' : (m.g === 's' ? 'Tiens la position' : 'C’est parti') + (m.uni ? ` · côté ${ph.side + 1}/2` : '');
  const side = ph.k === 'work' ? ph.side : ph.k === 'sw' ? 1 : 0;
  const mode = paused || ph.k === 'sw' ? 'still' : ph.k === 'work' && m.hold ? 'hold' : 'demo';   /* en pause : la position à tenir, immobile */
  const bar = rt.it.map((_, i) => `<i class="${i < ph.i ? 'd' : ''}">${i === ph.i ? `<b data-go="f" style="width:${ph.k === 'work' ? Math.max(0, Math.min(100, (1 - left / ph.ms) * 100)).toFixed(1) : 0}%"></b>` : ''}</i>`).join('');
  const nx = rt.it[ph.i + 1];
  const nxTxt = ph.k === 'prep' ? `${itemTime(mid, sec)}${itemSub(mid, sec) ? ' · ' + itemSub(mid, sec) : ''}` : nx ? `Ensuite : ${esc(MV[nx[0]].n)} · ${itemTime(nx[0], nx[1])}` : 'Dernier mouvement 💪';
  return `<div class="gp ph-${ph.k}${paused ? ' gp-paused' : ''}">${topBar(rt, `${ph.i + 1} / ${n}`)}
    <div class="gp-bar" aria-hidden="true">${bar}</div>
    <div class="gp-fig">${figSvg(mid, { mode, side })}${m.uni && ph.k !== 'prep' ? `<span class="gp-side">Côté ${side + 1}/2</span>` : ''}${paused ? '<span class="gp-ps">En pause</span>' : ''}</div>
    <div class="gp-info"><p class="lb">${lab}</p>
      <div class="gp-nm"><h1 class="gp-h">${esc(m.n)}</h1><b class="gp-t num" data-go="t" role="timer">${ph.k === 'work' ? fmtClock(left) : Math.max(1, Math.ceil(left / 1000))}</b></div>
      ${ph.k === 'sw' ? '<p class="gp-cue1">Même mouvement, de l’autre côté.</p>' : `<ol class="gp-cues">${m.c.split('|').map(c => `<li>${esc(c)}</li>`).join('')}</ol>`}</div>
    <div class="gp-ctl"><button class="gp-b" data-act="goPrev" aria-label="Mouvement précédent">${PREV}</button>
      <button class="gp-pp" data-act="${paused ? 'goPlay' : 'goPause'}" aria-label="${paused ? 'Reprendre' : 'Pause'}">${paused ? PLAY : PAUSE}</button>
      <button class="gp-b" data-act="goNext" aria-label="Passer">${NEXT}</button></div>
    <p class="gp-nx">${nxTxt}</p></div>`;
}
const topBar = (rt, mid) => `<div class="gp-top"><button class="icb f" data-act="goQuit" aria-label="Arrêter">${ic('x')}</button><div class="gp-ti"><b>${esc(fullN(rt))}</b><span>${mid}</span></div>
  <button class="icb f gp-v ${MB().voice ? 'on' : ''}" data-act="goVoice" aria-label="Voix ${MB().voice ? 'activée' : 'coupée'}" aria-pressed="${MB().voice}">${VOICE}</button></div>`;
function doneView() {
  const rt = G.rt, a = D().active;
  const main = G.from === 'wk' && a ? `<button class="btn wide" data-act="goEnd" data-to="wk">Retour à ma séance</button>`
    : rt.g === 'w' && !a ? `<button class="btn wide" data-act="goEnd" data-to="start">Démarrer ma séance</button>`
    : `<button class="btn wide" data-act="goEnd" data-to="">Terminer</button>`;
  return `<div class="gp ph-done"><div class="gp-top"><span></span><div class="gp-ti"><b>${esc(fullN(rt))}</b></div><span></span></div>
    <div class="gp-fig">${figSvg(rt.g === 'w' ? 'jj' : 'st_enfant', { mode: rt.g === 'w' ? 'demo' : 'hold' })}</div>
    <div class="gp-info gp-fin"><p class="lb">${rt.g === 'w' ? 'Échauffement terminé' : 'Étirements terminés'}</p><h1 class="gp-h">Bravo !</h1>
      <p class="gp-cue1">${fmt(G.act)} · ${plural(rt.it.length, 'mouvement')}. ${rt.g === 'w' ? 'Tes muscles sont prêts : commence par une série légère.' : 'Bois un verre d’eau, et à la prochaine !'}</p></div>
    <div class="wk-end">${main}${main.includes('data-to=""') ? '' : '<button class="ghost wide" data-act="goEnd" data-to="">Fermer</button>'}</div></div>`;
}

/* ============ 5. actions ============ */
Object.assign(J.A, {
  mvGo: el => start(el.dataset.id, el.dataset.from || (J.route[0] === 'wk' ? 'wk' : '')),
  mvHow: el => howSheet(el.dataset.id, el.dataset.s),
  mvLen: el => { MB().len = el.dataset.v; J.save(true); J.render(); },
  mvNoWu: () => { const a = D().active; if (a) { a.nowu = 1; J.save(true); J.render(); } },
  mvNoSt: el => { MB().dis = el.dataset.id; J.save(true); J.render(); },
  goPause: () => { pauseNow(); J.render(); },
  goPlay: () => resume(),
  goNext: () => {
    if (!G || G.done) return;
    const ph = G.L[G.pi];
    let j = G.pi + 1;
    if (ph.k === 'prep' || ph.k === 'sw') j = G.pi + 1;   /* préparation, changement de côté → on commence tout de suite */
    else while (j < G.L.length && G.L[j].k !== 'prep') j++;   /* effort → mouvement suivant */
    if (ph.k === 'work' && ph.side === 0 && MV[G.rt.it[ph.i][0]].uni) j = G.pi + 1;   /* 1er côté → 2e côté */
    if (j >= G.L.length) { finish(); return; }
    enter(j);
  },
  goPrev: () => {
    if (!G || G.done) return;
    const ph = G.L[G.pi], el = Date.now() - G.t0;
    let j = G.L.findIndex(p => p.i === ph.i && p.k === 'prep');
    if (ph.k === 'prep' || el < 2500) { const k = G.L.findIndex(p => p.i === ph.i - 1 && p.k === 'prep'); if (k >= 0) j = k; }
    enter(Math.max(0, j));
  },
  goVoice: () => { const mb = MB(); mb.voice = !mb.voice; J.save(true); if (mb.voice) say('Voix activée.'); else try { speechSynthesis.cancel(); } catch (e) { /* rien */ } const b = $('.gp-v'); if (b) { b.classList.toggle('on', mb.voice); b.setAttribute('aria-pressed', mb.voice); } },
  goQuit: async () => {
    if (!G || G.done || G.id !== J.route[1]) { G = null; J.go('mob'); return; }
    const was = !!G.pAt; pauseNow(); J.render();
    if (!await J.ask('Arrêter ?', 'Tu pourras recommencer quand tu veux.', 'Arrêter', true)) { if (!was) resume(); return; }
    const from = G.from; G = null; stopTick(); wakeOn(false);
    if (from === 'wk' && D().active) J.go('wk'); else J.A.back();
  },
  goEnd: el => {
    const to = el.dataset.to, from = G && G.from; G = null; stopTick(); wakeOn(false);
    if (to === 'wk' && D().active) J.go('wk');
    else if (to === 'start') { J.go('home'); setTimeout(() => J.A.startMenu(), 60); }
    else if (from === 'wk' && D().active) J.go('wk');
    else J.A.back();
  }
});

/* ============ 6. accroches : accueil, séance, fin de séance, bouton + ============ */
/* échauffements / étirements : sur l'accueil (sous les raccourcis) et dans l'onglet Muscu */
J.on('homeQuick', () => mvQuick());
J.on('muscuQuick', () => mvQuick());
function mvQuick() { J.after(scan); return `<div class="mv-home"><button data-act="nav" data-to="mob">${fig('jj')}<span><b>S’échauffer</b><span>Avant · 5 min</span></span></button><button data-act="nav" data-to="mob/s">${fig('st_ischio', 's', { mode: 'hold' })}<span><b>S’étirer</b><span>Après · 5 min</span></span></button></div>`; }
J.on('wkTop', () => {
  const a = D().active; if (!a || a.editing || a.nowu) return '';
  if (a.items.some(it => it.sets.some(s => s.done))) return '';
  const now = Date.now(); if (MB().log.some(x => x.id[0] === 'w' && now - x.t < 3 * 3600e3)) return '';
  const rt = RTB[pickFor(a.items, 'w')];
  J.after(scan);
  return `<div class="card mv-wk">${fig(rt.sig)}<button class="t" data-act="mvGo" data-id="${rt.id}" data-from="wk"><span class="lb">Avant de commencer</span><b>Échauffe-toi · ${Math.max(1, Math.round(totalS(rt) / 60))} min</b><span>${esc(rt.n)}, guidé pas à pas</span></button>
    <button class="mv-gb" data-act="mvGo" data-id="${rt.id}" data-from="wk" aria-label="Démarrer l’échauffement">${PLAY}</button><button class="icb mv-x" data-act="mvNoWu" aria-label="Pas maintenant">${ic('x')}</button></div>
    <button class="mv-carb" data-act="carWu">Ou du cardio pour t’échauffer : tapis, vélo, rameur… ›</button>`;
});
J.on('sessionTop', id => {
  const d = D(), s = d.sessions.find(x => x.id === id); if (!s || d.active) return '';
  const last = d.sessions[d.sessions.length - 1], now = Date.now();
  if (last !== s || now - s.end > 3 * 3600e3 || MB().dis === id) return '';
  if (MB().log.some(x => x.id[0] === 's' && x.t >= s.end - 600e3)) return '<p class="mv-done">✓ Étirements faits après cette séance</p>';
  const rt = RTB[pickFor(s.items, 's')];
  J.after(scan);
  return `<div class="card mv-wk">${fig(rt.sig, 's', { mode: 'hold' })}<button class="t" data-act="mvGo" data-id="${rt.id}"><span class="lb">Pour bien récupérer</span><b>Étire-toi · ${Math.max(1, Math.round(totalS(rt) / 60))} min</b><span>${esc(rt.g === 's' && !/^Étirements/.test(rt.n) ? 'Étirements ' + rt.n.charAt(0).toLowerCase() + rt.n.slice(1) : rt.n)}, guidé pas à pas</span></button>
    <button class="mv-gb" data-act="mvGo" data-id="${rt.id}" aria-label="Démarrer les étirements">${PLAY}</button><button class="icb mv-x" data-act="mvNoSt" data-id="${id}" aria-label="Pas maintenant">${ic('x')}</button></div>`;
});
J.on('startOpts', () => `<button class="opt two" data-act="nav" data-to="mob">${ic('flame')}<span style="flex:1">Échauffement et étirements<small>Guidés, avec un minuteur et un bonhomme qui montre</small></span>${ic('right')}</button>`);
J.VIEWS.mob = vMob;
J.VIEWS.go = vGo;
J.mob = { MV, RT, figSvg, solve, poseAt, scan, phases, pickFor, get G() { return G; } };
})();
