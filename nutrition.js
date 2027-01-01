/* J2shape — profil, besoins caloriques, suivi sèche / prise de masse, pesées, journal alimentaire,
   aliments Ciqual (Anses 2025, hors ligne) + produits Open Food Facts, scan de code-barres. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid, norm, DF, dayStart, pad2 } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;

/* ---------- constantes ---------- */
const ACT = [
  [1.2, 'Sédentaire', 'Travail assis, peu de marche, pas de sport'],
  [1.375, 'Peu actif', '1 à 3 séances par semaine'],
  [1.55, 'Actif', '3 à 5 séances par semaine'],
  [1.725, 'Très actif', '6 à 7 séances, ou métier physique'],
  [1.9, 'Extrême', 'Deux entraînements par jour']
];
const PH = {
  seche: { l: 'Sèche', prot: 2.2, rates: { douce: [-0.10, 'Douce', '−10 %'], normale: [-0.20, 'Normale', '−20 %'], forte: [-0.25, 'Forte', '−25 %'] } },
  maintien: { l: 'Maintien', prot: 1.8, rates: { normale: [0, 'Maintien', '±0'] } },
  masse: { l: 'Prise de masse', prot: 1.8, rates: { legere: [0.05, 'Propre', '+5 %'], normale: [0.10, 'Normale', '+10 %'], forte: [0.15, 'Rapide', '+15 %'] } },
  /* v31 : remontée progressive après une sèche (reverse diet) : calories qui montent chaque semaine jusqu'au maintien (ph.rev) */
  reverse: { l: 'Remontée', prot: 1.8, rates: { normale: [0, 'Progressive', '↗'] } }
};
const PICK = ['seche', 'maintien', 'masse'];   /* objectifs qu'on choisit dans le profil (la remontée vient d'une fin de sèche) */
const MEALS = [['pdj', 'Petit-déjeuner'], ['dej', 'Déjeuner'], ['col', 'Collation'], ['din', 'Dîner']];
const MEALN = Object.fromEntries(MEALS);
const MEALS_S = { pdj: 'Petit-déj', dej: 'Déjeuner', col: 'Collation', din: 'Dîner' };
const SRC = { ciqual: 'Ciqual (Anses)', off: 'Open Food Facts', ia: 'Estimation IA', manuel: 'Saisie manuelle' };
const mealNow = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return h < 10.5 ? 'pdj' : h < 15 ? 'dej' : h < 18.5 ? 'col' : 'din'; };
const r1 = v => Math.round((+v || 0) * 10) / 10;
const un = f => (f && f.unit) || 'g';
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };

/* ---------- profil & calculs ---------- */
const prof = () => D().profile;
/* âge d'aujourd'hui = âge saisi + années passées depuis la saisie (ageT ; sans date : l'âge saisi) */
const ageOf = p => p && p.age != null ? p.age + Math.floor((Date.now() - (p.ageT || Date.now())) / (365.2425 * 864e5)) : null;
function ageNow() { return ageOf(prof()); }
const kgNow = () => J.lastWeight();
/* métabolisme de base (v37, user : « règle le calcul du métabolisme de base ») :
   - 18 ans et plus : Mifflin-St Jeor (1990), établie sur des 19-78 ans ; la plus fiable des formules courantes chez l'adulte,
     juste à ± 10 % chez le plus de gens (revue Frankenfield 2005, J Am Diet Assoc) ;
   - moins de 18 ans : Henry 2005 (« Oxford », tableau 15, poids + taille, 10-18 ans, Public Health Nutr 8:1133) :
     garçons 15,6 × kg + 266 × m + 299, filles 9,40 × kg + 249 × m + 462 (≈ 50 à 110 kcal de plus que Mifflin à 16 ans) ;
   - adultes, au choix (profile.bm) : { m: 'bf', bf } = Katch-McArdle 370 + 21,6 × masse maigre (très musclé / très sec),
     { m: 'kc', kc } = son propre chiffre (mesuré). Pas de réglage à la main avant 18 ans (comme le reste : on protège les ados). */
const BMF = { mif: 'Mifflin-St Jeor', hen: 'Henry (10-18 ans)', kat: 'Katch-McArdle', own: 'ton chiffre' };
const bmOk = bm => !!bm && (bm.m === 'bf' ? bm.bf >= 3 && bm.bf <= 60 : bm.m === 'kc' ? bm.kc >= 800 && bm.kc <= 4000 : false);
function bmrOf(p, kg, bm = p && p.bm) {
  if (!p || !p.sex || !p.cm || !kg) return null;
  const a = ageOf(p) ?? 30, h = p.cm / 100;
  if (a < 18) return { kcal: p.sex === 'f' ? 9.4 * kg + 249 * h + 462 : 15.6 * kg + 266 * h + 299, fx: 'hen', age: a };
  if (bmOk(bm) && bm.m === 'kc') return { kcal: Math.round(bm.kc), fx: 'own', age: a };
  if (bmOk(bm)) { const ffm = kg * (1 - bm.bf / 100); return { kcal: 370 + 21.6 * ffm, fx: 'kat', ffm, bf: bm.bf, age: a }; }
  return { kcal: 10 * kg + 6.25 * p.cm - 5 * a + (p.sex === 'f' ? -161 : 5), fx: 'mif', age: a };
}
function bmr(kg = kgNow()) { const b = bmrOf(prof(), kg); return b ? b.kcal : null; }
const bmrName = () => { const b = bmrOf(prof(), kgNow()); return b ? BMF[b.fx] : BMF.mif; };
function tdee(kg) { const b = bmr(kg); return b ? b * (prof().act || 1.55) : null; }
function rateOf(type, rate, ph) {
  if (rate === 'perso' && ph && typeof ph.pct === 'number') return ph.pct;   /* rythme sur mesure (plan avec une date) */
  const P = PH[type] || PH.maintien; return (P.rates[rate] || P.rates.normale || Object.values(P.rates)[0])[0];
}
/* protéines et lipides calculés sur un poids de référence plafonné à un IMC de 27 (en surpoids, le poids total gonfle les besoins) */
const refKg = (kg, cm) => cm > 0 ? Math.min(kg, Math.round(27 * (cm / 100) ** 2)) : kg;
/* fibres : 30 g/j pour un adulte (Anses 2016), 25 g avant 18 ans */
const fiberGoal = () => { const a = ageNow(); return a != null && a < 18 ? 25 : 30; };
/* pause diète (ph.breaks) : calories au maintien ces jours-là ; remontée (ph.rev = { from, to, weeks }) : palier de la semaine */
const inBreak = (ph, day) => !!(ph && Array.isArray(ph.breaks) && ph.breaks.some(b => day >= b.s && day <= b.e));
function revAt(ph, day) {
  const R = ph && ph.rev; if (!R || !(R.weeks > 0)) return null;
  const wk = Math.max(1, Math.floor((fromKey(day) - dayStart(ph.start)) / (7 * 864e5)) + 1), w = Math.min(wk, R.weeks);
  return { kcal: Math.round((R.from + (R.to - R.from) * w / R.weeks) / 10) * 10, wk, of: R.weeks, done: wk > R.weeks, from: R.from, to: R.to };
}
const phaseR = (ph, day) => !ph || ph.type === 'reverse' || inBreak(ph, day) ? 0 : rateOf(ph.type, ph.rate, ph);
/* objectif du jour : dépense × (1 + rythme), protéines par kg, lipides ≥ 0,9 g/kg ou 25 %, glucides = le reste */
function calc(p, kg, type, rate, r) {
  const B = bmrOf(p, kg); if (!B) return null;
  const b = B.kcal, t = b * (p.act || 1.55);
  let kcal = Math.round(t * (1 + (typeof r === 'number' ? r : rateOf(type, rate))) / 10) * 10;
  const floor = p.sex === 'f' ? 1200 : 1500; if (kcal < floor) kcal = floor;
  const rk = refKg(kg, p.cm), pr = Math.round(rk * (PH[type] || PH.maintien).prot), f = Math.round(Math.max(rk * 0.9, kcal * 0.25 / 9));
  return { kcal, p: pr, c: Math.max(0, Math.round((kcal - pr * 4 - f * 9) / 4)), f, tdee: Math.round(t), bmr: Math.round(b), fx: B.fx, weekly: (kcal - t) * 7 / 7700 };
}
/* objectif du jour selon le réglage « Objectif calories » (db.goal) :
   - automatique : dépense (TDEE) × (1 + rythme de la phase). Avec « Suivre ma dépense du jour » (daily), c'est la dépense
     DU JOUR (métabolisme + pas + sport + digestion, voir moves.js) ; sinon la dépense MOYENNE du profil (métabolisme × activité) ;
   - personnalisé : kcal choisies, + (daily) les pas au-delà d'une journée calme et le sport.
   src = 'jour' | 'moyenne' | 'perso' ; r = rythme de la phase (−0,2…) ; low = relevé au minimum conseillé. */
const goalOf = () => { const g = D().goal || {}; return { mode: g.mode === 'perso' && g.kcal > 0 ? 'perso' : 'auto', kcal: g.kcal || null, daily: !!g.daily }; };
const KMIN = 1200, KMAX = 6000;
function macrosFor(kcal, kg, type) {
  const rk = refKg(kg, prof() && prof().cm), pr = Math.round(rk * (PH[type] || PH.maintien).prot), f = Math.round(Math.max(rk * 0.9, kcal * 0.25 / 9));
  return { p: pr, f, c: Math.max(0, Math.round((kcal - pr * 4 - f * 9) / 4)) };
}
const round10 = v => Math.round(v / 10) * 10;
function targets(k) {
  const p = prof(), kg = kgNow(), ph = D().phase, type = ph ? ph.type : 'maintien', rate = ph ? ph.rate : 'normale';
  const day = k || dkey(Date.now()), r = phaseR(ph, day), brk = inBreak(ph, day), rev = ph && ph.type === 'reverse' ? revAt(ph, day) : null;
  const auto = calc(p, kg, type, rate, r); if (!auto) return null;
  const G = goalOf(), floor = p.sex === 'f' ? 1200 : 1500;
  const E = G.daily && J.moves ? J.moves.dayBurn(day) : null;
  let kcal, baseK, addK = 0, src, low = false;
  if (G.mode === 'perso') { src = 'perso'; baseK = Math.round(G.kcal); addK = E ? E.extra : 0; kcal = baseK + addK; }
  else if (rev) { src = 'rev'; baseK = Math.max(floor, rev.kcal); addK = E && E.total ? E.extra : 0; kcal = baseK + addK; }
  else if (E && E.total) {
    src = 'jour'; const raw = round10(E.total * (1 + r));
    low = raw < floor; kcal = Math.max(floor, raw);
    baseK = Math.max(floor, round10(E.calmTotal * (1 + r))); addK = Math.max(0, kcal - baseK);
  } else { src = 'moyenne'; kcal = baseK = auto.kcal; low = kcal === floor && round10(auto.tdee * (1 + r)) < floor; }
  return { ...auto, ...macrosFor(kcal, kg, type), kcal, baseK, addK, src, r, low, brk, rev, fi: fiberGoal(), dep: E && E.total ? E.total : auto.tdee,
    mode: G.mode, daily: G.daily, auto: auto.kcal, weekly: G.mode === 'perso' ? (G.kcal - auto.tdee) * 7 / 7700 : auto.weekly };
}
/* petit texte sous « Objectif » : d'où vient le chiffre */
const pctTxt = r => (r < 0 ? '−\u00a0' : '+\u00a0') + Math.round(Math.abs(r) * 100) + '\u00a0%';   /* insécables : « − 20 % » ne se coupe pas */
function goalSrcTxt(tg) {
  if (tg.src === 'perso') return tg.addK ? `choisi + ${fk(tg.addK)} (pas, sport)` : 'choisi par toi';
  if (tg.src === 'rev') return tg.rev.done ? 'remontée finie : maintien' : `remontée · semaine ${tg.rev.wk}/${tg.rev.of}`;
  if (tg.brk) return 'pause diète : maintien';
  if (tg.low) return 'minimum conseillé';
  const w = tg.src === 'jour' ? 'du jour' : 'moyenne';
  return tg.r ? `dépense ${w} ${pctTxt(tg.r)}` : `= ta dépense ${w}`;
}

/* ---------- déficit / surplus (v35, user : « bien décrire le nombre de cal en déficit… genre −500 ») ----------
   bilan du jour = mangé − dépensé (négatif = déficit, positif = surplus) ; prévu = objectif − la dépense dont il part.
   Dépense prise pour le bilan :
   - objectif qui suit la dépense du jour (goal.daily) : la dépense du jour, comme l'objectif ;
   - objectif fixe : la dépense moyenne tant que rien n'est noté ce jour-là (une journée sans pas notés est comptée
     « calme », 4 000 pas : elle afficherait un faux surplus à qui mange pile son objectif), la dépense du jour dès que
     des pas ou une activité sont notés (adultes) ;
   - moins de 18 ans : toujours celle de l'objectif (pas de « surplus » un jour calme qui pousserait à manger moins).
   Chiffres arrondis à 10 kcal ; repère 7 700 kcal ≈ 1 kg, comme le reste de l'app. */
const z10 = v => Math.abs(v) < 30 ? 0 : round10(v);
const kSign = v => { const r = z10(v); return r ? (r < 0 ? '−' : '+') + fk(Math.abs(r)) : '±0'; };
const balWord = v => { const r = z10(v); return r < 0 ? 'déficit' : r > 0 ? 'surplus' : 'équilibre'; };
const kgWk = v => sign(z10(v) * 7 / 7700, 2);
function balance(k) {
  const day = k || dkey(Date.now()), tg = targets(day); if (!tg) return null;
  const m = D().moves[day], E = J.moves ? J.moves.dayBurn(day) : null, a = ageNow(), minor = a != null && a < 18;
  const logged = !!(m && (m.steps > 0 || (m.acts || []).length));
  let dep = Math.round(tg.dep), src = tg.daily && E && E.total ? 'jour' : 'moy';
  if (src === 'moy' && logged && !minor && E && E.total) { dep = E.total; src = 'jour'; }
  const T = totals(dayFood(day)), eaten = Math.round(T.kcal);
  const plan = tg.kcal - Math.round(tg.dep), end = tg.kcal - dep;
  /* end = où l'on finit en mangeant pile l'objectif ; à moins de 50 kcal du prévu, c'est le prévu (pas de « −540 » ici et « −550 » là) */
  return { day, tg, dep, src, eaten, prot: T.p, now: eaten - dep, plan, end: Math.abs(end - plan) < 50 ? plan : end, daily: !!tg.daily, logged, minor };
}
/* moyenne des 7 derniers jours complets (au moins la moitié de l'objectif ou 800 kcal notés, comme le Bilan), sans aujourd'hui :
   un jour à moitié noté ferait un faux gros déficit */
