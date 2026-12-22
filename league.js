/* J2shape — rangs de maîtrise + classement entre amis.
   Rangs : Silver → Gold → Diamant → Émeraude → Monstre → Triple Monstre → French Monster (score 1 à 7 ; 0 = pas classé).
   Barèmes « salle de sport » : 100 kg au développé couché ≈ Monstre pour 75 kg de poids de corps, muscle-up assisté = Diamant.
   - Force : 1RM estimé (séries de 12 reps max) sur les mouvements à la barre, seuils ajustés au poids de corps (racine, bornée) et au sexe.
   - Poids du corps : répétitions max, lest (1RM ajouté / poids de corps), figures tenues (front lever, planche…).
   - Cardio : 5 km estimé (Riegel), vitesse vélo, allure natation / rameur, minutes de cardio par semaine, pas par jour.
   - Régularité : jours actifs par semaine (séances + sport ≥ 20 min) sur 8 semaines.
   Chaque exercice a son rang (standards.js) ; Force et Poids du corps = moyenne des 3 meilleurs exercices,
   Cardio = meilleure perf, Général = moyenne des 3 meilleures maîtrises.
   Classement : web app Apps Script « J2shape classement (amis) » (Desktop\J2gym-classement) ; seuls le pseudo,
   les 5 scores, 4 records courts et le rang + record de chaque exercice sont publiés, lisibles par qui a le code ami.
   Ligues : groupes d'amis (50 max) avec un classement commun, rejoints par code ou lien #/ligue/<CODE> (db.leagues).
   Programmes partagés dans une ligue : l.sh = [{ sh, k, ti, e, by, n, t }] (liste et actions dans share.js, accroche lgPosts). */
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
/* chaque exercice : standards.js (J2_STD) ; exercices perso : barème estimé (J2_STD_FALLBACK) */
const STDS = window.J2_STD || {};
const stdOf = e => (e ? STDS[e.id] || (e.custom && window.J2_STD_FALLBACK ? window.J2_STD_FALLBACK(e) : null) : null);
const r05 = v => (v >= 40 ? Math.round(v / 2.5) * 2.5 : Math.round(v * 2) / 2);
function ptsOf(S) {
  if (S.k === 'w') { const k = (fem() ? S.f || 0.55 : 1) * bwMul(); return [[0, 1], ...S.t.map((v, i) => [r05(v * k), i + 2])]; }
  if (S.k === 'r') { const f = fem() ? S.f || 1 : 1; return S.pts.map(([v, s]) => [v * f, s]); }
  return S.pts;
}
const SHORT = { bench: 'DC', 'db-bench': 'DC haltères', incline: 'DC incliné', 'db-incline': 'Incliné haltères', decline: 'DC décliné', 'smith-bench': 'DC guidé', deadlift: 'SDT', ohp: 'Militaire', 'db-ohp': 'Dév. épaules haltères', cgbp: 'DC serré', rdl: 'SDT roumain', 'db-rdl': 'Roumain haltères', 'leg-press': 'Presse', 'lat-pull': 'Tirage vertical', 'lat-pull-close': 'Tirage serré', 'cable-row': 'Tirage horizontal', 'shoulder-press': 'Dév. épaules machine' };
const shortN = e => SHORT[e.id] || e.name;
const secTxt = d => (d < 60 ? `${fk(d)} s` : J.clock(d) + ' min');
/* cardio (homme ; femme ÷ f) */
const RUN = [[0.01, 1], [8.57, 2], [10, 3], [11.32, 4], [13.04, 5], [15, 6], [17.14, 7]];      /* km/h sur 5 km : 35:00, 30:00, 26:30, 23:00, 20:00, 17:30 */
const BIKE = [[0.01, 1], [18, 2], [22, 3], [25, 4], [28, 5], [31, 6], [35, 7]];                /* km/h, sorties de 15 km et plus */
const SWIM = [[0.01, 1], [33.3, 2], [40, 3], [46.2, 4], [54.5, 5], [63.2, 6], [75, 7]];         /* m/min : 3:00, 2:30, 2:10, 1:50, 1:35, 1:20 /100 m */
const ROW = [[0.01, 1], [3.125, 2], [3.571, 3], [3.846, 4], [4.167, 5], [4.545, 6], [5, 7]];    /* m/s : 2:40, 2:20, 2:10, 2:00, 1:50, 1:40 /500 m */
const VOL = [[1, 1], [45, 2], [90, 3], [150, 4], [225, 5], [300, 6]];                         /* minutes de cardio par semaine (4 sem.) */
const STEPS = [[1000, 1], [5000, 2], [7500, 3], [10000, 4], [14000, 4.5]];                    /* pas par jour (14 j) */
const REG = [[0.01, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]];                      /* jours actifs par semaine */
const CARDIO_K = new Set(['course', 'velo', 'velo-app', 'natation', 'rameur', 'elliptique', 'foot', 'basket', 'raquette', 'combat', 'hiit', 'corde', 'danse', 'ski', 'rando', 'salle']);   /* salle : cardio noté dans une séance (vélo, escalier…) */
const fDiv = (pts, f) => pts.map(([v, s]) => [v / f, s]);

