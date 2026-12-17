/* J2shape — rangs de maîtrise + classement entre amis.
   Rangs : Silver → Gold → Diamant → Émeraude → Monstre → Triple Monstre → French Monster (score 1 à 7 ; 0 = pas classé).
   Barèmes « salle de sport » : 100 kg au développé couché ≈ Monstre pour 75 kg de poids de corps, muscle-up assisté = Diamant.
   - Force : 1RM estimé (séries de 12 reps max) sur les mouvements à la barre, seuils ajustés au poids de corps (racine, bornée) et au sexe.
   - Poids du corps : répétitions max, lest (1RM ajouté / poids de corps), figures tenues (front lever, planche…).
   - Cardio : 5 km estimé (Riegel), vitesse vélo, allure natation / rameur, minutes de cardio par semaine, pas par jour.
   - Régularité : jours actifs par semaine (séances + sport ≥ 20 min) sur 8 semaines.
   Chaque maîtrise = ton meilleur mouvement ; Général = moyenne de tes 3 meilleures maîtrises.
   Classement : web app Apps Script « J2shape classement (amis) » (Desktop\J2gym-classement) ; seuls le pseudo,
   les 5 scores et 4 records courts sont publiés, lisibles par qui a le code ami. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const API = 'https://script.google.com/macros/s/AKfycbzlqe6PvV_S7qZ7ShsmJHg6F1LuquJRogk_A59YV0i1w5MQN6UBgX8NSABaDLzrF8igEA/exec';
const SITE = 'https://j2pics.github.io/J2gym/';
const TN = ['Non classé', 'Silver', 'Gold', 'Diamant', 'Émeraude', 'Monstre', 'Triple Monstre', 'French Monster'];
const tierOf = sc => Math.max(0, Math.min(7, Math.floor((+sc || 0) + 1e-9)));
const pctOf = sc => tierOf(sc) >= 7 ? 100 : Math.round(((+sc || 0) - tierOf(sc)) * 100);
const MAST = [['f', 'Force'], ['p', 'Poids du corps'], ['c', 'Cardio'], ['r', 'Régularité']];
const CATS = [['g', 'Général'], ['f', 'Force'], ['p', 'Poids du corps'], ['c', 'Cardio'], ['r', 'Régularité']];
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;
const codeTxt = c => c.slice(0, 4) + '-' + c.slice(4);
const r1 = v => Math.round(v * 10) / 10;
const kg25 = v => Math.round(v / 2.5) * 2.5;
const mmss = min => { const s = Math.round(min * 60); return Math.floor(s / 60) + ':' + J.pad2(s % 60); };

/* courbe par morceaux : [[valeur, score], …] croissante ; sous le 1er point → 0 */
function pw(pts, v) {
  if (!(v > 0) || v < pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) if (v < pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (v - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
/* valeur à atteindre pour un score (null si au-delà du barème) */
function inv(pts, s) {
  if (s <= pts[0][1]) return pts[0][0];
  for (let i = 1; i < pts.length; i++) if (s <= pts[i][1]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x0 + (s - y0) / (y1 - y0) * (x1 - x0); }
  return null;
}

/* ---------- profil ---------- */
const prof = () => (J.nutr && J.nutr.prof()) || null;
const fem = () => { const p = prof(); return !!(p && p.sex === 'f'); };
const bwRef = () => (fem() ? 60 : 75);
const bw = () => (J.nutr && J.nutr.kgNow()) || null;
const bwMul = () => { const k = bw(); return k ? Math.min(1.2, Math.max(0.85, Math.sqrt(k / bwRef()))) : 1; };
const ageNow = () => (J.nutr && J.nutr.ageNow ? J.nutr.ageNow() : null);

/* ---------- barèmes ---------- */
/* Force : [nom, abréviation, seuils Gold → French Monster (homme 75 kg, 1RM en kg), facteur femme] */
const LIFTS = {
  bench: ['Développé couché', 'DC', [50, 65, 80, 100, 125, 150], 0.52],
  squat: ['Squat', 'Squat', [60, 80, 100, 130, 160, 200], 0.62],
  deadlift: ['Soulevé de terre', 'SDT', [70, 100, 125, 160, 200, 240], 0.62],
  ohp: ['Développé militaire', 'Militaire', [30, 40, 50, 65, 80, 95], 0.57],
  row: ['Rowing barre', 'Rowing', [40, 50, 62, 78, 98, 118], 0.53],
  'front-squat': ['Front squat', 'Front squat', [50, 65, 82, 105, 130, 165], 0.62],
  'hip-thrust': ['Hip thrust', 'Hip thrust', [60, 100, 135, 175, 220, 270], 0.78]
};
const liftPts = id => { const [, , m, f] = LIFTS[id], k = (fem() ? f : 1) * bwMul(); return [[0, 1], ...m.map((v, i) => [kg25(v * k), i + 2])]; };
/* Poids du corps : répétitions max (seuils homme ; femme × f), lest = 1RM ajouté / poids de corps */
const BWX = {
  pullup: { l: 'Tractions', u: 'traction', pts: [[1, 1], [3, 2], [8, 3], [12, 4], [17, 5], [23, 6], [30, 7]], f: 0.45, lest: [[0.1, 4], [0.2, 4.5], [0.4, 5], [0.65, 6], [0.9, 7]] },
  chinup: { l: 'Tractions supination', u: 'traction supination', pts: [[1, 1], [4, 2], [9, 3], [13, 4], [18, 5], [25, 6], [32, 7]], f: 0.45, lest: [[0.12, 4], [0.25, 4.5], [0.45, 5], [0.7, 6], [1, 7]] },
  dips: { l: 'Dips', u: 'dip', pts: [[1, 1], [5, 2], [12, 3], [20, 4], [28, 5], [38, 6], [50, 7]], f: 0.5, lest: [[0.15, 4], [0.3, 4.5], [0.55, 5], [0.85, 6], [1.15, 7]] },
  'dips-chest': { l: 'Dips buste penché', u: 'dip', pts: [[1, 1], [5, 2], [12, 3], [20, 4], [28, 5], [38, 6], [50, 7]], f: 0.5, lest: [[0.15, 4], [0.3, 4.5], [0.55, 5], [0.85, 6], [1.15, 7]] },
  pushup: { l: 'Pompes', u: 'pompe', pts: [[1, 1], [10, 2], [25, 3], [40, 4], [55, 5], [70, 6], [90, 7]], f: 0.5 },
  'muscle-up-band': { l: 'Muscle-up assisté', u: 'muscle-up assisté', pts: [[1, 3], [5, 3.5], [10, 3.8]], f: 1, cap: 'Prochain palier : le muscle-up sans élastique (Émeraude).' },
  'muscle-up': { l: 'Muscle-up', u: 'muscle-up', pts: [[1, 4.5], [3, 5], [8, 6], [15, 7]], f: 0.6 },
  hspu: { l: 'Pompes en équilibre', u: 'HSPU', pl: 'HSPU', pts: [[1, 4], [5, 5], [10, 6], [20, 7]], f: 0.6 },
  pistol: { l: 'Pistol squat', u: 'pistol', pts: [[1, 3], [5, 4], [12, 5], [25, 6]], f: 1, cap: 'Barème plafonné à Triple Monstre.' },
  nordic: { l: 'Nordic curl', u: 'nordic', pts: [[1, 4], [5, 5], [10, 6]], f: 1, cap: 'Barème plafonné à Triple Monstre.' }
};
const repPts = id => { const X = BWX[id], f = fem() ? X.f : 1; return X.pts.map(([v, s]) => [v * f, s]); };
/* figures tenues (secondes) */
const HOLDS = {
  'front-lever': { l: 'Front lever', pts: [[1, 5], [5, 6], [12, 7]] },
  planche: { l: 'Planche', pts: [[1, 6], [3, 6.5], [8, 7]] },
  handstand: { l: 'Équilibre sur les mains', pts: [[5, 3], [15, 4], [30, 5], [60, 6], [120, 7]] },
  'l-sit': { l: 'L-sit', pts: [[5, 2], [10, 3], [20, 4], [30, 5], [45, 6], [60, 7]] },
  plank: { l: 'Gainage', pts: [[30, 1], [60, 2], [120, 3], [180, 4], [300, 4.5]], cap: 'Le gainage s’arrête à Émeraude : tente le L-sit.' }
};
/* cardio (homme ; femme ÷ f) */
const RUN = [[0.01, 1], [8.57, 2], [10, 3], [11.32, 4], [13.04, 5], [15, 6], [17.14, 7]];      /* km/h sur 5 km : 35:00, 30:00, 26:30, 23:00, 20:00, 17:30 */
const BIKE = [[0.01, 1], [18, 2], [22, 3], [25, 4], [28, 5], [31, 6], [35, 7]];                /* km/h, sorties de 15 km et plus */
const SWIM = [[0.01, 1], [33.3, 2], [40, 3], [46.2, 4], [54.5, 5], [63.2, 6], [75, 7]];         /* m/min : 3:00, 2:30, 2:10, 1:50, 1:35, 1:20 /100 m */
const ROW = [[0.01, 1], [3.125, 2], [3.571, 3], [3.846, 4], [4.167, 5], [4.545, 6], [5, 7]];    /* m/s : 2:40, 2:20, 2:10, 2:00, 1:50, 1:40 /500 m */
const VOL = [[1, 1], [45, 2], [90, 3], [150, 4], [225, 5], [300, 6]];                         /* minutes de cardio par semaine (4 sem.) */
const STEPS = [[1000, 1], [5000, 2], [7500, 3], [10000, 4], [14000, 4.5]];                    /* pas par jour (14 j) */
const REG = [[0.01, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]];                      /* jours actifs par semaine */
const CARDIO_K = new Set(['course', 'velo', 'velo-app', 'natation', 'rameur', 'elliptique', 'foot', 'basket', 'raquette', 'combat', 'hiit', 'corde', 'danse', 'ski', 'rando']);
const fDiv = (pts, f) => pts.map(([v, s]) => [v / f, s]);

/* ---------- calcul ---------- */
function pass() {
  const L = {}, B = {}, H = {}, kg = bw() || bwRef();
  for (const s of D().sessions) for (const it of s.items || []) {
    const id = it.ex;
    if (LIFTS[id]) {
      for (const st of it.sets) {
        if (st.t === 'w' || !(st.w > 0) || !(st.r >= 1) || st.r > 12 || st.w > 500) continue;
        const e = st.r === 1 ? st.w : st.w * (1 + st.r / 30);
        if (!L[id] || e > L[id].e) L[id] = { e, w: st.w, r: st.r, t: s.start };
      }
    } else if (BWX[id]) {
      for (const st of it.sets) {
        if (st.t === 'w' || !(st.r >= 1) || st.r > 300) continue;
        const b = B[id] || (B[id] = { r: 0, rt: 0, x: 0, xw: 0, xr: 0, xt: 0 });
        if (st.r > b.r) { b.r = st.r; b.rt = s.start; }
        const add = st.w > 0 && st.w <= 200 ? st.w : 0;
        if (add && st.r <= 12) { const x = ((kg + add) * (st.r === 1 ? 1 : 1 + st.r / 30) - kg) / kg; if (x > b.x) { b.x = x; b.xw = add; b.xr = st.r; b.xt = s.start; } }
      }
    } else if (HOLDS[id]) {
      for (const st of it.sets) { if (st.t === 'w' || !(st.d > 0) || st.d > 3600) continue; if (!H[id] || st.d > H[id].d) H[id] = { d: st.d, t: s.start }; }
    }
  }
  return { L, B, H };
}
function cardioItems() {
  const M = J.moves; if (!M) return [];
  const f = fem(), out = [], acts = M.allActs(), now = Date.now();
  const best = {};
  for (const a of acts) {
    if (!(a.min > 0) || !(a.km > 0)) continue;
    const v = a.km / (a.min / 60);
    let sc = 0, k = a.k, val = 0;
    if (k === 'course' && a.km >= 2 && v >= 4 && v <= 25) { const t5 = a.min * Math.pow(5 / a.km, 1.06); val = 5 / (t5 / 60); sc = pw(f ? fDiv(RUN, 1.12) : RUN, val); }
    else if (k === 'velo' && a.km >= 15 && v <= 60) { val = v; sc = pw(f ? fDiv(BIKE, 1.1) : BIKE, val); }
    else if (k === 'natation' && a.km >= 0.4) { val = a.km * 1000 / a.min; if (val > 120) continue; sc = pw(f ? fDiv(SWIM, 1.08) : SWIM, val); }
    else if (k === 'rameur' && a.km >= 1) { val = a.km * 1000 / (a.min * 60); if (val > 6.5) continue; sc = pw(f ? fDiv(ROW, 1.12) : ROW, val); }
    else continue;
    if (!best[k] || sc > best[k].sc) best[k] = { sc, val, a };
  }
  if (best.course) { const { sc, val, a } = best.course, pts = f ? fDiv(RUN, 1.12) : RUN;
    out.push({ id: 'run', name: 'Course à pied', sc, pts, txt: `${fk(r1(a.km))} km en ${mmss(a.min)}`, sub: a.km === 5 ? '' : `5 km estimé : ${mmss(5 / val * 60)}`, hl: `5 km en ${mmss(5 / val * 60)}`, fmt: v => `5 km en ${mmss(5 / v * 60)}` }); }
  if (best.velo) { const { sc, val, a } = best.velo, pts = f ? fDiv(BIKE, 1.1) : BIKE;
    out.push({ id: 'bike', name: 'Vélo', sc, pts, txt: `${fk(r1(a.km))} km à ${fk(r1(val))} km/h`, hl: `Vélo ${fk(r1(val))} km/h`, fmt: v => `${fk(r1(v))} km/h sur 15 km ou plus` }); }
  if (best.natation) { const { sc, val, a } = best.natation, pts = f ? fDiv(SWIM, 1.08) : SWIM;
    out.push({ id: 'swim', name: 'Natation', sc, pts, txt: `${fk(Math.round(a.km * 1000))} m en ${mmss(a.min)}`, hl: `Nage ${mmss(100 / val)} /100 m`, fmt: v => `${mmss(100 / v)} /100 m` }); }
  if (best.rameur) { const { sc, val, a } = best.rameur, pts = f ? fDiv(ROW, 1.12) : ROW;
    out.push({ id: 'row', name: 'Rameur', sc, pts, txt: `${fk(Math.round(a.km * 1000))} m en ${mmss(a.min)}`, hl: `Rameur ${mmss(500 / val / 60)} /500 m`, fmt: v => `${mmss(500 / v / 60)} /500 m` }); }
  /* volume : minutes de cardio sur 28 jours */
  const from = now - 28 * 864e5, first = acts.reduce((m, a) => Math.min(m, J.nutr.fromKey(a.day)), now);
  const weeks = Math.max(1, Math.min(4, (now - Math.max(from, first)) / (7 * 864e5)));
  const mins = acts.filter(a => CARDIO_K.has(a.k) && J.nutr.fromKey(a.day) >= from - 864e5).reduce((n, a) => n + (a.min || 0), 0) / weeks;
  if (mins >= 1) out.push({ id: 'vol', name: 'Cardio par semaine', sc: pw(VOL, mins), pts: VOL, txt: `${fk(Math.round(mins))} min / semaine`, sub: 'moyenne sur 4 semaines', hl: `${fk(Math.round(mins))} min cardio / sem`, fmt: v => `${fk(Math.ceil(v / 5) * 5)} min / semaine`, cap: 'Le volume s’arrête à Triple Monstre : le dernier rang se gagne à la performance.' });
  const sd = M.stepDays(14);
  if (sd.length) { const avg = sd.reduce((a, b) => a + b, 0) / sd.length;
    out.push({ id: 'steps', name: 'Pas par jour', sc: pw(STEPS, avg), pts: STEPS, txt: `${fk(Math.round(avg / 100) * 100)} pas / jour`, sub: `moyenne de ${plural(sd.length, 'jour')} noté${sd.length > 1 ? 's' : ''}`, hl: `${fk(Math.round(avg / 100) * 100)} pas / jour`, fmt: v => `${fk(Math.ceil(v / 500) * 500)} pas / jour`, cap: 'Les pas s’arrêtent à Émeraude : ajoute du sport.' }); }
  return out;
}
function regItem() {
  const now = Date.now(), acts = J.moves ? J.moves.allActs() : [], S = D().sessions;
  const firstS = S.length ? S[0].start : now, firstA = acts.reduce((m, a) => Math.min(m, J.nutr.fromKey(a.day)), now);
  const first = Math.min(firstS, firstA); if (first >= now) return null;
  const from = Math.max(now - 56 * 864e5, J.dayStart(first)), days = new Set();
  for (const s of S) if (s.start >= from) days.add(J.nutr.dkey(s.start));
  for (const a of acts) if ((a.min || 0) >= 20 && J.nutr.fromKey(a.day) >= from) days.add(a.day);
  if (!days.size) return null;
  const weeks = Math.max(2, (now - from) / (7 * 864e5)), pw7 = days.size / weeks;
  return { id: 'reg', name: 'Jours actifs', sc: pw(REG, pw7), pts: REG, txt: `${fk(r1(pw7))} jours / semaine`, sub: `${plural(days.size, 'jour')} actif${days.size > 1 ? 's' : ''} sur ${weeks >= 7.9 ? '8 semaines' : plural(Math.round(weeks * 7), 'jour')}`, hl: `${fk(r1(pw7))} j / sem`, fmt: v => `${fk(r1(v))} jours / semaine` };
}
function items() {
  const { L, B, H } = pass(), kgTxt = bw() ? fk(bw()) + ' kg' : '';
  const f = Object.entries(L).map(([id, b]) => { const pts = liftPts(id), e = Math.round(b.e);
    return { id, name: LIFTS[id][0], sc: pw(pts, b.e), pts, txt: `1RM ≈ ${fk(e)} kg`, sub: b.r > 1 ? `${fk(b.w)} kg × ${b.r}` : 'charge max', hl: `${LIFTS[id][1]} ≈ ${fk(e)} kg`, fmt: v => `${fk(v)} kg`, t: b.t }; });
  const p = [];
  for (const [id, b] of Object.entries(B)) {
    const X = BWX[id], pts = repPts(id), unit = n => X.pl && n > 1 ? X.pl : plural(n, X.u).replace(/^\d+ /, '');
    let it = { id, name: X.l, sc: pw(pts, b.r), pts, txt: `${b.r} ${unit(b.r)}`, sub: 'max d’affilée', hl: `${b.r} ${unit(b.r)}`, fmt: v => `${Math.ceil(v)} ${unit(Math.ceil(v))}`, cap: X.cap, t: b.rt };
    if (X.lest && b.x > 0) { const s2 = pw(X.lest, b.x); if (s2 > it.sc) { const kg = bw() || bwRef();
      it = { id, name: X.l + ' lestées', sc: s2, pts: X.lest, txt: `+${fk(b.xw)} kg × ${b.xr}`, sub: `1RM ≈ +${fk(Math.round(b.x * kg))} kg (${Math.round(b.x * 100)} % du poids de corps)`, hl: `${X.l.split(' ')[0]} +${fk(b.xw)} kg × ${b.xr}`, fmt: v => `1RM +${fk(Math.round(v * kg))} kg`, t: b.xt }; } }
    p.push(it);
  }
  for (const [id, b] of Object.entries(H)) { const X = HOLDS[id];
    p.push({ id, name: X.l, sc: pw(X.pts, b.d), pts: X.pts, txt: `${fk(b.d)} s tenues`, hl: `${X.l} ${fk(b.d)} s`, fmt: v => `${Math.ceil(v)} s`, cap: X.cap, t: b.t }); }
  const r = regItem();
  return { f, p, c: cardioItems(), r: r ? [r] : [], kgTxt };
}
let memo = null;
function ranks() {
  const sig = D().sessions.length + ':' + (D().sessions.length ? D().sessions[D().sessions.length - 1].end : 0) + ':' + JSON.stringify(D().moves).length + ':' + bw() + ':' + fem() + ':' + J.nutr.dkey(Date.now());
  if (memo && memo.sig === sig && memo.db === D()) return memo.R;
  const I = items(), sc = {}, best = {};
  for (const [m] of MAST) { const L = I[m].slice().sort((a, b) => b.sc - a.sc); I[m] = L; best[m] = L[0] || null; sc[m] = L[0] ? L[0].sc : 0; }
  const top = [sc.f, sc.p, sc.c, sc.r].sort((a, b) => b - a);
  sc.g = (top[0] + top[1] + top[2]) / 3;
  const R = { sc, best, I };
  memo = { sig, db: D(), R };
  return R;
}
const scArr = R => ['g', 'f', 'p', 'c', 'r'].map(k => Math.round(R.sc[k] * 100) / 100);
const hlArr = R => MAST.map(([m]) => (R.best[m] ? R.best[m].hl : '').slice(0, 32));

/* ---------- badges ---------- */
const HEX = 'M20 2.6 35.1 11.3v17.4L20 37.4 4.9 28.7V11.3z', HEXI = 'M20 6.8 31.4 13.4v13.2L20 33.2 8.6 26.6V13.4z';
const FACE = '<path d="M12.6 14.2l5.2 2.1M27.4 14.2l-5.2 2.1" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M12.8 21.2h14.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"/>';
const GLYPH = [
  '<text x="20" y="25.5" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor" opacity=".55">?</text>',
  '<path d="M13 24l7-6 7 6" stroke="#4b5563" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  '<path d="M13 20.6l7-6 7 6M13 27l7-6 7 6" stroke="#7a4b00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  '<path d="M13.2 16.6 16.8 12.4h6.4l3.6 4.2L20 28.4z" fill="#fff" fill-opacity=".92" stroke="#0b4c7a" stroke-width="1.4" stroke-linejoin="round"/><path d="M13.2 16.6h13.6M16.8 12.4 20 28.4l3.2-16" stroke="#0b4c7a" stroke-width="1.1" fill="none"/>',
  '<path d="M16.4 11.6h7.2l4.1 4.1v8.6l-4.1 4.1h-7.2l-4.1-4.1v-8.6z" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-width="2"/><path d="M17.6 15.2h4.8v9.6h-4.8z" fill="#fff" fill-opacity=".55"/>',
  FACE + '<path d="M15.6 21.2l1.7 4.6 1.7-4.6zM21 21.2l1.7 4.6 1.7-4.6z" fill="#fff"/>',
  FACE + '<path d="M13.9 21.2l1.6 4.4 1.6-4.4zM18.4 21.2l1.6 4.8 1.6-4.8zM22.9 21.2l1.6 4.4 1.6-4.4z" fill="#fff"/><path d="M15 9.6h10" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 2.5"/>',
  '<path d="M12.2 26h15.6l1.6-10.4-5.3 4.1-4.1-6.9-4.1 6.9-5.3-4.1z" fill="#f7c948" stroke="#0b2a66" stroke-width="1.5" stroke-linejoin="round"/><circle cx="20" cy="12.2" r="1.5" fill="#f7c948" stroke="#0b2a66" stroke-width="1"/>'
];
function badge(sc, cls = '') {
  defs();   /* dégradés partagés (svg caché dans <body>) : présents quelle que soit la page */
  const t = tierOf(sc);
  const body = t ? `<path d="${HEX}" fill="url(#rkg${t})" stroke="rgba(0,0,0,.28)" stroke-width="1.2" stroke-linejoin="round"/><path d="${HEXI}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.1" stroke-linejoin="round"/>`
    : `<path d="${HEX}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.6" stroke-dasharray="3 3" stroke-linejoin="round"/>`;
  return `<svg class="bdg t${t} ${cls}" viewBox="0 0 40 40" aria-hidden="true">${body}${GLYPH[t]}</svg>`;
}
function defs() {
  if (!document.body || document.getElementById('rkdefs')) return;
  const G = [null, ['#f5f7fa', '#9aa4b1'], ['#ffe7a0', '#d29b12'], ['#e3f8ff', '#3c9fe0'], ['#b9f6d2', '#0e8a4f'], ['#ff8f7a', '#a3121c'], ['#e3b9ff', '#5b1a9b']];
  const g = G.map((c, i) => c ? `<linearGradient id="rkg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>` : '').join('')
    + '<linearGradient id="rkg7" x1="0" y1="0" x2="1" y2="0"><stop offset=".34" stop-color="#1f4fb5"/><stop offset=".34" stop-color="#f4f4f4"/><stop offset=".66" stop-color="#f4f4f4"/><stop offset=".66" stop-color="#e3263a"/></linearGradient>';
  document.body.insertAdjacentHTML('beforeend', `<svg id="rkdefs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${g}</defs></svg>`);
}

/* ---------- textes ---------- */
function nextTxt(it) {
  const T = tierOf(it.sc) + 1;
  if (T > 7) return 'Rang maximum atteint 🇫🇷';
  const v = inv(it.pts, T);
  if (v == null) return it.cap || '';
  return `${TN[T]} : ${it.fmt(v)}`;
}
const mBar = sc => `<span class="kbar rk-bar"><i style="width:${tierOf(sc) ? pctOf(sc) : 0}%"></i></span>`;
function hero(R) {
  const sc = R.sc.g, t = tierOf(sc);
  return `<div class="card rk-hero tt${t}">${badge(sc, 'b-xl')}<div class="t"><span class="lb">Rang général</span><b class="big">${TN[t]}</b>
    ${t ? `${mBar(sc)}<small>${t < 7 ? `${pctOf(sc)} % vers ${TN[t + 1]}` : 'Le sommet. Respect.'} · moyenne de tes 3 meilleures maîtrises</small>` : '<small>Fais une séance ou note un sport pour être classé.</small>'}</div></div>`;
}
function mCard(m, l, R) {
  const sc = R.sc[m], t = tierOf(sc), b = R.best[m];
  return `<button class="card rk-c tt${t}" data-act="rkDetail" data-m="${m}">${badge(sc)}<span class="lb">${l}</span><b>${TN[t]}</b>${t ? mBar(sc) : ''}<small>${b ? esc(b.hl) : m === 'c' ? 'Note un sport' : m === 'r' ? 'Entraîne-toi' : 'Pas encore de record'}</small></button>`;
}

/* ---------- vue Rangs ---------- */
let cat = 'g';
const st = { busy: false, at: 0, err: '' };
function vRang() {
  defs();
  const R = ranks();
  let h = J.suiviHead('rang');
  h += hero(R);
  h += `<div class="rk-grid">${MAST.map(([m, l]) => mCard(m, l, R)).join('')}</div>`;
  h += `<button class="rk-how" data-act="rkHow">${ic('trophy')}<span>Comment marchent les rangs ?</span>${ic('right')}</button>`;
  h += friendsBlock(R);
  J.after(() => { refresh(false); schedulePush(800); });
  return h;
}
function friendsBlock(R) {
  const L = D().league, F = D().friends, age = ageNow();
  let h = `<div class="sec"><span class="lb ink">Classement entre amis</span>${age != null && age < 15 ? '' : `<button class="lk" data-act="amiAdd">+ Ami</button>`}</div>`;
  if (age != null && age < 15) return h + `<div class="card empty"><b>À partir de 15 ans</b>Le classement en ligne est réservé aux 15 ans et plus. Tes rangs restent visibles ici.</div>`;
  if (!L) h += `<div class="card ami-join"><b class="h2">Défie tes potes</b><p>Crée ton code ami, partage-le, et comparez vos rangs. Seuls ton pseudo, tes rangs et tes 4 meilleurs records sont partagés, avec ceux qui ont ton code.</p><button class="btn wide" data-act="amiJoin">Créer mon code ami</button></div>`;
  else if (L.lost) h += `<div class="card ami-join"><b class="h2">Profil en ligne introuvable</b><p>Ton code ${codeTxt(L.id)} n’existe plus (inactif trop longtemps ou supprimé). Crée un nouveau code et renvoie-le à tes amis.</p><button class="btn wide" data-act="amiJoin">Nouveau code ami</button></div>`;
  else h += `<div class="card ami-code"><div class="t"><span class="lb">Ton code ami</span><b class="big">${codeTxt(L.id)}</b><span class="pn">${esc(L.n)} · <button class="lk" data-act="amiName">changer de pseudo</button></span></div>
    <div class="b"><button class="icb f" data-act="amiShare" aria-label="Partager mon code">${ic('share')}</button><button class="icb f" data-act="amiCopy" aria-label="Copier mon code">${ic('copy')}</button></div></div>`;
  if (!F.length) return h + (L && !L.lost ? `<button class="card empty ami-e" data-act="amiAdd"><b>Aucun ami</b>Ajoute le code d’un pote, ou envoie-lui le tien.</button>` : '');
  h += `<div class="chips ami-cats">${CATS.map(([k, l]) => `<button class="chip ${k === cat ? 'on' : ''}" data-act="amiCat" data-k="${k}">${l}</button>`).join('')}</div>`;
  h += `<div class="card ami-l" id="amil">${boardRows(R)}</div>`;
  h += `<p class="src ami-st" id="amist">${stTxt()}</p>`;
  return h;
}
function boardRows(R) {
  const L = D().league, ci = CATS.findIndex(c => c[0] === cat);
  const me = { id: '', n: L && !L.lost ? L.n : 'Toi', r: scArr(R), h: hlArr(R), me: true };
  const rows = [me, ...D().friends.filter(f => !f.gone)].sort((a, b) => ((b.r || [])[ci] || 0) - ((a.r || [])[ci] || 0));
  const gone = D().friends.filter(f => f.gone);
  const sub = x => { if (ci === 0) { const r = x.r || [], bi = [1, 2, 3, 4].reduce((a, i) => (r[i] || 0) > (r[a] || 0) ? i : a, 1); return r[bi] ? `${CATS[bi][1]} ${TN[tierOf(r[bi])]}` : ''; } return (x.h || [])[ci - 1] || ''; };
  return rows.map((x, i) => { const sc = (x.r || [])[ci] || 0, t = tierOf(sc);
    return `<button class="ami-r ${x.me ? 'me' : ''}" data-act="${x.me ? 'amiMe' : 'amiOpen'}" data-id="${x.id}"><span class="pos">${i + 1}</span>${badge(sc)}<span class="t"><b>${esc(x.n)}${x.me ? '<i>toi</i>' : ''}</b><span>${TN[t]}${sub(x) ? ' · ' + esc(sub(x)) : ''}</span></span><span class="pc">${t ? (t >= 7 ? 'MAX' : pctOf(sc) + ' %') : ''}</span></button>`; }).join('')
    + gone.map(x => `<button class="ami-r gone" data-act="amiOpen" data-id="${x.id}"><span class="pos">–</span>${badge(0)}<span class="t"><b>${esc(x.n)}</b><span>Profil supprimé</span></span><span class="pc"></span></button>`).join('');
}
function stTxt() {
  if (st.busy) return 'Mise à jour des rangs de tes amis…';
  if (st.err === 'offline') return 'Hors ligne : derniers rangs connus de tes amis.';
  if (st.err) return 'Serveur injoignable : derniers rangs connus. <button class="lk" data-act="amiRefresh">Réessayer</button>';
  if (st.at) return `Mis à jour à ${new Date(st.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}. Tes amis voient tes rangs dès que ton app est en ligne.`;
  return '';
}
function redrawBoard() {
  if (J.route[0] !== 'rang') return;
  const l = $('#amil'), s = $('#amist');
  if (l) l.innerHTML = boardRows(ranks());
  if (s) s.innerHTML = stTxt();
}

/* ---------- réseau ---------- */
async function call(url, opt = {}) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { ...opt, signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
const post = b => call(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) });
const getIds = ids => call(API + '?a=get&ids=' + ids.join(','));
async function refresh(force) {
  const F = D().friends; if (!F.length || st.busy) return;
  if (!force && Date.now() - st.at < 60000) return;
  st.busy = true; redrawBoard();
  try {
    const j = await getIds(F.map(f => f.id));
    if (!j || !j.ok) throw new Error((j && j.error) || 'serveur');
    const by = Object.fromEntries(j.p.map(x => [x.id, x]));
    for (const f of D().friends) { const x = by[f.id]; if (x) Object.assign(f, { n: x.n, r: x.r, h: x.h, t: x.t, gone: false }); else f.gone = true; }
    st.at = Date.now(); st.err = ''; J.save(true);
  } catch (e) { st.err = navigator.onLine === false ? 'offline' : 'err'; }
  finally { st.busy = false; redrawBoard(); }
}
let pushT = 0, pushing = false;
function schedulePush(delay = 1500) { clearTimeout(pushT); pushT = setTimeout(push, delay); }
async function push() {
  const L = D().league; if (!L || L.lost || pushing || navigator.onLine === false) return;
  const R = ranks(), body = { n: L.n, r: scArr(R), h: hlArr(R) }, sig = JSON.stringify(body);
  if (sig === L.sent) return;
  pushing = true;
  try {
    const j = await post({ a: 'up', id: L.id, tk: L.tk, ...body });
    if (j && j.ok) { L.sent = sig; L.at = j.t || Date.now(); J.save(true); }
    else if (j && (j.error === 'absent' || j.error === 'refuse')) { L.lost = true; J.save(true); if (J.route[0] === 'rang') J.render(); }
  } catch (e) { /* hors ligne : réessai au prochain passage */ }
  finally { pushing = false; }
}

/* ---------- feuilles ---------- */
function detailSheet(m) {
  const R = ranks(), l = MAST.find(x => x[0] === m)[1], sc = R.sc[m], t = tierOf(sc), L = R.I[m];
  const how = { f: 'Ton rang Force = ton meilleur mouvement à la barre (1RM estimé sur tes séries de 12 reps max)' + (bw() ? `, seuils ajustés à ton poids (${fk(bw())} kg)` : ', seuils pour 75 kg : note ton poids dans Corps') + (fem() ? ', barème femmes.' : '.'),
    p: 'Ton rang = ta meilleure performance au poids du corps : répétitions d’affilée, lest ou figure tenue.',
    c: 'Ton rang = ta meilleure performance cardio : course, vélo, natation, rameur (avec la distance), minutes de cardio par semaine ou pas par jour.',
    r: 'Jours où tu t’es entraîné (séance de l’app ou sport de 20 min et plus) par semaine, sur les 8 dernières semaines.' }[m];
  const rows = L.map(it => `<div class="rk-d">${badge(it.sc)}<div class="t"><b>${esc(it.name)}</b><span>${esc(it.txt)}${it.sub ? ' · ' + esc(it.sub) : ''}</span><small>${esc(nextTxt(it))}</small></div><span class="tn">${TN[tierOf(it.sc)]}</span></div>`).join('');
  let missing = '';
  if (m === 'f') { const left = Object.keys(LIFTS).filter(id => !L.some(x => x.id === id)).map(id => LIFTS[id][0]); if (left.length) missing = `<p class="tx rk-miss">Comptent aussi : ${esc(left.join(', '))}.</p>`; }
  if (m === 'p') missing = `<p class="tx rk-miss">Comptent : tractions, dips, pompes, muscle-up (assisté = Diamant), HSPU, pistol squat, nordic curl, front lever, planche, équilibre, L-sit, gainage.</p>`;
  if (m === 'c') missing = `<p class="tx rk-miss">Note tes sorties avec la distance dans Nutrition › Dépenses.</p><button class="ghost wide" data-act="rkAct">+ Ajouter une activité</button>`;
  /* barème de référence */
  const ref = { f: ['bench', 'Repères au développé couché'], p: ['pullup', 'Repères aux tractions'], c: ['run', 'Repères en course (5 km)'], r: ['reg', 'Repères de régularité'] }[m];
  const refPts = m === 'f' ? liftPts('bench') : m === 'p' ? repPts('pullup') : m === 'c' ? (fem() ? fDiv(RUN, 1.12) : RUN) : REG;
  const refFmt = m === 'f' ? v => `${fk(v)} kg` : m === 'p' ? v => `${Math.max(1, Math.ceil(v))} traction${Math.ceil(v) > 1 ? 's' : ''}` : m === 'c' ? v => `5 km en ${mmss(5 / v * 60)}` : v => `${fk(r1(v))} jour${v >= 2 ? 's' : ''} / sem`;
  const table = `<p class="lb grp">${ref[1]}${m === 'f' && bw() ? ` · ${fk(bw())} kg` : ''}</p><div class="rk-t">${[1, 2, 3, 4, 5, 6, 7].map(T => { const v = inv(refPts, T); return `<div class="${T === t ? 'on' : ''}">${badge(T)}<b>${TN[T]}</b><span>${T === 1 ? 'dès la 1re fois' : v != null ? refFmt(v) : '–'}</span></div>`; }).join('')}</div>`;
  J.openSheet(`<div class="sh"><b class="h2">${l}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="rk-sh tt${t}">${badge(sc, 'b-lg')}<div><b class="big">${TN[t]}</b>${t ? `${mBar(sc)}<small>${t < 7 ? pctOf(sc) + ' % vers ' + TN[t + 1] : 'Rang maximum'}</small>` : ''}</div></div>
    <p class="tx">${esc(how)}</p>
    ${rows ? `<div class="card rk-dl">${rows}</div>` : `<div class="card empty" style="padding:22px 16px"><b>Rien pour l’instant</b>${m === 'c' ? 'Ajoute une course, du vélo, de la natation…' : m === 'r' ? 'Tes séances et ton sport comptent.' : 'Fais une séance avec un de ces mouvements.'}</div>`}
    ${missing}${table}`);
}
function howSheet() {
  const R = ranks();
  J.openSheet(`<div class="sh"><b class="h2">Les rangs</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">7 rangs, calés sur le niveau moyen des gens en salle : 100 kg au développé couché (pour 75 kg), c’est Monstre ; un muscle-up assisté, c’est Diamant. Chaque maîtrise prend ton meilleur mouvement, le rang général fait la moyenne de tes 3 meilleures maîtrises.</p>
    <div class="rk-t big2">${[1, 2, 3, 4, 5, 6, 7].map(T => `<div class="${T === tierOf(R.sc.g) ? 'on' : ''}">${badge(T)}<b>${TN[T]}</b><span>${['Tu as commencé', 'Les bases sont là', 'Solide, au-dessus de la moyenne', 'Très bon niveau de salle', 'Ce qu’on remarque à la salle', 'Niveau compétition régionale', 'Élite. Rien à ajouter.'][T - 1]}</span></div>`).join('')}</div>
    <p class="src">Les seuils de force s’ajustent à ton poids de corps et au sexe indiqué dans ton profil. Le 1RM est estimé (Epley) sur tes séries de 12 répétitions max. Les rangs se calculent sur ton téléphone ; seul ce qui sert au classement est envoyé si tu crées un code ami.</p>`);
}
function friendSheet(f) {
  const r = f.r || [0, 0, 0, 0, 0], h = f.h || [];
  J.openSheet(`<div class="sh"><b class="h2">${esc(f.n)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${f.gone ? '<p class="tx">Ce profil n’existe plus (supprimé ou inactif depuis plus d’un an).</p>' : `<div class="rk-sh">${badge(r[0], 'b-lg')}<div><span class="lb">Rang général</span><b class="big">${TN[tierOf(r[0])]}</b></div></div>
    <div class="card rk-dl">${MAST.map(([m, l], i) => `<div class="rk-d">${badge(r[i + 1])}<div class="t"><b>${l}</b><span>${esc(h[i] || '—')}</span></div><span class="tn">${TN[tierOf(r[i + 1])]}</span></div>`).join('')}</div>
    <p class="src">Code ${codeTxt(f.id)}${f.t ? ` · rangs mis à jour ${esc(J.ago(f.t))}` : ''}</p>`}
    <button class="ghost red wide" data-act="amiDel" data-id="${f.id}" style="margin-top:14px">Retirer de mes amis</button>`);
}
function joinSheet() {
  const L = D().league;
  J.openSheet(`<div class="sh"><b class="h2">Ton code ami</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <label class="field-l" for="amin">Pseudo <small>(2 à 20 caractères)</small></label>
    <input class="inp" id="amin" type="text" maxlength="20" value="${esc(L && L.n || '')}" placeholder="ex. Kai_J2" autocomplete="off" enterkeyhint="done">
    <p class="tx" style="margin-top:12px">Choisis un pseudo, pas ton nom complet. Ce qui est partagé : ton pseudo, tes 5 rangs et tes 4 meilleurs records (ex. « DC ≈ 100 kg »). Rien d’autre : ni poids, ni âge, ni repas. Visible seulement par ceux qui ont ton code ; tu peux tout supprimer quand tu veux.</p>
    <button class="btn wide" data-act="amiCreate" id="amic">Créer mon code</button>`, 'top');
  const i = $('#amin'); if (i) { i.focus(); i.addEventListener('keydown', ev => { if (ev.key === 'Enter') J.A.amiCreate(); }); }
}
const errTxt = e => ({ pseudo: 'Pseudo invalide (2 à 20 caractères)', occupe: 'Serveur occupé : réessaie dans quelques minutes', plein: 'Classement complet pour l’instant, désolé', refuse: 'Code refusé', absent: 'Profil introuvable' }[e] || 'Pas de connexion : réessaie plus tard');
async function addFriend(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!CODE_RE.test(c)) { J.toast('Code invalide : 8 lettres et chiffres (ex. ABCD-EFGH)'); return false; }
  const L = D().league;
  if (L && L.id === c) { J.toast('C’est ton propre code 😄'); return false; }
  if (D().friends.some(f => f.id === c)) { J.toast('Déjà dans tes amis'); return true; }
  if (D().friends.length >= 59) { J.toast('Maximum 59 amis'); return false; }
  J.toast('Recherche…');
  try {
    const j = await getIds([c]);
    const x = j && j.ok && j.p[0];
    if (!x) { J.toast('Aucun profil avec ce code'); return false; }
    D().friends.push({ id: x.id, n: x.n, r: x.r, h: x.h, t: x.t, at: Date.now() });
    J.save(true); cat = 'g';
    J.toast(`${x.n} ajouté 💪`);
    return true;
  } catch (e) { J.toast(errTxt('')); return false; }
}

/* ---------- actions ---------- */
Object.assign(J.A, {
  rkDetail: el => detailSheet(el.dataset.m),
  rkHow: () => howSheet(),
  rkAct: () => { J.closeSheet(); J.go('dep/' + J.nutr.dkey(Date.now())); setTimeout(() => J.A.actAdd && J.A.actAdd({ dataset: {} }), 60); },
  amiCat: el => { cat = el.dataset.k; document.querySelectorAll('.ami-cats .chip').forEach(b => b.classList.toggle('on', b === el)); redrawBoard(); },
  amiJoin: () => joinSheet(),
  amiCreate: async () => {
    const i = $('#amin'), b = $('#amic'); if (!i || (b && b.disabled)) return;
    const n = i.value.replace(/\s+/g, ' ').trim();
    if (Array.from(n).length < 2) { J.toast('Pseudo : 2 caractères minimum'); i.focus(); return; }
    b.disabled = true; b.textContent = 'Création…';
    try {
      const R = ranks(), body = { n, r: scArr(R), h: hlArr(R) };
      const j = await post({ a: 'new', ...body });
      if (!j || !j.ok) throw new Error((j && j.error) || '');
      D().league = { id: j.id, tk: j.tk, n: Array.from(n).slice(0, 20).join(''), at: j.t || Date.now(), sent: '' };
      J.save(true); J.closeSheet(); J.render(); schedulePush(300);
      J.toast(`Ton code : ${codeTxt(j.id)}`);
    } catch (e) { J.toast(errTxt(e.message)); if (b) { b.disabled = false; b.textContent = 'Créer mon code'; } }
  },
  amiName: async () => {
    const L = D().league; if (!L) return;
    const v = await J.promptText('Pseudo', L.n, { ph: '2 à 20 caractères', ok: 'Enregistrer' });
    if (v == null) return;
    const n = v.replace(/\s+/g, ' ').trim();
    if (Array.from(n).length < 2) { J.toast('Pseudo : 2 caractères minimum'); return; }
    try {
      const j = await post({ a: 'up', id: L.id, tk: L.tk, n });
      if (!j || !j.ok) throw new Error((j && j.error) || '');
      L.n = Array.from(n).slice(0, 20).join(''); L.sent = ''; J.save(true); J.render(); schedulePush(300); J.toast('Pseudo changé');
    } catch (e) { J.toast(errTxt(e.message)); }
  },
  amiShare: async () => {
    const L = D().league; if (!L) return;
    const text = `Ajoute-moi sur J2shape 💪 Mon code ami : ${codeTxt(L.id)} (Suivi › Rangs › + Ami)`;
    if (navigator.share) { try { await navigator.share({ title: 'J2shape', text, url: SITE + '#/ami/' + L.id }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    J.A.amiCopy();
  },
  amiCopy: async () => {
    const L = D().league; if (!L) return;
    try { await navigator.clipboard.writeText(codeTxt(L.id)); J.toast('Code copié'); } catch (e) { J.toast('Ton code : ' + codeTxt(L.id)); }
  },
  amiAdd: async () => {
    const v = await J.promptText('Ajouter un ami', '', { ph: 'Code ami (ex. ABCD-EFGH)', ok: 'Ajouter' });
    if (v == null || !v.trim()) return;
    if (await addFriend(v)) { if (J.route[0] === 'rang') J.render(); else J.go('rang'); }
  },
  amiOpen: el => { const f = D().friends.find(x => x.id === el.dataset.id); if (f) friendSheet(f); },
  amiMe: () => { cat === 'g' ? howSheet() : detailSheet(cat); },
  amiDel: async el => {
    const id = el.dataset.id, f = D().friends.find(x => x.id === id); if (!f) return;
    if (!await J.ask(`Retirer ${f.n} ?`, 'Tu pourras le rajouter avec son code.', 'Retirer', true)) return;
    D().friends = D().friends.filter(x => x.id !== id); J.save(true); J.render();
  },
  amiRefresh: () => refresh(true),
  amiLeave: async () => {
    const L = D().league; if (!L) return;
    if (!await J.ask('Supprimer ton profil en ligne ?', `Ton code ${codeTxt(L.id)} ne marchera plus et tu disparaîtras du classement de tes amis. Tes rangs restent sur ton téléphone.`, 'Supprimer', true)) return;
    try { const j = await post({ a: 'del', id: L.id, tk: L.tk }); if (!j || !j.ok) throw new Error((j && j.error) || ''); }
    catch (e) { if (e.message !== 'absent' && e.message !== 'refuse') { J.toast(errTxt(e.message)); return; } }
    D().league = null; J.save(true); J.render(); J.toast('Profil en ligne supprimé');
  },
  amiLink: async el => { if (await addFriend(el.dataset.id)) J.go('rang'); }
});

/* ---------- lien d'invitation #/ami/CODE ---------- */
const inv8 = { id: '', p: null, err: '' };
function vAmi(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  defs();
  let h = J.head('Invitation', '', { back: true });
  if (!CODE_RE.test(c)) return h + '<div class="card empty"><b>Lien invalide</b>Demande à ton ami son code (8 lettres et chiffres).</div>';
  if (inv8.id !== c) { inv8.id = c; inv8.p = null; inv8.err = '';
    getIds([c]).then(j => { inv8.p = (j && j.ok && j.p[0]) || false; }).catch(() => { inv8.err = 'net'; }).finally(() => { if (J.route[0] === 'ami') J.render(); }); }
  const L = D().league, have = D().friends.some(f => f.id === c);
  if (L && L.id === c) return h + `<div class="card empty"><b>C’est ton code</b>Envoie ce lien à tes amis pour qu’ils t’ajoutent.</div>`;
  if (inv8.err) return h + `<div class="card empty"><b>Pas de connexion</b>Code : ${codeTxt(c)}. Réessaie une fois en ligne.</div>`;
  if (inv8.p === null) return h + `<div class="card empty"><b>Recherche…</b>Code ${codeTxt(c)}</div>`;
  if (!inv8.p) return h + `<div class="card empty"><b>Profil introuvable</b>Le code ${codeTxt(c)} n’existe pas ou plus.</div>`;
  const x = inv8.p, r = x.r || [];
  return h + `<div class="card rk-inv">${badge(r[0], 'b-xl')}<span class="lb">${have ? 'Déjà dans tes amis' : 'Invitation'}</span><b class="big">${esc(x.n)}</b><span class="dim">${TN[tierOf(r[0])]} · code ${codeTxt(c)}</span>
    ${have ? `<button class="btn wide" data-act="nav" data-to="rang">Voir le classement</button>` : `<button class="btn wide" data-act="amiLink" data-id="${c}">Ajouter à mes amis</button>`}</div>
    <p class="src">Sur iPhone, si tu utilises l’app installée sur l’écran d’accueil, ajoute plutôt le code dedans : Suivi › Rangs › + Ami.</p>`;
}

/* ---------- accueil : carte rang ---------- */
J.on('homeMid', () => {
  defs();
  const R = ranks(), t = tierOf(R.sc.g);
  return `<button class="card rk-home tt${t}" data-act="nav" data-to="rang">
    <span class="top">${badge(R.sc.g)}<span class="t"><span class="lb">${t ? 'Ton rang' : 'Rangs'}</span><b>${t ? TN[t] : 'Découvre ton rang'}</b></span>${D().friends.length ? `<span class="pill">${ic('users')}${D().friends.length}</span>` : ''}${ic('right')}</span>
    <span class="mini">${MAST.map(([m, l]) => `<span>${badge(R.sc[m], 'b-sm')}<i>${m === 'p' ? 'Poids du corps' : l}</i></span>`).join('')}</span></button>`;
});

/* ---------- montée de rang ---------- */
function checkUp() {
  const R = ranks(), now = {}; for (const [m] of MAST) now[m] = tierOf(R.sc[m]); now.g = tierOf(R.sc.g);
  const seen = D().rkSeen;
  D().rkSeen = now;
  if (!seen) { J.save(); return; }
  const ups = [['g', 'Rang général'], ...MAST].filter(([m]) => now[m] > (seen[m] || 0)).sort((a, b) => now[b[0]] - now[a[0]]);   /* le plus haut rang d'abord */
  J.save();
  if (!ups.length) return;
  const [m, l] = ups[0], sc = m === 'g' ? R.sc.g : R.sc[m], b = m === 'g' ? null : R.best[m];
  setTimeout(() => {
    if (document.querySelector('#sheets .sheet')) { J.toast(`Nouveau rang ${l} : ${TN[now[m]]} !`); return; }
    J.openSheet(`<div class="rk-up">${badge(sc, 'b-xl')}<span class="lb">Nouveau rang · ${l}</span><b class="big">${TN[now[m]]}</b>${b ? `<p>${esc(b.name)} · ${esc(b.txt)}</p>` : ''}
      ${ups.length > 1 ? `<p class="dim">Et aussi : ${ups.slice(1).map(([k, n]) => `${n} ${TN[now[k]]}`).join(', ')}</p>` : ''}
      <div class="btns2"><button class="ghost" data-act="sheetClose">Fermer</button><button class="btn plain" data-act="rkGo">Voir mes rangs</button></div></div>`);
  }, 700);
  schedulePush(1000);
}
J.A.rkGo = () => { J.closeSheet(); J.go('rang'); };
J.on('sessionSaved', () => { checkUp(); schedulePush(1500); });
J.on('movesChanged', () => { checkUp(); schedulePush(2500); });
J.on('start', () => {
  if (!D().rkSeen) { const R = ranks(), now = {}; for (const [m] of MAST) now[m] = tierOf(R.sc[m]); now.g = tierOf(R.sc.g); D().rkSeen = now; }
  setTimeout(() => schedulePush(0), 4000);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedulePush(2000); });
window.addEventListener('online', () => schedulePush(1000));

/* ---------- réglages ---------- */
J.on('settings', () => {
  const L = D().league;
  if (!L) return '';
  return `<div class="sec"><span class="lb ink">Classement entre amis</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="nav" data-to="rang"><div class="t"><b>Code ami ${codeTxt(L.id)}</b><span>${esc(L.n)} · ${plural(D().friends.length, 'ami')}</span></div>${ic('right')}</button>
  <button class="srow2" data-act="amiLeave" style="color:var(--red)"><div class="t"><b>Supprimer mon profil en ligne</b><span>Tu disparais du classement de tes amis</span></div></button></div>`;
});

J.VIEWS.rang = vRang;
J.VIEWS.ami = vAmi;
J.ranks = { ranks, badge, TN, tierOf, scArr, hlArr, push: schedulePush, refresh, pw, inv, LIFTS, BWX, HOLDS };
})();