function weekBal() {
  const L = [];
  for (let i = 1; i <= 7; i++) { const B = balance(dkey(Date.now() - i * 864e5)); if (B && B.eaten >= Math.max(800, B.tg.kcal * 0.5)) L.push(B); }
  const m = f => L.reduce((s, B) => s + f(B), 0) / L.length;
  return L.length ? { n: L.length, avg: m(B => B.now), kcal: Math.round(m(B => B.eaten)), p: Math.round(m(B => B.prot)) } : null;
}
/* « 720 mangé − 2 710 dépensé = −1 990 déficit » */
const balEq = B => { const r = z10(B.now); return `<span class="kb-q"><span class="kb-c"><b>${fk(B.eaten)}</b><small>mangé</small></span><i aria-hidden="true">−</i><span class="kb-c"><b>${fk(B.dep)}</b><small>${B.src === 'moy' ? 'dépense moy.' : 'dépensé'}</small></span><i aria-hidden="true">=</i><span class="kb-c kb-r"><b>${kSign(B.now)}</b><small>${balWord(B.now)}</small></span></span>`; };
function balRow(day) {
  const B = balance(day); if (!B) return '';
  const today = B.day === dkey(Date.now());
  const foot = today ? `${B.eaten ? 'Pour l’instant' : 'Rien de noté pour l’instant'} · si tu manges ton objectif : <b>${kSign(B.end)}</b>` : `Ton objectif ce jour-là : ${fk(B.tg.kcal)} kcal${B.eaten ? ` (<b>${kSign(B.eaten - B.tg.kcal)}</b>)` : ''}`;
  return `<button class="kbal" data-act="balInfo" data-d="${B.day}" aria-label="Bilan : ${kSign(B.now)} kcal, ${balWord(B.now)}. Explications">${balEq(B)}<span class="kb-f"><span>${foot}</span>${ic('right')}</span></button>`;
}
/* à côté de l'anneau : le déficit (ou surplus) que l'objectif prévoit */
function planStat(day) {
  const B = balance(day); if (!B) return '';
  const p = z10(B.plan);
  return `<button class="kpl" data-act="balInfo" data-d="${B.day}"><span>${p < 0 ? 'Déficit prévu' : p > 0 ? 'Surplus prévu' : 'Maintien'}</span><b>${kSign(p)}<small> kcal/j</small></b><small>${p ? `≈ ${kgWk(p)} kg par semaine` : 'pile ta dépense'}</small></button>`;
}
function balSheet(day) {
  const B = balance(day); if (!B) return;
  const today = B.day === dkey(Date.now()), p = z10(B.plan), W = weekBal(), d = esc(today ? 'Aujourd’hui' : DF.day.format(fromKey(B.day)));
  const dep = B.src === 'moy'
    ? `Ta dépense moyenne = ton métabolisme × ton niveau d’activité.${B.minor ? '' : ' Note tes pas ou une activité : le bilan prendra ta dépense du jour.'}`
    : B.daily ? 'Ta dépense du jour = métabolisme + pas + sport + digestion. Ton objectif la suit.'
    : `Pour le bilan, on compte ta dépense du jour (≈ ${fk(B.dep)} kcal) : métabolisme + pas + sport + digestion, avec ce que tu as noté.`;
  J.openSheet(`<div class="sh"><b class="h2">${p > 0 ? 'Ton surplus' : p < 0 ? 'Ton déficit' : 'Ton bilan'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="kbal kb-sh">${balEq(B)}</div>
    <p class="tx">${d} : tu as mangé ${fk(B.eaten)} kcal et dépensé ≈ ${fk(B.dep)} → <b>${kSign(B.now)} kcal</b>${today ? ' pour l’instant' : ''}. Négatif = déficit (tu perds), positif = surplus (tu prends).</p>
    <p class="tx">Ton objectif (${fk(B.tg.kcal)} kcal) = ta dépense ${B.daily ? 'du jour' : 'moyenne'} (${fk(Math.round(B.tg.dep))}) ${p ? `${p < 0 ? '−' : '+'} ${fk(Math.abs(p))} : un <b>${p < 0 ? 'déficit' : 'surplus'} de ${fk(Math.abs(p))} kcal par jour</b>, ≈ ${kgWk(p)} kg par semaine` : ': tu restes au même poids'}.${today && z10(B.end) !== p ? ` Aujourd’hui, en le mangeant, tu finis à <b>${kSign(B.end)}</b>.` : ''}</p>
    ${today && !B.daily && !B.minor && z10(B.end) >= p + 200 ? '<p class="tx">Journée plus calme que ta moyenne (elle compte aussi tes jours d’entraînement) : ton déficit est plus petit aujourd’hui et plus gros les jours où tu t’entraînes. C’est la moyenne de la semaine qui compte.</p>' : ''}
    ${today && !B.daily && !B.minor && z10(B.end) <= p - 300 ? '<p class="tx">Grosse journée : dans « Changer mon objectif », active « Suivre ma dépense du jour » pour pouvoir manger plus les jours où tu bouges beaucoup.</p>' : ''}
    <p class="tx">${dep}</p>
    ${W ? `<p class="tx">7 derniers jours : <b>${kSign(W.avg)} kcal par jour</b> en moyenne (${plural(W.n, 'jour')} complet${W.n > 1 ? 's' : ''}), ≈ ${kgWk(W.avg)} kg par semaine.</p>` : ''}
    <p class="tx dim">≈ 7 700 kcal de déficit = 1 kg de gras en moins. La balance bouge aussi avec l’eau et le sel : regarde la tendance sur 2 semaines.</p>
    ${B.minor && p < 0 ? '<p class="minor-n">Moins de 18 ans : garde un déficit doux et mange au moins ton objectif. Tu grandis encore.</p>' : ''}
    <div class="opts" style="margin-top:14px"><button class="opt" data-act="nav" data-to="dep/${B.day}">${ic('flame')}<span style="flex:1">Voir ma dépense</span>${ic('right')}</button><button class="opt" data-act="goalSheet">${ic('edit')}<span style="flex:1">Changer mon objectif</span>${ic('right')}</button>${J.savoir ? J.savoir.cards(['deficit']) : ''}</div>`);
}
const balCtx = () => {
  const B = balance(); if (!B) return 'profil incomplet';
  const W = weekBal();
  return { regle: 'bilan = mangé − dépensé ; négatif = déficit, positif = surplus ; 7 700 kcal ≈ 1 kg', prevu_par_jour: z10(B.plan),
    aujourdhui_pour_l_instant: { mange: B.eaten, depense: B.dep, depense_comptee: B.src === 'moy' ? 'moyenne (rien de noté aujourd’hui ou objectif fixe)' : 'du jour', bilan: z10(B.now) },
    fin_de_journee_si_objectif_mange: z10(B.end), moyenne_7_jours: W ? { bilan_par_jour: z10(W.avg), jours_complets: W.n } : 'pas assez de jours complets' };
};

/* ---------- pesées & phases ---------- */
function addWeight(kg, t = Date.now()) {
  const W = D().weights, day = dayStart(t), i = W.findIndex(w => dayStart(w.t) === day);
  if (i >= 0) W[i] = { t, kg }; else W.push({ t, kg });
  W.sort((a, b) => a.t - b.t); J.save(true);
}
/* tendance en kg/semaine (régression linéaire), au moins 5 jours de recul */
function trend(from) {
  const pts = D().weights.filter(w => w.t >= dayStart(from));
  if (pts.length < 2 || pts[pts.length - 1].t - pts[0].t < 5 * 864e5) return null;
  const xs = pts.map(p => (p.t - pts[0].t) / (7 * 864e5)), ys = pts.map(p => p.kg), n = pts.length;
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let nu = 0, de = 0; xs.forEach((x, i) => { nu += (x - mx) * (ys[i] - my); de += (x - mx) ** 2; });
  return de ? nu / de : null;
}
const phaseDay = ph => Math.round((dayStart(Date.now()) - dayStart(ph.start)) / 864e5) + 1;
const sign = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + fk(Math.abs(Math.round(v * 10 ** d) / 10 ** d));

/* ---------- journal alimentaire ---------- */
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const dayFood = k => D().food[k] || [];
/* fibres d'une ligne du journal : connues pour Ciqual, la plupart des produits Open Food Facts, l'IA (v31) et la saisie manuelle si remplie */
const fiOf = x => x.fi != null ? x.fi : x.per && x.per.fi != null && x.g > 0 ? r1(x.per.fi * x.g / 100) : null;
const totals = list => list.reduce((a, x) => { const fi = fiOf(x); return { kcal: a.kcal + (x.kcal || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0), fi: a.fi + (fi || 0), fiK: a.fiK + (fi != null ? x.kcal || 0 : 0) }; }, { kcal: 0, p: 0, c: 0, f: 0, fi: 0, fiK: 0 });
const scaled = (per, g) => ({ kcal: Math.round((per.kcal || 0) * g / 100), p: r1(per.p * g / 100), c: r1(per.c * g / 100), f: r1(per.f * g / 100), ...(per.fi != null ? { fi: r1(per.fi * g / 100) } : {}) });
const short = n => String(n || '').split(',')[0].trim();
/* q = { n, u: { s, p, g } } quand la quantité est en unités (« 2 bananes ») ; sinon la quantité est en g / ml */
function remember(food, g, q) {
  const R = D().foodRecent, key = food.src + ':' + (food.code || food.name), i = R.findIndex(x => x.key === key);
  if (i >= 0) R.splice(i, 1);
  R.unshift({ key, unit: un(food), name: food.name, brand: food.brand || '', src: food.src, code: food.code || '', per: food.per, portion: food.portion || null, qty: food.qty || '', lastG: g, lastN: q ? q.n : null, lastU: q ? q.u.s : null });
  if (R.length > 40) R.length = 40;
}
function addFood(k, food, g, meal, q, o = {}) {
  const e = { id: uid(), unit: un(food), name: food.name, brand: food.brand || '', g, meal, src: food.src, code: food.code || '', per: food.per, portion: food.portion || null, qty: food.qty || '', ...scaled(food.per, g) };
  if (q) { e.n = q.n; e.u = { s: q.u.s, p: q.u.p, g: q.u.g }; }
  (D().food[k] = D().food[k] || []).push(e); if (!o.noRecent) remember(food, g, q); J.save(true); return e;
}
function removeEntry(k, id) { const L = dayFood(k).filter(x => x.id !== id); if (L.length) D().food[k] = L; else delete D().food[k]; J.save(true); J.render(); }
function weekAvg() {
  const out = []; for (let i = 1; i <= 7; i++) { const l = dayFood(dkey(Date.now() - i * 864e5)); if (l.length) out.push(totals(l)); }
  if (!out.length) return null;
  const s = out.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p }), { kcal: 0, p: 0 });
  return { jours: out.length, kcal: Math.round(s.kcal / out.length), p: Math.round(s.p / out.length) };
}

/* ---------- portions : « 2 bananes », « 1 tranche », « 1 c. à soupe »… ----------
   Ciqual donne les valeurs pour 100 g : on y ajoute des unités courantes (poids moyen de la partie mangée, ≈).
   Règles testées sur le nom sans accents, la première qui correspond gagne ; [singulier, pluriel, g] ou [.., g cru, g cuit]. */
