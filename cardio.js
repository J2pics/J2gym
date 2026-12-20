/* J2shape — cardio à la salle (v28) : tapis, vélo, elliptique, escalier, stepper, rameur, ski-erg, air bike, corde à sauter.
   Un exercice de type « car » se note en blocs : une ligne = un bloc (fractionné = plusieurs blocs), avec les réglages
   de SA machine (tapis : durée, vitesse, inclinaison ; vélo : durée, niveau ; rameur : durée, mètres…).
   On choisit ce qu'on note (e.cf, 4 colonnes au plus, gardé pour la prochaine fois).
   La durée se tape en minutes (2,5 = 2 min 30) et se garde en secondes (st.d, comme les exercices en durée).
   Dépense (estimation) : équations de l'ACSM (tapis : marche ou course + pente ; vélo et air bike avec les watts),
   rameur et ski-erg d'après l'allure (watts façon Concept2, rendement ≈ 20 %), sinon MET du Compendium 2024 selon
   le niveau, la cadence ou les étages. Les calories affichées par la machine sont gardées pour info, pas comptées. */
window.J2_CARDIO = (() => {
'use strict';
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const fk = v => nf.format(v);
const pad2 = n => String(n).padStart(2, '0');
const r2 = v => Math.round(v * 100) / 100;
const NB = '\u00a0';   /* espace insécable : « 19 min » ne se coupe pas en fin de ligne */
const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${pad2(m)}:${pad2(x)}` : `${m}:${pad2(x)}`; };
/* « 45 s », « 10 min », « 2 min 30 », « 1 h 05 » */
const durTxt = s => {
  s = Math.round(s || 0);
  if (s < 60) return s + NB + 's';
  if (s >= 3600) { const m = Math.round(s / 60); return Math.floor(m / 60) + NB + 'h' + NB + pad2(m % 60); }
  const m = Math.floor(s / 60), x = s % 60;
  return x ? `${m}${NB}min${NB}${pad2(x)}` : m + NB + 'min';
};

/* réglages : l / s = en-tête de colonne (s quand il y a 4 colonnes), L = nom, u = unité, q = question du pavé,
   n = « Suivant : … », st = pas des boutons − / +, dec = décimales, lo / hi = bornes (en unité du pavé), h = aide */
const F = {
  d: { l: 'Durée', s: 'Durée', L: 'Durée', u: 'min', q: 'Combien de minutes ?', n: 'la durée', st: 1, dec: 2, lo: 0.1, hi: 600, h: 'En minutes : 2,5 = 2 min 30' },
  v: { l: 'km/h', s: 'km/h', L: 'Vitesse', u: 'km/h', q: 'À quelle vitesse ?', n: 'la vitesse', st: 0.5, dec: 1, lo: 0.5, hi: 40, h: 'La vitesse affichée' },
  i: { l: 'Incl. %', s: 'Incl.', L: 'Inclinaison', u: '%', q: 'Quelle inclinaison ?', n: 'l’inclinaison', st: 0.5, dec: 1, lo: 0, hi: 40, h: '0 si c’est à plat' },
  n: { l: 'Niveau', s: 'Niv.', L: 'Niveau', u: '', q: 'Quel niveau ?', n: 'le niveau', st: 1, dec: 0, lo: 1, hi: 40, h: 'Le niveau de résistance affiché' },
  c: { l: 'Cadence', s: 'Cad.', L: 'Cadence', u: 'tr/min', q: 'Quelle cadence ?', n: 'la cadence', st: 5, dec: 0, lo: 1, hi: 300, h: 'Les tours par minute affichés (RPM)' },
  km: { l: 'km', s: 'km', L: 'Distance', u: 'km', q: 'Quelle distance ?', n: 'la distance', st: 0.1, dec: 2, lo: 0.01, hi: 500, h: 'La distance affichée' },
  m: { l: 'Mètres', s: 'm', L: 'Distance', u: 'm', q: 'Combien de mètres ?', n: 'les mètres', st: 100, dec: 0, lo: 1, hi: 99999, h: 'La distance affichée, en mètres' },
  fl: { l: 'Étages', s: 'Ét.', L: 'Étages', u: 'étages', q: 'Combien d’étages ?', n: 'les étages', st: 5, dec: 0, lo: 1, hi: 5000, h: 'Les étages affichés' },
  pw: { l: 'Watts', s: 'W', L: 'Puissance', u: 'W', q: 'Combien de watts ?', n: 'les watts', st: 10, dec: 0, lo: 1, hi: 3000, h: 'La puissance moyenne affichée' },
  kc: { l: 'kcal', s: 'kcal', L: 'Calories affichées', u: 'kcal', q: 'Combien de calories ?', n: 'les calories', st: 10, dec: 0, lo: 1, hi: 9999, h: 'Ce qu’affiche la machine (pour info)' },
  sa: { l: 'Sauts', s: 'Sauts', L: 'Sauts', u: 'sauts', q: 'Combien de sauts ?', n: 'les sauts', st: 10, dec: 0, lo: 1, hi: 99999, h: 'Le compteur de la corde, si elle en a un' }
};
const K = Object.keys(F).filter(k => k !== 'd');   /* champs propres au cardio (st.d est partagé avec les exercices en durée) */

/* machines : F = tout ce qu'on peut noter (dans l'ordre), D = noté par défaut, x = libellés propres à la machine */
const RES = { l: 'Résist.', s: 'Rés.', L: 'Résistance', q: 'Quelle résistance ?', n: 'la résistance' };
const MA = {
  tapis: { F: ['d', 'v', 'i', 'km', 'kc'], D: ['d', 'v', 'i'] },
  'tapis-marche': { F: ['d', 'v', 'i', 'km', 'kc'], D: ['d', 'v', 'i'] },
  velo: { F: ['d', 'n', 'c', 'km', 'pw', 'kc'], D: ['d', 'n'] },
  'velo-couche': { F: ['d', 'n', 'c', 'km', 'pw', 'kc'], D: ['d', 'n'] },
  biking: { F: ['d', 'n', 'c', 'pw', 'kc'], D: ['d', 'n', 'c'], x: { n: { ...RES, h: 'Le cran de la molette de résistance' } } },
  elliptique: { F: ['d', 'n', 'i', 'c', 'km', 'kc'], D: ['d', 'n'], x: { c: { u: 'foulées/min', h: 'Les foulées par minute affichées' } } },
  escalier: { F: ['d', 'n', 'fl', 'c', 'kc'], D: ['d', 'n'], x: { c: { u: 'marches/min', h: 'Les marches par minute affichées' } } },
  stepper: { F: ['d', 'n', 'c', 'kc'], D: ['d', 'n'], x: { c: { u: 'pas/min', h: 'Les pas par minute affichés' } } },
  rameur: { F: ['d', 'm', 'n', 'c', 'pw', 'kc'], D: ['d', 'm'], x: { n: { ...RES, hi: 10, h: 'Le volet sur le côté de la roue (1 à 10)' }, c: { u: 'coups/min', h: 'Les coups de rame par minute affichés' } } },
  'ski-erg': { F: ['d', 'm', 'n', 'c', 'pw', 'kc'], D: ['d', 'm'], x: { n: { ...RES, hi: 10, h: 'Le volet sur le côté de la roue (1 à 10)' }, c: { u: 'tirages/min', h: 'Les tirages par minute affichés' } } },
  'air-bike': { F: ['d', 'kc', 'c', 'pw', 'km'], D: ['d', 'kc'], x: { kc: { h: 'Les calories du compteur (souvent l’objectif : « 20 cal »)' } } },
  corde: { F: ['d', 'sa'], D: ['d'] }
};
const GEN = { F: ['d', 'v', 'i', 'n', 'c', 'km', 'm', 'pw', 'kc'], D: ['d'] };   /* cardio créé par l'utilisateur */
const MAXC = 4;   /* colonnes au plus (durée comprise) : au-delà, ça ne tient plus sur un téléphone de 320 px */
const mOf = e => (e && MA[e.id]) || GEN;
const fd = (e, f) => { const x = mOf(e).x; return x && x[f] ? { ...F[f], ...x[f] } : F[f]; };
/* colonnes notées : la durée d'abord, puis l'ordre de la machine */
function cols(e) {
  const m = mOf(e), c = Array.isArray(e.cf) ? e.cf : m.D;
  return ['d', ...m.F.filter(f => f !== 'd' && c.includes(f))].slice(0, MAXC);
}
const colsTxt = e => cols(e).map(f => fd(e, f).L.toLowerCase()).join(', ');

/* valeurs : pavé (minutes pour la durée) ↔ gardé (secondes) */
const toP = (f, v) => f === 'd' ? r2(v / 60) : v;
const fromP = (e, f, x) => { if (f === 'd') return Math.round(x * 60); const p = Math.pow(10, fd(e, f).dec); return Math.round(x * p) / p; };
const raw = (f, v) => String(toP(f, v)).replace('.', ',');
const cell = (f, v) => f === 'd' ? clock(v) : fk(v);
function part(e, f, v) {
  const D = fd(e, f);
  if (f === 'd') return durTxt(v);
  if (f === 'i') return `incl.${NB}${fk(v)}${NB}%`;
  if (f === 'n') return `${D.L.toLowerCase()}${NB}${fk(v)}`;
  return `${fk(v)}${NB}${D.u}`;
}
/* un bloc en clair : « 10 min · 10 km/h · incl. 2 % » */
const has = v => v != null && v !== '' && !isNaN(v);
function txt(st, e) {
  const F2 = mOf(e).F.concat(K.filter(k => !mOf(e).F.includes(k)));
  return F2.filter(f => has(st[f])).map(f => part(e, f, st[f])).join(' · ');
}
/* distance d'un bloc (km) : notée, en mètres, ou vitesse × temps */
const dist = st => st.km > 0 ? st.km : st.m > 0 ? st.m / 1000 : st.v > 0 && st.d > 0 ? st.v * st.d / 3600 : 0;
const isRow = e => e.id === 'rameur' || e.id === 'ski-erg';
const isRun = e => e.id === 'tapis' || e.id === 'tapis-marche';
/* à droite dans l'historique : allure (tapis), temps au 500 m (rameur), distance calculée */
function info(st, e) {
  const k = dist(st);
  if (isRow(e) && st.m > 0 && st.d > 0) return clock(st.d * 500 / st.m) + NB + '/500' + NB + 'm';
  if (k > 0 && !(st.km > 0) && !(st.m > 0)) return '≈' + NB + fk(r2(k)) + NB + 'km';
  if (k > 0 && st.d > 0 && isRun(e)) return clock(st.d / k) + NB + '/km';
  return '';
}
/* plusieurs blocs : « 3 blocs · 25 min · 4,2 km » */
function sumTxt(sets, e) {
  const S = sets.filter(s => s.d > 0); if (!S.length) return '';
  if (S.length === 1) return txt(S[0], e);
  const d = S.reduce((x, s) => x + s.d, 0), k = S.reduce((x, s) => x + dist(s), 0);
  return `${S.length}${NB}blocs · ${durTxt(d)}${k > 0 ? ' · ' + fk(r2(k)) + NB + 'km' : ''}`;
}
/* record d'un bloc : la distance d'une traite, sinon la durée */
const recTxt = st => dist(st) > 0 ? fk(r2(dist(st))) + NB + 'km d’une traite' : durTxt(st.d || 0) + ' d’affilée';

/* ---------- dépense ---------- */
const clampM = x => Math.max(2, Math.min(18, x));
const rowMet = (W, kg) => 4.3 * W / kg + 1;                       /* rameur / ski-erg : rendement ≈ 20 % + repos */
const bikeMet = (W, kg) => (1.8 * 6.12 * W / kg + 7) / 3.5;         /* ACSM, vélo : VO2 = 1,8 × travail / kg + 7 */
function met(e, st, kg = 70) {
  const id = e.id, d = st.d || 0, lv = st.n > 0 ? st.n : 0, c = st.c > 0 ? st.c : 0;
  if (isRun(e) || (!MA[id] && st.v > 0)) {
    const v = st.v > 0 ? st.v : st.km > 0 && d > 0 ? st.km / (d / 3600) : 0;
    if (!v) return id === 'tapis-marche' ? 5 : 9;
    const S = v * 1000 / 60, G = Math.min(0.4, Math.max(0, (st.i || 0) / 100));   /* m/min, pente */
    return clampM(v >= 7.5 ? (0.2 * S + 0.9 * S * G + 3.5) / 3.5 : (0.1 * S + 1.8 * S * G + 3.5) / 3.5);   /* ACSM course / marche */
  }
  if (isRow(e)) {
    if (st.pw > 0) return clampM(rowMet(st.pw, kg));
    if (st.m > 0 && d > 0) { const p = d / st.m; return clampM(rowMet(2.8 / (p * p * p), kg)); }   /* watts = 2,8 / (s par m)³ */
    return 7;
  }
  if (st.pw > 0) return clampM(bikeMet(st.pw, kg));
  const cad = (x, ref) => c ? x * Math.max(0.75, Math.min(1.3, c / ref)) : x;
  switch (id) {
    case 'velo': return clampM(cad(lv ? 3.5 + 0.35 * lv : 6.8, 75));
    case 'velo-couche': return clampM(cad(lv ? 3.2 + 0.32 * lv : 6, 75));
    case 'biking': return clampM(cad(8.5, 90));
    case 'elliptique': return clampM(cad((lv ? 3.5 + 0.25 * lv : 5) + 0.1 * (st.i || 0), 130));
    case 'escalier': { const f = c || (st.fl > 0 && d > 0 ? st.fl * 16 / (d / 60) : lv ? 26 + 5 * (lv - 1) : 0); return f ? clampM(0.13 * f + 1.5) : 9; }   /* marches par minute (1 étage ≈ 16 marches) */
    case 'stepper': return clampM(cad(lv ? 4 + 0.3 * lv : 6.5, 80));
    case 'air-bike': return clampM(c ? 8 * c / 60 : 9);
    case 'corde': { const r = st.sa > 0 && d > 0 ? st.sa / (d / 60) : 0; return !r ? 10 : r < 100 ? 8.8 : r < 120 ? 11.8 : 12.3; }
    default: return clampM(lv ? 4 + 0.25 * lv : 6);
  }
}
const kcal = (e, st, kg) => st.d > 0 && kg > 0 ? met(e, st, kg) * kg * st.d / 3600 : 0;
/* pas comptés par le téléphone en poche sur le tapis (retirés des pas du jour, comme une marche notée) */
function steps(e, st) {
  if (!(st.d > 0) || !isRun(e)) return 0;
  const v = st.v > 0 ? st.v : st.km > 0 ? st.km / (st.d / 3600) : e.id === 'tapis' ? 9 : 5;
  return Math.round((v >= 7.5 ? 160 : 110) * st.d / 60);
}
/* une séance → activités cardio (rangs : minutes de cardio par semaine, course sur 5 km, rameur au 500 m) */
function acts(s, exById, dkey) {
  const out = [];
  for (const it of s.items || []) {
    const e = exById(it.ex); if (!e || e.type !== 'car') continue;
    const S = (it.sets || []).filter(x => x.d > 0); if (!S.length) continue;
    const sec = S.reduce((a, x) => a + x.d, 0), km = S.every(x => dist(x) > 0) ? S.reduce((a, x) => a + dist(x), 0) : 0;
    let k = 'salle';
    if (isRun(e)) { const v = km ? km / (sec / 3600) : 0, inc = S.reduce((a, x) => a + (x.i || 0) * x.d, 0) / sec; k = v >= 7.5 ? 'course' : inc >= 3 || !v ? 'salle' : 'marche'; }
    else if (e.id === 'rameur') k = 'rameur';
    out.push({ id: s.id + ':' + it.ex, k, min: sec / 60, km: r2(km), day: dkey(s.start), int: 'mod', sess: s.id });
  }
  return out;
}
return { F, K, MA, MAXC, mOf, fd, cols, colsTxt, toP, fromP, raw, cell, part, txt, dist, info, sumTxt, recTxt, durTxt, met, kcal, steps, acts, isRun, isRow };
})();