/* ---------- calcul ---------- */
/* meilleure perf de chaque exercice : séances + records notés à la main (db.maxes) */
function exPass() {
  const A = {}, kg = bw() || bwRef();
  const feed = (id, st, t, man) => {
    const e = D().exercises.find(x => x.id === id), S = stdOf(e); if (!S) return;
    const b = A[id] || (A[id] = { e, S, e1: 0, w: 0, r: 0, rt: 0, x: 0, xw: 0, xr: 0, xt: 0, d: 0, t: 0, man: false });
    if (S.k === 'w') {
      if (!(st.w > 0) || !(st.r >= 1) || st.w > 600 || st.r > 100) return;
      const v = st.r === 1 ? st.w : st.w * (1 + Math.min(st.r, 12) / 30);
      if (v > b.e1) Object.assign(b, { e1: v, w: st.w, r: st.r, t, man });
    } else if (S.k === 'r') {
      if (!(st.r >= 1) || st.r > 500) return;
      if (st.r > b.r) Object.assign(b, { r: st.r, rt: t, man });
      const add = st.w > 0 && st.w <= 200 ? st.w : 0;
      if (add && S.lest && st.r <= 12) { const x = ((kg + add) * (st.r === 1 ? 1 : 1 + st.r / 30) - kg) / kg; if (x > b.x) Object.assign(b, { x, xw: add, xr: st.r, xt: t }); }
    } else if (st.d > 0 && st.d <= 10800 && st.d > b.d) Object.assign(b, { d: st.d, t, man });
  };
  for (const s of D().sessions) for (const it of s.items || []) for (const st of it.sets || []) if (st.t !== 'w') feed(it.ex, st, s.start, false);
  for (const m of D().maxes || []) feed(m.ex, m, m.t, true);
  const out = [];
  for (const [id, b] of Object.entries(A)) {
    const { e, S } = b, pts = ptsOf(S), base = { id, e, name: e.name, muscle: e.muscle, kind: S.k, pts, cap: S.cap || '', est: !!S.est, note: S.note || '', man: b.man };
    if (S.k === 'w' && b.e1) {
      const e1 = Math.round(b.e1);
      out.push({ ...base, sc: pw(pts, b.e1), val: b.e1, vtxt: `1RM ≈ ${fk(e1)} kg`, sub: (b.r > 1 ? `${fk(b.w)} kg × ${b.r}` : 'charge max') + (S.note ? ' · ' + S.note : ''), hl: `${shortN(e)} ≈ ${fk(e1)} kg`, code: String(e1), fmt: v => `${fk(r05(v))} kg`, t: b.t });
    } else if (S.k === 'r' && b.r) {
      let it = { ...base, sc: pw(pts, b.r), val: b.r, vtxt: `${b.r} rep${b.r > 1 ? 's' : ''}`, sub: 'max d’affilée', hl: `${shortN(e)} : ${b.r} reps`, fmt: v => `${Math.max(1, Math.ceil(v))} reps`, t: b.rt };
      it.code = String(b.r) + (b.x > 0 ? `+${fk(b.xw).replace(',', '.')}x${b.xr}` : '');
      if (S.lest && b.x > 0) { const s2 = pw(S.lest, b.x); if (s2 > it.sc) { const kgx = bw() || bwRef();
        it = { ...it, sc: s2, pts: S.lest, vtxt: `+${fk(b.xw)} kg × ${b.xr}`, sub: `lesté · 1RM ≈ +${fk(Math.round(b.x * kgx))} kg`, hl: `${shortN(e)} +${fk(b.xw)} kg × ${b.xr}`, fmt: v => `1RM lesté +${fk(Math.round(v * kgx))} kg`, cap: '', t: b.xt }; } }
      out.push(it);
    } else if (S.k === 'd' && b.d) {
      out.push({ ...base, sc: pw(pts, b.d), val: b.d, vtxt: `${secTxt(b.d)} tenues`, sub: '', hl: `${shortN(e)} ${secTxt(b.d)}`, code: String(Math.round(b.d)), fmt: v => secTxt(Math.ceil(v)), t: b.t });
    }
  }
  return out.filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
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
    out.push({ id: 'run', name: 'Course à pied', sc, pts, vtxt: `${fk(r1(a.km))} km en ${mmss(a.min)}`, sub: a.km === 5 ? '' : `5 km estimé : ${mmss(5 / val * 60)}`, hl: `5 km en ${mmss(5 / val * 60)}`, fmt: v => `5 km en ${mmss(5 / v * 60)}` }); }
  if (best.velo) { const { sc, val, a } = best.velo, pts = f ? fDiv(BIKE, 1.1) : BIKE;
    out.push({ id: 'bike', name: 'Vélo', sc, pts, vtxt: `${fk(r1(a.km))} km à ${fk(r1(val))} km/h`, hl: `Vélo ${fk(r1(val))} km/h`, fmt: v => `${fk(r1(v))} km/h sur 15 km ou plus` }); }
  if (best.natation) { const { sc, val, a } = best.natation, pts = f ? fDiv(SWIM, 1.08) : SWIM;
    out.push({ id: 'swim', name: 'Natation', sc, pts, vtxt: `${fk(Math.round(a.km * 1000))} m en ${mmss(a.min)}`, hl: `Nage ${mmss(100 / val)} /100 m`, fmt: v => `${mmss(100 / v)} /100 m` }); }
  if (best.rameur) { const { sc, val, a } = best.rameur, pts = f ? fDiv(ROW, 1.12) : ROW;
    out.push({ id: 'row', name: 'Rameur', sc, pts, vtxt: `${fk(Math.round(a.km * 1000))} m en ${mmss(a.min)}`, hl: `Rameur ${mmss(500 / val / 60)} /500 m`, fmt: v => `${mmss(500 / v / 60)} /500 m` }); }
  /* volume : minutes de cardio sur 28 jours */
  const from = now - 28 * 864e5, first = acts.reduce((m, a) => Math.min(m, J.nutr.fromKey(a.day)), now);
  const weeks = Math.max(1, Math.min(4, (now - Math.max(from, first)) / (7 * 864e5)));
  const mins = acts.filter(a => CARDIO_K.has(a.k) && J.nutr.fromKey(a.day) >= from - 864e5).reduce((n, a) => n + (a.min || 0), 0) / weeks;
  if (mins >= 1) out.push({ id: 'vol', name: 'Cardio par semaine', sc: pw(VOL, mins), pts: VOL, vtxt: `${fk(Math.round(mins))} min / semaine`, sub: 'moyenne sur 4 semaines', hl: `${fk(Math.round(mins))} min cardio / sem`, fmt: v => `${fk(Math.ceil(v / 5) * 5)} min / semaine`, cap: 'Le volume s’arrête à Triple Monstre : le dernier rang se gagne à la performance.' });
  const sd = M.stepDays(14);
  if (sd.length) { const avg = sd.reduce((a, b) => a + b, 0) / sd.length;
    out.push({ id: 'steps', name: 'Pas par jour', sc: pw(STEPS, avg), pts: STEPS, vtxt: `${fk(Math.round(avg / 100) * 100)} pas / jour`, sub: `moyenne de ${plural(sd.length, 'jour')} noté${sd.length > 1 ? 's' : ''}`, hl: `${fk(Math.round(avg / 100) * 100)} pas / jour`, fmt: v => `${fk(Math.ceil(v / 500) * 500)} pas / jour`, cap: 'Les pas s’arrêtent à Émeraude : ajoute du sport.' }); }
  return out.filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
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
  return { id: 'reg', name: 'Jours actifs', sc: pw(REG, pw7), pts: REG, vtxt: `${fk(r1(pw7))} jours / semaine`, sub: `${plural(days.size, 'jour')} actif${days.size > 1 ? 's' : ''} sur ${weeks >= 7.9 ? '8 semaines' : plural(Math.round(weeks * 7), 'jour')}`, hl: `${fk(r1(pw7))} j / sem`, fmt: v => `${fk(r1(v))} jours / semaine` };
}
const top3 = L => { const a = L.slice(0, 3); return a.length ? a.reduce((n, x) => n + x.sc, 0) / a.length : 0; };
let memo = null, mvRev = 0;
function ranks() {
  const Ss = D().sessions, Mx = D().maxes || [];
  const sig = [Ss.length, Ss.length ? Ss[Ss.length - 1].end : 0, Mx.length, Mx.length ? Mx[Mx.length - 1].t + ':' + Mx[Mx.length - 1].w + ':' + Mx[Mx.length - 1].r : 0, mvRev, Object.keys(D().moves).length, D().exercises.length, bw(), fem(), J.nutr.dkey(Date.now())].join('|');
  if (memo && memo.sig === sig && memo.db === D()) return memo.R;
  const ex = exPass(), reg = regItem();
  const I = { f: ex.filter(x => x.kind === 'w'), p: ex.filter(x => x.kind !== 'w'), c: cardioItems(), r: reg ? [reg] : [] };
  const sc = { f: top3(I.f), p: top3(I.p), c: I.c[0] ? I.c[0].sc : 0, r: reg ? reg.sc : 0 }, best = {};
  for (const [m] of MAST) best[m] = I[m][0] || null;
  const top = [sc.f, sc.p, sc.c, sc.r].sort((a, b) => b - a);
  sc.g = (top[0] + top[1] + top[2]) / 3;
  const mus = {};
  for (const it of ex) if (it.muscle && (!mus[it.muscle] || it.sc > mus[it.muscle].sc)) mus[it.muscle] = it;
  const R = { sc, best, I, ex, mus, by: Object.fromEntries(ex.map(x => [x.id, x])) };
  memo = { sig, db: D(), R };
  return R;
}
const scArr = R => ['g', 'f', 'p', 'c', 'r'].map(k => Math.round(R.sc[k] * 100) / 100);
const hlArr = R => MAST.map(([m]) => (R.best[m] ? R.best[m].hl : '').slice(0, 32));
/* rang + record de chaque exercice de la liste, publié pour comparer avec les amis : « bench:52:105;pullup:40:12+15x6 » */
function xEnc(R) {
  let out = '';
  for (const it of R.ex) { if (!STDS[it.id] || !it.code) continue; const p = `${it.id}:${Math.round(it.sc * 10)}:${it.code}`; if (out.length + p.length + 1 > 690) break; out += (out ? ';' : '') + p; }
  return out;
}
function xDec(s) {
  const o = {};
  for (const part of String(s || '').split(';')) { const [id, sc, v] = part.split(':'); if (id && STDS[id] && sc) o[id] = { sc: Math.min(7.99, (+sc || 0) / 10), v: v || '' }; }
  return o;
}
function xTxt(id, v) {
  const S = STDS[id]; if (!S || !v) return '';
  if (S.k === 'w') return `1RM ≈ ${fk(+v)} kg`;
  if (S.k === 'd') return secTxt(+v);
  const [r, l] = v.split('+'), [lw, lr] = (l || '').split('x');
  return l && +lw ? `${r} reps · +${fk(+lw)} kg × ${lr}` : `${r} rep${+r > 1 ? 's' : ''}`;
}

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
    ${t ? `${mBar(sc)}<small>${t < 7 ? `${pctOf(sc)} % vers ${TN[t + 1]}` : 'Le sommet. Respect.'} · moyenne de tes 3 meilleures maîtrises</small>` : '<small>Fais une séance, note ton max ou un sport pour être classé.</small>'}</div></div>`;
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
  h += J.hook('tip', 'rang');
  h += hero(R);
  h += `<div class="rk-grid">${MAST.map(([m, l]) => mCard(m, l, R)).join('')}</div>`;
  h += `<button class="mxcta" data-act="mxNew">${ic('trophy')}<span><b>Noter un max</b><small>Tu connais ton record ? Il compte tout de suite pour ton rang</small></span>${ic('right')}</button>`;
  h += `<button class="rk-how" data-act="rkHow">${ic('trophy')}<span>Comment marchent les rangs ?</span>${ic('right')}</button>`;
  h += friendsBlock(R);
  h += musBlock(R) + exBlock(R);
  J.after(() => { refresh(false); schedulePush(800); });
  return h;
}
function musBlock(R) {
  if (!R.ex.length) return '';
  return `<div class="sec"><span class="lb ink">Par muscle</span></div><div class="rk-mus">${Object.entries(J.M).filter(([k]) => k !== 'cardio').map(([k, l]) => { const it = R.mus[k], sc = it ? it.sc : 0;
    return `<button class="tt${tierOf(sc)}" data-act="rkMus" data-m="${k}">${badge(sc, 'b-md')}<b>${l}</b><span>${TN[tierOf(sc)]}</span></button>`; }).join('')}</div>`;
}
let exAll = false;
function exRow(it) {
  return `<button class="rk-x" data-act="nav" data-to="e/${it.id}">${badge(it.sc)}<span class="t"><b>${esc(it.name)}</b><span>${esc(it.vtxt)}${it.man ? ' · noté' : ''}</span></span><span class="tn">${TN[tierOf(it.sc)]}</span></button>`;
}
function exBlock(R) {
  if (!R.ex.length) return '';
  const L = exAll ? R.ex : R.ex.slice(0, 6);
  return `<div class="sec"><span class="lb ink">Tes exercices</span><span class="dim" style="font-size:12.5px">${plural(R.ex.length, 'exercice')} classé${R.ex.length > 1 ? 's' : ''}</span></div>
  <div class="card rk-xl">${L.map(exRow).join('')}${R.ex.length > 6 ? `<button class="rk-more" data-act="rkAll">${exAll ? 'Moins' : `Voir les ${R.ex.length}`}</button>` : ''}</div>`;
}
function friendsBlock(R) {
  const L = D().league, F = D().friends, age = ageNow();
  let h = `<div class="sec"><span class="lb ink">Classement entre amis</span>${age != null && age < 15 ? '' : `<button class="lk" data-act="amiAdd">+ Ami</button>`}</div>`;
  if (age != null && age < 15) return h + `<div class="card empty"><b>À partir de 15 ans</b>Le classement en ligne est réservé aux 15 ans et plus. Tes rangs restent visibles ici.</div>`;
  if (!L) h += `<div class="card ami-join"><b class="h2">Défie tes potes</b><p>Crée ta ligue ou rejoins celle de tes potes : vous avez votre classement à vous, exercice par exercice. Il te faut juste un pseudo.</p>
    <button class="btn wide" data-act="lgNew">Créer ma ligue</button><button class="ghost wide" data-act="lgJoinCode" style="margin-top:8px">Rejoindre une ligue</button>
    <p class="ami-alt">ou <button class="lk" data-act="amiJoin">crée juste ton code ami</button></p></div>`;
  else if (L.lost) h += `<div class="card ami-join"><b class="h2">Profil en ligne introuvable</b><p>Ton code ${codeTxt(L.id)} n’existe plus (inactif trop longtemps ou supprimé). Crée un nouveau code et renvoie-le à tes amis.</p><button class="btn wide" data-act="amiJoin">Nouveau code ami</button></div>`;
  else h += `<div class="card ami-code"><div class="t"><span class="lb">Ton code ami</span><b class="big">${codeTxt(L.id)}</b><span class="pn">${esc(L.n)} · <button class="lk" data-act="amiName">changer de pseudo</button></span></div>
    <div class="b"><button class="icb f" data-act="amiShare" aria-label="Partager mon code">${ic('share')}</button><button class="icb f" data-act="amiCopy" aria-label="Copier mon code">${ic('copy')}</button></div></div>`;
  if (!F.length) return h + (L && !L.lost ? `<button class="card empty ami-e" data-act="amiAdd"><b>Aucun ami</b>Ajoute le code d’un pote, ou envoie-lui le tien.</button>` + lgBlock(R) : '');
  h += catChips() + `<div class="card ami-l" id="amil">${boardRows(R)}</div>`;
  h += `<p class="src ami-st" id="amist">${stTxt()}</p>`;
  return h + lgBlock(R);
}
function catChips() {
  const xc = cat.startsWith('x:') ? D().exercises.find(e => e.id === cat.slice(2)) : null;
  J.after(() => { const c = document.querySelector('.ami-cats .chip.on'); if (c && c.parentNode.scrollTo) c.parentNode.scrollTo({ left: c.offsetLeft - 16 }); });
  return `<div class="chips ami-cats">${CATS.map(([k, l]) => `<button class="chip ${k === cat ? 'on' : ''}" data-act="amiCat" data-k="${k}">${l}</button>`).join('')}<button class="chip ami-xc ${xc ? 'on' : ''}" data-act="amiExPick">${xc ? esc(xc.name) : 'Par exercice'} ▾</button></div>`
    + (xc ? `<div class="ami-xh"><span class="lb ink">${esc(xc.name)}</span><button class="lk" data-act="amiExPick">Changer d’exercice</button></div>` : '');
}
/* qui est dans le classement : les amis, ou les membres d'une ligue (sans moi : mes rangs sont pris en direct) */
function people(lg) {
  if (!lg) return { list: D().friends.filter(f => !f.gone), gone: D().friends.filter(f => f.gone), act: 'amiOpen', lg: '', noun: 'ami' };
  const me = myId();
  return { list: (lg.p || []).filter(p => p.id !== me), gone: [], act: 'lgMem', lg: lg.lg, noun: 'membre' };
}
function boardRows(R, lg) {
  if (cat.startsWith('x:')) return exBoard(R, cat.slice(2), 0, lg);
  const L = D().league, ci = Math.max(0, CATS.findIndex(c => c[0] === cat)), P = people(lg);
  const me = { id: '', n: L && !L.lost ? L.n : 'Toi', r: scArr(R), h: hlArr(R), me: true };
  const rows = [me, ...P.list].sort((a, b) => ((b.r || [])[ci] || 0) - ((a.r || [])[ci] || 0));
  const gone = P.gone;
  const sub = x => { if (ci === 0) { const r = x.r || [], bi = [1, 2, 3, 4].reduce((a, i) => (r[i] || 0) > (r[a] || 0) ? i : a, 1); return r[bi] ? `${CATS[bi][1]} ${TN[tierOf(r[bi])]}` : ''; } return (x.h || [])[ci - 1] || ''; };
  return rows.map((x, i) => { const sc = (x.r || [])[ci] || 0, t = tierOf(sc);
    return `<button class="ami-r ${x.me ? 'me' : ''}" data-act="${x.me ? 'amiMe' : P.act}" data-id="${x.id}" data-lg="${P.lg}"><span class="pos">${i + 1}</span>${badge(sc)}<span class="t"><b>${esc(x.n)}${x.me ? '<i>toi</i>' : ''}</b><span>${TN[t]}${sub(x) ? ' · ' + esc(sub(x)) : ''}</span></span><span class="pc">${t ? (t >= 7 ? 'MAX' : pctOf(sc) + ' %') : ''}</span></button>`; }).join('')
    + gone.map(x => `<button class="ami-r gone" data-act="amiOpen" data-id="${x.id}"><span class="pos">–</span>${badge(0)}<span class="t"><b>${esc(x.n)}</b><span>Profil supprimé</span></span><span class="pc"></span></button>`).join('');
}
/* classement sur un exercice : rang + record de chacun */
function exBoard(R, id, lim, lg) {
  const L = D().league, mine = R.by[id], P = people(lg);
  const rows = [];
  if (mine) rows.push({ me: true, id: '', n: L && !L.lost ? L.n : 'Toi', sc: mine.sc, v: mine.vtxt });
  for (const f of P.list) { const x = xDec(f.x)[id]; if (x) rows.push({ id: f.id, n: f.n, sc: x.sc, v: xTxt(id, x.v) }); }
  rows.sort((a, b) => b.sc - a.sc);
  const missing = P.list.filter(f => !xDec(f.x)[id]).length;
  if (!rows.length) return `<p class="ami-none">Personne n’a encore de record sur cet exercice.</p>`;
  return rows.slice(0, lim || 99).map((x, i) => { const t = tierOf(x.sc);
    return `<button class="ami-r ${x.me ? 'me' : ''}" data-act="${x.me ? 'nav' : P.act}" data-to="e/${id}" data-id="${x.id}" data-lg="${P.lg}"><span class="pos">${i + 1}</span>${badge(x.sc)}<span class="t"><b>${esc(x.n)}${x.me ? '<i>toi</i>' : ''}</b><span>${TN[t]} · ${esc(x.v)}</span></span><span class="pc">${t ? (t >= 7 ? 'MAX' : pctOf(x.sc) + ' %') : ''}</span></button>`; }).join('')
    + (!lim && (missing || !mine) ? `<p class="ami-none">${!mine ? 'Tu n’as pas encore de record ici. ' : ''}${missing ? `${plural(missing, P.noun)} sans record sur cet exercice.` : ''}</p>` : '');
}
/* ---------- ligues ---------- */
const LG_MAX = 10;
const myId = () => { const L = D().league; return L && !L.lost ? L.id : ''; };
const lgBy = c => D().leagues.find(l => l.lg === c);
const normCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function lgStore(x) {
  let l = lgBy(x.lg);
  if (!l) { l = { lg: x.lg, at: Date.now(), p: [] }; D().leagues.push(l); }
  Object.assign(l, { n: x.n, o: x.o, m: Array.isArray(x.m) ? x.m : [], gone: false, out: false });
  if (Array.isArray(x.p)) l.p = x.p.map(q => ({ id: q.id, n: q.n, r: q.r, h: q.h, x: q.x || '', t: q.t }));
  if (Array.isArray(x.sh)) l.sh = x.sh.filter(q => q && CODE_RE.test(q.sh)).map(q => ({ sh: q.sh, k: q.k, ti: q.ti, e: q.e || '', by: q.by, n: q.n, t: q.t }));
  const me = myId(); if (me && !l.m.includes(me)) l.out = true;
  return l;
}
/* ma place au général dans la ligue */
function lgPos(l, R) {
  const me = scArr(R)[0], P = people(l).list;
  return 1 + P.filter(p => ((p.r || [])[0] || 0) > me).length;
}
const ordinal = n => n === 1 ? '1er' : n + 'e';
function lgIcon(l) {
  const w = Array.from(String(l.n || '?').trim()).filter(ch => /\p{L}|\p{N}/u.test(ch));
  return `<span class="lg-ic" aria-hidden="true">${esc((w[0] || '?').toUpperCase())}</span>`;
}
function lgBlock(R) {
  const L = D().league; if (!L || L.lost) return '';
  const LG = D().leagues;
  let h = `<div class="sec"><span class="lb ink">Tes ligues</span>${LG.length < LG_MAX ? '<button class="lk" data-act="lgJoinCode">Rejoindre</button>' : ''}</div>`;
  h += LG.map(l => { const n = l.m.length, pos = lgPos(l, R);
    return `<button class="card lg-c" data-act="nav" data-to="ligue/${l.lg}">${lgIcon(l)}<span class="t"><b>${esc(l.n)}</b><span>${l.gone ? 'Ligue supprimée' : l.out ? 'Tu n’en fais plus partie' : `${plural(n, 'membre')} · ${ordinal(pos)} au général`}</span></span>${ic('right')}</button>`; }).join('');
  if (LG.length < LG_MAX) h += `<button class="card lg-new" data-act="lgNew"><span class="lg-ic plus">${ic('plus')}</span><span class="t"><b>Créer une ligue</b><span>Un classement rien qu’à vous (ta salle, ton équipe, ta classe…). Tous tes amis d’un coup, puis invite les autres avec un lien.</span></span></button>`;
  return h;
}
const lgv = { c: '', p: null, err: '' };
function vLigue(code) {
  const c = normCode(code);
  defs();
  const l = CODE_RE.test(c) ? lgBy(c) : null;
  let h = J.head(l && !l.gone ? esc(l.n) : 'Ligue', '', { back: true });
  if (!CODE_RE.test(c)) return h + '<div class="card empty"><b>Lien invalide</b>Le code d’une ligue fait 8 lettres et chiffres.</div>';
  const age = ageNow();
  if (age != null && age < 15) return h + '<div class="card empty"><b>À partir de 15 ans</b>Les ligues en ligne sont réservées aux 15 ans et plus.</div>';
  if (l && !l.gone && !l.out) return h + lgMain(l);
  if (lgv.c !== c) { lgv.c = c; lgv.p = null; lgv.err = '';
    call(API + '?a=lget&lg=' + c).then(j => { lgv.p = (j && j.ok && j.l[0]) || false; }).catch(() => { lgv.err = 'net'; }).finally(() => { if (J.route[0] === 'ligue') J.render(); }); }
  const forget = l ? `<button class="ghost wide" data-act="lgForget" data-lg="${c}" style="margin-top:12px">Retirer de mes ligues</button>` : '';
  if (lgv.err) return h + `<div class="card empty"><b>Pas de connexion</b>Ligue ${codeTxt(c)}. Réessaie une fois en ligne.</div>${forget}`;
  if (lgv.p === null) return h + `<div class="card empty"><b>Recherche…</b>Ligue ${codeTxt(c)}</div>`;
  if (!lgv.p) return h + `<div class="card empty"><b>Ligue introuvable</b>${l ? 'Cette ligue a été supprimée.' : `Le code ${codeTxt(c)} ne correspond à aucune ligue.`}</div>${forget}`;
  const x = lgv.p, top = (x.p || []).slice().sort((a, b) => ((b.r || [])[0] || 0) - ((a.r || [])[0] || 0));
  return h + `<div class="card rk-inv lg-inv">${lgIcon(x)}<span class="lb">${l && l.out ? 'Tu as été retiré de cette ligue' : 'Invitation'}</span><b class="big">${esc(x.n)}</b><span class="dim">${plural(x.m.length, 'membre')} · code ${codeTxt(c)}</span>
    <div class="lg-top">${top.slice(0, 6).map(q => `<span>${badge((q.r || [])[0] || 0, 'b-sm')}<i>${esc(q.n)}</i></span>`).join('')}${top.length > 6 ? `<span class="more">+${top.length - 6}</span>` : ''}</div>
    <button class="btn wide" data-act="lgJoin" data-lg="${c}">Rejoindre la ligue</button></div>
    <p class="src">Tes amis de la ligue verront ton pseudo et tes rangs (comme avec ton code ami). Sur iPhone avec l’app installée, tape plutôt le code dedans : Progrès › Rangs › Tes ligues › Rejoindre.</p>${forget}`;
}
function lgMain(l) {
  const R = ranks(), me = myId(), owner = l.o === me, add = D().friends.filter(f => !f.gone && !l.m.includes(f.id)).length;
  let h = `<div class="card lg-hd">${lgIcon(l)}<div class="t"><span class="lb">Ligue · ${plural(l.m.length, 'membre')}</span><b>${ordinal(lgPos(l, R))} au général</b><span class="dim"><span class="nw">Code ${codeTxt(l.lg)}</span>${owner ? ' · <span class="nw">tu es l’admin</span>' : ''}</span></div>
    <div class="b"><button class="icb f" data-act="lgShare" data-lg="${l.lg}" aria-label="Inviter dans la ligue">${ic('share')}</button><button class="icb f" data-act="lgMenu" data-lg="${l.lg}" aria-label="Options de la ligue">${ic('dots')}</button></div></div>`;
  if (add) h += `<button class="pl-link lg-add" data-act="lgAddF" data-lg="${l.lg}">${ic('users')}<span>Ajouter ${add > 1 ? `tes ${add} amis` : 'ton ami'} pas encore dans la ligue</span>${ic('right')}</button>`;
  h += catChips() + `<div class="card ami-l" id="lgl">${boardRows(R, l)}</div>`;
  if (l.m.length < 2) h += `<p class="ami-none">Tu es seul pour l’instant : invite tes potes avec le bouton partager ou le code ${codeTxt(l.lg)}.</p>`;
  h += `<p class="src ami-st">${stTxt()}</p>`;
  h += `<div id="lgps">${J.hook('lgPosts', l)}</div>`;
  J.after(() => refresh(false));
  return h;
}
function checkList(L, id) {
  return `<div class="card lg-fl" id="${id}">${L.length > 1 ? `<label class="lg-f all"><input type="checkbox" checked data-in="lgAll"><span><b>Tous tes amis</b><small>${plural(L.length, 'ami')}</small></span></label>` : ''}
    ${L.map(f => `<label class="lg-f"><input type="checkbox" checked value="${f.id}">${badge((f.r || [])[0] || 0, 'b-sm')}<span><b>${esc(f.n)}</b><small>${TN[tierOf((f.r || [])[0] || 0)]}</small></span></label>`).join('')}</div>`;
}
const checked = id => [...document.querySelectorAll(`#${id} input[value]:checked`)].map(i => i.value);
function lgNewSheet() {
  const F = D().friends.filter(f => !f.gone), np = needPseudo(), L = D().league;
  J.openSheet(`<div class="sh"><b class="h2">Créer ma ligue</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${np ? pseudoField() : `<p class="tx lg-me">Tu apparais comme <b>${esc(L.n)}</b></p>`}
    <label class="field-l" for="lgn" ${np ? 'style="margin-top:14px"' : ''}>Nom de la ligue <small>(2 à 30 caractères)</small></label>
    <input class="inp" id="lgn" type="text" maxlength="30" placeholder="ex. Basic-Fit Châtelet" autocomplete="off" enterkeyhint="done">
    ${F.length ? `<p class="lb grp">Membres</p>${checkList(F, 'lgfl')}` : '<p class="tx" style="margin-top:12px">Ensuite, invite tes potes avec le lien ou le code de la ligue.</p>'}
    ${np ? `<p class="src">${PRIV}</p>` : ''}
    <button class="btn wide" data-act="lgCreate" id="lgc" style="margin-top:16px">Créer la ligue</button>`, 'top');
  const i = $(np ? '#amin' : '#lgn'); if (i) i.focus();
}
function lgJoinSheet(c) {
  const nm = lgv.c === c && lgv.p ? lgv.p.n : '';
  J.openSheet(`<div class="sh"><b class="h2">Rejoindre ${nm ? `« ${esc(nm)} »` : 'la ligue'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${pseudoField()}
    <p class="tx" style="margin-top:12px">Les membres de la ligue verront ton pseudo et tes rangs. ${PRIV}</p>
    <button class="btn wide" data-act="lgJoinGo" data-lg="${c}" id="lgjg">Rejoindre</button>`, 'top');
  const i = $('#amin'); if (i) i.focus();
}
function lgAddSheet(l) {
  const F = D().friends.filter(f => !f.gone && !l.m.includes(f.id));
  J.openSheet(`<div class="sh"><b class="h2">Ajouter des amis</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(l.n)}</p>
    ${F.length ? checkList(F, 'lgal') + `<button class="btn wide" data-act="lgAddOk" data-lg="${l.lg}" id="lgao" style="margin-top:16px">Ajouter à la ligue</button>` : '<p class="tx">Tous tes amis sont déjà dans la ligue.</p>'}
    <button class="ghost wide" data-act="lgShare" data-lg="${l.lg}" style="margin-top:10px">${ic('share')}Inviter avec le lien</button>`, 'top');
}
function memSheet(l, q) {
  const me = myId(), fr = D().friends.some(f => f.id === q.id), owner = l.o === me;
  profSheet(q, `${q.id === l.o ? '<p class="src">Admin de la ligue</p>' : ''}
    ${fr ? '<p class="src">Dans tes amis ✓</p>' : `<button class="btn wide" data-act="lgFriend" data-id="${q.id}" style="margin-top:14px">Ajouter à mes amis</button>`}
    ${owner && q.id !== me ? `<button class="ghost red wide" data-act="lgKick" data-lg="${l.lg}" data-id="${q.id}" style="margin-top:10px">Retirer de la ligue</button>` : ''}`);
}
async function lgAct(a, extra, btn, busyTxt) {
  const L = D().league;
  if (!L || L.lost) { J.toast('Crée d’abord ton code ami'); return null; }
  const t0 = btn && btn.textContent;
  if (btn) { if (btn.disabled) return null; btn.disabled = true; if (busyTxt) btn.textContent = busyTxt; }
  try {
    const j = await post({ a, id: L.id, tk: L.tk, ...extra });
    if (!j || !j.ok) throw new Error((j && j.error) || '');
    return j;
  } catch (e) {
    if (e.message === 'absent' || e.message === 'refuse') { L.lost = true; J.save(true); }
    J.toast(errTxt(e.message)); return null;
  } finally { if (btn && btn.isConnected) { btn.disabled = false; if (busyTxt) btn.textContent = t0; } }
}
async function lgLoad(c) {
  try { const j = await call(API + '?a=lget&lg=' + c); if (j && j.ok && j.l[0]) lgStore(j.l[0]); } catch (e) { /* hors ligne */ }
}
function stTxt() {
  if (st.busy) return 'Mise à jour des rangs de tes amis…';
  if (st.err === 'offline') return 'Hors ligne : derniers rangs connus de tes amis.';
  if (st.err) return 'Serveur injoignable : derniers rangs connus. <button class="lk" data-act="amiRefresh">Réessayer</button>';
  if (st.at) return `Mis à jour à ${new Date(st.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}. Tes amis voient tes rangs dès que ton app est en ligne.`;
  return '';
}
function redrawBoard() {
  if (J.route[0] === 'ligue') { if (!document.querySelector('#sheets .sheet')) J.render(); return; }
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
  const F = D().friends, LG = D().leagues.filter(l => !l.gone).slice(0, LG_MAX);
  if ((!F.length && !LG.length) || st.busy) return;
  if (!force && Date.now() - st.at < 60000) return;
  st.busy = true; redrawBoard();
  try {
    const [j, k] = await Promise.all([F.length ? getIds(F.map(f => f.id)) : null, LG.length ? call(API + '?a=lget&lg=' + LG.map(l => l.lg).join(',')) : null]);
    if (j) {
      if (!j.ok) throw new Error(j.error || 'serveur');
      const by = Object.fromEntries(j.p.map(x => [x.id, x]));
      for (const f of D().friends) { const x = by[f.id]; if (x) Object.assign(f, { n: x.n, r: x.r, h: x.h, x: x.x || '', t: x.t, gone: false }); else f.gone = true; }
    }
    if (k) {
      if (!k.ok) throw new Error(k.error || 'serveur');
      const by = Object.fromEntries(k.l.map(x => [x.lg, x]));
      for (const l of LG) { if (by[l.lg]) lgStore(by[l.lg]); else l.gone = true; }
    }
    st.at = Date.now(); st.err = ''; J.save(true);
  } catch (e) { st.err = navigator.onLine === false ? 'offline' : 'err'; }
  finally {
    st.busy = false; redrawBoard();
    const ps = $('#lgps'), l = J.route[0] === 'ligue' && lgBy(normCode(J.route[1]));   /* programmes de la ligue à jour */
    if (ps && l) ps.innerHTML = J.hook('lgPosts', l);
  }
}
let pushT = 0, pushing = false;
function schedulePush(delay = 1500) { clearTimeout(pushT); pushT = setTimeout(push, delay); }
async function push() {
  const L = D().league; if (!L || L.lost || pushing || navigator.onLine === false) return;
  const R = ranks(), body = { n: L.n, r: scArr(R), h: hlArr(R), x: xEnc(R) }, sig = JSON.stringify(body);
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
  const how = { f: 'Moyenne de tes 3 meilleurs exercices avec charge (1RM estimé). Tous les exercices comptent' + (bw() ? `, seuils ajustés à ton poids (${fk(bw())} kg)` : ' : note ton poids dans Corps pour des seuils à ta mesure') + (fem() ? ', barème femmes.' : '.'),
    p: 'Moyenne de tes 3 meilleurs exercices au poids du corps : répétitions d’affilée, lest ou figure tenue.',
    c: 'Ta meilleure performance cardio : course, vélo, natation, rameur (avec la distance), minutes de cardio par semaine ou pas par jour. Le cardio noté dans tes séances (tapis, rameur, vélo…) compte aussi.',
    r: 'Jours où tu t’es entraîné (séance de l’app ou sport de 20 min et plus) par semaine, sur les 8 dernières semaines.' }[m];
  const rows = L.map(it => `<${it.e ? `button data-act="nav" data-to="e/${it.id}"` : 'div'} class="rk-d">${badge(it.sc)}<div class="t"><b>${esc(it.name)}</b><span>${esc(it.vtxt)}${it.sub ? ' · ' + esc(it.sub) : ''}</span><small>${esc(nextTxt(it))}</small></div><span class="tn">${TN[tierOf(it.sc)]}</span></${it.e ? 'button' : 'div'}>`).join('');
  let more = '';
  if (m === 'f' || m === 'p') more = `<button class="mxcta" data-act="mxNew" data-k="${m}">${ic('trophy')}<span><b>Noter un max</b><small>${m === 'f' ? 'Développé couché, squat, soulevé de terre…' : 'Tractions, dips, pompes…'}</small></span>${ic('right')}</button><p class="tx rk-miss">${m === 'f' ? 'Chaque exercice a son barème (développé, tirages, curls, presse, mollets…) : ouvre un exercice dans Suivi › Exercices pour voir le sien.' : 'Comptent : tractions, dips, pompes, muscle-up (assisté = Diamant), HSPU, pistol squat, nordic curl, front lever, planche, équilibre, L-sit, gainage, abdos…'}</p>`;
  if (m === 'c') more = `<p class="tx rk-miss">Note tes sorties avec la distance dans Nutrition › Dépenses.</p><button class="ghost wide" data-act="rkAct">+ Ajouter une activité</button>`;
  const refPts = m === 'f' ? ptsOf(STDS.bench) : m === 'p' ? ptsOf(STDS.pullup) : m === 'c' ? (fem() ? fDiv(RUN, 1.12) : RUN) : REG;
  const refFmt = m === 'f' ? v => `${fk(v)} kg` : m === 'p' ? v => `${Math.max(1, Math.ceil(v))} traction${Math.ceil(v) > 1 ? 's' : ''}` : m === 'c' ? v => `5 km en ${mmss(5 / v * 60)}` : v => `${fk(r1(v))} jour${v >= 2 ? 's' : ''} / sem`;
  const refT = { f: 'Repères au développé couché', p: 'Repères aux tractions', c: 'Repères en course (5 km)', r: 'Repères de régularité' }[m];
  const table = `<p class="lb grp">${refT}${m === 'f' && bw() ? ` · ${fk(bw())} kg` : ''}</p>${tierTable(refPts, refFmt, m === 'f' ? R.by.bench : m === 'p' ? R.by.pullup : null)}`;
  J.openSheet(`<div class="sh"><b class="h2">${l}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="rk-sh tt${t}">${badge(sc, 'b-lg')}<div><b class="big">${TN[t]}</b>${t ? `${mBar(sc)}<small>${t < 7 ? pctOf(sc) + ' % vers ' + TN[t + 1] : 'Rang maximum'}</small>` : ''}</div></div>
    <p class="tx">${esc(how)}</p>
    ${rows ? `<div class="card rk-dl">${rows}</div>` : `<div class="card empty" style="padding:22px 16px"><b>Rien pour l’instant</b>${m === 'c' ? 'Ajoute une course, du vélo, de la natation…' : m === 'r' ? 'Tes séances et ton sport comptent.' : 'Fais une séance ou note ton max (bouton juste en dessous).'}</div>`}
    ${more}${table}`);
}
/* tableau des 7 rangs d'un barème */
function tierTable(pts, fmt, cur) {
  const ct = cur ? tierOf(cur.sc) : 0;
  return `<div class="rk-t">${[1, 2, 3, 4, 5, 6, 7].map(T => { const v = inv(pts, T), first = T === 1 && pts[0][1] <= 1;
    return `<div class="${T === ct ? 'on' : ''}">${badge(T)}<b>${TN[T]}</b><span>${first ? 'dès la 1re fois' : v != null && pts[0][1] <= T ? fmt(v) : T < pts[0][1] ? '—' : 'hors barème'}</span></div>`; }).join('')}</div>`;
}
/* barème d'un exercice */
function stdSheet(id) {
  const e = D().exercises.find(x => x.id === id), S = stdOf(e); if (!S) return;
  const R = ranks(), it = R.by[id], pts = ptsOf(S);
  const fmt = S.k === 'w' ? v => `${fk(r05(v))} kg` : S.k === 'r' ? v => `${Math.max(1, Math.ceil(v))} reps` : v => secTxt(Math.ceil(v));
  const unit = S.k === 'w' ? `1RM estimé${S.note ? ', ' + S.note : ''}${bw() ? ` · pour ${fk(bw())} kg` : ' · pour 75 kg'}${fem() ? ' · barème femmes' : ''}` : S.k === 'r' ? 'répétitions d’affilée' : 'secondes tenues';
  J.openSheet(`<div class="sh"><b class="h2">${esc(e.name)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Barème de cet exercice (${esc(unit)}).${S.est ? ' Exercice perso : barème estimé d’après le muscle et le matériel.' : ''}${it ? ` Toi : <b>${esc(it.vtxt)}</b>.` : ''}</p>
    ${tierTable(pts, fmt, it)}
    ${S.lest ? `<p class="lb grp">Lesté (1RM ajouté)</p>${tierTable(S.lest, v => `+${fk(Math.round(v * (bw() || bwRef())))} kg`, null)}` : ''}
    ${S.cap ? `<p class="src">${esc(S.cap)}</p>` : ''}
    <p class="src">1RM estimé avec la formule d’Epley (séries jusqu’à 12 reps). Tes records notés à la main comptent aussi.</p>`);
}
function musSheet(k) {
  const R = ranks(), L = R.ex.filter(x => x.muscle === k), done = new Set(L.map(x => x.id));
  const left = D().exercises.filter(e => e.muscle === k && !done.has(e.id) && stdOf(e)).map(e => e.name);
  J.openSheet(`<div class="sh"><b class="h2">${esc(J.M[k] || k)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${L.length ? `<div class="card rk-dl">${L.map(it => `<button class="rk-d" data-act="nav" data-to="e/${it.id}">${badge(it.sc)}<div class="t"><b>${esc(it.name)}</b><span>${esc(it.vtxt)}</span><small>${esc(nextTxt(it))}</small></div><span class="tn">${TN[tierOf(it.sc)]}</span></button>`).join('')}</div>` : '<p class="tx">Aucun exercice classé pour ce muscle.</p>'}
    ${left.length ? `<p class="tx rk-miss">Pas encore classés : ${esc(left.join(', '))}.</p>` : ''}`);
}
function howSheet() {
  const R = ranks();
  J.openSheet(`<div class="sh"><b class="h2">Les rangs</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">7 rangs, calés sur le niveau moyen des gens en salle : 100 kg au développé couché (pour 75 kg), c’est Monstre ; un muscle-up assisté, c’est Diamant. Chaque exercice a son propre rang. Force et Poids du corps = moyenne de tes 3 meilleurs exercices, Cardio = ta meilleure perf, rang général = moyenne de tes 3 meilleures maîtrises.</p>
    <div class="rk-t big2">${[1, 2, 3, 4, 5, 6, 7].map(T => `<div class="${T === tierOf(R.sc.g) ? 'on' : ''}">${badge(T)}<b>${TN[T]}</b><span>${['Tu as commencé', 'Les bases sont là', 'Solide, au-dessus de la moyenne', 'Très bon niveau de salle', 'Ce qu’on remarque à la salle', 'Niveau compétition régionale', 'Élite. Rien à ajouter.'][T - 1]}</span></div>`).join('')}</div>
    <p class="src">Les seuils de force s’ajustent à ton poids de corps et au sexe indiqué dans ton profil. Le 1RM est estimé (Epley, séries jusqu’à 12 reps) ; tes records notés avec « Noter un max » comptent aussi. Les rangs se calculent sur ton téléphone ; seul ce qui sert au classement est envoyé si tu crées un code ami.</p>`);
}
function friendSheet(f) {
  profSheet(f, `<button class="ghost red wide" data-act="amiDel" data-id="${f.id}" style="margin-top:14px">Retirer de mes amis</button>`);
}
function profSheet(f, foot) {
  const r = f.r || [0, 0, 0, 0, 0], h = f.h || [];
  J.openSheet(`<div class="sh"><b class="h2">${esc(f.n)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${f.gone ? '<p class="tx">Ce profil n’existe plus (supprimé ou inactif depuis plus d’un an).</p>' : `<div class="rk-sh">${badge(r[0], 'b-lg')}<div><span class="lb">Rang général</span><b class="big">${TN[tierOf(r[0])]}</b></div></div>
    <div class="card rk-dl">${MAST.map(([m, l], i) => `<div class="rk-d">${badge(r[i + 1])}<div class="t"><b>${l}</b><span>${esc(h[i] || '—')}</span></div><span class="tn">${TN[tierOf(r[i + 1])]}</span></div>`).join('')}</div>
    ${(() => { const X = Object.entries(xDec(f.x)).sort((a, b) => b[1].sc - a[1].sc), mine = ranks().by;
      return X.length ? `<p class="lb grp">Ses exercices</p><div class="card rk-dl">${X.map(([id, x]) => { const e = D().exercises.find(q => q.id === id), me = mine[id];
        return `<button class="rk-d" data-act="amiExGo" data-id="${id}">${badge(x.sc)}<div class="t"><b>${esc(e ? e.name : id)}</b><span>${esc(xTxt(id, x.v))}</span><small>${me ? `Toi : ${esc(me.vtxt)} · ${TN[tierOf(me.sc)]}` : 'Toi : pas encore fait'}</small></div><span class="tn">${TN[tierOf(x.sc)]}</span></button>`; }).join('')}</div>` : ''; })()}
    <p class="src">Code ${codeTxt(f.id)}${f.t ? ` · rangs mis à jour ${esc(J.ago(f.t))}` : ''}</p>`}
    ${foot}`);
}
/* ---------- pseudo : obligatoire pour tout ce qui est en ligne ---------- */
const needPseudo = () => { const L = D().league; return !L || L.lost; };
const PRIV = 'Choisis un pseudo, pas ton nom complet. Ce qui est partagé : ton pseudo, tes rangs et ton record sur chaque exercice (ex. « DC ≈ 100 kg »). Rien d’autre : ni poids, ni âge, ni repas. Tu peux tout supprimer quand tu veux.';
function pseudoField() {
  const L = D().league;
  return `<label class="field-l" for="amin">Ton pseudo <small>(obligatoire · 2 à 20 caractères)</small></label>
    <input class="inp" id="amin" type="text" maxlength="20" value="${esc((L && L.n) || D().shareName || '')}" placeholder="ex. Kai_J2" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next">`;
}
function readPseudo() {
  const i = $('#amin'); if (!i) return null;
  const n = i.value.replace(/\s+/g, ' ').trim();
  if (Array.from(n).length < 2) { J.toast('Choisis ton pseudo (2 caractères minimum)'); i.focus(); return null; }
  return n;
}
async function createProfile(n) {
  const R = ranks(), j = await post({ a: 'new', n, r: scArr(R), h: hlArr(R), x: xEnc(R) });
  if (!j || !j.ok) throw new Error((j && j.error) || '');
  D().league = { id: j.id, tk: j.tk, n: Array.from(n).slice(0, 20).join(''), at: j.t || Date.now(), sent: '' };
  J.save(true); schedulePush(300);
  /* ancien code perdu : on rejoint ses ligues avec le nouveau */
  for (const l of D().leagues.filter(x => !x.gone)) post({ a: 'ljoin', id: j.id, tk: j.tk, lg: l.lg }).then(k => { if (k && k.ok) { lgStore(k.l); J.save(true); } }).catch(() => {});
  return j;
}
function joinSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Ton code ami</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${pseudoField()}
    <p class="tx" style="margin-top:12px">${PRIV}</p>
    <button class="btn wide" data-act="amiCreate" id="amic">Créer mon code</button>`, 'top');
  const i = $('#amin'); if (i) { i.focus(); i.addEventListener('keydown', ev => { if (ev.key === 'Enter') J.A.amiCreate(); }); }
}
const errTxt = e => ({ pseudo: 'Pseudo invalide (2 à 20 caractères)', occupe: 'Serveur occupé : réessaie dans quelques minutes', plein: 'Classement complet pour l’instant, désolé', refuse: 'Code refusé', absent: 'Profil introuvable', nom: 'Nom de ligue : 2 à 30 caractères', ligue: 'Ligue introuvable', pleine: 'Ligue pleine (50 membres max)', membre: 'Tu ne fais plus partie de cette ligue', partage: 'Ce partage n’existe plus', gros: 'Trop gros pour être partagé', type: 'Mets l’app à jour', vide: 'Rien à partager' }[e] || 'Pas de connexion : réessaie plus tard');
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
    D().friends.push({ id: x.id, n: x.n, r: x.r, h: x.h, x: x.x || '', t: x.t, at: Date.now() });
    J.save(true); cat = 'g';
    J.toast(`${x.n} ajouté 💪`);
    return true;
  } catch (e) { J.toast(errTxt('')); return false; }
}

/* ---------- actions ---------- */
Object.assign(J.A, {
  rkDetail: el => detailSheet(el.dataset.m),
  rkHow: () => howSheet(),
  rkMus: el => musSheet(el.dataset.m),
  rkStd: el => stdSheet(el.dataset.id),
  rkAll: () => { exAll = !exAll; J.render(); },
  amiExPick: () => {
    const R = ranks(), cnt = {};
    for (const it of R.ex) if (STDS[it.id]) cnt[it.id] = (cnt[it.id] || 0) + 1;
    const lg = J.route[0] === 'ligue' ? lgBy(normCode(J.route[1])) : null;
    for (const f of people(lg).list) for (const id of Object.keys(xDec(f.x))) cnt[id] = (cnt[id] || 0) + 1;
    const L = Object.entries(cnt).map(([id, n]) => ({ id, n, e: D().exercises.find(e => e.id === id) })).filter(x => x.e).sort((a, b) => b.n - a.n || a.e.name.localeCompare(b.e.name, 'fr'));
    J.openSheet(`<div class="sh"><b class="h2">Comparer un exercice</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      ${L.length ? `<div class="card rk-dl">${L.map(x => { const me = R.by[x.id]; return `<button class="rk-d" data-act="amiExSet" data-id="${x.id}">${badge(me ? me.sc : 0)}<div class="t"><b>${esc(x.e.name)}</b><span>${plural(x.n, 'personne')}${me ? ' · toi : ' + esc(me.vtxt) : ''}</span></div>${ic('right')}</button>`; }).join('')}</div>` : '<p class="tx">Aucun record pour l’instant.</p>'}`);
  },
  amiExSet: el => { cat = 'x:' + el.dataset.id; J.closeSheet(); if (J.route[0] === 'rang' || J.route[0] === 'ligue') J.render(); else J.go('rang'); },
  amiExGo: el => { cat = 'x:' + el.dataset.id; J.closeSheet(); if (J.route[0] === 'rang') J.render(); else J.go('rang'); },
  rkAct: () => { J.closeSheet(); J.go('dep/' + J.nutr.dkey(Date.now())); setTimeout(() => J.A.actAdd && J.A.actAdd({ dataset: {} }), 60); },
  amiCat: el => { cat = el.dataset.k; J.render(); },
  amiJoin: () => joinSheet(),
  amiCreate: async () => {
    const b = $('#amic'); if (!b || b.disabled) return;
    const n = readPseudo(); if (!n) return;
    b.disabled = true; b.textContent = 'Création…';
    try { const j = await createProfile(n); J.closeSheet(); J.render(); J.toast(`Ton code : ${codeTxt(j.id)}`); }
    catch (e) { J.toast(errTxt(e.message)); if (b.isConnected) { b.disabled = false; b.textContent = 'Créer mon code'; } }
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
    const text = `Ajoute-moi sur J2shape 💪 Mon code ami : ${codeTxt(L.id)} (Progrès › Rangs › + Ami)`;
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
  amiMe: () => { cat === 'g' ? howSheet() : cat.startsWith('x:') ? J.go('e/' + cat.slice(2)) : detailSheet(cat); },
  amiDel: async el => {
    const id = el.dataset.id, f = D().friends.find(x => x.id === id); if (!f) return;
    if (!await J.ask(`Retirer ${f.n} ?`, 'Tu pourras le rajouter avec son code.', 'Retirer', true)) return;
    D().friends = D().friends.filter(x => x.id !== id); J.save(true); J.render();
  },
  amiRefresh: () => refresh(true),
  amiLeave: async () => {
    const L = D().league; if (!L) return;
    if (!await J.ask('Supprimer ton profil en ligne ?', `Ton code ${codeTxt(L.id)} ne marchera plus et tu disparaîtras du classement de tes amis${D().leagues.length ? ' et de tes ligues' : ''}. Tes rangs restent sur ton téléphone.`, 'Supprimer', true)) return;
    await Promise.allSettled(D().leagues.filter(l => !l.gone && !l.out).map(l => post({ a: 'lleave', id: L.id, tk: L.tk, lg: l.lg })));
    D().leagues = [];
    try { const j = await post({ a: 'del', id: L.id, tk: L.tk }); if (!j || !j.ok) throw new Error((j && j.error) || ''); }
    catch (e) { if (e.message !== 'absent' && e.message !== 'refuse') { J.toast(errTxt(e.message)); return; } }
    D().league = null; J.save(true); J.render(); J.toast('Profil en ligne supprimé');
  },
  amiLink: async el => { if (await addFriend(el.dataset.id)) J.go('rang'); },

  /* ligues */
  lgNew: () => {
    const age = ageNow();
    if (age != null && age < 15) { J.toast('Les ligues sont réservées aux 15 ans et plus'); return; }
    if (D().leagues.length >= LG_MAX) { J.toast(`Maximum ${LG_MAX} ligues`); return; }
    lgNewSheet();
  },
  lgCreate: async () => {
    const i = $('#lgn'), b = $('#lgc'); if (!i || !b || b.disabled) return;
    const p = needPseudo() ? readPseudo() : '';
    if (p === null) return;
    const n = i.value.replace(/\s+/g, ' ').trim();
    if (Array.from(n).length < 2) { J.toast('Nom de ligue : 2 caractères minimum'); i.focus(); return; }
    const m = checked('lgfl');
    if (p) {
      b.disabled = true; b.textContent = 'Création…';
      try { await createProfile(p); } catch (e) { J.toast(errTxt(e.message)); if (b.isConnected) { b.disabled = false; b.textContent = 'Créer la ligue'; } return; }
      b.disabled = false; b.textContent = 'Créer la ligue';
    }
    const j = await lgAct('lnew', { n, m }, b, 'Création…');
    if (!j) return;
    const l = lgStore(j.l); J.save(true);
    await lgLoad(l.lg); J.save(true);
    J.closeSheet(); cat = 'g'; J.go('ligue/' + l.lg);
    J.toast(`Ligue « ${l.n} » créée 🏆`);
  },
  lgAddF: el => { const l = lgBy(el.dataset.lg); if (l) lgAddSheet(l); },
  lgAddOk: async el => {
    const ids = checked('lgal'); if (!ids.length) { J.toast('Coche au moins un ami'); return; }
    const j = await lgAct('ladd', { lg: el.dataset.lg, m: ids }, el, 'Ajout…');
    if (!j) return;
    const before = (lgBy(el.dataset.lg) || { m: [] }).m.length, l = lgStore(j.l);
    await lgLoad(l.lg); J.save(true); J.closeSheet(); J.render();
    const n = l.m.length - before; J.toast(n > 0 ? `${plural(n, 'ami')} ajouté${n > 1 ? 's' : ''} 💪` : 'Déjà dans la ligue');
  },
  lgShare: async el => {
    const l = lgBy(el.dataset.lg) || (lgv.p && lgv.p.lg === el.dataset.lg ? lgv.p : null); if (!l) return;
    const text = `Rejoins ma ligue « ${l.n} » sur J2shape 🏆 Code : ${codeTxt(l.lg)} (Progrès › Rangs › Tes ligues › Rejoindre)`;
    if (navigator.share) { try { await navigator.share({ title: 'J2shape', text, url: SITE + '#/ligue/' + l.lg }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(SITE + '#/ligue/' + l.lg); J.toast('Lien de la ligue copié'); } catch (e) { J.toast('Code de la ligue : ' + codeTxt(l.lg)); }
  },
  lgJoinCode: async () => {
    const v = await J.promptText('Rejoindre une ligue', '', { ph: 'Code de la ligue (ex. ABCD-EFGH)', ok: 'Voir' });
    if (v == null || !v.trim()) return;
    const c = normCode(v);
    if (!CODE_RE.test(c)) { J.toast('Code invalide : 8 lettres et chiffres'); return; }
    J.go('ligue/' + c);
  },
  lgJoin: async el => {
    const c = el.dataset.lg;
    if (needPseudo()) { lgJoinSheet(c); return; }
    if (!lgBy(c) && D().leagues.length >= LG_MAX) { J.toast(`Maximum ${LG_MAX} ligues`); return; }
    const j = await lgAct('ljoin', { lg: c }, el.tagName === 'BUTTON' ? el : null, 'Connexion…');
    if (!j) return;
    const l = lgStore(j.l); await lgLoad(c); J.save(true); cat = 'g';
    if (J.route[0] === 'ligue') J.render(); else J.go('ligue/' + c);
    J.toast(`Bienvenue dans « ${l.n} » 🏆`);
  },
  lgJoinGo: async el => {
    if (el.disabled) return;
    const p = readPseudo(); if (!p) return;
    el.disabled = true; el.textContent = 'Connexion…';
    try { await createProfile(p); } catch (e) { J.toast(errTxt(e.message)); if (el.isConnected) { el.disabled = false; el.textContent = 'Rejoindre'; } return; }
    J.closeSheet();
    await J.A.lgJoin({ dataset: { lg: el.dataset.lg }, tagName: '' });
  },
  lgMenu: el => {
    const l = lgBy(el.dataset.lg); if (!l) return;
    const owner = l.o === myId();
    J.openSheet(`<div class="sh"><b class="h2">${esc(l.n)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <div class="stack">
        <button class="ghost wide" data-act="lgShare" data-lg="${l.lg}">${ic('share')}Inviter avec le lien</button>
        <button class="ghost wide" data-act="lgAddF" data-lg="${l.lg}">${ic('users')}Ajouter des amis</button>
        ${owner ? `<button class="ghost wide" data-act="lgRen" data-lg="${l.lg}">${ic('edit')}Renommer la ligue</button>` : ''}
        <button class="ghost wide red" data-act="lgLeave" data-lg="${l.lg}">Quitter la ligue</button>
      </div>
      <p class="src">${owner ? 'Tu es l’admin : tu peux renommer la ligue et retirer un membre (touche son nom). ' : ''}Si tu pars, la ligue continue sans toi ; elle disparaît quand le dernier membre la quitte.</p>`);
  },
  lgRen: async el => {
    const l = lgBy(el.dataset.lg); if (!l) return;
    const v = await J.promptText('Nom de la ligue', l.n, { ph: '2 à 30 caractères', ok: 'Renommer' });
    if (v == null) return;
    const n = v.replace(/\s+/g, ' ').trim();
    if (Array.from(n).length < 2) { J.toast('Nom de ligue : 2 caractères minimum'); return; }
    const j = await lgAct('lren', { lg: l.lg, n });
    if (j) { lgStore(j.l); J.save(true); J.render(); J.toast('Ligue renommée'); }
  },
  lgLeave: async el => {
    const l = lgBy(el.dataset.lg); if (!l) return;
    if (!await J.ask(`Quitter « ${l.n} » ?`, 'Tu disparais du classement de la ligue. Tu pourras revenir avec son code.', 'Quitter', true)) return;
    const L = D().league;
    if (L && !L.lost) {
      try { const j = await post({ a: 'lleave', id: L.id, tk: L.tk, lg: l.lg }); if (!j || (!j.ok && !['membre', 'ligue'].includes(j.error))) throw new Error((j && j.error) || ''); }
      catch (e) { J.toast(errTxt(e.message)); return; }
    }
    D().leagues = D().leagues.filter(x => x.lg !== l.lg); J.save(true); J.closeSheet(); J.go('rang'); J.toast('Ligue quittée');
  },
  lgForget: el => { D().leagues = D().leagues.filter(x => x.lg !== el.dataset.lg); J.save(true); J.go('rang'); },
  lgMem: el => { const l = lgBy(el.dataset.lg), q = l && (l.p || []).find(x => x.id === el.dataset.id); if (q) memSheet(l, q); },
  lgKick: async el => {
    const l = lgBy(el.dataset.lg), q = l && (l.p || []).find(x => x.id === el.dataset.id); if (!q) return;
    if (!await J.ask(`Retirer ${q.n} de la ligue ?`, 'Il pourra revenir avec le code de la ligue.', 'Retirer', true)) return;
    const j = await lgAct('lkick', { lg: l.lg, m: q.id });
    if (j) { lgStore(j.l); l.p = (l.p || []).filter(x => x.id !== q.id); J.save(true); J.render(); J.toast(`${q.n} retiré de la ligue`); }
  },
  lgFriend: async el => { if (await addFriend(el.dataset.id)) { J.closeSheet(); J.render(); } }
});
J.on('input', (k, t) => { if (k === 'lgAll') t.closest('.lg-fl').querySelectorAll('input[value]').forEach(i => { i.checked = t.checked; }); });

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
    <p class="src">Sur iPhone, si tu utilises l’app installée sur l’écran d’accueil, ajoute plutôt le code dedans : Progrès › Rangs › + Ami.</p>`;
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
function tiersNow(R) {
  const now = { x: {} }; for (const [m] of MAST) now[m] = tierOf(R.sc[m]); now.g = tierOf(R.sc.g);
  for (const it of R.ex) now.x[it.id] = tierOf(it.sc);
  return now;
}
function checkUp() {
  const R = ranks(), now = tiersNow(R), seen = D().rkSeen;
  D().rkSeen = now;
  J.save();
  if (!seen) return;
  const ups = [['g', 'Rang général'], ...MAST].filter(([m]) => now[m] > (seen[m] || 0)).map(([m, l]) => ({ l, t: now[m], sc: m === 'g' ? R.sc.g : R.sc[m], b: m === 'g' ? null : R.best[m] }));
  const sx = seen.x || {};
  for (const it of R.ex) if (now.x[it.id] > (sx[it.id] || 0) && (sx[it.id] || Object.keys(sx).length)) ups.push({ l: it.name, t: now.x[it.id], sc: it.sc, b: it });
  if (!ups.length) return;
  ups.sort((a, b) => b.t - a.t);
  const u = ups[0];
  setTimeout(() => {
    if (document.querySelector('#sheets .sheet')) { J.toast(`Nouveau rang ${u.l} : ${TN[u.t]} !`); return; }
    J.openSheet(`<div class="rk-up">${badge(u.sc, 'b-xl')}<span class="lb">Nouveau rang · ${esc(u.l)}</span><b class="big">${TN[u.t]}</b>${u.b ? `<p>${esc(u.b.name)} · ${esc(u.b.vtxt)}</p>` : ''}
      ${ups.length > 1 ? `<p class="dim">Et aussi : ${ups.slice(1, 5).map(x => `${esc(x.l)} ${TN[x.t]}`).join(', ')}${ups.length > 5 ? '…' : ''}</p>` : ''}
      <div class="btns2"><button class="ghost" data-act="sheetClose">Fermer</button><button class="btn plain" data-act="rkGo">Voir mes rangs</button></div></div>`);
  }, 700);
  schedulePush(1000);
}
J.A.rkGo = () => { J.closeSheet(); J.go('rang'); };
J.on('sessionSaved', () => { checkUp(); schedulePush(1500); });
J.on('movesChanged', () => { mvRev++; checkUp(); schedulePush(2500); });
J.on('maxSaved', () => { mvRev++; checkUp(); schedulePush(1500); });   /* un max modifié (pas le dernier) ne change pas la signature de ranks() */
J.on('start', () => {
  if (!D().rkSeen || !D().rkSeen.x) D().rkSeen = tiersNow(ranks());
  setTimeout(() => schedulePush(0), 4000);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedulePush(2000); });
window.addEventListener('online', () => schedulePush(1000));

/* ---------- réglages ---------- */
J.on('settings', () => {
  const L = D().league;
  if (!L) return '';
  return `<div class="sec"><span class="lb ink">Classement entre amis</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="nav" data-to="rang"><div class="t"><b>Code ami ${codeTxt(L.id)}</b><span>${esc(L.n)} · ${plural(D().friends.length, 'ami')}${D().leagues.length ? ' · ' + plural(D().leagues.length, 'ligue') : ''}</span></div>${ic('right')}</button>
  <button class="srow2" data-act="amiLeave" style="color:var(--red)"><div class="t"><b>Supprimer mon profil en ligne</b><span>Tu disparais du classement de tes amis</span></div></button></div>`;
});

/* ---------- page exercice : rang + comparaison ---------- */
J.on('exRank', id => {
  const e = D().exercises.find(x => x.id === id), S = stdOf(e); if (!S) return '';
  const R = ranks(), it = R.by[id], sc = it ? it.sc : 0, t = tierOf(sc);
  const fr = D().friends.some(f => !f.gone && xDec(f.x)[id]);
  return `<div class="card rk-ex tt${t}"><div class="top">${badge(sc, 'b-lg')}<div class="t"><span class="lb">Ton rang</span><b>${TN[t]}</b>${t ? mBar(sc) : ''}
    <small>${it ? `${esc(it.vtxt)} · ${esc(nextTxt(it))}` : 'Fais une série ou note ton max pour être classé.'}</small></div></div>
    <div class="rk-exb"><button class="ghost" data-act="rkStd" data-id="${id}">${ic('trophy')}Barème</button>${D().league || D().friends.length ? `<button class="ghost" data-act="amiExSet" data-id="${id}">${ic('users')}Comparer</button>` : ''}</div>
    ${fr ? `<div class="ami-l rk-exf">${exBoard(R, id, 4)}</div>` : ''}</div>`;
});
J.on('exBadge', id => { const it = ranks().by[id]; return it ? badge(it.sc, 'b-xs') : ''; });

J.VIEWS.rang = vRang;
J.VIEWS.ami = vAmi;
J.VIEWS.ligue = vLigue;
J.ranks = { ranks, badge, TN, tierOf, scArr, hlArr, xEnc, xDec, push: schedulePush, refresh, pw, inv, stdOf, ptsOf, nextTxt,
  net: { API, SITE, call, post, codeTxt, CODE_RE, normCode, errTxt },
  lg: { act: lgAct, store: lgStore, by: lgBy, me: myId, icon: lgIcon } };
})();