const PORTIONS = [
  [/^oeuf, blanc/, [['blanc d’œuf', 'blancs d’œuf', 30]]],
  [/^oeuf, jaune/, [['jaune d’œuf', 'jaunes d’œuf', 18]]],
  [/^oeuf(,)? (cru|dur|poche|au plat|brouille|entier|a la coque|mollet)/, [['œuf', 'œufs', 50]]],
  [/^oeuf de caille/, [['œuf de caille', 'œufs de caille', 10]]],
  [/^banane plantain/, [['banane plantain', 'bananes plantain', 180]]],
  [/^banane, chair.*crue/, [['banane', 'bananes', 120]]],
  [/^pomme, (chair|pulpe)/, [['pomme', 'pommes', 150]]],
  [/^poire, chair/, [['poire', 'poires', 150]]],
  [/^peche, chair/, [['pêche', 'pêches', 150]]],
  [/^nectarine/, [['nectarine', 'nectarines', 150]]],
  [/^abricot, denoyaute, cru/, [['abricot', 'abricots', 45]]],
  [/^orange, chair/, [['orange', 'oranges', 140]]],
  [/^clementine/, [['clémentine', 'clémentines', 55]]],
  [/^kiwi/, [['kiwi', 'kiwis', 70]]],
  [/^mangue, chair/, [['mangue', 'mangues', 250]]],
  [/^avocat/, [['avocat', 'avocats', 140], ['demi-avocat', 'demi-avocats', 70]]],
  [/^fraise/, [['fraise', 'fraises', 15], ['bol', 'bols', 150]]],
  [/^(framboise|myrtille)/, [['barquette', 'barquettes', 125]]],
  [/^ceris/, [['cerise', 'cerises', 7], ['bol', 'bols', 150]]],
  [/^raisin (blanc|noir|chasselas|cru)/, [['grappe', 'grappes', 125]]],
  [/^ananas, chair/, [['tranche', 'tranches', 80]]],
  [/^melon/, [['quart de melon', 'quarts de melon', 150]]],
  [/^pasteque/, [['tranche', 'tranches', 250]]],
  [/^datte/, [['datte', 'dattes', 8]]],
  [/^compote/, [['pot', 'pots', 100]]],
  [/^tomate cerise/, [['tomate cerise', 'tomates cerises', 15]]],
  [/^tomate(,| ronde| allongee| grappe| coeur).*\bcrue?\b/, [['tomate', 'tomates', 120]]],
  [/^carotte, crue/, [['carotte', 'carottes', 80]]],
  [/^courgette, chair/, [['courgette', 'courgettes', 200]]],
  [/^pomme de terre(,| nouvelle)/, [['pomme de terre', 'pommes de terre', 150]]],
  [/^frites/, [['portion', 'portions', 150]]],
  [/^puree/, [['assiette', 'assiettes', 200]]],
  [/^(soupe|veloute|potage|bouillon)/, [['bol', 'bols', 250]]],
  [/^riz.*\bcuit/, [['assiette', 'assiettes', 180]]],
  [/^riz.*\bcru/, [['portion (crue)', 'portions (crues)', 60]]],
  [/^pates.*\bcuites?\b/, [['assiette', 'assiettes', 200]]],
  [/^pates.*\bcrues?\b/, [['portion (crue)', 'portions (crues)', 80]]],
  [/^(semoule|boulgour|quinoa|ble|lentille|pois chiche|haricots? (blanc|rouge|sec)|flageolet).*(cuit|appertise|egoutte)/, [['assiette', 'assiettes', 180]]],
  [/^pain de mie/, [['tranche', 'tranches', 25]]],
  [/^pain pour burger/, [['pain burger', 'pains burger', 60]]],
  [/^pain pita/, [['pita', 'pitas', 70]]],
  [/^pain au chocolat/, [['pain au chocolat', 'pains au chocolat', 65]]],
  [/^pain au lait/, [['pain au lait', 'pains au lait', 35]]],
  [/^pain (blanc|de tradition|\(aliment moyen\)|courant|de campagne|complet|au levain|aux cereales|bis|de seigle)/, [['morceau (¼ de baguette)', 'morceaux (¼ de baguette)', 60], ['tranche', 'tranches', 30], ['baguette', 'baguettes', 250]]],
  [/^tortilla souple/, [['tortilla', 'tortillas', 40]]],
  [/^biscotte/, [['biscotte', 'biscottes', 8]]],
  [/^galette de riz/, [['galette', 'galettes', 8]]],
  [/^croissant (ordinaire|pur beurre|, sans)/, [['croissant', 'croissants', 50]]],
  [/^brioche/, [['tranche', 'tranches', 35]]],
  [/^flocons d.avoine$/, [['bol', 'bols', 40], ['c. à soupe', 'c. à soupe', 10]]],
  [/^(muesli|cereales pour petit dejeuner)/, [['bol', 'bols', 40]]],
  [/^boeuf, steak hache/, [['steak haché (100 g cru)', 'steaks hachés (100 g cru)', 80]]],
  [/^boeuf, steak ou bifteck/, [['steak', 'steaks', 150, 120]]],
  [/^poulet, filet/, [['filet', 'filets', 150, 110]]],
  [/^(dinde|veau|poulet), escalope/, [['escalope', 'escalopes', 130, 100]]],
  [/^escalope panee/, [['escalope', 'escalopes', 130]]],
  [/^poulet, (cuisse|haut de cuisse)/, [['cuisse', 'cuisses', 150]]],
  [/^poulet, pilon/, [['pilon', 'pilons', 70]]],
  [/^jambon cuit/, [['tranche', 'tranches', 40]]],
  [/^jambon (cru|sec)/, [['tranche fine', 'tranches fines', 15]]],
  [/^saucisson/, [['rondelle', 'rondelles', 5]]],
  [/^saumon, /, [['pavé', 'pavés', 125, 100]]],
  [/^(cabillaud|colin|merlu|lieu)/, [['filet', 'filets', 125, 100]]],
  [/^thon.*(au naturel|appertise)/, [['boîte (égouttée)', 'boîtes (égouttées)', 100]]],
  [/^sardine.*appertisee/, [['sardine', 'sardines', 25]]],
  [/^surimi/, [['bâtonnet', 'bâtonnets', 15]]],
  [/^nuggets/, [['nugget', 'nuggets', 18]]],
  [/^hamburger, de restauration/, [['hamburger', 'hamburgers', 105]]],
  [/^cheeseburger, de restauration/, [['cheeseburger', 'cheeseburgers', 115]]],
  [/^pizza/, [['part (¼)', 'parts (¼)', 100], ['pizza entière', 'pizzas entières', 400]]],
  [/^lait (demi|entier|ecreme|a \d|de grand)(?!.*poudre)/, [['verre', 'verres', 200], ['bol', 'bols', 250]]],
  [/^(yaourt|lait fermente)/, [['pot', 'pots', 125]]],
  [/^fromage blanc/, [['portion', 'portions', 100]]],
  [/^fromage frais type petit suisse/, [['petit-suisse', 'petits-suisses', 60]]],
  [/^(creme dessert|creme aux oeufs|creme caramel|riz au lait|gateau de (semoule|riz))/, [['pot', 'pots', 125]]],
  [/^fromage fondu en portion/, [['portion', 'portions', 17]]],
  [/^fromage fondu en tranchettes/, [['tranche', 'tranches', 20]]],
  [/^mozzarella/, [['boule', 'boules', 125]]],
  [/^(emmental|comte|gruyere|parmesan).*rape/, [['poignée', 'poignées', 20]]],
  [/^(emmental|comte|gruyere|camembert|brie|coulommiers|raclette|cantal|tomme|reblochon|roquefort|bleu|feta|parmesan|mimolette|edam|gouda|beaufort|morbier|munster|saint|fromage (de chevre|de brebis|a pate))/, [['portion', 'portions', 30]]],
  [/^beurre a/, [['noisette', 'noisettes', 5], ['portion individuelle', 'portions individuelles', 10]]],
  [/^huile/, [['c. à soupe', 'c. à soupe', 13], ['c. à café', 'c. à café', 4]]],
  [/^(mayonnaise|ketchup|moutarde|vinaigrette)/, [['c. à soupe', 'c. à soupe', 15]]],
  [/^(creme (\d|ou specialite a base de creme legere)|specialite a base de creme legere)/, [['c. à soupe', 'c. à soupe', 15]]],
  [/^sauce (vinaigrette|crudites|salade|kebab|burger|algerienne|samourai|barbecue|bearnaise|caesar|au poivre|pesto|soja|hollandaise|cocktail|tartare|aioli|curry|andalouse|moutarde)/, [['c. à soupe', 'c. à soupe', 15]]],
  [/^sucre/, [['morceau', 'morceaux', 6], ['c. à café', 'c. à café', 5]]],
  [/^miel/, [['c. à café', 'c. à café', 7], ['c. à soupe', 'c. à soupe', 20]]],
  [/^confiture/, [['c. à café', 'c. à café', 8], ['c. à soupe', 'c. à soupe', 20]]],
  [/^(pate a tartiner|beurre de cacahuete)/, [['c. à soupe', 'c. à soupe', 15]]],
  [/^chocolat.*tablette/, [['carré', 'carrés', 5]]],
  [/^(amande|noisette|noix|cacahuete|pistache|melange de fruits)(?! de coco)/, [['poignée', 'poignées', 30]]],
  [/^chips/, [['petit paquet', 'petits paquets', 30], ['poignée', 'poignées', 15]]],
  [/^biscuit.*aperitif|^biscuit ou cracker/, [['poignée', 'poignées', 20]]],
  [/^(biscuit|cookie|petit beurre|sable|galette bretonne)/, [['biscuit', 'biscuits', 10]]],
  [/^madeleine/, [['madeleine', 'madeleines', 25]]],
  [/^barre/, [['barre', 'barres', 25]]],
  [/^(glace|creme glacee|sorbet)/, [['boule', 'boules', 50]]],
  [/^crepe, nature/, [['crêpe', 'crêpes', 45]]],
  [/^(cola|limonade|boisson|soda|the glace)/, [['canette (33 cl)', 'canettes (33 cl)', 330], ['verre', 'verres', 200]]],
  [/^(jus|nectar|smoothie)/, [['verre', 'verres', 200]]],
  [/^biere/, [['demi (25 cl)', 'demis (25 cl)', 250], ['canette (33 cl)', 'canettes (33 cl)', 330]]],
  [/^(vin|champagne)/, [['verre', 'verres', 100]]],
  [/^cidre/, [['verre', 'verres', 200]]],
  [/^cafe expresso/, [['expresso', 'expressos', 40]]],
  [/^(cafe|the)\b(?!.*(moulu|poudre|soluble|feuille|grain))/, [['tasse', 'tasses', 150]]]
];
const DRINK = /^(lait (demi|entier|ecreme|a \d|de grand)|jus|nectar|smoothie|cola|limonade|boisson|soda|the |cafe|biere|vin |vin$|cidre|champagne|eau )/;
const isDrink = n => DRINK.test(n) && !/poudre|moulu|en grains|soluble|lyophilis/.test(n);
const OFF_U = { bar: 'barre', serving: 'portion', piece: 'pièce', slice: 'tranche', cup: 'tasse', can: 'canette', bottle: 'bouteille', cookie: 'biscuit', pack: 'paquet', packet: 'paquet', tablet: 'comprimé', scoop: 'dose', capsule: 'capsule' };
const plu = w => /[sxz]$/.test(w) ? w : w.replace(/^(\S+)/, '$1s');
/* portion déclarée par le fabricant (« 1 barre (35 g) », « 30 g ») */
function portionUnit(P) {
  const m = String(P.label || '').trim().match(/^1\s+([a-zàâçéèêëîïôûùüÿœ’' -]{2,22}?)\s*(\(|$)/i);
  let s = m ? m[1].trim().toLowerCase() : 'portion';
  s = OFF_U[s] || s;
  if (/^(g|gr|ml|cl|x|unite)$/.test(s)) s = 'portion';
  return { s, p: plu(s), g: P.g };
}
/* paquet / canette / pot d'un lot, d'après la quantité nette (« 6 x 125 g », « 33 cl ») */
function packUnit(food) {
  const q = String(food.qty || '').toLowerCase().replace(/,/g, '.'), cv = (v, x) => x === 'kg' || x === 'l' ? v * 1000 : x === 'cl' ? v * 10 : v;
  let m = q.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/), g = 0, multi = false;
  if (m) { g = cv(+m[2], m[3]); multi = +m[1] > 1; } else if ((m = q.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/))) g = cv(+m[1], m[2]);
  const ml = un(food) === 'ml';
  if (!(g > 0) || g > (ml ? 1000 : 250)) return null;
  const s = ml ? (g <= 330 ? 'canette' : 'bouteille') : multi ? 'unité' : 'paquet';
  return { s, p: plu(s), g: Math.round(g), pk: true };
}
/* unités proposées pour un aliment ; la dernière = g ou ml */
function unitsFor(food) {
  const L = [];
  if (food.src === 'ciqual') {
    const n = norm(food.name), r = PORTIONS.find(([re]) => re.test(n));
    if (r) for (const [s, p, g1, g2] of r[1]) L.push({ s, p, g: g2 != null && !/\bcrue?s?\b/.test(n) ? g2 : g1 });
  } else {
    if (food.portion && food.portion.g > 0) L.push(portionUnit(food.portion));
    const pk = packUnit(food); if (pk && !L.some(x => Math.abs(x.g - pk.g) < 1)) L.push(pk);
  }
  L.push({ s: un(food), p: un(food), g: 1, base: true });
  return L;
}
const fmtN = n => n === .5 ? '½' : n === .25 ? '¼' : n === .75 ? '¾' : n % 1 === .5 && n < 20 ? Math.floor(n) + '½' : fk(Math.round(n * 100) / 100);
const unitWord = (u, n) => n >= 2 ? u.p : u.s;
function qtyText(e) {
  const unit = e.unit || 'g', g = fk(Math.round(e.g * 10) / 10) + ' ' + unit;
  return e.u && e.n ? `${fmtN(e.n)} ${unitWord(e.u, e.n)} · ${g}` : g;
}
/* « 2 bananes », « 200 g de riz », « 1/2 avocat », « 1 c. à soupe d'huile », « 33 cl coca » */
const UW = /^(tranches?|pots?|bols?|verres?|tasses?|assiettes?|portions?|parts?|poignees?|morceaux?|carres?|boules?|canettes?|bouteilles?|rondelles?|boites?|sachets?|paquets?|unites?|c\.? ?a\.? ?(?:s|soupe|c|cafe)\b|cuill?ere?s? a (?:soupe|cafe)|cs|cc)\.?\s*(de |d'|d’|du |des )?/;
function parseQty(q) {
  const all = String(q || '').trim();
  const m = all.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|[½¼¾])(?=\s|kg\b|g\b|gr\b|ml\b|cl\b|l\b|$)\s*/i);
  if (!m) return { n: null, g: null, w: '', rest: all };
  const fr = { '½': .5, '¼': .25, '¾': .75 }, raw = m[1];
  let n = fr[raw] ?? (raw.includes('/') ? +raw.split('/')[0] / +raw.split('/')[1] : parseFloat(raw.replace(',', '.'))), g = null, w = '', s = all.slice(m[0].length);
  const mu = s.match(/^(kg|g|gr|grammes?|ml|cl|l)\b\.?\s*(de |d'|d’|du |des )?/i);
  if (mu) { const x = mu[1].toLowerCase(); g = x === 'kg' || x === 'l' ? n * 1000 : x === 'cl' ? n * 10 : n; n = null; s = s.slice(mu[0].length); }
  else { const mw = norm(s).match(UW); if (mw) { w = /^(cs|c\.? ?a\.? ?s|cuil.*soupe)/.test(mw[1]) ? 'c. a soupe' : /^(cc|c\.? ?a\.? ?c|cuil.*cafe)/.test(mw[1]) ? 'c. a cafe' : mw[1]; s = s.slice(mw[0].length); } else s = s.replace(/^(de |d'|d’)/i, ''); }
  if (!(n > 0 || g > 0) || !s.trim()) return { n: null, g: null, w: '', rest: all };
  return { n, g, w, rest: s.trim() };
}
/* quantité par défaut : ce que tu as tapé, sinon ta dernière fois, sinon 1 portion, sinon 100 g */
function defQty(food, U, P, recent) {
  const base = U.length - 1;
  if (P && P.g) return { ui: base, n: P.g };
  if (P && P.n) {
    const w = P.w ? norm(P.w).replace(/[sx]$/, '').slice(0, 8) : '';
    let i = w ? U.findIndex(x => !x.base && norm(x.s).startsWith(w)) : -1;
    if (i < 0) i = U.findIndex(x => !x.base && (!x.pk || x.g <= 500));
    return i >= 0 ? { ui: i, n: P.n } : { ui: base, n: 100 };
  }
  if (recent && food.lastU) { const i = U.findIndex(x => !x.base && x.s === food.lastU); if (i >= 0) return { ui: i, n: food.lastN || 1 }; }
  if (recent && food.lastG) return { ui: base, n: food.lastG };
  /* un paquet entier n'est proposé d'office que s'il est petit (barre, canette…) */
  const ml = un(food) === 'ml', i = U.findIndex(x => !x.base && (!x.pk || x.g <= (ml ? 500 : 80)));
  return i >= 0 ? { ui: i, n: 1 } : { ui: base, n: 100 };
}

/* ---------- aliments : Ciqual (local) + Open Food Facts ---------- */
let ciq = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('chargement ' + src)); document.head.appendChild(s); }); }
async function loadCiqual() { if (!ciq) { if (!window.J2_CIQUAL) await loadScript('ciqual.js'); ciq = window.J2_CIQUAL.map(r => ({ n: norm(r[0]), r })); } return ciq; }
const ciqFood = r => ({ name: r[0], brand: '', src: 'ciqual', code: '', grp: (window.J2_CIQUAL_GROUPS || [])[r[8]] || '', portion: null, unit: isDrink(norm(r[0])) ? 'ml' : 'g',
  per: { kcal: r[1], p: r[2] ?? 0, c: r[3] ?? 0, f: r[4] ?? 0, su: r[5], fi: r[6], sel: r[7] } });
const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux', 'et', 'en', 'un', 'une', 'avec', 'sans']);
/* mots du quotidien → noms Ciqual */
const SYN = [[/\b(coca|pepsi)( cola)?\b/g, 'cola'], [/\bnutella\b/g, 'pate a tartiner'], [/\b(spaghettis?|coquillettes?|tagliatelles?|pennes?|fusillis?|macaronis?|nouilles?)\b/g, 'pates'],
  [/\bjambon blanc\b/g, 'jambon cuit'], [/\b(blancs? de poulet|escalopes? de poulet)\b/g, 'poulet filet'], [/\bice tea\b/g, 'boisson the'], [/\bred ?bull\b/g, 'boisson energisante'],
  [/\bdanette\b/g, 'creme dessert'], [/\b(kiri|vache qui rit)\b/g, 'fromage fondu portion'], [/\bpetits? suisses?\b/g, 'petit suisse'], [/\bpdt\b/g, 'pomme de terre'],
  /* matières grasses et sauces (v26) : les noms Ciqual ne disent pas « crème fraîche », « crème liquide », « gruyère râpé »… */
  [/\bcremes? fraiches? (legere|allegee)s?\b/g, 'creme legere epaisse'], [/\bcremes? (fraiches?|epaisses?)( epaisses?)?\b/g, 'creme 30% epaisse'], [/\bcremes? entieres?\b/g, 'creme 30%'],
  [/\bcremes? (liquides?|fluides?|a cuisiner|de cuisine|cuisine)\b/g, 'creme fluide'], [/\b(gruyere|emmental|emmenthal|comte|mozzarella|parmesan|cheddar)s? rapes?\b/g, '$1'],
  [/\bsauces? blanches?\b/g, 'sauce kebab'], [/\bhuiles? (de friture|de cuisson|de table|vegetales?)\b/g, 'huile vegetale'], [/\bmayo\b/g, 'mayonnaise']];
const synq = q => SYN.reduce((a, [re, r]) => a.replace(re, r), norm(q));
const toksOf = q => synq(q).split(/[\s,'’()]+/).filter(t => (t.length > 1 || /\d/.test(t)) && !STOP.has(t));
function matchScore(n, toks) {
  let sc = 0;
  for (const t of toks) {
    let w = t, i = n.indexOf(t), pen = 0;
    if (i < 0 && t.length > 3 && /[sx]$/.test(t)) { w = t.slice(0, -1); i = n.indexOf(w); pen = 1.5; }
    if (i < 0) return null;
    const nx = n[i + w.length] || ' ';
    sc += (i === 0 ? 6 : /[^a-z0-9]/.test(n[i - 1]) ? 3 : 1) - pen + (/[^a-z0-9]/.test(nx) ? .5 : 0) + (nx === ',' ? .3 : 0);
  }
  return sc;
}
/* aliments les plus courants : en tête des résultats */
const POP = /^(creme 30% mg, epaisse|omelette nature|poulet, filet sans peau grille|riz blanc, cuit|pates seches, standard, cuites|banane, chair sans peau, crue|pomme, chair et peau, crue|poire, chair et peau, crue|lait demi-ecreme \(aliment moyen\)|oeuf cru|oeuf dur|pain blanc \(|pain \(aliment moyen\)|jambon cuit, superieur$|boeuf, steak hache 5%|yaourt ou lait fermente, nature$|fromage blanc, nature, 0% mg$|beurre a 80% mg minimum, doux$|huile d.olive|flocons d.avoine$|pomme de terre, bouillie|saumon, cuit, sans precision|thon, au naturel|avocat|amande, avec peau|chocolat noir 50|emmental ou emmenthal$|cola, sucre$|jus d.orange, pur jus|cafe, non instantane, sans sucres|the infuse|compote de pomme, preemballee|pain de mie blanc, preemballe$|sucre blanc|miel|pate a tartiner chocolat|lentille, bouillie|carotte, crue|tomate ronde, crue|courgette, chair et peau, cuite|brocoli, cuit a la vapeur|haricot vert, cuit$|fraise, crue|kiwi|orange, chair|clementine|mangue, chair sans peau, sans noyau, crue$|muesli \(aliment moyen\)|cereales pour petit dejeuner \(aliment moyen\)|croissant, sans precision|biere "coeur de marche"|vin rouge)/;
const STARCH = /^(riz|pates|semoule|quinoa|boulgour|ble|lentille|pois chiche|haricots? (blanc|rouge))/;
function searchCiq(q) {
  const toks = toksOf(q); if (!toks.length || !ciq) return [];
  const baby = toks.some(t => t.startsWith('bebe')), out = [];
  for (const x of ciq) {
    const sc = matchScore(x.n, toks); if (sc == null) continue;
    const n = x.n;
    out.push([x, sc - n.length / 30 + (/\bcrue?s?\b|\bcuite?s?\b/.test(n) ? .3 : 0) + (/aliment moyen/.test(n) ? .5 : 0) + (POP.test(n) ? 1.5 : 0)
      + (STARCH.test(n) && /\bcuite?s?\b|bouilli/.test(n) ? 1 : 0) + (PORTIONS.some(([re]) => re.test(n)) ? 1 : 0) - (!baby && /bebe|infantile|nourrisson/.test(n) ? 5 : 0)]);
  }
  return out.sort((a, b) => b[1] - a[1]).slice(0, 40).map(a => ciqFood(a[0].r));
}
const OFF_FIELDS = 'code,product_name,product_name_fr,generic_name_fr,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,image_front_small_url,nutriscore_grade,quantity';
function offFood(p) {
  const n = p.nutriments || {};
  const kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null);
  if (kcal == null) return null;
  const brand = (Array.isArray(p.brands) ? p.brands.join(', ') : String(p.brands || '')).replace(/\bxx:/g, '').split(',')[0].trim();
  const unit = /^(ml|cl|l)$/i.test(p.serving_quantity_unit || '') || /\d\s*(ml|cl|l)\b/i.test(String(p.quantity || '')) ? 'ml' : 'g';
  let sq = parseFloat(p.serving_quantity);
  if (!(sq > 0)) { const m = String(p.serving_size || '').match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i); if (m) sq = parseFloat(m[1].replace(',', '.')); }
  return { unit, name: p.product_name_fr || p.product_name || p.generic_name_fr || 'Produit sans nom', brand, src: 'off', code: String(p.code || ''),
    per: { kcal: Math.round(kcal), p: r1(n.proteins_100g), c: r1(n.carbohydrates_100g), f: r1(n.fat_100g), su: n.sugars_100g != null ? r1(n.sugars_100g) : null, fi: n.fiber_100g != null ? r1(n.fiber_100g) : null, sel: n.salt_100g != null ? r1(n.salt_100g) : null },
    portion: sq > 0 && sq < 2000 ? { g: sq, label: p.serving_size || fk(sq) + ' ' + unit } : null,
    img: p.image_front_small_url || '', nutri: /^[a-e]$/.test(p.nutriscore_grade || '') ? p.nutriscore_grade : '', qty: p.quantity || '' };
}
async function offProduct(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${OFF_FIELDS}&lc=fr`);
  if (!r.ok && r.status !== 404) throw new Error('Open Food Facts : erreur ' + r.status);
  const d = await r.json().catch(() => ({}));
  return d.status === 1 && d.product ? offFood({ ...d.product, code: d.product.code || code }) : null;
}
async function offSearch(q) {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=fr&page_size=24&fields=${OFF_FIELDS}`);
  if (!r.ok) throw new Error('Open Food Facts : erreur ' + r.status);
  const d = await r.json();
  return (d.hits || []).map(offFood).filter(Boolean);
}

/* ---------- scan de code-barres (natif sur Android, ZXing WebAssembly sur iPhone) ---------- */
let det = null, stream = null, loopOn = false;
async function detector() {
  if (det) return det;
  const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window) {
    try { const sup = await window.BarcodeDetector.getSupportedFormats(); if (sup.includes('ean_13')) return (det = new window.BarcodeDetector({ formats: F.filter(f => sup.includes(f)) })); } catch (e) { /* polyfill */ }
  }
  if (!window.BarcodeDetectionAPI) await loadScript('vendor/barcode-detector.js');
  const api = window.BarcodeDetectionAPI;
  api.prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? new URL('vendor/' + path, location.href).href : prefix + path } });
  return (det = new api.BarcodeDetector({ formats: F }));
}
function stopCam() { loopOn = false; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
/* v40 : J.pickFiles garde l'input dans la page (sur iPhone, la photo prise avec l'appareil photo n'arrivait sinon jamais) */
function pickImage(capture = true) {
  return J.pickFiles({ accept: 'image/*', capture: capture ? 'environment' : '' }).then(L => L[0] || null);
}
function openScan() {
  J.openSheet(`<div class="sh"><b class="h2">Scanner un produit</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="scanbox"><video id="scv" playsinline muted autoplay></video><i class="scf"></i><p class="scs" id="scs">Ouverture de la caméra…</p></div>
    <div class="btns2"><button class="ghost" data-act="scanCode">Taper le code</button><button class="ghost" data-act="scanPhoto">${ic('camera')}Photo du code</button></div>
    <p class="tx" style="margin-top:12px">Les valeurs viennent d’Open Food Facts, la base collaborative des produits.</p>`, 'full scan');
  J.sheetCleanup = stopCam;
  startCam();
}
async function startCam() {
  const st = $('#scs');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotFoundError' });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const v = $('#scv'); if (!v) { stopCam(); return; }
    v.srcObject = stream; await v.play().catch(() => {});
    if (st) st.textContent = 'Vise le code-barres';
    let d;
    try { d = await detector(); } catch (e) { stopCam(); if (st) st.textContent = 'Lecteur de code-barres non chargé (connexion ?) : tape le code.'; return; }
    loopOn = true; let busy = false;
    const step = async () => {
      if (!loopOn) return;
      if (!busy && v.readyState >= 2) {
        busy = true;
        try { const r = await d.detect(v); if (r && r[0] && r[0].rawValue && loopOn) { found(r[0].rawValue); return; } } catch (e) { /* image suivante */ }
        busy = false;
      }
      setTimeout(step, 160);
    };
    step();
  } catch (e) {
    stopCam();
    if (st) st.textContent = e.name === 'NotAllowedError' ? 'Caméra refusée : autorise-la dans les réglages du téléphone, ou prends une photo du code.' : 'Caméra indisponible : prends une photo du code ou tape-le.';
  }
}
function found(code) { stopCam(); if (navigator.vibrate) navigator.vibrate(60); J.closeSheet(); lookup(code); }
async function lookup(code) {
  code = String(code).replace(/\D/g, '');
  if (code.length < 8) { J.toast('Code-barres invalide'); return; }
  J.openSheet(`<div class="loading"><i></i><p>Recherche du produit ${esc(code)}…</p></div>`);
  try {
    const f = await offProduct(code);
    if (!$('#sheets .loading')) return;
    if (f) { const R = D().foodRecent.find(x => x.src === 'off' && x.code === f.code); foodSheet(R ? { ...f, lastG: R.lastG, lastN: R.lastN, lastU: R.lastU } : f, { recent: !!R }); } else unknownProduct(code);
  } catch (e) {
    J.openSheet(`<div class="sh"><b class="h2">Pas de réponse</b></div><p class="tx">${esc(navigator.onLine ? e.message : 'Pas de connexion internet : le scan a besoin du réseau pour trouver le produit.')}</p><button class="btn plain wide" data-act="sheetClose">OK</button>`);
  }
}
function unknownProduct(code) {
  J.openSheet(`<div class="sh"><b class="h2">Produit inconnu</b></div><p class="tx">Le code ${esc(code)} n’est pas dans Open Food Facts. Entre les valeurs de l’étiquette (pour 100 g)${J.ai && J.ai.offer() ? ' ou laisse l’IA les lire sur une photo' : ''}.</p>
    <div class="stack">${J.ai && J.ai.offer() ? `<button class="btn wide" data-act="aiLabel" data-code="${esc(code)}">Photo de l’étiquette (IA)</button>` : ''}<button class="ghost wide" data-act="fManual" data-code="${esc(code)}">Saisir à la main</button></div>`);
}

/* ---------- fiche aliment : quantité en unités (« 2 bananes ») ou en grammes ---------- */
let fd = null;
function foodSheet(food, o = {}) {
  const U = unitsFor(food);
  let d;
  if (o.edit) { const e = o.edit, i = e.u ? U.findIndex(x => !x.base && x.s === e.u.s) : -1; d = i >= 0 ? { ui: i, n: e.n } : e.u ? (U.splice(U.length - 1, 0, { ...e.u }), { ui: U.length - 2, n: e.n }) : { ui: U.length - 1, n: e.g }; }
  else d = defQty(food, U, o.hint, o.recent);
  fd = { food, U, ui: d.ui, n: d.n, meal: o.meal || mealNow(), k: o.k || curDay(), edit: o.edit || null };
  J.openSheet(foodHtml(), 'top fds');
}
const fdU = () => fd.U[fd.ui];
const fdG = () => { const u = fdU(); return u.base ? fd.n : fd.n * u.g; };
const fdQ = () => { const u = fdU(); return u.base ? null : { n: fd.n, u }; };
const macroLine = v => `Protéines <b>${fk(v.p)} g</b> · Glucides <b>${fk(v.c)} g</b> · Lipides <b>${fk(v.f)} g</b>${v.fi != null ? ` · Fibres <b>${fk(v.fi)} g</b>` : ''}`;
function fdQuick() {
  const u = fdU(), ml = un(fd.food) === 'ml';
  const V = u.base ? (ml ? [100, 200, 250, 330, 500] : [50, 100, 150, 200, 250]) : [.5, 1, 2, 3, 4];
  return V.map(v => `<button class="chip ${v === fd.n ? 'on' : ''}" data-act="fdV" data-v="${v}">${u.base ? fk(v) + ' ' + un(fd.food) : fmtN(v)}</button>`).join('');
}
function fdEq() { const u = fdU(), g = fdG(); return u.base ? '' : `${fmtN(fd.n)} ${unitWord(u, fd.n)} ≈ ${fk(Math.round(g))} ${un(fd.food)}`; }
function nrow(label, key, unit, strong) {
  const { food } = fd, per = food.per, v = per[key];
  if (v == null && !strong) return '';
  const val = x => x == null ? '–' : key === 'kcal' ? fk(Math.round(x)) : fk(r1(x));
  return `<tr class="${strong ? 'st' : ''}"><th>${label}</th><td>${val(v)}<small>${unit}</small></td>${food.portion ? `<td>${val(v == null ? null : v * food.portion.g / 100)}<small>${unit}</small></td>` : ''}</tr>`;
}
function foodHtml() {
  const { food, edit } = fd, P = food.portion, u = un(food), v = scaled(food.per, fdG());
  return `<div class="sh fhead"><div class="t"><b class="h2">${esc(food.name)}</b><p class="fsub">${esc([food.brand, food.qty, SRC[food.src]].filter(Boolean).join(' · '))}</p></div>
      ${food.img ? `<img class="fimg" src="${esc(food.img)}" alt="" width="64" height="64" onerror="this.remove()">` : ''}${food.nutri ? `<span class="nutri n-${food.nutri}">${food.nutri.toUpperCase()}</span>` : ''}<button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="fd-k"><b id="fdk">${fk(v.kcal)}</b><span>kcal</span></div>
    <p class="fd-m" id="fdm">${macroLine(v)}</p>
    ${fd.U.length > 1 ? `<div class="chips fdu" role="group" aria-label="Unité">${fd.U.map((x, i) => `<button class="chip ${i === fd.ui ? 'on' : ''}" data-act="fdU" data-i="${i}">${x.base ? (u === 'ml' ? 'En ml' : 'En grammes') : esc(x.s) + ' · ' + fk(x.g) + ' ' + u}</button>`).join('')}</div>` : ''}
    <div class="qty"><button class="icb f" data-act="fdStep" data-d="-1" aria-label="Moins">−</button><input class="inp big" id="fdq" type="text" inputmode="decimal" value="${fdU().base ? fk(fd.n) : fmtN(fd.n)}" data-in="fdq" autocomplete="off" aria-label="Quantité"><span class="qu" id="fdqu">${esc(fdU().base ? u : unitWord(fdU(), fd.n))}</span><button class="icb f" data-act="fdStep" data-d="1" aria-label="Plus">+</button></div>
    <p class="qeq" id="fdeq">${fdEq()}</p>
    <div class="chips fdv" id="fdv">${fdQuick()}</div>
    <div class="seg segw fdmeal" role="group" aria-label="Repas">${MEALS.map(([k]) => `<button class="${k === fd.meal ? 'on' : ''}" data-act="fdMeal" data-m="${k}">${MEALS_S[k]}</button>`).join('')}</div>
    <button class="btn wide plain fdok" data-act="fdAdd">${edit ? 'Enregistrer' : 'Ajouter'}</button>
    ${edit ? '<button class="ghost wide red" style="margin-top:8px" data-act="fdDel">Retirer du journal</button>' : ''}
    <details class="nutd"><summary>Valeurs nutritionnelles</summary>
      <table class="ntab"><thead><tr><th></th><th>100 ${u}</th>${P ? `<th>Portion<small>${esc(P.label)}</small></th>` : ''}</tr></thead><tbody>
      ${nrow('Calories', 'kcal', ' kcal', true)}${nrow('Protéines', 'p', ' g', true)}${nrow('Glucides', 'c', ' g', true)}${nrow('dont sucres', 'su', ' g')}${nrow('Lipides', 'f', ' g', true)}${nrow('Fibres', 'fi', ' g')}${nrow('Sel', 'sel', ' g')}
      </tbody></table></details>`;
}
/* met à jour la fiche sans la reconstruire (le champ garde le clavier) */
function fdRefresh(full) {
  const u = fdU(), v = scaled(fd.food.per, fdG()), set = (id, h) => { const el = $('#' + id); if (el) el.innerHTML = h; };
  set('fdk', fk(v.kcal)); set('fdm', macroLine(v)); set('fdeq', fdEq()); set('fdv', fdQuick());
  set('fdqu', esc(u.base ? un(fd.food) : unitWord(u, fd.n)));
  if (full) { const i = $('#fdq'); if (i) i.value = u.base ? fk(fd.n) : fmtN(fd.n); document.querySelectorAll('[data-act="fdU"]').forEach(b => b.classList.toggle('on', +b.dataset.i === fd.ui)); }
}
function manualSheet(code = '', name = '', meal = mealNow()) {
  J.openSheet(`<div class="sh"><b class="h2">Aliment manuel</b></div><p class="tx">Valeurs pour 100 g (sur l’étiquette).</p>
    <label class="field-l" for="mf-n">Nom</label><input class="inp" id="mf-n" type="text" value="${esc(name)}" autocomplete="off" placeholder="ex. Barre protéinée chocolat">
    <div class="g4">${[['kcal', 'kcal'], ['p', 'Protéines'], ['c', 'Glucides'], ['f', 'Lipides']].map(([k, l]) => `<div><label class="field-l" for="mf-${k}">${l}</label><input class="inp" id="mf-${k}" type="text" inputmode="decimal" autocomplete="off"></div>`).join('')}</div>
    <div class="g2"><div><label class="field-l" for="mf-fi">Fibres <small>(facultatif)</small></label><input class="inp" id="mf-fi" type="text" inputmode="decimal" autocomplete="off"></div><div><label class="field-l" for="mf-por">Portion <small>(g, facultatif)</small></label><input class="inp" id="mf-por" type="text" inputmode="decimal"></div></div>
    <label class="field-l" for="mf-g">Quantité mangée (g)</label><input class="inp" id="mf-g" type="text" inputmode="decimal" value="100">
    <input type="hidden" id="mf-code" value="${esc(code)}"><input type="hidden" id="mf-meal" value="${esc(meal)}">
    <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="mfOk">Ajouter</button></div>`, 'top');
}

/* ---------- recherche d'aliments : récents + Ciqual (hors ligne) + produits de marque (auto) ---------- */
let fs = null, fsT = 0;
function openFoodSearch(meal) {
  fs = { q: '', meal: meal || mealNow(), list: [], off: null, offQ: '', loading: false, err: '', ciqErr: '' };
  const aiOk = J.ai && J.ai.offer();
  J.openSheet(`<div class="pk-top"><div class="sh"><b class="h2">Ajouter un aliment</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <div class="fsrch"><div class="search">${ic('search')}<input class="inp" id="fsq" type="search" placeholder="2 œufs, 150 g de riz, skyr…" data-in="fsq" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="Rechercher un aliment"></div><button class="icb" data-act="fScan" aria-label="Scanner un code-barres">${ic('scan')}</button></div></div>
    <div class="pk-list" id="fsl"></div>
    <div class="pk-foot"><div class="${aiOk ? 'btns2' : ''}" style="margin:0">${aiOk ? `<button class="ghost" data-act="fAI">${ic('camera')}Repas en photo</button>` : ''}<button class="ghost${aiOk ? '' : ' wide'}" data-act="fManual">${ic('edit')}Créer un aliment</button></div></div>`, 'full');
  J.sheetCleanup = () => { fs = null; clearTimeout(fsT); };
  const inp = $('#fsq'); if (inp) inp.focus({ preventScroll: true });
  fsRender();
  loadCiqual().then(() => { if (fs) fsRender(); }).catch(() => { if (fs) { fs.ciqErr = 'Table Ciqual indisponible hors ligne (ouvre l’app une fois avec internet).'; fsRender(); } });
}
function fsRow(f, P, recent) {
  const i = fs.list.push(recent ? { ...f, _r: 1 } : f) - 1, U = unitsFor(f), d = defQty(f, U, P, recent), u = U[d.ui], g = u.base ? d.n : d.n * u.g;
  const q = qtyText({ unit: un(f), g, n: u.base ? null : d.n, u: u.base ? null : u });
  return `<button class="xr" data-act="fsPick" data-i="${i}"><div class="t"><b>${esc(f.name)}</b><span>${esc([f.brand, q].filter(Boolean).join(' · '))}</span></div><span class="kc"><b>${fk(Math.round((f.per.kcal || 0) * g / 100))}</b><small>kcal</small></span></button>`;
}
function fsRender() {
  if (!fs) return;
  const el = $('#fsl'); if (!el) return;
  const P = parseQty(fs.q), q = P.rest.trim(), R = D().foodRecent;
  fs.list = [];
  let h = '';
  if (!q) {
    h = R.length ? '<p class="lb grp">Récents</p>' + R.slice(0, 25).map(r => fsRow(r, null, true)).join('')
      : `<div class="empty"><b>Cherche un aliment</b>Plus de 3 300 aliments (table Ciqual de l’Anses), même sans internet, et les produits de marque. Tape le nombre ou les grammes devant : « 2 bananes », « 200 g de riz ».</div>`;
  } else {
    const toks = toksOf(q), RM = R.filter(r => matchScore(norm(r.name + ' ' + (r.brand || '')), toks) != null).slice(0, 4);
    if (RM.length) h += '<p class="lb grp">Récents</p>' + RM.map(r => fsRow(r, P, !P.n && !P.g)).join('');
    h += '<p class="lb grp">Aliments</p>';
    if (fs.ciqErr) h += `<p class="fs-none">${esc(fs.ciqErr)}</p>`;
    else if (!ciq) h += '<div class="loading sm"><i></i><p>Chargement de la table…</p></div>';
    else { const C = searchCiq(q).slice(0, 15); h += C.length ? C.map(f => fsRow(f, P)).join('') : '<p class="fs-none">Rien dans la table Ciqual : essaie un mot plus simple.</p>'; }
    h += '<p class="lb grp">Produits de marque</p>';
    if (fs.loading) h += '<div class="loading sm"><i></i><p>Recherche Open Food Facts…</p></div>';
    else if (fs.err) h += `<p class="fs-none">${esc(fs.err)}</p>`;
    else if (fs.off && fs.offQ === q) h += fs.off.length ? fs.off.slice(0, 15).map(f => fsRow(f, P)).join('') : '<p class="fs-none">Aucun produit trouvé : le plus sûr, c’est de scanner le code-barres.</p>';
    else h += `<p class="fs-none">${q.length < 3 ? 'Tape au moins 3 lettres.' : 'Recherche…'}</p>`;
  }
  el.innerHTML = h;
}
async function fsOff() {
  if (!fs) return;
  const q = parseQty(fs.q).rest.trim(); if (q.length < 3) return;
  if (!navigator.onLine) { fs.err = 'Pas de connexion : produits de marque indisponibles (les aliments ci-dessus marchent sans internet).'; fsRender(); return; }
  fs.loading = true; fs.err = ''; fsRender();
  try { const res = await offSearch(q); if (!fs || parseQty(fs.q).rest.trim() !== q) return; fs.off = res; fs.offQ = q; }
  catch (e) { if (fs) fs.err = navigator.onLine ? e.message : 'Pas de connexion internet.'; }
  if (fs) { fs.loading = false; fsRender(); }
}

/* ---------- vues ---------- */
let navDay = null;
const curDay = () => navDay || dkey(Date.now());
const bar = (v, t) => `<div class="kbar"><i style="width:${t ? Math.min(100, Math.round(v / t * 100)) : 0}%"></i></div>`;
function profileCard(txt) {
  return `<button class="card pcta" data-act="nav" data-to="profil">${ic('user')}<span class="t"><b>Complète ton profil</b><span>${txt || 'Poids, âge, taille : pour calculer tes calories et suivre ta sèche ou ta prise de masse.'}</span></span><span class="go">→</span></button>`;
}
function ring(eaten, tg) {
  const R = 50, C = 2 * Math.PI * R, p = tg ? Math.min(1, eaten / tg.kcal) : 0, left = tg ? Math.round(tg.kcal - eaten) : 0, over = tg && left < 0;
  return `<div class="ring${over ? ' over' : ''}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rg-t" cx="60" cy="60" r="${R}"/>${p > 0.005 ? `<circle class="rg-p" cx="60" cy="60" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/>` : ''}</svg>
    <div class="rg-c">${tg ? `<b>${fk(Math.abs(left))}</b><span>${over ? 'kcal en trop' : 'kcal restantes'}</span>` : `<b>${fk(Math.round(eaten))}</b><span>kcal</span>`}</div></div>`;
}
function recentQty(r) {
  const U = unitsFor(r), u = r.lastU ? U.find(x => !x.base && x.s === r.lastU) : null, n = r.lastN || 1, g = u ? n * u.g : (r.lastG || 100);
  return { g, q: u ? { n, u } : null, txt: u ? `${fmtN(n)} ${unitWord(u, n)}` : `${fk(g)} ${un(r)}`, kcal: Math.round((r.per.kcal || 0) * g / 100) };
}
function recentStrip() {
  const R = D().foodRecent.slice(0, 10); if (!R.length) return '';
  return `<p class="lb grp">Ajout rapide</p><div class="fqs">${R.map((r, i) => { const q = recentQty(r); return `<button class="fq" data-act="fQuick" data-i="${i}" aria-label="Ajouter ${esc(short(r.name))} : ${esc(q.txt)}"><span class="t"><b>${esc(short(r.name))}</b><span>${esc(q.txt)} · ${fk(q.kcal)} kcal</span></span><i aria-hidden="true">+</i></button>`; }).join('')}</div>`;
}
function journal(list) {
  if (!list.length) return `<div class="card empty jempty"><b>Rien de noté</b>Ajoute ce que tu manges : recherche, code-barres ou ajout rapide.</div>`;
  return MEALS.map(([m, l]) => {
    const L = list.filter(x => x.meal === m); if (!L.length) return '';
    return `<div class="jm"><b>${l}</b><span>${fk(Math.round(totals(L).kcal))} kcal</span></div>
    <div class="card jl">${L.map(x => `<button class="frow" data-act="fEdit" data-id="${x.id}"><span class="t"><b>${esc(x.name)}</b><span>${esc([x.brand, qtyText(x)].filter(Boolean).join(' · '))}</span></span><span class="k">${fk(x.kcal)}</span></button>`).join('')}</div>`;
  }).join('');
}
/* ---------- eau : verres de 25 cl, objectif 35 ml par kg ---------- */
const GLASS = 250;
const waterGoal = () => { const kg = kgNow(); return kg ? Math.min(4500, Math.max(1500, Math.round(kg * 35 / GLASS) * GLASS)) : 2000; };
const litres = ml => fk(Math.round(ml / 10) / 100) + ' L';
function waterCard(day) {
  const ml = D().water[day] || 0, goal = waterGoal(), n = Math.max(goal / GLASS, Math.ceil(ml / GLASS)), full = Math.floor(ml / GLASS);
  return `<div class="sec"><span class="lb ink">Eau</span><span class="dim" style="font-size:12.5px">${ml >= goal ? 'Objectif atteint ✓' : 'Objectif ' + litres(goal)}</span></div>
  <div class="card wat"><div class="wat-t"><b class="big">${litres(ml)}</b><span>${plural(full, 'verre')} de 25 cl</span></div>
    <div class="wgl">${Array.from({ length: n }, (_, i) => `<button class="${i < full ? 'on' : ''}" data-act="waterSet" data-d="${day}" data-v="${i < full && i === full - 1 ? i * GLASS : (i + 1) * GLASS}" aria-label="${i < full ? 'Enlever' : 'Boire'} : ${litres((i + 1) * GLASS)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l-1.6 15.2A2 2 0 0 1 14.4 21H9.6a2 2 0 0 1-2-1.8z"/><path class="wl" d="M7.2 10h9.6l-1 9.1a1 1 0 0 1-1 .9H9.2a1 1 0 0 1-1-.9z"/></svg></button>`).join('')}</div>
    <div class="wbt"><button class="ghost sm" data-act="waterAdd" data-d="${day}" data-v="-250" aria-label="Enlever un verre" ${ml ? '' : 'disabled'}>−</button><button class="ghost sm" data-act="waterAdd" data-d="${day}" data-v="250">+ 25 cl</button><button class="ghost sm" data-act="waterAdd" data-d="${day}" data-v="500">+ 50 cl</button></div></div>`;
}
/* fibres du jour : « au moins » quand une partie des aliments n'indique pas ses fibres */
function fibRow(T) {
  const g = fiberGoal(), part = T.kcal > 0 && T.fiK < T.kcal * 0.7;
  return `<button class="fibr" data-act="art" data-id="fibres" aria-label="Fibres : ${fk(Math.round(T.fi))} g sur ${g} g. En savoir plus"><span>Fibres</span><b>${part ? '≥ ' : ''}${fk(Math.round(T.fi))}<small> / ${g} g</small></b>${bar(T.fi, g)}${part ? '<small class="fp">certains aliments n’indiquent pas leurs fibres</small>' : ''}</button>`;
}
function vNut(k) {
  navDay = k && /^\d{4}-\d\d-\d\d$/.test(k) ? k : dkey(Date.now());
  const day = navDay, isToday = day === dkey(Date.now()), list = dayFood(day), T = totals(list), tg = targets(day), wa = weekAvg(), wb = wa && tg ? weekBal() : null;
  const mac = [['p', 'Protéines'], ['c', 'Glucides'], ['f', 'Lipides']], aiOk = !!(J.ai && J.ai.offer());
  return `${J.head('Nutrition', '', { coach: true })}
  <div class="dnav"><button class="icb f" data-act="nutDay" data-d="-1" aria-label="Jour précédent">${ic('left')}</button>
    <button class="dl" data-act="nutDay" data-d="0">${isToday ? 'Aujourd’hui' : esc(DF.day.format(fromKey(day)))}</button>
    <button class="icb f" data-act="nutDay" data-d="1" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>${ic('right')}</button></div>
  ${prof() ? '' : profileCard()}
  ${J.hook('tip', 'nut')}
  <div class="card kcal2">
    <div class="krow">${ring(T.kcal, tg)}
      <div class="kst">${tg ? `<button class="kgo" data-act="goalSheet" aria-label="Objectif : ${fk(tg.kcal)} kcal, modifier"><span>Objectif ${ic('edit')}</span><b>${fk(tg.kcal)}</b><small>${goalSrcTxt(tg)}</small></button>${planStat(day)}` : `<div><span>Mangé</span><b>${fk(Math.round(T.kcal))}</b></div>`}</div></div>
    ${tg ? balRow(day) : ''}
    <div class="macros">${mac.map(([m, l]) => `<div><span>${l}</span><b>${fk(Math.round(T[m]))}${tg ? `<small> / ${tg[m]} g</small>` : '<small> g</small>'}</b>${tg ? bar(T[m], tg[m]) : ''}</div>`).join('')}</div>
    ${list.length ? fibRow(T) : ''}
    ${J.moves ? J.moves.ringRow(day) : ''}
  </div>
  <div class="addb"><button class="as" data-act="fSearch">${ic('search')}<span>Ajouter<span class="lg"> un aliment</span></span></button><button class="icb" data-act="fScan" aria-label="Scanner un code-barres">${ic('scan')}</button>${aiOk ? `<button class="icb" data-act="fAI" aria-label="Repas en photo (IA)">${ic('camera')}</button>` : ''}</div>
  ${recentStrip()}
  ${journal(list)}
  ${waterCard(day)}
  ${J.courses ? J.courses.nutCard() : ''}
  ${isToday ? J.hook('nutExtra', day) : ''}
  ${wa ? `<div class="sec"><span class="lb ink">7 derniers jours</span><span class="dim" style="font-size:12.5px">${wb ? `${plural(wb.n, 'jour')} complet${wb.n > 1 ? 's' : ''}` : `${plural(wa.jours, 'jour')} noté${wa.jours > 1 ? 's' : ''}`}</span></div>
  <div class="card"><div class="kpis3"><div><b>${fk(wb ? wb.kcal : wa.kcal)}</b><span>kcal / jour</span></div><div><b>${wb ? kSign(wb.avg) : '–'}</b><span>${wb ? balWord(wb.avg) : 'bilan'} / jour</span></div><div><b>${wb ? wb.p : wa.p} g</b><span>protéines / jour</span></div></div>
    ${wb ? `<button class="tline kb-w" data-act="balInfo" data-d="${day}">≈ ${kgWk(wb.avg)} kg par semaine à ce rythme${wa.jours > wb.n ? ` · ${plural(wa.jours - wb.n, 'jour')} pas noté${wa.jours - wb.n > 1 ? 's' : ''} en entier, pas compté${wa.jours - wb.n > 1 ? 's' : ''}` : ''}</button>` : tg ? '<p class="tline">Bilan : il faut au moins un jour noté en entier (la moitié de ton objectif).</p>' : ''}</div>` : ''}
  <p class="src">Valeurs : Anses, table Ciqual 2025 · Open Food Facts (ODbL). Les poids des unités (1 banane, 1 tranche…) sont des moyennes.</p>`;
}
function wChart(el, from) {
  if (!el) return;
  const pts = D().weights.filter(w => w.t >= from).slice(-60);
  if (pts.length < 2) { el.innerHTML = '<p class="dim" style="font-size:13px">La courbe apparaît dès 2 pesées.</p>'; return; }
  const W = Math.max(240, Math.round(el.clientWidth)), H = 150, pl = 4, pr = 4, pt = 10, pb = 22;
  let y0 = Math.min(...pts.map(p => p.kg)), y1 = Math.max(...pts.map(p => p.kg)); if (y1 - y0 < 1) { y0 -= .5; y1 += .5; }
  const py = (y1 - y0) * .15; y0 -= py; y1 += py;
  const x0 = pts[0].t, x1 = pts[pts.length - 1].t;
  const X = t => pl + (t - x0) / (x1 - x0 || 1) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.kg).toFixed(1)).join(' ');
  const ph = D().phase, tgt = ph && ph.targetKg && ph.targetKg > y0 && ph.targetKg < y1 ? `<line class="tg" x1="0" x2="${W}" y1="${Y(ph.targetKg).toFixed(1)}" y2="${Y(ph.targetKg).toFixed(1)}"/><text class="ax" x="${W - pr}" y="${(Y(ph.targetKg) - 4).toFixed(1)}" text-anchor="end">objectif ${fk(ph.targetKg)}</text>` : '';
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids">
    <path class="ar" d="${d} L${X(x1).toFixed(1)} ${H - pb} L${X(x0).toFixed(1)} ${H - pb} Z"/><line class="base" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>${tgt}
    <path class="ln" d="${d}"/>${pts.map(p => `<circle class="pt" cx="${X(p.t).toFixed(1)}" cy="${Y(p.kg).toFixed(1)}" r="2.6"/>`).join('')}
    <text class="ax" x="${pl}" y="${H - 6}">${DF.short.format(x0)}</text><text class="ax" x="${W - pr}" y="${H - 6}" text-anchor="end">${DF.short.format(x1)}</text></svg>`;
}
function vBody() {
  const p = prof(), ph = D().phase, tg = targets(), kg = kgNow(), W = D().weights;
  let h = J.suiviHead('body');
  if (!p) h += profileCard();
  if (ph) {
    const P = PH[ph.type], day = phaseDay(ph), dk = kg != null && ph.startKg ? kg - ph.startKg : null, tr = trend(ph.start);
    const rest = ph.targetKg && kg ? ph.targetKg - kg : null, rv = ph.type === 'reverse' && tg ? tg.rev : null;
    const rl = ph.type === 'maintien' || ph.type === 'reverse' ? '' : ' · ' + (ph.rate === 'perso' && typeof ph.pct === 'number' ? 'sur mesure' : (P.rates[ph.rate] || Object.values(P.rates)[0])[1].toLowerCase());
    h += `<div class="card phase">
      <div class="lrow"><span class="lb ink">${P.l}${rl}</span><span class="dim phs"><span class="hide-s">depuis le </span>${esc(DF.short.format(ph.start))}</span></div>
      <div class="phd"><span>${rv ? 'Semaine' : 'Jour'}</span><b>${rv ? Math.min(rv.wk, rv.of) + '<small>/' + rv.of + '</small>' : day}</b></div>
      <div class="kpis3">
        <div><b>${dk != null ? sign(dk) + ' kg' : '–'}</b><span>depuis le début</span></div>
        <div><b>${tr != null ? sign(tr, 2) : '–'}</b><span>kg / semaine${tg && (ph.type === 'seche' || ph.type === 'masse') ? ' (visé ' + sign(tg.weekly, 2) + ')' : ''}</span></div>
        ${rv ? `<div><b>${fk(rv.to)}</b><span>kcal à la fin (maintien)</span></div>` : `<div><b>${rest != null ? (Math.abs(rest) < .1 ? 'Atteint' : sign(rest) + ' kg') : '–'}</b><span>${ph.targetKg ? 'objectif ' + fk(ph.targetKg) + ' kg' : 'pas d’objectif'}</span></div>`}
      </div>
      ${tg ? `<p class="tline">${fk(tg.kcal)} kcal · P ${tg.p} g · G ${tg.c} g · L ${tg.f} g par jour${tg.brk ? ' · <b>pause diète</b>' : ''}</p>` : ''}
      ${J.hook('bodyPhase', ph)}
      <div class="btns2"><button class="ghost" data-act="nav" data-to="${ph.type === 'reverse' ? 'objectif' : 'profil'}">Modifier</button><button class="ghost" data-act="phEnd">Finir la phase</button></div>
    </div>`;
  } else {
    h += `<div class="card"><b class="h2">Démarre un suivi</b><p class="dim" style="margin:6px 0 14px;font-size:13.5px">Compte tes jours de sèche ou de prise de masse, avec tes calories et tes macros calculées.</p>
      <div class="stack">${PICK.map(k => `<button class="btn wide ${k === 'maintien' ? 'lt' : ''}" data-act="phNew" data-t="${k}">${PH[k].l}</button>`).join('')}</div>
      <button class="ghost wide" style="margin-top:10px" data-act="nav" data-to="objectif">${ic('cal')}Planifier avec une date</button></div>`;
  }
  h += `<div class="sec"><span class="lb ink">Poids</span><button class="lk" data-act="wAdd">+ Pesée</button></div>
    <div class="card">${kg ? `<div class="lrow" style="align-items:baseline;margin-bottom:10px"><b class="big">${fk(kg)} kg</b><span class="dim" style="font-size:12.5px">${W.length ? esc(DF.day.format(W[W.length - 1].t)) : 'profil'}</span></div>` : ''}
      <div class="chart" id="wchart"></div>
      ${W.length ? `<div class="wlist">${W.slice(-6).reverse().map(w => `<div><span>${esc(DF.day.format(w.t))}</span><b>${fk(w.kg)} kg</b><button class="icb" data-act="wDel" data-t="${w.t}" aria-label="Supprimer la pesée">${ic('x')}</button></div>`).join('')}</div>` : ''}</div>`;
  J.after(() => wChart($('#wchart'), ph ? Math.min(ph.start, Date.now() - 30 * 864e5) : Date.now() - 90 * 864e5));
  h += J.hook('bodyMid');
  h += measureCard();
  if (p) {
    const A = ACT.find(a => a[0] === p.act) || ACT[2];
    h += `<div class="opts bd-pf"><button class="opt two" data-act="nav" data-to="profil">${ic('user')}<span style="flex:1">Profil &amp; objectif<small>${p.sex === 'f' ? 'Femme' : 'Homme'} · ${ageNow()} ans · ${p.cm} cm · ${esc(A[1].toLowerCase())}${tg ? ` · maintien ≈ ${fk(tg.tdee)} kcal` : ''}</small></span>${ic('right')}</button></div>`;
  }
  if (D().phases.length) h += `<div class="sec"><span class="lb ink">Phases passées</span></div><div class="card" style="padding:6px 16px">${D().phases.slice().reverse().map(x => `<div class="pastph"><b>${PH[x.type] ? PH[x.type].l : x.type}</b><span>${esc(DF.short.format(x.start))} → ${esc(DF.short.format(x.end))} · ${plural(Math.round((dayStart(x.end) - dayStart(x.start)) / 864e5) + 1, 'jour')}${x.startKg && x.endKg ? ' · ' + sign(x.endKg - x.startKg) + ' kg' : ''}</span></div>`).join('')}</div>`;
  return h;
}
/* ---------- mensurations (cm) ---------- */
const MS = [['waist', 'Tour de taille', 'au nombril'], ['hips', 'Hanches', 'le plus large'], ['chest', 'Poitrine', 'sous les aisselles'], ['arm', 'Bras', 'contracté'], ['thigh', 'Cuisse', 'le plus large']];
function measureCard() {
  const L = D().measures, last = L[L.length - 1], first = L[0];
  const head = `<div class="sec"><span class="lb ink">Mensurations</span><button class="lk" data-act="msAdd">+ Mesures</button></div>`;
  if (!last) return head + `<button class="card empty msr0" data-act="msAdd"><b>Mètre ruban</b>En sèche, le tour de taille dit souvent mieux que la balance si tu perds du gras.</button>`;
  return head + `<div class="card msr"><div class="msg2">${MS.map(([k, l]) => { const W = L.filter(x => x[k] != null), lk = W[W.length - 1], f0 = W[0], v = lk ? lk[k] : null, d = lk && f0 !== lk ? v - f0[k] : null;
    return `<div><span>${l}</span><b>${v != null ? fk(v) + ' cm' : '–'}</b>${d ? `<small class="${(k === 'waist' || k === 'hips') === d < 0 ? 'up' : 'dn'}">${sign(d)} cm</small>` : ''}</div>`; }).join('')}</div>
    <p class="msd">Dernière mesure : ${esc(DF.day.format(last.t))}${L.length > 1 ? ` · écarts depuis le ${esc(DF.short.format(first.t))}` : ''}</p></div>`;
}
function msSheet() {
  const last = {}; for (const x of D().measures) for (const [k] of MS) if (x[k] != null) last[k] = x[k];
  J.openSheet(`<div class="sh"><b class="h2">Mensurations</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">En cm, le matin à jeun, mètre ruban à plat sans serrer. Laisse vide ce que tu ne mesures pas.</p>
    <div class="msf">${MS.map(([k, l, h]) => `<label for="ms-${k}"><b>${l}</b><small>${h}</small></label><input class="inp" id="ms-${k}" type="text" inputmode="decimal" placeholder="${last[k] != null ? fk(last[k]) : 'cm'}" autocomplete="off">`).join('')}</div>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="msSave">Enregistrer</button></div>`, 'top');
}
let pf = null;
function pfInit(type) {
  const p = prof() || {}, ph = D().phase;
  pf = { sex: p.sex || '', age: p.sex ? ageNow() : '', cm: p.cm || '', kg: kgNow() || '', act: p.act || 1.55, type: type || (ph ? ph.type : 'maintien'), rate: ph ? ph.rate : 'normale', pct: ph && typeof ph.pct === 'number' ? ph.pct : null, target: ph && ph.targetKg ? ph.targetKg : '' };
  if (!PICK.includes(pf.type)) pf.type = 'maintien';
  if (!PH[pf.type].rates[pf.rate] && !(pf.rate === 'perso' && pf.pct != null && ph && ph.type === pf.type)) { const R = Object.keys(PH[pf.type].rates); pf.rate = R.includes('normale') ? 'normale' : R[0]; }
  if (minorCut()) pf.rate = 'douce';
}
/* moins de 18 ans : en sèche, déficit doux seulement (on grandit encore) */
const minorPf = () => { const a = num(pf && pf.age); return a != null && a < 18; };
const minorCut = () => !!pf && pf.type === 'seche' && minorPf();
function pfPreview() {
  const c = calc({ sex: pf.sex, age: num(pf.age), ageT: Date.now(), cm: num(pf.cm), act: pf.act, bm: prof() && prof().bm }, num(pf.kg), pf.type, pf.rate, pf.rate === 'perso' && pf.pct != null ? pf.pct : undefined);
  if (!c) return '<p class="dim" style="font-size:13px">Remplis sexe, âge, taille et poids pour voir tes calories.</p>';
  const d = z10(c.kcal - c.tdee);
  return `<div class="kpis3"><div><b>${fk(c.tdee)}</b><span>kcal de maintien</span></div><div><b>${kSign(d)}</b><span>${d < 0 ? 'déficit' : d > 0 ? 'surplus' : 'maintien'} / jour</span></div><div><b>${fk(c.kcal)}</b><span>kcal / jour visées</span></div></div>
    <p class="tline">${d ? `≈ ${kgWk(d)} kg par semaine · ` : ''}Protéines ${c.p} g · Glucides ${c.c} g · Lipides ${c.f} g</p>`;
}
function vProfil() {
  if (!pf) pfInit();
  const first = !prof();
  const P = PH[pf.type];
  return `${first ? `${J.head('Ton profil', '', { sub: 'Bienvenue sur J2shape' })}
      <p class="dim" style="font-size:14px;margin-bottom:6px">Ton poids, ton âge et ta taille servent à calculer tes calories, tes macros et ton suivi de sèche ou de prise de masse. Tout reste sur ton téléphone.</p>`
    : J.head('Profil &amp; objectif', '', { back: true, small: 'Profil' })}
  <label class="field-l">Sexe</label>
  <div class="seg segw">${[['h', 'Homme'], ['f', 'Femme']].map(([k, l]) => `<button class="${pf.sex === k ? 'on' : ''}" data-act="pfSet" data-k="sex" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="g3">${[['age', 'Âge', 'ans', 'numeric'], ['cm', 'Taille', 'cm', 'numeric'], ['kg', 'Poids', 'kg', 'decimal']].map(([k, l, u, m]) => `<div><label class="field-l" for="pf-${k}">${l} <small>(${u})</small></label><input class="inp" id="pf-${k}" type="text" inputmode="${m}" value="${esc(pf[k] === '' ? '' : String(pf[k]).replace('.', ','))}" data-in="pf" data-k="${k}" autocomplete="off"></div>`).join('')}</div>
  <label class="field-l">Activité</label>
  <div class="opts">${ACT.map(([v, l, d]) => `<button class="opt two" data-act="pfSet" data-k="act" data-v="${v}"><span style="flex:1">${l}<small>${d}</small></span>${pf.act === v ? ic('check') : ''}</button>`).join('')}</div>
  <label class="field-l">Objectif</label>
  <div class="seg segw">${PICK.map(k => `<button class="${pf.type === k ? 'on' : ''}" data-act="pfSet" data-k="type" data-v="${k}">${PH[k].l}</button>`).join('')}</div>
  ${pf.type !== 'maintien' ? `<div class="chips wrap">${Object.entries(P.rates).filter(([k]) => !minorCut() || k === 'douce').map(([k, r]) => `<button class="chip ${pf.rate === k ? 'on' : ''}" data-act="pfSet" data-k="rate" data-v="${k}">${r[1]} · ${r[2]}</button>`).join('')}${pf.rate === 'perso' && pf.pct != null ? `<button class="chip on" data-act="nav" data-to="objectif">Sur mesure · ${pctTxt(pf.pct)}</button>` : ''}</div>
  ${minorCut() ? '<p class="minor-n">Tu as moins de 18 ans : déficit doux seulement. Tu grandis encore, alors mange assez, dors bien et bouge. Si tu veux perdre du poids, parles-en à un adulte ou à un médecin.</p>' : ''}
  <button class="lk pfplan" data-act="nav" data-to="objectif">${ic('cal')}Choisir une date et calculer le bon rythme ›</button>
  <label class="field-l" for="pf-target">Poids visé <small>(kg, facultatif)</small></label><input class="inp" id="pf-target" type="text" inputmode="decimal" value="${esc(String(pf.target || '').replace('.', ','))}" data-in="pf" data-k="target" autocomplete="off">` : ''}
  <div class="card" id="pfprev" style="margin-top:16px">${pfPreview()}</div>
  <button class="btn wide" style="margin-top:16px" data-act="pfSave">${first ? 'Commencer' : 'Enregistrer'}</button>
  ${first ? '<button class="ghost wide" style="margin-top:8px" data-act="pfLater">Plus tard</button>' : `${(B => B ? `<div class="opts" style="margin-top:12px"><button class="opt two" data-act="bmInfo">${ic('flame')}<span style="flex:1">Métabolisme de base ≈ ${fk(Math.round(B.kcal))} kcal<small>${esc(BMF[B.fx])} · ${B.fx === 'hen' ? 'voir le calcul' : 'voir le calcul, ou mettre ton chiffre'}</small></span>${ic('right')}</button></div>` : '')(bmrOf(prof(), kgNow()))}
  <p class="src">Dépense moyenne = métabolisme de base × ton niveau d’activité ; la dépense de chaque jour (pas, sport) est dans Nutrition → « Dépense du jour ». Ce sont des estimations : ajuste selon l’évolution de ton poids sur 2 à 3 semaines.</p>`}`;
}

/* ---------- feuille « Objectif calories » ---------- */
let gs = null;
function goalSheet() {
  const G = goalOf(), t = targets();
  gs = { mode: G.mode, kcal: Math.round(G.kcal || (t ? t.auto : 2200)), daily: G.daily };
  gsRender();
}
function gsWeek() {
  const t = targets(); if (!t) return '';
  const w = (gs.kcal - t.tdee) * 7 / 7700;
  const d = z10(gs.kcal - t.tdee);
  return `Ta dépense moyenne est d’environ ${fk(t.tdee)} kcal : avec ${fk(gs.kcal)} kcal, ${d ? `${d < 0 ? 'déficit' : 'surplus'} de <b>${fk(Math.abs(d))} kcal par jour</b>, soit` : 'tu restes au maintien,'} ≈ <b>${sign(w, 2)} kg par semaine</b>${gs.kcal < (prof().sex === 'f' ? 1200 : 1500) ? '. <b class="red">Très bas</b> : en dessous de ' + (prof().sex === 'f' ? '1 200' : '1 500') + ' kcal, demande l’avis d’un professionnel.' : '.'}`;
}
/* objectif automatique d'aujourd'hui selon « Suivre ma dépense du jour » (sans enregistrer) */
function gsAuto(daily) {
  const t = targets(); if (!t) return null;
  const p = prof(), floor = p.sex === 'f' ? 1200 : 1500, E = daily && J.moves ? J.moves.dayBurn(dkey(Date.now())) : null;
  const A = ACT.find(a => a[0] === p.act) || ACT[2], ph = D().phase;
  const phTxt = t.r ? `, puis ${pctTxt(t.r)} pour ta ${PH[ph.type].l.toLowerCase()}` : '';
  const gap = (k, dep) => { const d = z10(k - dep); return d ? ` : un ${d < 0 ? 'déficit' : 'surplus'} de <b>${fk(Math.abs(d))} kcal par jour</b> (≈ ${kgWk(d)} kg par semaine)` : ''; };
  if (E && E.total) { const k = Math.max(floor, round10(E.total * (1 + t.r))); return { kcal: k, unit: 'kcal aujourd’hui', txt: `Ta dépense du jour (TDEE ≈ ${fk(E.total)} kcal) : métabolisme + pas + sport + digestion${phTxt}${gap(k, E.total)}. Elle change chaque jour.` }; }
  return { kcal: t.auto, unit: 'kcal / jour', txt: `Ta dépense moyenne (≈ ${fk(t.tdee)} kcal) : métabolisme × ton activité (${esc(A[1].toLowerCase())})${phTxt}${gap(t.auto, t.tdee)}. Modifiable dans ton profil.` };
}
function gsRender() {
  const t = targets(), a = gsAuto(gs.daily);
  J.openSheet(`<div class="sh"><b class="h2">Objectif calories</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="seg segw" style="margin-top:0"><button class="${gs.mode === 'auto' ? 'on' : ''}" data-act="gsMode" data-v="auto">Calculé pour moi</button><button class="${gs.mode === 'perso' ? 'on' : ''}" data-act="gsMode" data-v="perso">Je choisis</button></div>
    ${gs.mode === 'auto' ? (a ? `<div class="gsv"><b class="big" id="gsn">${fk(a.kcal)}</b><span id="gsu">${a.unit}</span></div><p class="tx" id="gst">${a.txt}</p>`
      : `<p class="tx" style="margin-top:12px">Complète ton profil pour un calcul automatique.</p>`)
    : `<div class="gsk"><button class="icb f" data-act="gsStep" data-d="-50" aria-label="Moins 50 kcal">−</button><label class="gsi"><input class="inp" id="gsk" type="text" inputmode="numeric" value="${gs.kcal}" data-in="gsk" aria-label="Calories par jour" autocomplete="off"><span>kcal / jour</span></label><button class="icb f" data-act="gsStep" data-d="50" aria-label="Plus 50 kcal">+</button></div>
      <p class="tx" id="gsw">${t ? gsWeek() : ''}</p>`}
    <p class="lb grp">Dépense du jour</p>
    <button class="chk" data-act="gsDaily"><span class="sw ${gs.daily ? 'on' : ''}" id="gssw"></span><span>Suivre ma dépense du jour <small>pas (NEAT), sport, séances de l’app</small></span></button>
    <p class="tx gsx" id="gsx">${gsDailyTxt()}</p>
    <button class="btn wide" data-act="gsSave">Enregistrer</button>`, 'top');
}
function gsDailyTxt() {
  if (!gs.daily) return gs.mode === 'auto' ? 'Objectif fixe : tes pas et ton sport s’affichent sans le changer (ton niveau d’activité compte déjà une moyenne).' : 'Tes pas et ton sport s’affichent sans changer l’objectif.';
  return gs.mode === 'auto' ? 'Plus tu bouges, plus tu peux manger. Note tes pas (le soir) et ton sport ; sans pas notés, on compte une journée calme (4 000 pas).'
    : 'Tes pas au-delà de 4 000 et ton sport s’ajoutent chaque jour à ton objectif.';
}

/* ---------- feuille « Métabolisme de base » (v37) : le calcul écrit avec tes chiffres ; adultes : % de gras ou ton chiffre ---------- */
let bm = null;   /* brouillon : { m: 'auto' | 'bf' | 'kc', bf, kc } */
const bmDraft = () => bm.m === 'bf' ? { m: 'bf', bf: num(bm.bf) } : bm.m === 'kc' ? { m: 'kc', kc: num(String(bm.kc).replace(/\s/g, '')) } : null;
const BMW = {
  mif: 'Formule Mifflin-St Jeor : la plus fiable chez l’adulte d’après les études, souvent juste à ± 10 %. Un autre site te donne un autre chiffre ? Il utilise sûrement Harris-Benedict, plus ancienne.',
  hen: 'Moins de 18 ans : formule de Henry, faite pour les 10-18 ans (Mifflin a été établie sur des adultes). Pas de réglage à la main avant 18 ans.',
  kat: 'Katch-McArdle part de ta masse maigre (muscles, os, organes) : plus juste si tu es très musclé ou très sec, si ton % est fiable. Une balance peut se tromper de ± 5 % de gras (≈ ± 80 kcal).',
  own: 'Le plus juste si ton chiffre a été mesuré (calorimétrie chez un diététicien ou un médecin). Celui d’une balance est lui aussi un calcul.'
};
function bmLine(B, p, kg) {
  const f = v => fk(Math.round(v * 10) / 10), K = `<b>${fk(Math.round(B.kcal))} kcal</b>`;
  if (B.fx === 'own') return `Ton chiffre : ${K}. Il ne suit plus ton poids : change-le si ton poids bouge beaucoup.`;
  if (B.fx === 'kat') return `Masse maigre : ${f(kg)} kg − ${fk(B.bf)} % de gras = ${f(B.ffm)} kg<br>370 + 21,6 × ${f(B.ffm)} = ${K}`;
  if (B.fx === 'hen') return p.sex === 'f' ? `9,4 × ${f(kg)} kg + 249 × ${fk(p.cm / 100)} m + 462 = ${K}` : `15,6 × ${f(kg)} kg + 266 × ${fk(p.cm / 100)} m + 299 = ${K}`;
  return `10 × ${f(kg)} kg + 6,25 × ${p.cm} cm − 5 × ${B.age} ans ${p.sex === 'f' ? '− 161' : '+ 5'} = ${K}`;
}
function bmBody() {
  const p = prof(), kg = kgNow(), d = bmDraft(), ok = bm.m === 'auto' || bmOk(d), A = bmrOf(p, kg, null), B = ok ? bmrOf(p, kg, d) : A;
  const act = p.act || 1.55, L = ACT.find(a => a[0] === act), far = ok && bm.m !== 'auto' && B.fx !== 'hen' && Math.abs(B.kcal - A.kcal) > A.kcal * 0.2;
  return { n: Math.round(B.kcal), html: `${ok ? '' : `<p class="tx"><b class="red">${bm.m === 'bf' ? 'Entre ton % de gras (de 3 à 60).' : 'Entre ton chiffre (de 800 à 4 000 kcal).'}</b> En attendant, le calcul :</p>`}
    <p class="bm-c">${bmLine(B, p, kg)}</p>
    ${far ? `<p class="tx"><b class="red">C’est loin du calcul (${fk(Math.round(A.kcal))} kcal) : vérifie ${bm.m === 'bf' ? 'ton %' : 'ton chiffre'}.</b></p>` : ''}
    <p class="tx">${BMW[B.fx]}</p>
    <p class="tx">Ta dépense moyenne = ${fk(Math.round(B.kcal))} × ${fk(act)} (${L ? esc(L[1].toLowerCase()) : 'ton activité'}) = <b>${fk(Math.round(B.kcal * act))} kcal</b>. Ta dépense du jour = ${fk(Math.round(B.kcal))} + tes pas + ton sport + la digestion.</p>` };
}
function bmSheet() {
  const p = prof(); if (!p || !kgNow()) { J.go('profil'); return; }
  const o = bmOk(p.bm) ? p.bm : null;
  bm = { m: o ? o.m : 'auto', bf: o && o.bf ? String(o.bf).replace('.', ',') : '', kc: o && o.kc ? String(o.kc) : '' };
  bmRender();
}
function bmRender() {
  const minor = (ageNow() ?? 30) < 18, I = bmBody(), A = bmrOf(prof(), kgNow(), null);
  J.openSheet(`<div class="sh"><b class="h2">Métabolisme de base</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="gsv"><b class="big" id="bmn">${fk(I.n)}</b><span>kcal / jour</span></div>
    <p class="tx">Ce que ton corps brûle au repos complet, sur 24 h : cœur, cerveau, respiration, organes, chaleur. C’est la plus grosse part de ta dépense.</p>
    ${minor ? '' : `<div class="seg segw">${[['auto', 'Calculé'], ['bf', '% de gras'], ['kc', 'Mon chiffre']].map(([k, l]) => `<button class="${bm.m === k ? 'on' : ''}" data-act="bmMode" data-v="${k}">${l}</button>`).join('')}</div>
    ${bm.m === 'bf' ? `<label class="gsi bm-i"><input class="inp" id="bmi" type="text" inputmode="decimal" value="${esc(bm.bf)}" placeholder="15" data-in="bm" data-k="bf" aria-label="Ton pourcentage de gras" autocomplete="off"><span>% de gras (balance, pince, DEXA)</span></label>`
      : bm.m === 'kc' ? `<label class="gsi bm-i"><input class="inp" id="bmi" type="text" inputmode="numeric" value="${esc(bm.kc)}" placeholder="${Math.round(A.kcal)}" data-in="bm" data-k="kc" aria-label="Ton métabolisme de base en kcal" autocomplete="off"><span>kcal / jour, mesuré</span></label>` : ''}`}
    <div id="bmx">${I.html}</div>
    ${minor ? '<button class="btn wide" data-act="sheetClose">OK</button>' : '<button class="btn wide" data-act="bmSave">Enregistrer</button>'}`, 'top');
}
const bmUpd = () => { const I = bmBody(), n = $('#bmn'), x = $('#bmx'); if (n) n.textContent = fk(I.n); if (x) x.innerHTML = I.html; };

/* ---------- accueil, réglages ---------- */
J.on('homeTop', () => {
  const p = prof(), ph = D().phase, tg = targets();
  if (!p) return profileCard();
  const T = totals(dayFood(dkey(Date.now()))), kg = kgNow();
  return `<div class="hgrid">
    <button class="card hc" data-act="nav" data-to="nut"><span class="lb">Calories</span><b class="big">${fk(Math.round(T.kcal))}</b><small>${tg ? '/ ' + fk(tg.kcal) + ' kcal' : 'kcal'}</small>${tg ? bar(T.kcal, tg.kcal) : ''}${tg ? (p => `<small class="hc-d">${p ? `${p < 0 ? 'déficit' : 'surplus'}\u00a0${kSign(p)}/j` : 'maintien'}</small>`)(z10(tg.kcal - Math.round(tg.dep))) : ''}</button>
    <button class="card hc" data-act="nav" data-to="body"><span class="lb">${ph ? PH[ph.type].l : 'Poids'}</span><b class="big">${ph ? 'J' + phaseDay(ph) : kg ? fk(kg) : '–'}</b><small>${ph ? (kg ? fk(kg) + ' kg' : '') + (kg && ph.startKg ? ' · ' + sign(kg - ph.startKg) + ' kg' : '') : 'kg'}</small></button>
  </div>${J.moves ? `<div class="card hdep">${J.moves.ringRow(dkey(Date.now()))}</div>` : ''}`;
});
J.on('settings', () => `<div class="sec"><span class="lb ink">Profil</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="nav" data-to="profil"><div class="t"><b>Profil &amp; objectif</b><span>${prof() ? esc(`${prof().sex === 'f' ? 'Femme' : 'Homme'} · ${ageNow()} ans · ${prof().cm} cm · ${fk(kgNow())} kg`) : 'Poids, âge, taille, activité'}</span></div>${ic('right')}</button></div>`);
/* l'app s'ouvre toujours sur l'accueil : le profil est proposé par une carte en haut de l'accueil */
J.on('input', (k, t) => {
  if (k === 'fsq' && fs) {
    fs.q = t.value; clearTimeout(fsT);
    const q = parseQty(fs.q).rest.trim();
    if (q.length >= 3 && q !== fs.offQ) { fs.off = null; fs.err = ''; fsT = setTimeout(fsOff, 700); }
    fsRender();
  } else if (k === 'fdq' && fd) { const v = num(String(t.value).replace('½', '.5').replace('¼', '.25').replace('¾', '.75')); fd.n = v && v > 0 ? v : 0; fdRefresh(); }
  else if (k === 'pf' && pf) { pf[t.dataset.k] = t.value.trim() === '' ? '' : (num(t.value) ?? pf[t.dataset.k]); const el = $('#pfprev'); if (el) el.innerHTML = pfPreview(); }
  else if (k === 'bm' && bm) { bm[t.dataset.k] = t.value; bmUpd(); }
  else if (k === 'gsk' && gs) { const v = num(t.value.replace(/\s/g, '')); if (v > 0) { gs.kcal = Math.round(v); const w = $('#gsw'); if (w) w.innerHTML = gsWeek(); } }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !fs || !e.target.dataset || e.target.dataset.in !== 'fsq') return;
  e.preventDefault();
  clearTimeout(fsT); if (parseQty(fs.q).rest.trim() !== fs.offQ) { fs.off = null; fsOff(); } e.target.blur();
});

/* ---------- actions ---------- */
Object.assign(J.A, {
  nutDay: el => { const d = +el.dataset.d; const k = d === 0 ? dkey(Date.now()) : dkey(fromKey(curDay()) + d * 864e5 + 3 * 3600e3); location.replace('#/nut/' + k); },
  fScan: () => openScan(),
  fSearch: el => openFoodSearch(el.dataset.meal),
  fManual: el => manualSheet(el.dataset.code || '', fs && fs.q && !el.dataset.code ? parseQty(fs.q).rest : '', fs ? fs.meal : mealNow()),
  fEdit: el => { const e = dayFood(curDay()).find(x => x.id === el.dataset.id); if (!e) return; foodSheet({ unit: un(e), name: e.name, brand: e.brand, src: e.src, code: e.code, per: e.per, portion: e.portion, qty: e.qty || '' }, { meal: e.meal, k: curDay(), edit: e }); },
  fQuick: el => {
    const r = D().foodRecent[+el.dataset.i]; if (!r) return;
    const q = recentQty(r), k = curDay(), e = addFood(k, r, q.g, mealNow(), q.q);
    J.render(); if (navigator.vibrate && D().settings.vibrate) navigator.vibrate(20);
    J.toast(`${short(r.name)} · ${fk(e.kcal)} kcal`, '', { label: 'Annuler', fn: () => removeEntry(k, e.id) });
  },
  scanCode: async () => { stopCam(); const v = await J.promptText('Code-barres', '', { ph: '13 chiffres sous les barres', mode: 'numeric', ok: 'Chercher' }); if (v) lookup(v); },
  scanPhoto: async () => {
    const f = await pickImage(); if (!f) return;
    const st = $('#scs'); if (st) st.textContent = 'Lecture de la photo…';
    try { const bmp = await createImageBitmap(f); const r = await (await detector()).detect(bmp); if (r && r[0]) found(r[0].rawValue); else if (st) st.textContent = 'Aucun code lu : rapproche-toi, évite les reflets, ou tape le code.'; }
    catch (e) { if (st) st.textContent = 'Photo illisible : réessaie ou tape le code.'; }
  },
  fsPick: el => { const f = fs.list[+el.dataset.i]; if (!f) return; const meal = fs.meal, P = parseQty(fs.q); J.closeSheet(); foodSheet(f, { meal, hint: P.n || P.g ? P : null, recent: !!f._r }); },
  fdV: el => { fd.n = +el.dataset.v; fdRefresh(true); },
  fdU: el => {
    const g = fdG(), i = +el.dataset.i, u = fd.U[i]; fd.ui = i;
    fd.n = u.base ? Math.round(g) || 100 : Math.max(.5, Math.round(g / u.g * 2) / 2) || 1;
    fdRefresh(true);
  },
  fdStep: el => {
    const d = +el.dataset.d, u = fdU(), n = fd.n || 0;
    if (u.base) { const st = n < 30 ? 5 : n < 300 ? 10 : 50; fd.n = Math.max(st, Math.round((n + d * st) / st) * st); }
    else fd.n = d > 0 ? (n < 1 ? n + .5 : Math.floor(n) + 1) : (n > 1 ? Math.ceil(n) - 1 : .5);
    fdRefresh(true);
  },
  fdMeal: el => { fd.meal = el.dataset.m; document.querySelectorAll('[data-act="fdMeal"]').forEach(b => b.classList.toggle('on', b === el)); },
  fdAdd: () => {
    const g = Math.round(fdG() * 10) / 10, q = fdQ();
    if (!(g > 0)) { J.toast('Indique une quantité'); return; }
    const k = fd.k;
    if (fd.edit) {
      const e = fd.edit; Object.assign(e, { g, meal: fd.meal }, scaled(e.per, g));
      if (q) { e.n = q.n; e.u = { s: q.u.s, p: q.u.p, g: q.u.g }; } else { delete e.n; delete e.u; }
      remember(fd.food, g, q); J.save(true); J.toast('Modifié');
    } else { const e = addFood(k, fd.food, g, fd.meal, q); J.toast(`${short(fd.food.name)} · ${fk(e.kcal)} kcal`, '', { label: 'Annuler', fn: () => removeEntry(k, e.id) }); }
    fd = null; J.closeSheet();
    if (J.route[0] === 'nut' && curDay() === k) J.render(); else J.go('nut/' + k);
  },
  fdDel: () => { const k = fd.k, L = D().food[k] || []; D().food[k] = L.filter(x => x !== fd.edit); if (!D().food[k].length) delete D().food[k]; fd = null; J.save(true); J.closeSheet(); J.render(); },
  mfOk: () => {
    const v = id => num($('#mf-' + id).value), name = $('#mf-n').value.trim(), kcal = v('kcal'), g = v('g');
    if (!name || kcal == null) { J.toast('Nom et calories obligatoires'); return; }
    if (!(g > 0)) { J.toast('Indique la quantité mangée'); return; }
    const por = v('por'), code = $('#mf-code').value;
    const fi = v('fi');
    const food = { name, brand: '', src: 'manuel', code, per: { kcal: Math.round(kcal), p: r1(v('p')), c: r1(v('c')), f: r1(v('f')), ...(fi != null && fi >= 0 && fi < 100 ? { fi: r1(fi) } : {}) }, portion: por > 0 ? { g: por, label: fk(por) + ' g' } : null };
    const meal = $('#mf-meal').value || mealNow(), k = curDay(); addFood(k, food, g, meal);
    J.closeSheet(); J.toast('Ajouté au journal'); if (J.route[0] === 'nut') J.render(); else J.go('nut/' + k);
  },
  wAdd: async () => { const v = await J.promptText('Pesée du jour (kg)', kgNow() ? String(kgNow()).replace('.', ',') : '', { mode: 'decimal', ph: 'ex. 78,4', ok: 'Enregistrer' }); const kg = num(v); if (v == null) return; if (!(kg > 25 && kg < 350)) { J.toast('Poids invalide'); return; } addWeight(r1(kg)); J.toast('Pesée enregistrée'); J.render(); },
  wDel: async el => { if (!await J.ask('Supprimer cette pesée ?', '', 'Supprimer', true)) return; const t = +el.dataset.t; D().weights = D().weights.filter(w => w.t !== t); J.save(true); J.render(); },
  phNew: el => { pfInit(el.dataset.t); J.go('profil'); },
  phEnd: async () => { if (!await J.ask('Terminer la phase ?', 'Elle passe dans l’historique. Tes calories reviennent au maintien.', 'Terminer')) return; const ph = D().phase; D().phases.push({ ...ph, end: Date.now(), endKg: kgNow() }); D().phase = null; J.save(true); J.render(); },
  pfSet: el => {
    const k = el.dataset.k, v = el.dataset.v; pf[k] = k === 'act' ? +v : v;
    if (k === 'type') { const R = Object.keys(PH[v].rates); pf.rate = R.includes('normale') ? 'normale' : R[0]; pf.pct = null; if (v === 'maintien') pf.target = ''; }
    if (k === 'rate') pf.pct = null;
    if (minorCut()) pf.rate = 'douce';
    const y = scrollY; J.render(); scrollTo(0, y);
  },
  pfSave: () => {
    const age = num(pf.age), cm = num(pf.cm), kg = num(pf.kg), tg = num(pf.target);
    if (!pf.sex) return J.toast('Choisis ton sexe (pour le calcul)');
    if (!(age >= 12 && age <= 100)) return J.toast('Âge entre 12 et 100 ans');
    if (!(cm >= 120 && cm <= 230)) return J.toast('Taille en cm (120 à 230)');
    if (!(kg >= 30 && kg <= 300)) return J.toast('Poids en kg (30 à 300)');
    const db = D(), first = !db.profile;
    db.profile = { sex: pf.sex, age: Math.round(age), ageT: Date.now(), cm: Math.round(cm), act: pf.act, kg: r1(kg), ...(db.profile && bmOk(db.profile.bm) ? { bm: db.profile.bm } : {}) };
    if (kgNow() == null || Math.abs((db.weights.length ? db.weights[db.weights.length - 1].kg : 0) - kg) > .05) addWeight(r1(kg));
    const ph = db.phase;
    if (minorCut() && pf.rate !== 'douce') pf.rate = 'douce';
    if (!ph || ph.type !== pf.type) {
      if (ph) db.phases.push({ ...ph, end: Date.now(), endKg: r1(kg) });
      db.phase = { id: uid(), type: pf.type, rate: pf.rate, start: Date.now(), startKg: r1(kg), targetKg: tg || null };
    } else {
      if (pf.rate !== ph.rate || pf.rate !== 'perso') { ph.rate = pf.rate; if (pf.rate !== 'perso') { delete ph.pct; delete ph.pace; delete ph.end; delete ph.breaks; } }   /* un rythme choisi à la main remplace le plan */
      ph.targetKg = tg || null;
    }
    db.settings.onbDone = true; pf = null; J.save(true);
    J.toast(first ? 'Profil créé · tes calories sont calculées' : 'Profil enregistré');
    J.go(first ? 'home' : 'body');
  },
  pfLater: () => { D().settings.onbDone = true; pf = null; J.save(true); J.go('home'); },
  /* objectif calories */
  goalSheet: () => { if (!prof()) { J.go('profil'); return; } goalSheet(); },
  balInfo: el => balSheet(el.dataset.d),
  bmInfo: () => bmSheet(),
  bmMode: el => { if (!bm) return; bm.m = el.dataset.v; bmRender(); const i = $('#bmi'); if (i) i.focus(); },
  bmSave: () => {
    const p = prof(); if (!p || !bm) return;
    const d = bmDraft();
    if (bm.m !== 'auto' && !bmOk(d)) { J.toast(bm.m === 'bf' ? 'Ton % de gras : entre 3 et 60' : 'Ton chiffre : entre 800 et 4 000 kcal'); return; }
    if (bm.m === 'auto') delete p.bm; else p.bm = { ...d, t: Date.now() };
    const B = bmrOf(p, kgNow()); bm = null; J.save(true); J.closeSheet(); J.render();
    J.toast(`Métabolisme de base : ${fk(Math.round(B.kcal))} kcal · calories recalculées`);
  },
  gsMode: el => { const i = $('#gsk'); if (i && num(i.value) > 0) gs.kcal = Math.round(num(i.value)); gs.mode = el.dataset.v; gsRender(); },
  gsStep: el => { gs.kcal = Math.max(KMIN, Math.min(KMAX, Math.round((gs.kcal + +el.dataset.d) / 50) * 50)); const i = $('#gsk'); if (i) i.value = gs.kcal; const w = $('#gsw'); if (w) w.innerHTML = gsWeek(); },
  gsDaily: () => {
    gs.daily = !gs.daily; const sw = $('#gssw'); if (sw) sw.classList.toggle('on', gs.daily);
    const x = $('#gsx'); if (x) x.textContent = gsDailyTxt();
    const a = gsAuto(gs.daily), n = $('#gsn'); if (a && n) { n.textContent = fk(a.kcal); $('#gsu').textContent = a.unit; $('#gst').innerHTML = a.txt; }
  },
  gsSave: () => {
    const i = $('#gsk'); if (i) { const v = num(i.value.replace(/\s/g, '')); if (v > 0) gs.kcal = Math.round(v); }
    if (gs.mode === 'perso' && !(gs.kcal >= KMIN && gs.kcal <= KMAX)) { J.toast(`Entre ${fk(KMIN)} et ${fk(KMAX)} kcal`); return; }
    D().goal = { mode: gs.mode, kcal: gs.mode === 'perso' ? gs.kcal : (D().goal && D().goal.kcal) || null, daily: gs.daily };
    gs = null; J.save(true); J.closeSheet(); J.render(); J.toast('Objectif enregistré');
  },
  /* eau */
  waterSet: el => { const k = el.dataset.d, v = Math.max(0, +el.dataset.v); if (v) D().water[k] = v; else delete D().water[k]; J.save(true); const y = scrollY; J.render(); scrollTo(0, y); },
  waterAdd: el => { const k = el.dataset.d, v = Math.max(0, Math.min(10000, (D().water[k] || 0) + +el.dataset.v)); if (v) D().water[k] = v; else delete D().water[k]; J.save(true); const y = scrollY; J.render(); scrollTo(0, y); if (+el.dataset.v > 0 && v >= waterGoal() && v - +el.dataset.v < waterGoal()) J.toast('Objectif d’eau atteint 💧'); },
  /* mensurations */
  msAdd: () => msSheet(),
  msSave: () => {
    const rec = { t: Date.now() }; let n = 0, bad = false;
    for (const [k] of MS) { const el = $('#ms-' + k), v = el && el.value.trim() ? num(el.value) : null; if (v == null) continue; if (!(v >= 15 && v <= 250)) { bad = true; continue; } rec[k] = r1(v); n++; }
    if (bad) { J.toast('Mesures en cm (15 à 250)'); return; }
    if (!n) { J.toast('Remplis au moins une mesure'); return; }
    const L = D().measures, i = L.findIndex(x => dayStart(x.t) === dayStart(rec.t));
    if (i >= 0) L[i] = { ...L[i], ...rec }; else L.push(rec);
    J.save(true); J.closeSheet(); J.render(); J.toast('Mesures enregistrées');
  }
});
J.VIEWS.nut = vNut;
J.VIEWS.body = vBody;
J.VIEWS.profil = () => vProfil();
window.addEventListener('hashchange', () => { const r = location.hash.replace(/^#\//, '').split('/')[0]; if (r !== 'profil') pf = null; if (r !== 'nut') navDay = null; gs = null; });
let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (J.route[0] === 'body') J.render(); }, 150); });

J.nutr = { balance, weekBal, balRow, balCtx, kSign, bmrOf, bmrName, BMF, targets, calc, bmr, tdee, kgNow, ageNow, prof, phaseDay, trend, totals, dayFood, dkey, fromKey, mealNow, MEALS, PH, PICK, ACT, weekAvg, addFood, addWeight, removeEntry, foodSheet, openFoodSearch, curDay, scaled, pickImage, unitsFor, parseQty, qtyText, searchCiq, loadCiqual, waterGoal, MS, rateOf, refKg, fiberGoal, fiOf, inBreak, revAt, pctTxt, sign, goalOf, todayTotals: () => totals(dayFood(dkey(Date.now()))) };
})();
