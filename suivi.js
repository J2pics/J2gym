/* J2shape — suivi complet (v31, demande : « un vrai suivi physique et mental… savoir s'il faut un gros ou un léger déficit,
   quand faire une reverse diet, le côté hormonal, dire quand plusieurs jours sans assez de fibres ou de protéines, tracker le sommeil »).
   - Check-in du matin : sommeil (durée, qualité), énergie, faim, humeur, stress, libido (18+), règles (si suivi du cycle), poids.
   - Bilan (#/bilan) : verdict de la semaine selon la tendance du poids et la phase, chiffres de 7 jours, alertes
     (fibres, protéines, lipides, calories sous le métabolisme, sommeil, énergie, libido, règles, sèche longue),
     dépense réelle estimée (repas notés + évolution du poids), « Pourquoi je ne perds pas ? ».
   - Plan (#/objectif) : poids visé + date (ou rythme) → déficit léger / modéré / gros, objectif calories, pauses diète,
     puis remontée progressive (reverse diet). Moins de 18 ans : déficit léger seulement.
   Données : db.sleep[jour] = { h, q }, db.feel[jour] = { en, fa, hu, st, li }, db.cycle = { on, starts: [jours] }. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, DF, dayStart, uid } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;
const DAY = 864e5;
Object.assign(J.P, {
  moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-8 8"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 17v.01"/>'
});

/* ---------- données ---------- */
const obj = k => { const d = D(); if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; return d[k]; };
const SL = () => obj('sleep'), FE = () => obj('feel'), TG = () => obj('tgDay');
const CY = () => { const d = D(); if (!d.cycle || typeof d.cycle !== 'object' || Array.isArray(d.cycle)) d.cycle = { on: false, starts: [] }; if (!Array.isArray(d.cycle.starts)) d.cycle.starts = []; return d.cycle; };
const dk = t => N().dkey(t), today = () => dk(Date.now()), fromKey = k => N().fromKey(k);
const addD = (k, n) => dk(fromKey(k) + n * DAY + 3 * 3600e3);   /* +3 h : pas de souci au changement d'heure */
const lastDays = (n, end = today()) => { const o = []; for (let i = n - 1; i >= 0; i--) o.push(addD(end, -i)); return o; };
const avg = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : null;
const r1 = v => Math.round(v * 10) / 10, r10 = v => Math.round(v / 10) * 10, r50 = v => Math.round(v / 50) * 50;
const age = () => N().ageNow();
const minor = () => { const a = age(); return a != null && a < 18; };
const fem = () => !!(D().profile && D().profile.sex === 'f');
const sleepMin = () => minor() ? 8 : 7;
const floorK = () => fem() ? 1200 : 1500;
const hTxt = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); };
const pctS = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fk(Math.abs(Math.round(v * 100) / 100)) + ' %';
const kgS = (v, d = 1) => N().sign(v, d) + ' kg';
const FEEL = [
  ['en', 'Énergie', ['À plat', 'Faible', 'Normale', 'Bonne', 'Au top']],
  ['fa', 'Faim', ['Aucune', 'Légère', 'Normale', 'Forte', 'Énorme']],
  ['hu', 'Humeur', ['Basse', 'Bof', 'Correcte', 'Bonne', 'Super']],
  ['st', 'Stress', ['Aucun', 'Léger', 'Moyen', 'Fort', 'Énorme']],
  ['li', 'Libido', ['Absente', 'Basse', 'Normale', 'Bonne', 'Forte']]
];
const QUAL = ['Très mal', 'Mal', 'Moyen', 'Bien', 'Très bien'];
const feelWord = (k, v) => { const F = FEEL.find(x => x[0] === k); return F && v ? F[2][Math.round(v) - 1] : ''; };

/* ---------- objectifs passés : db.tgDay[jour] = [kcal, protéines] ----------
   Sans ça, un nouveau plan (ex. 2 190 → 1 700 kcal) ferait croire que les jours d'avant étaient au-dessus de l'objectif.
   Avant tout changement d'objectif, on fige les jours passés qui n'ont pas encore leur valeur. */
function freezePast() {
  const T = TG(), td = today();
  for (const k of lastDays(28)) if (k < td && !T[k]) { const t = N().targets(k); if (t) T[k] = [t.kcal, t.p]; }
  const old = addD(td, -70); for (const k of Object.keys(T)) if (k < old) delete T[k];
}
const snapToday = () => { const t = D().profile && N().targets(); if (t) TG()[today()] = [t.kcal, t.p]; };
const tgOf = k => { const x = TG()[k]; if (Array.isArray(x) && x[0] > 0) return { kcal: x[0], p: x[1] || 0 }; const t = N().targets(k); return t ? { kcal: t.kcal, p: t.p } : null; };
for (const a of ['pfSave', 'phNew', 'phEnd', 'gsSave']) { const f = J.A[a]; if (f) J.A[a] = (...x) => { freezePast(); return f(...x); }; }

/* ---------- calculs ---------- */
/* jour « noté » : au moins la moitié de l'objectif (ou 800 kcal) — un jour à moitié rempli fausserait les moyennes */
function dayRow(k) {
  const L = N().dayFood(k), T = N().totals(L), tg = tgOf(k);
  return { k, T, tg, n: L.length, ok: L.length > 0 && T.kcal >= Math.max(800, tg ? tg.kcal * 0.5 : 0) };
}
/* n jours finissant hier (aujourd'hui n'est pas fini) */
function stats(n, end = addD(today(), -1)) {
  const rows = lastDays(n, end).map(dayRow), ok = rows.filter(r => r.ok);
  const a = f => ok.length ? avg(ok.map(f)) : null;
  const fib = ok.filter(r => r.T.kcal > 0 && r.T.fiK >= r.T.kcal * 0.6);   /* fibres connues pour au moins 60 % des kcal */
  return { n, rows, ok, kcal: a(r => r.T.kcal), p: a(r => r.T.p), f: a(r => r.T.f), tgK: a(r => r.tg ? r.tg.kcal : 0), tgP: a(r => r.tg ? r.tg.p : 0),
    fi: fib.length ? avg(fib.map(r => r.T.fi)) : null, fiN: fib.length, pOk: ok.filter(r => r.tg && r.T.p >= r.tg.p * 0.9).length };
}
/* régression linéaire du poids : kg par jour */
function slopeOf(W) {
  const n = W.length; if (n < 2) return null;
  const t0 = W[0].t, xs = W.map(w => (w.t - t0) / DAY), ys = W.map(w => w.kg), mx = avg(xs), my = avg(ys);
  let nu = 0, de = 0; for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) ** 2; }
  return de ? { s: nu / de, my, mx, t0 } : null;
}
/* tendance sur les `days` derniers jours : kg/semaine, % du poids/semaine, poids lissé du jour */
function trendW(days) {
  const t0 = dayStart(Date.now()) - (days - 1) * DAY, W = D().weights.filter(w => w.t >= t0);
  const span = W.length ? (W[W.length - 1].t - W[0].t) / DAY : 0;
  if (W.length < 3 || span < 6) return { n: W.length, span, ok: false };
  const r = slopeOf(W); if (!r) return { n: W.length, span, ok: false };
  const wk = r.s * 7;
  return { n: W.length, span, ok: true, wk, pct: wk / r.my * 100, kg: r.my, now: r.my + r.s * ((Date.now() - r.t0) / DAY - r.mx) };
}
function sleepStats(n = 7) { const L = lastDays(n).map(k => SL()[k]).filter(x => x && x.h > 0); return { n: L.length, h: avg(L.map(x => x.h)), q: avg(L.filter(x => x.q).map(x => x.q)) }; }
function feelStats(n = 7) {
  const L = lastDays(n).map(k => FE()[k]).filter(Boolean), o = { n: L.length };
  for (const [k] of FEEL) { const V = L.map(x => x[k]).filter(v => v > 0); o[k] = V.length ? avg(V) : null; o[k + 'N'] = V.length; }
  return o;
}
function stepStats(n = 7, end = addD(today(), -1)) { const M = D().moves || {}, V = lastDays(n, end).map(k => M[k] && M[k].steps).filter(v => v > 0); return { n: V.length, avg: avg(V) }; }
/* dépense réelle : (calories des jours notés) − (évolution du poids × 7 700 kcal/kg), sur 3 semaines */
function realTdee() {
  const st = stats(21), ks = st.rows.map(r => r.k), t0 = fromKey(ks[0]), t1 = fromKey(ks[ks.length - 1]) + DAY;
  const W = D().weights.filter(w => w.t >= t0 && w.t < t1), tg = N().targets(), form = tg ? tg.tdee : null;
  const span = W.length ? (W[W.length - 1].t - W[0].t) / DAY : 0;
  const base = { logged: st.ok.length, wn: W.length, span, form };
  if (!form || st.ok.length < 10 || W.length < 4 || span < 10) return { ok: false, ...base };
  const r = slopeOf(W); if (!r) return { ok: false, ...base };
  const obs = st.kcal - r.s * 7700;
  if (obs < form * 0.6 || obs > form * 1.7) return { ok: false, odd: true, ...base, obs: Math.round(obs) };
  const ph = D().phase, early = ph && ph.type === 'seche' && N().phaseDay(ph) < 21;   /* début de sèche : on perd surtout de l'eau */
  const q = early ? 'faible' : st.ok.length >= 17 && W.length >= 8 ? 'bonne' : 'moyenne';
  /* mélange avec la formule selon la fiabilité */
  const w = q === 'bonne' ? 0.85 : q === 'moyenne' ? 0.6 : 0.35;
  return { ok: true, ...base, obs: Math.round(obs), kcal: r10(w * obs + (1 - w) * form), intake: Math.round(st.kcal), slope: r.s * 7, q, early };
}
/* rythme visé par la phase, en % du poids par semaine (négatif = perte) */
function plannedPct() {
  const ph = D().phase, tg = N().targets(), kg = N().kgNow(); if (!ph || !tg || !kg) return null;
  if (typeof ph.pace === 'number' && (ph.type === 'seche' || ph.type === 'masse')) return ph.type === 'seche' ? -ph.pace : ph.pace;
  return tg.weekly / kg * 100;
}

/* ---------- objectif : appliquer un nouveau nombre de kcal sans casser le plan ---------- */
function applyKcal(kcal) {
  const db = D(), G = db.goal || {}, ph = db.phase, tg = N().targets(); if (!tg) return;
  freezePast();
  kcal = Math.max(floorK(), Math.round(kcal / 10) * 10);
  if (G.mode === 'perso') db.goal = { ...G, kcal };
  else if (ph && ph.type !== 'reverse') {
    const pct = Math.max(-0.35, Math.min(0.25, kcal / tg.tdee - 1));
    if (minor() && ph.type === 'seche' && pct < -0.12) { J.toast('Moins de 18 ans : on reste sur un déficit doux'); return; }
    ph.rate = 'perso'; ph.pct = Math.round(pct * 1000) / 1000;
  } else if (ph && ph.type === 'reverse' && ph.rev) { ph.rev.to = Math.max(ph.rev.to, kcal); }
  else db.goal = { mode: 'perso', kcal, daily: !!G.daily };
  J.save(true); J.render(); J.toast(`Objectif : ${fk(N().targets().kcal)} kcal par jour`);
}
function addBreak(weeks = 1) {
  const ph = D().phase; if (!ph || ph.type !== 'seche') return;
  freezePast();
  const s = today(), e = addD(s, weeks * 7 - 1);
  ph.breaks = (Array.isArray(ph.breaks) ? ph.breaks : []).filter(b => b.e < s || b.s > e).concat([{ s, e }]).sort((a, b) => a.s < b.s ? -1 : 1);
  if (ph.end) ph.end += weeks * 7 * DAY;
  J.save(true); J.render(); J.toast(`Pause diète jusqu’au ${DF.short.format(fromKey(e))} : calories au maintien`);
}

/* dernier changement d'objectif (> 80 kcal) dans les 14 derniers jours : la tendance d'avant ne dit rien du nouveau plan */
function recentChange() {
  const td = today();
  for (let i = 0; i < 14; i++) {
    const k = addD(td, -i), a = tgOf(k), b = tgOf(addD(k, -1));
    if (a && b && Math.abs(a.kcal - b.kcal) > 80) return { k, from: b.kcal, to: a.kcal, days: i };
  }
  return null;
}
/* ---------- verdict de la semaine ---------- */
function verdict() {
  const p = D().profile, tg = N().targets(), kg = N().kgNow();
  if (!p || !tg || !kg) return { lvl: 'info', t: 'Complète ton profil', d: 'Âge, taille, poids : pour calculer ton objectif et suivre ta progression.', acts: [['nav', 'profil', 'Mon profil']] };
  const ph = D().phase, type = ph ? ph.type : 'maintien', tr = trendW(14), st = stats(7), pl = plannedPct(), real = realTdee();
  const wd = tr.n < 3 ? 'Pèse-toi au moins 3 matins par semaine pour voir ta tendance.' : '', ld = st.ok.length < 4 ? `Note tes repas au moins 5 jours sur 7 (${plural(st.ok.length, 'jour')} cette semaine).` : '';
  if (!tr.ok || st.ok.length < 4) return { lvl: 'info', t: 'Pas encore assez de données', d: [wd, ld].filter(Boolean).join(' ') || 'Il faut 2 semaines de pesées pour juger la tendance.', acts: tr.n < 3 ? [['wAdd', '', 'Noter mon poids']] : [] };
  const aw = Math.abs(tr.wk), wkTxt = aw < 0.005 ? 'Ton poids ne bouge pas' : `${tr.wk < 0 ? 'Tu perds' : 'Tu prends'} ${fk(aw < 0.2 ? Math.round(aw * 100) / 100 : r1(aw))} kg par semaine (${pctS(tr.pct)} de ton poids)`;
  const ideal = pace => real.ok ? r50(real.kcal + pace / 100 * kg * 7700 / 7) : null;   /* pace en %/sem (négatif = perte) */
  if (type === 'seche' && N().inBreak(ph, today())) {
    const b = ph.breaks.find(x => x.s <= today() && x.e >= today());
    return { lvl: 'ok', t: 'Pause diète', d: `Calories au maintien jusqu’au ${DF.short.format(fromKey(b.e))}, puis la sèche reprend toute seule. La balance peut remonter un peu (eau, glycogène) : c’est normal, ce n’est pas du gras.`, art: 'pause' };
  }
  const chg = type !== 'reverse' ? recentChange() : null;
  if (chg) {
    const left = 14 - chg.days;
    return { lvl: 'info', t: 'Nouvel objectif', d: `Ton objectif est passé de ${fk(chg.from)} à ${fk(chg.to)} kcal ${chg.days === 0 ? 'aujourd’hui' : chg.days === 1 ? 'hier' : 'le ' + DF.short.format(fromKey(chg.k))}. Laisse 2 semaines à la balance avant de juger le nouveau rythme (encore ${plural(left, 'jour')}). Avant : ${wkTxt.charAt(0).toLowerCase() + wkTxt.slice(1)}.`, art: type === 'seche' ? 'deficit' : null };
  }
  if (type === 'seche') {
    const day = N().phaseDay(ph), goalReached = ph.targetKg && kg <= ph.targetKg + 0.1;
    if (goalReached) return { lvl: 'ok', t: 'Objectif atteint 🎉', d: `${wkTxt}. Tu es à ${fk(kg)} kg pour un objectif de ${fk(ph.targetKg)} kg : remonte tes calories petit à petit pour stabiliser.`, acts: [['revOpen', '', 'Remonter mes calories']], art: 'reverse' };
    if (day <= 14 && tr.pct < -1) return { lvl: 'ok', t: 'Début de sèche', d: `${wkTxt}. Les 2 premières semaines, la balance descend vite : c’est surtout de l’eau et du glycogène. Juge le rythme à partir de la 3e semaine.` };
    const lim = minor() ? -0.75 : -1.25;
    if (tr.pct < lim) {
      const k = ideal(minor() ? -0.5 : -0.9), cur = tg.kcal, nk = k && k > cur ? k : cur + 150;
      return { lvl: 'warn', t: 'Trop rapide', d: `${wkTxt}. Au-delà de ${minor() ? '0,75' : '1'} % par semaine, tu risques de perdre du muscle et d’avoir plus faim et moins d’énergie.`, acts: [['kcalSet', nk, `Passer à ${fk(nk)} kcal`]], art: 'deficit' };
    }
    if (tr.pct > -0.3 && tr.span >= 10) {
      const k = ideal(pl != null ? Math.max(pl, -1) : -0.6), cur = tg.kcal, nk = k && k < cur - 50 ? Math.max(floorK(), k) : Math.max(floorK(), cur - 150);
      const long = day > 84, atFloor = cur <= floorK() + 50;
      return { lvl: 'warn', t: 'Ça bloque', d: `${wkTxt}. Vérifie les causes possibles avant de baisser tes calories.`, stall: true,
        acts: [['whyOpen', '', 'Pourquoi je ne perds pas ?'], long || atFloor ? ['breakAdd', '', 'Faire une pause diète'] : ['kcalSet', nk, `Passer à ${fk(nk)} kcal`]], art: 'plateau' };
    }
    const okTxt = pl != null ? ` Le plan vise ${pctS(pl)} par semaine.` : '';
    return { lvl: 'ok', t: 'Dans le rythme', d: `${wkTxt} : c’est un bon rythme pour perdre du gras en gardant ton muscle.${okTxt} Ne change rien.`, art: 'deficit' };
  }
  if (type === 'masse') {
    if (tr.pct > 0.75) { const nk = Math.max(floorK(), tg.kcal - 150); return { lvl: 'warn', t: 'Prise trop rapide', d: `${wkTxt}. Au-delà de 0,5 % par semaine, tu prends surtout du gras.`, acts: [['kcalSet', nk, `Passer à ${fk(nk)} kcal`]] }; }
    if (tr.pct < 0.1 && tr.span >= 10) { const k = ideal(0.35), nk = k && k > tg.kcal + 50 ? k : tg.kcal + 150; return { lvl: 'warn', t: 'Tu ne prends pas', d: `${wkTxt}. Pour construire du muscle, vise 0,25 à 0,5 % de prise par semaine.`, acts: [['kcalSet', nk, `Passer à ${fk(nk)} kcal`]] }; }
    return { lvl: 'ok', t: 'Dans le rythme', d: `${wkTxt} : une prise propre, surtout du muscle si tu t’entraînes bien.` };
  }
  if (type === 'reverse') {
    const rv = tg.rev;
    if (rv && rv.done) return { lvl: 'ok', t: 'Remontée finie', d: `Tu es au maintien (${fk(rv.to)} kcal). ${wkTxt}.`, acts: [['revDone', '', 'Passer au maintien']] };
    if (rv && rv.wk >= 2 && tr.pct > 0.6) return { lvl: 'warn', t: 'Le poids monte vite', d: `${wkTxt}. Reste une semaine de plus à ce palier avant de remonter.`, acts: [['revHold', '', 'Rester une semaine de plus']], art: 'reverse' };
    return { lvl: 'ok', t: 'Remontée en cours', d: `${wkTxt}. ${rv ? `Semaine ${rv.wk} sur ${rv.of} : ${fk(rv.kcal)} kcal, jusqu’à ${fk(rv.to)}.` : ''} Un petit kilo en plus au début, c’est de l’eau et du glycogène.`, art: 'reverse' };
  }
  /* maintien (ou pas de phase) */
  if (Math.abs(tr.pct) > 0.35 && tr.span >= 10) {
    const k = ideal(0), nk = k ? Math.max(floorK(), k) : Math.max(floorK(), tg.kcal + (tr.pct > 0 ? -150 : 150));
    return { lvl: 'info', t: tr.pct > 0 ? 'Le poids monte' : 'Le poids descend', d: `${wkTxt}. Pour rester stable, ton maintien semble être autour de ${fk(nk)} kcal.`, acts: [['kcalSet', nk, `Passer à ${fk(nk)} kcal`]] };
  }
  return { lvl: 'ok', t: 'Stable', d: `${wkTxt} : ton poids est stable.` };
}

/* ---------- alertes ---------- */
function alerts() {
  const out = [], p = D().profile; if (!p) return out;
  const tg = N().targets(), kg = N().kgNow(), st = stats(7), ph = D().phase, cut = ph && ph.type === 'seche';
  const lastOk = st.ok.slice(-3);
  /* fibres et protéines : les 3 derniers jours notés trop bas */
  const fibLow = lastOk.length === 3 && lastOk.every(r => r.T.kcal > 0 && r.T.fiK >= r.T.kcal * 0.6 && r.T.fi < N().fiberGoal() * 0.7);
  if (fibLow) out.push({ id: 'fib', lvl: 'warn', t: 'Pas assez de fibres depuis 3 jours', d: `En moyenne ${fk(Math.round(avg(lastOk.map(r => r.T.fi))))} g par jour pour ${N().fiberGoal()} g. Ajoute des légumes secs, des fruits, des légumes ou du pain complet.`, art: 'fibres' });
  const protLow = lastOk.length === 3 && lastOk.every(r => r.tg && r.T.p < r.tg.p * 0.8);
  if (protLow) out.push({ id: 'prot', lvl: 'warn', t: 'Pas assez de protéines depuis 3 jours', d: `En moyenne ${fk(Math.round(avg(lastOk.map(r => r.T.p))))} g pour ${lastOk[2].tg.p} g visés. ${cut ? 'En sèche, c’est ce qui protège ton muscle. ' : ''}Œufs, poulet, poisson, skyr, fromage blanc, lentilles…`, art: 'proteines' });
  /* lipides trop bas (hormones) */
  const last5 = st.ok.slice(-5);
  if (last5.length >= 4 && kg) {
    const fMin = Math.max(0.5 * N().refKg(kg, p.cm), 0.2 * avg(last5.map(r => r.T.kcal)) / 9), fAvg = avg(last5.map(r => r.T.f));
    if (fAvg < fMin) out.push({ id: 'fat', lvl: 'warn', t: 'Lipides très bas', d: `${fk(Math.round(fAvg))} g par jour en moyenne (minimum conseillé ≈ ${fk(Math.round(fMin))} g). Les graisses servent à fabriquer tes hormones : huile d’olive, oléagineux, œufs, poissons gras.`, art: 'hormones' });
  }
  /* trop peu mangé : moins de 18 ans → sous le métabolisme de base (il faut de l'énergie pour grandir) ;
     adulte → sous le minimum de l'app, ou bien en dessous de son propre objectif (déficit plus gros que prévu) */
  const bmr = N().bmr(), tgK = st.tgK;
  if (st.ok.length >= 4 && st.kcal != null) {
    const sure = 'Si tu as bien tout noté : ';
    if (minor() && bmr && st.kcal < bmr) out.push({ id: 'low', lvl: 'red', t: 'Tu ne manges pas assez pour grandir', d: `${fk(Math.round(st.kcal))} kcal par jour en moyenne, moins que ce que ton corps brûle au repos (≈ ${fk(Math.round(bmr))}). ${sure}remonte tes calories et parles-en à un adulte ou à ton médecin.`, art: 'ados' });
    else if (!minor() && st.kcal < floorK()) out.push({ id: 'low', lvl: 'red', t: `Moins de ${fk(floorK())} kcal par jour`, d: `${fk(Math.round(st.kcal))} kcal en moyenne. ${sure}c’est trop bas pour tenir sans perdre de muscle ni dérégler tes hormones. Remonte au moins à ${fk(floorK())}.`, art: 'hormones' });
    else if (!minor() && tgK && st.kcal < tgK - Math.max(250, tgK * 0.12)) out.push({ id: 'under', lvl: 'warn', t: 'Tu manges bien moins que ton objectif', d: `${fk(Math.round(st.kcal))} kcal par jour pour ${fk(Math.round(tgK))} visées. ${sure}ton déficit est plus gros que prévu : plus de faim, de fatigue et de muscle perdu. Mange jusqu’à ton objectif.`, art: 'deficit' });
  }
  /* sommeil */
  const sl = sleepStats(7);
  if (sl.n >= 4 && sl.h < sleepMin()) out.push({ id: 'sleep', lvl: 'warn', t: 'Nuits trop courtes', d: `${hTxt(sl.h)} par nuit en moyenne (${plural(sl.n, 'nuit')} notées), pour ${sleepMin()} h conseillées. ${cut ? 'En sèche, mal dormir fait perdre plus de muscle et donne plus faim.' : 'Ça augmente la faim et freine la récupération.'}`, art: 'sommeil' });
  /* ressenti */
  const fe = feelStats(7);
  if (fe.enN >= 4 && fe.en <= 2.2) out.push({ id: 'energy', lvl: 'warn', t: 'Énergie basse cette semaine', d: `${fk(r1(fe.en))}/5 en moyenne. ${cut ? 'Si ça dure, réduis le déficit ou fais une pause diète.' : 'Vérifie ton sommeil et que tu manges assez.'}`, art: 'hormones', ...(cut ? { act: ['breakAdd', '', 'Pause diète'] } : {}) });
  if (cut && fe.faN >= 4 && fe.fa >= 4) out.push({ id: 'hunger', lvl: 'info', t: 'Faim forte', d: 'Mise sur le volume (légumes, fruits, soupes), les protéines et les fibres. Si ça ne passe pas, une pause diète d’une semaine aide.', art: 'pause' });
  if (cut && !minor() && fe.liN >= 3 && fe.li <= 1.8) out.push({ id: 'libido', lvl: 'warn', t: 'Libido en baisse', d: 'Pendant un régime, c’est souvent un signe que le déficit est trop gros ou dure trop. Une pause au maintien aide en général.', art: 'hormones' });
  if (fe.stN >= 4 && fe.st >= 4) out.push({ id: 'stress', lvl: 'info', t: 'Stress élevé', d: 'Le stress peut perturber ton sommeil et ta faim, et la balance peut retenir de l’eau. Garde un déficit modéré cette semaine.', art: 'plateau' });
  /* règles (si suivi du cycle) */
  const C = CY();
  if (fem() && C.on && C.starts.length) {
    const last = C.starts[C.starts.length - 1], days = Math.round((dayStart(Date.now()) - fromKey(last)) / DAY);
    if (days > 45) out.push({ id: 'period', lvl: 'red', t: `Pas de règles notées depuis ${days} jours`, d: 'Si c’est un vrai retard pendant un régime, c’est un signal d’alerte (déficit trop important) : remonte tes calories et parles-en à un médecin. Sinon, note tes dernières règles dans le check-in.', art: 'cycle' });
  }
  /* sèche longue sans pause */
  if (cut) {
    const day = N().phaseDay(ph), lastB = (ph.breaks || []).filter(b => b.s <= today()).map(b => b.e).sort().pop();
    const since = lastB ? Math.round((dayStart(Date.now()) - fromKey(lastB)) / DAY) : day;
    if (since > 84 && !N().inBreak(ph, today())) out.push({ id: 'long', lvl: 'info', t: `Sèche depuis ${Math.round(since / 7)} semaines sans pause`, d: 'Une ou deux semaines au maintien aident à tenir (moins de faim, plus d’énergie) avant de reprendre.', art: 'pause', act: ['breakAdd', '', 'Pause diète'] });
  }
  /* pesées */
  if (ph && (ph.type === 'seche' || ph.type === 'masse')) { const n = D().weights.filter(w => w.t >= Date.now() - 14 * DAY).length; if (n < 3) out.push({ id: 'weigh', lvl: 'info', t: 'Pèse-toi plus souvent', d: `${plural(n, 'pesée')} en 2 semaines : avec 3 pesées par semaine, le bilan peut juger ta tendance.`, art: 'pesee', act: ['wAdd', '', 'Noter mon poids'] }); }
  /* photos (photos.js) */
  if (ph && ph.type !== 'reverse' && J.photos && J.photos.ready) {
    const lt = J.photos.lastT(), days = lt ? Math.round((Date.now() - lt) / DAY) : null;
    if (days == null ? N().phaseDay(ph) >= 3 : days >= 28) out.push({ id: 'photo', lvl: 'info', t: days == null ? 'Prends tes photos de départ' : `Dernières photos il y a ${days} jours`, d: 'Face, profil, dos : même lumière, même heure, même tenue. Elles montrent ce que la balance ne voit pas.', act: ['nav', 'photos', 'Mes photos'] });
  }
  const O = { red: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => O[a.lvl] - O[b.lvl]);
}

/* ---------- « Pourquoi je ne perds pas ? » : on vérifie avec les données ---------- */
function causes() {
  const out = [], st = stats(14), tg = N().targets(), W14 = D().weights.filter(w => w.t >= Date.now() - 14 * DAY).length;
  out.push(W14 >= 6 ? { ok: true, t: `Pesées régulières (${W14} en 2 semaines)` } : { ok: false, t: `Seulement ${plural(W14, 'pesée')} en 2 semaines`, d: 'Avec peu de pesées, une journée de rétention d’eau fausse tout. Pèse-toi le matin, au moins 3 fois par semaine.' });
  const we = st.rows.filter(r => { const d = new Date(fromKey(r.k)).getDay(); return d === 0 || d === 6; }), weOk = we.filter(r => r.ok).length;
  if (st.ok.length < 11) out.push({ ok: false, t: `Repas notés ${st.ok.length} jours sur 14`, d: 'Les jours non notés comptent aussi. Note tout pendant 2 semaines, même les écarts : c’est la cause n°1 d’un faux plateau.' });
  else if (we.length >= 2 && weOk < we.length / 2) out.push({ ok: false, t: 'Week-ends peu notés', d: 'Les week-ends font souvent sauter le déficit de la semaine. Note-les aussi.' });
  else out.push({ ok: true, t: `Repas notés ${st.ok.length} jours sur 14` });
  if (st.kcal != null && st.tgK) {
    const gap = st.kcal - st.tgK;
    out.push(gap > st.tgK * 0.08 ? { ok: false, t: `Tu manges ≈ ${fk(Math.round(gap))} kcal de plus que ton objectif`, d: 'En moyenne sur les jours notés. Pense à l’huile de cuisson, aux sauces, aux boissons et aux grignotages.' } : { ok: true, t: 'Calories proches de l’objectif' });
  }
  const s1 = stepStats(7), s0 = stepStats(14, addD(today(), -8));
  if (s1.n >= 3 && s0.n >= 3 && s1.avg < s0.avg * 0.85) out.push({ ok: false, t: `Moins de pas : ${fk(Math.round(s1.avg))} par jour contre ${fk(Math.round(s0.avg))} avant`, d: 'En déficit, on bouge moins sans s’en rendre compte. Remonte tes pas (marche, escaliers).' });
  else if (s1.n >= 3) out.push({ ok: true, t: `Pas stables (${fk(Math.round(s1.avg))} par jour)` });
  const sl = sleepStats(14);
  if (sl.n >= 5) out.push(sl.h < sleepMin() ? { ok: false, t: `Sommeil court : ${hTxt(sl.h)} par nuit`, d: 'Moins de 7 h : plus de faim, moins de gras perdu, plus de muscle perdu.', art: 'sommeil' } : { ok: true, t: `Sommeil correct (${hTxt(sl.h)})` });
  else out.push({ ok: null, t: 'Sommeil non noté', d: 'Note tes nuits dans le check-in du matin pour savoir si elles jouent.' });
  const fe = feelStats(14); if (fe.stN >= 5 && fe.st >= 3.5) out.push({ ok: false, t: 'Stress élevé', d: 'Le stress peut faire retenir de l’eau et masquer la perte de gras quelques jours.' });
  const C = CY();
  if (fem() && C.on && C.starts.length) {
    const last = C.starts[C.starts.length - 1], d = Math.round((dayStart(Date.now()) - fromKey(last)) / DAY), len = cycleLen();
    if (d <= 4 || (len && len - d <= 4 && len - d >= 0)) out.push({ ok: null, t: 'Période de règles : rétention d’eau probable', d: 'Le poids remonte souvent juste avant et pendant les règles. Compare plutôt d’un cycle à l’autre.', art: 'cycle' });
  }
  const real = realTdee();
  if (real.ok && tg && real.kcal < tg.tdee * 0.92) out.push({ ok: false, t: `Ta dépense réelle (≈ ${fk(real.kcal)} kcal) est plus basse que le calcul (${fk(tg.tdee)})`, d: 'Calculée avec tes repas et ta balance des 3 dernières semaines. Ton objectif doit être recalculé à partir de là.', fix: true });
  const ph = D().phase; if (ph && ph.type === 'seche' && N().phaseDay(ph) > 84) out.push({ ok: null, t: `Sèche depuis ${Math.round(N().phaseDay(ph) / 7)} semaines`, d: 'Le corps s’adapte avec le temps. Une pause diète d’1 à 2 semaines avant de baisser encore est souvent plus efficace.', art: 'pause' });
  return out;
}
function whySheet() {
  const L = causes(), real = realTdee(), tg = N().targets(), kg = N().kgNow();
  const pace = plannedPct(), nk = real.ok && kg ? Math.max(floorK(), r50(real.kcal + (pace != null ? Math.max(pace, -1) : -0.6) / 100 * kg * 7700 / 7)) : null;
  J.openSheet(`<div class="sh"><b class="h2">Pourquoi je ne perds pas ?</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Vérifié avec tes données des 2 dernières semaines.</p>
    <div class="why">${L.map(x => `<div class="wy ${x.ok === true ? 'ok' : x.ok === false ? 'ko' : 'na'}"><i aria-hidden="true">${x.ok === true ? '✓' : x.ok === false ? '!' : 'i'}</i><div><b>${esc(x.t)}</b>${x.d ? `<p>${esc(x.d)}</p>` : ''}${x.art ? `<button class="lk" data-act="art" data-id="${x.art}">Pourquoi ?</button>` : ''}</div></div>`).join('')}</div>
    <p class="tx" style="margin-top:14px">Si tout est bon et que ça bloque depuis plus de 2 semaines : baisse de 100 à 150 kcal ou ajoute 2 000 pas par jour. En sèche depuis longtemps, fais plutôt une pause diète.</p>
    <div class="btns2">${D().phase && D().phase.type === 'seche' ? '<button class="ghost" data-act="breakAdd">Pause diète</button>' : '<span></span>'}${nk && tg && nk < tg.kcal - 40 ? `<button class="btn plain" data-act="kcalSet" data-v="${nk}">Passer à ${fk(nk)} kcal</button>` : `<button class="btn plain" data-act="kcalSet" data-v="${tg ? Math.max(floorK(), tg.kcal - 150) : 0}">−150 kcal</button>`}</div>
    <button class="ghost wide" style="margin-top:8px" data-act="art" data-id="plateau">${ic('book')}Comprendre les plateaux</button>`);
}

/* ---------- cycle ---------- */
function cycleLen() {
  const S = CY().starts.map(fromKey); if (S.length < 2) return null;
  const G = []; for (let i = 1; i < S.length; i++) { const g = Math.round((S[i] - S[i - 1]) / DAY); if (g >= 18 && g <= 60) G.push(g); }
  return G.length ? Math.round(avg(G.slice(-6))) : null;
}
function cycleInfo() {
  const C = CY(); if (!fem() || !C.on || !C.starts.length) return null;
  const last = C.starts[C.starts.length - 1], d = Math.round((dayStart(Date.now()) - fromKey(last)) / DAY) + 1, len = cycleLen() || 28;
  return { day: d, len, next: fromKey(last) + len * DAY, known: !!cycleLen() };
}

/* ---------- check-in du matin ---------- */
let ci = null;
const lastSleep = () => { const S = SL(), K = Object.keys(S).sort(); for (let i = K.length - 1; i >= 0; i--) if (S[K[i]] && S[K[i]].h) return S[K[i]]; return null; };
const weighedOn = k => D().weights.find(w => dk(w.t) === k);
function ciOpen(k = today()) {
  const s = SL()[k] || {}, f = FE()[k] || {}, prev = lastSleep();
  ci = { k, h: s.h || (prev ? prev.h : 7.5), q: s.q || 0, en: f.en || 0, fa: f.fa || 0, hu: f.hu || 0, st: f.st || 0, li: f.li || 0, rg: CY().starts.includes(k) };
  const w = weighedOn(k), kgN = N().kgNow();
  const scale = (key, label, L) => `<div class="ci-r"><span class="ci-l">${label}</span><div class="ci-s" role="radiogroup" aria-label="${esc(label.replace(/<[^>]+>/g, ''))}">${L.map((x, i) => `<button class="${ci[key] === i + 1 ? 'on' : ''}" data-act="ciSet" data-k="${key}" data-v="${i + 1}" role="radio" aria-checked="${ci[key] === i + 1}">${x}</button>`).join('')}</div></div>`;
  J.openSheet(`<div class="sh"><b class="h2">Check-in ${k === today() ? 'du matin' : '· ' + esc(DF.day.format(fromKey(k)))}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">20 secondes. Sommeil, faim, énergie : c’est souvent ce qui explique une sèche qui bloque.</p>
    <p class="lb grp">Sommeil cette nuit</p>
    <div class="ci-h"><button class="icb f" data-act="ciH" data-d="-0.25" aria-label="Moins 15 minutes">−</button><b id="cih" class="num">${hTxt(ci.h)}</b><button class="icb f" data-act="ciH" data-d="0.25" aria-label="Plus 15 minutes">+</button></div>
    <div class="ci-hq">${[5, 6, 7, 8, 9].map(h => `<button class="chip" data-act="ciHs" data-v="${h}">${h} h</button>`).join('')}</div>
    ${scale('q', 'Qualité', QUAL)}
    <p class="lb grp">Comment tu te sens</p>
    ${FEEL.filter(([key]) => key !== 'li' || !minor()).map(([key, l, L]) => scale(key, key === 'li' ? l + ' <small>(facultatif)</small>' : l, L)).join('')}
    ${fem() ? `<div id="cicy">${cycleRow()}</div>` : ''}
    <p class="lb grp">Poids du matin <small>(facultatif)</small></p>
    <input class="inp" id="cikg" type="text" inputmode="decimal" placeholder="${w ? esc(fk(w.kg)) + ' kg (déjà noté)' : kgN ? 'ex. ' + esc(fk(kgN)) : 'kg'}" autocomplete="off" enterkeyhint="done">
    <button class="btn wide" style="margin-top:16px" data-act="ciSave">Enregistrer</button>`, 'ci-sh');
}
function cycleRow() {
  return CY().on ? `<button class="chk" data-act="ciRg"><span class="sw ${ci.rg ? 'on' : ''}" id="cirg"></span><span>Mes règles ont commencé ${ci.k === today() ? 'aujourd’hui' : 'ce jour-là'}<small>Seulement le 1er jour : l’app calcule ton cycle</small></span></button>`
    : `<button class="ghost wide sm" data-act="cyOn">Suivre mon cycle (facultatif)</button>`;
}

/* ---------- plan de sèche (#/objectif) ---------- */
let pl = null;
const PACE = { seche: [[0.5, 'Léger'], [0.75, 'Modéré'], [1, 'Rapide']], masse: [[0.25, 'Propre'], [0.4, 'Normal'], [0.6, 'Rapide']] };
function plInit() {
  const ph = D().phase, kg = N().kgNow(), tr = trendW(14), cur = tr.ok ? r1(tr.now) : kg;
  pl = { kg: cur, target: ph && ph.targetKg ? ph.targetKg : '', mode: ph && ph.end ? 'date' : 'pace', date: ph && ph.end ? dk(ph.end) : addD(today(), 7 * 12),
    pace: ph && typeof ph.pace === 'number' ? ph.pace : null, brk: ph && typeof ph.brkN === 'number' ? ph.brkN : null, after: ph && ph.after ? ph.after : 'reverse', rw: ph && ph.rw ? ph.rw : 4 };
}
/* calcul du plan à partir de l'état `pl` */
function plCalc() {
  const kg = pl.kg, tgt = parseFloat(String(pl.target).replace(',', '.')), tg = N().targets(), real = realTdee();
  if (!kg || !tg) return null;
  if (!(tgt > 30 && tgt < 300) || Math.abs(tgt - kg) < 0.5) return { none: true };
  const type = tgt < kg ? 'seche' : 'masse', delta = Math.abs(tgt - kg), P = PACE[type];
  const brkN = pl.brk == null ? 0 : pl.brk;   /* pause d'1 semaine après chaque bloc de brkN semaines (0 = aucune) */
  let pace, wd, wc;
  if (pl.mode === 'date') {
    wc = Math.max(1, Math.round((fromKey(pl.date) - dayStart(Date.now())) / (7 * DAY)));
    wd = brkN ? wc - Math.floor(wc / (brkN + 1)) : wc;
    pace = delta / wd / kg * 100;
  } else {
    pace = pl.pace || (type === 'seche' ? (minor() ? 0.5 : 0.75) : 0.25);
    wd = Math.max(1, Math.ceil(delta / (kg * pace / 100)));
    wc = brkN ? wd + Math.floor((wd - 1) / brkN) : wd;
  }
  const maint = real.ok && real.q !== 'faible' ? real.kcal : tg.tdee, kday = pace / 100 * kg * 7700 / 7;
  let kcal = r10(type === 'seche' ? maint - kday : maint + kday), low = false;
  if (kcal < floorK()) { kcal = floorK(); low = true; }
  const pct = Math.round((kcal / tg.tdee - 1) * 1000) / 1000;
  const lvl = type === 'seche' ? (pace > (minor() ? 0.5 : 1.5) + 1e-9 ? 'trop' : pace > 1 ? 'gros' : pace > 0.5 ? 'modere' : 'leger')
    : (pace > 0.75 ? 'trop' : pace > 0.5 ? 'gros' : pace > 0.25 ? 'modere' : 'leger');
  const end = dayStart(Date.now()) + wc * 7 * DAY;
  /* date conseillée pour rester au rythme max raisonnable */
  const maxP = type === 'seche' ? (minor() ? 0.5 : 1) : 0.5, wdMin = Math.ceil(delta / (kg * maxP / 100)), wcMin = brkN ? wdMin + Math.floor((wdMin - 1) / brkN) : wdMin;
  return { type, delta, pace, wd, wc, maint, mReal: real.ok && real.q !== 'faible', kday: Math.round(kday), kcal, low, pct, lvl, end, brkN, tgt, sugg: dayStart(Date.now()) + wcMin * 7 * DAY, tdee: tg.tdee };
}
const LVL = { seche: { leger: ['Déficit léger', 'Le plus facile à tenir : tu gardes ta force et ton muscle.'], modere: ['Déficit modéré', 'Le bon compromis pour la plupart des gens.'], gros: ['Gros déficit', 'Rapide mais dur : plus de faim et de fatigue, plus de muscle perdu. Seulement sur une courte période.'], trop: ['Trop rapide', 'Ce rythme n’est pas raisonnable : allonge la durée.'] },
  masse: { leger: ['Prise propre', 'Lente mais surtout du muscle.'], modere: ['Prise normale', 'Le bon rythme si tu débutes ou progresses vite.'], gros: ['Prise rapide', 'Tu prendras aussi du gras.'], trop: ['Trop rapide', 'Surtout du gras : vise moins.'] } };
function plBlocks(c) {
  const out = []; let w = 0, d = 0;
  while (d < c.wd) { const n = c.brkN ? Math.min(c.brkN, c.wd - d) : c.wd - d; out.push(['d', n]); d += n; w += n; if (d < c.wd && c.brkN) { out.push(['b', 1]); w++; } }
  if (c.type === 'seche' && pl.after === 'reverse') out.push(['r', pl.rw]);
  return out;
}
function vObjectif() {
  if (!D().profile || !N().kgNow()) return J.head('Plan de sèche', '', { back: true, small: 'Plan' }) + `<button class="card pcta" data-act="nav" data-to="profil">${ic('user')}<span class="t"><b>Complète ton profil</b><span>Âge, taille, poids : pour calculer ton plan.</span></span><span class="go">→</span></button>`;
  if (!pl) plInit();
  const c = plCalc(), kg = pl.kg;
  let h = J.head('Plan de sèche', '', { back: true, small: 'Plan', sub: 'Poids visé + date : l’app calcule le rythme, le déficit et tes calories' });
  if (minor()) h += `<p class="minor-n" style="margin:0 0 12px">Tu as moins de 18 ans : déficit léger seulement (0,5 % de ton poids par semaine au maximum), pour continuer à grandir. Avant de commencer, parles-en à un adulte ou à ton médecin. <button class="lk" data-act="art" data-id="ados">En savoir plus</button></p>`;
  h += `<div class="card plc">
    <div class="g2"><div><label class="field-l">Poids actuel</label><div class="plkg"><b class="big">${fk(kg)}</b><span>kg${trendW(14).ok ? ' (tendance)' : ''}</span></div></div>
      <div><label class="field-l" for="pl-t">Poids visé</label><input class="inp" id="pl-t" type="text" inputmode="decimal" placeholder="ex. ${fk(Math.round(kg - 5))}" value="${esc(String(pl.target).replace('.', ','))}" data-in="plt" autocomplete="off"></div></div>
    <label class="field-l">Je choisis</label>
    <div class="seg segw" style="margin-top:0"><button class="${pl.mode === 'date' ? 'on' : ''}" data-act="plMode" data-v="date">Une date</button><button class="${pl.mode === 'pace' ? 'on' : ''}" data-act="plMode" data-v="pace">Un rythme</button></div>
    ${pl.mode === 'date' ? `<label class="field-l" for="pl-d">Pour le</label><input class="inp" id="pl-d" type="date" min="${addD(today(), 14)}" value="${pl.date}" data-in="pld">`
      : `<div class="chips wrap">${(PACE[c && !c.none ? c.type : 'seche']).filter(([v]) => !(minor() && (!c || c.none || c.type === 'seche') && v > 0.5)).map(([v, l]) => `<button class="chip ${(pl.pace || (c && !c.none ? c.pace : 0)) === v ? 'on' : ''}" data-act="plPace" data-v="${v}">${l} · ${fk(v)} %/sem.</button>`).join('')}</div>`}
  </div>`;
  if (!c || c.none) {
    h += `<div class="card empty" style="margin-top:12px"><b>Ton poids visé</b>Indique le poids que tu vises : l’app te dit si c’est réaliste et combien manger.</div>`;
    return h + `<div class="opts" style="margin-top:16px">${J.savoir ? J.savoir.cards(['deficit', 'pause', 'reverse']) : ''}</div>`;
  }
  const L = LVL[c.type][c.lvl], wkKg = c.pace / 100 * kg;
  h += `<div class="card plr lv-${c.lvl}">
    <div class="lrow"><span class="lb ink">${c.type === 'seche' ? 'Perdre' : 'Prendre'} ${fk(r1(c.delta))} kg</span><span class="plb">${L[0]}</span></div>
    <p class="plt">${fk(r1(wkKg))} kg par semaine, soit <b>${fk(Math.round(c.pace * 100) / 100)} %</b> de ton poids. ${L[1]}</p>
    <div class="kpis3"><div><b>${fk(c.kcal)}</b><span>kcal / jour</span></div><div><b>${c.type === 'seche' ? '−' : '+'}${fk(c.kday)}</b><span>kcal vs maintien</span></div><div><b>${c.wc}</b><span>semaines</span></div></div>
    <p class="tline">Maintien ${c.mReal ? 'mesuré' : 'estimé'} ≈ ${fk(c.maint)} kcal${c.mReal ? ' (d’après tes repas et ta balance)' : ''} · fin prévue le ${esc(DF.short.format(c.end))}</p>
    ${c.low ? `<p class="pln red">Ce rythme demande de descendre sous ${fk(floorK())} kcal : l’objectif est bloqué au minimum. Allonge la durée.</p>` : ''}
    ${c.lvl === 'trop' || (c.lvl === 'gros' && c.type === 'seche') ? `<p class="pln">${minor() ? 'Moins de 18 ans : 0,5 % par semaine maximum. ' : ''}Pour rester à un rythme ${c.type === 'seche' ? (minor() ? 'léger' : 'modéré') : 'propre'}, vise plutôt le <b>${esc(DF.short.format(c.sugg))}</b>. <button class="lk" data-act="plSugg" data-v="${dk(c.sugg)}">Prendre cette date</button></p>` : ''}
  </div>`;
  if (c.type === 'seche') {
    h += `<div class="sec"><span class="lb ink">Pauses diète</span><button class="lk" data-act="art" data-id="pause">Pourquoi ?</button></div>
    <div class="chips wrap" style="margin-top:0">${[[0, 'Sans pause'], [3, '1 sem. toutes les 4'], [8, '1 sem. tous les 2 mois']].map(([v, l]) => `<button class="chip ${c.brkN === v ? 'on' : ''}" data-act="plBrk" data-v="${v}">${l}</button>`).join('')}</div>
    <p class="plh">${c.brkN === 3 ? 'Plus long, mais moins de faim (étude ICECAP).' : c.brkN === 8 ? 'Conseillé si ta sèche dure plus de 2 mois.' : c.wd > 10 ? 'Plus de 10 semaines : une pause tous les 2 mois t’aidera à tenir.' : 'Tu pourras toujours en ajouter une depuis le bilan.'}</p>
    <div class="sec"><span class="lb ink">Après la sèche</span><button class="lk" data-act="art" data-id="reverse">Reverse diet ?</button></div>
    <div class="chips wrap" style="margin-top:0"><button class="chip ${pl.after === 'reverse' ? 'on' : ''}" data-act="plAfter" data-v="reverse">Remonter sur ${pl.rw} semaines</button><button class="chip ${pl.after === 'maintien' ? 'on' : ''}" data-act="plAfter" data-v="maintien">Direct au maintien</button></div>`;
  }
  const B = plBlocks(c), tot = B.reduce((a, b) => a + b[1], 0);
  h += `<div class="pltl" aria-hidden="true">${B.map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div>
    <div class="pltk"><span>Aujourd’hui</span><span>${esc(DF.short.format(dayStart(Date.now()) + tot * 7 * DAY))}</span></div>
    <div class="plg">${c.type === 'seche' ? `<span><i class="d"></i>Sèche</span>${c.brkN ? '<span><i class="b"></i>Pause au maintien</span>' : ''}${pl.after === 'reverse' ? '<span><i class="r"></i>Remontée</span>' : ''}` : '<span><i class="d m"></i>Prise de masse</span>'}</div>
    <button class="btn wide" style="margin-top:18px" data-act="plSave" ${c.lvl === 'trop' ? 'disabled' : ''}>${D().phase && D().phase.type === c.type ? 'Mettre à jour mon plan' : 'Commencer ce plan'}</button>
    ${D().phase && D().phase.rate === 'perso' ? '<button class="ghost wide" style="margin-top:8px" data-act="plClear">Revenir à un rythme simple</button>' : ''}
    <p class="src">${minor() ? 'Moins de 18 ans : 0,5 % du poids par semaine au maximum. ' : 'Repères : perdre 0,5 à 1 % du poids par semaine pour garder le muscle (Helms 2014, Garthe 2011). '}7 700 kcal ≈ 1 kg. Le maintien se recalcule tout seul avec tes repas et ta balance.</p>`;
  return h;
}
function plSave(quiet) {
  const c = plCalc(); if (!c || c.none || c.lvl === 'trop') return null;
  freezePast();
  const db = D(), old = db.phase, kg = N().kgNow(), now = Date.now();
  const breaks = []; if (c.type === 'seche' && c.brkN) { let d = 0, w = 0; while (d < c.wd) { const n = Math.min(c.brkN, c.wd - d); d += n; w += n; if (d < c.wd) { const s = addD(today(), w * 7); breaks.push({ s, e: addD(s, 6) }); w++; } } }
  const plan = { rate: 'perso', pct: c.pct, pace: Math.round(c.pace * 100) / 100, end: c.end, breaks, brkN: c.brkN, targetKg: c.tgt, after: pl.after, rw: pl.rw };
  if (old && old.type === c.type) Object.assign(old, plan);
  else { if (old) db.phases.push({ ...old, end: now, endKg: kg }); db.phase = { id: uid(), type: c.type, start: now, startKg: kg, ...plan }; }
  const G = db.goal || {}; let note = '';
  if (G.mode === 'perso') { db.goal = { ...G, mode: 'auto' }; note = ' (objectif repassé en « Calculé pour moi »)'; }
  pl = null; J.save(true);
  if (quiet) return c;
  J.toast(`Plan enregistré : ${fk(N().targets().kcal)} kcal par jour${note}`); J.go('bilan'); return c;
}
/* pour le coach IA : calculer / enregistrer un plan sans passer par la page */
function planFor(o, save) {
  plInit(); Object.assign(pl, o);
  const c = plCalc();
  if (!save || !c || c.none || c.lvl === 'trop') { pl = null; return c; }
  return plSave(true);
}
function revBegin(weeks) {
  revInit(); if (!rv) return null;
  if (weeks) rv.weeks = Math.max(2, Math.min(8, Math.round(weeks)));
  const o = { ...rv }; revStart(true); return o;
}
J.on('bodyPhase', ph => {
  if (!ph || ph.type === 'reverse' || !(ph.end || (ph.breaks && ph.breaks.length))) return '';
  const nb = (ph.breaks || []).find(b => b.e >= today()), inB = N().inBreak(ph, today());
  return `<p class="tline phpl">${ph.end ? `Fin prévue le <b>${esc(DF.short.format(ph.end))}</b>` : ''}${typeof ph.pace === 'number' ? ` · ${fk(ph.pace)} %/sem.` : ''}${inB ? ' · <b>pause diète en cours</b>' : nb ? ` · pause le ${esc(DF.short.format(fromKey(nb.s)))}` : ''}</p>`;
});

/* ---------- remontée (reverse diet) ---------- */
let rv = null;
function revInit() {
  const tg = N().targets(), real = realTdee(); rv = null; if (!tg) return;
  const st = stats(7), from = Math.max(floorK(), r10(Math.min(tg.kcal, st.kcal && st.ok.length >= 4 ? st.kcal + 50 : tg.kcal)));
  rv = { from, to: Math.max(from, real.ok && real.q !== 'faible' ? real.kcal : r10(N().calc(D().profile, N().kgNow(), 'maintien', 'normale').kcal)), weeks: (D().phase && D().phase.rw) || 4, real: real.ok };
}
function revOpen() { revInit(); if (rv) revRender(); }
function revRender() {
  const steps = []; for (let w = 1; w <= rv.weeks; w++) steps.push(r10(rv.from + (rv.to - rv.from) * w / rv.weeks));
  J.openSheet(`<div class="sh"><b class="h2">Remonter mes calories</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">De ${fk(rv.from)} à ${fk(rv.to)} kcal (ton maintien ${rv.real ? 'mesuré' : 'estimé'}), par paliers chaque semaine. Normal : +0,5 à 1 kg au début (eau, glycogène).</p>
    <div class="chips wrap" style="margin:0 0 12px">${[2, 4, 6, 8].map(w => `<button class="chip ${rv.weeks === w ? 'on' : ''}" data-act="revW" data-v="${w}">${w} semaines</button>`).join('')}</div>
    <div class="rvl">${steps.map((k, i) => `<div><span>Semaine ${i + 1}</span><b>${fk(k)} kcal</b></div>`).join('')}</div>
    <div class="btns2"><button class="ghost" data-act="revDone">Direct au maintien</button><button class="btn plain" data-act="revGo">Commencer</button></div>
    <button class="ghost wide" style="margin-top:8px" data-act="art" data-id="reverse">${ic('book')}Reverse diet : ce que disent les études</button>`);
}
function revStart(quiet) {
  freezePast();
  const db = D(), old = db.phase, kg = N().kgNow(), now = Date.now();
  if (old) db.phases.push({ ...old, end: now, endKg: kg });
  db.phase = { id: uid(), type: 'reverse', rate: 'normale', start: now, startKg: kg, rev: { from: rv.from, to: rv.to, weeks: rv.weeks } };
  const G = db.goal || {}; if (G.mode === 'perso') db.goal = { ...G, mode: 'auto' };
  rv = null; J.save(true); if (quiet) return; J.closeSheet(); J.render(); J.toast(`Remontée lancée : ${fk(N().targets().kcal)} kcal cette semaine`);
}
function toMaintien() {
  freezePast();
  const db = D(), old = db.phase, kg = N().kgNow(), now = Date.now();
  if (old) db.phases.push({ ...old, end: now, endKg: kg });
  db.phase = { id: uid(), type: 'maintien', rate: 'normale', start: now, startKg: kg, targetKg: null };
  const real = realTdee(), tg = N().targets(); rv = null;
  if (real.ok && real.q !== 'faible' && tg && Math.abs(real.kcal - tg.kcal) > 100) { db.phase.rate = 'perso'; db.phase.pct = Math.round((real.kcal / tg.tdee - 1) * 1000) / 1000; }
  J.save(true); J.closeSheet(); J.render(); J.toast(`Maintien : ${fk(N().targets().kcal)} kcal par jour`);
}
/* « Finir la phase » : après une sèche, on propose la remontée */
const phEndOld = J.A.phEnd;
J.A.phEnd = async el => {
  const ph = D().phase; if (!ph) return;
  if (ph.type !== 'seche' && ph.type !== 'reverse') return phEndOld(el);
  J.openSheet(`<div class="sh"><b class="h2">${ph.type === 'seche' ? 'Fin de la sèche' : 'Fin de la remontée'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${ph.type === 'seche' ? 'Bravo pour le travail ! Pour garder tes résultats, remonte tes calories jusqu’à ton maintien.' : 'Tu peux passer au maintien ou arrêter le suivi.'}</p>
    <div class="opts">${ph.type === 'seche' ? `<button class="opt two" data-act="revOpen"><span style="flex:1">Remonter petit à petit<small>Reverse diet : tes calories montent chaque semaine jusqu’au maintien (conseillé)</small></span>${ic('right')}</button>` : ''}
      <button class="opt two" data-act="revDone"><span style="flex:1">Passer au maintien<small>Calories de maintien directement</small></span>${ic('right')}</button>
      <button class="opt two" data-act="phStop"><span style="flex:1">Arrêter le suivi<small>La phase passe dans l’historique</small></span>${ic('right')}</button></div>`);
};

/* ---------- vues ---------- */
const LV = { red: 'Important', warn: 'À surveiller', info: 'Conseil', ok: 'Bien' };
/* v33 : repliées (titre seul), le détail s'ouvre au toucher ; la plus importante est ouverte */
function alertRow(a, i) {
  return `<details class="al lv-${a.lvl}"${i ? '' : ' open'}><summary><i aria-hidden="true">${a.lvl === 'ok' ? '✓' : a.lvl === 'info' ? 'i' : '!'}</i><b>${esc(a.t)}</b>${ic('down', 'i al-c')}</summary><div class="al-d"><p>${esc(a.d)}</p>
    <div class="al-b">${a.act ? `<button class="chip" data-act="${a.act[0]}" ${a.act[0] === 'nav' ? `data-to="${a.act[1]}"` : `data-v="${a.act[1]}"`}>${esc(a.act[2])}</button>` : ''}${a.art ? `<button class="chip" data-act="art" data-id="${a.art}">Pourquoi ?</button>` : ''}</div></div></details>`;
}
function vActs(v) { return (v.acts || []).map(([a, x, l], i) => `<button class="${i ? 'ghost' : 'btn plain'} sm" data-act="${a}" ${a === 'nav' ? `data-to="${x}"` : `data-v="${x}"`}>${esc(l)}</button>`).join(''); }
function kv(l, b, s, cls = '') { return `<div class="${cls}"><span>${l}</span><b>${b}</b>${s ? `<small>${s}</small>` : ''}</div>`; }
function sleepChart() {
  const ks = lastDays(14), S = SL(), F = FE(), mx = 10, mn = sleepMin();
  return `<div class="slc" role="img" aria-label="Sommeil des 14 derniers jours">${ks.map(k => { const s = S[k], f = F[k], h = s && s.h ? s.h : 0, d = new Date(fromKey(k));
    return `<div class="slb${h && h < mn ? ' lo' : ''}${k === today() ? ' td' : ''}"><div class="slbar"><i style="height:${h ? Math.max(6, Math.min(100, h / mx * 100)).toFixed(1) : 0}%"></i></div><em class="e${f && f.en ? Math.round(f.en) : 0}"></em><span>${'DLMMJVS'[d.getDay()]}</span></div>`; }).join('')}<b class="sll" style="bottom:calc(24px + (100% - 24px) * ${(mn / mx).toFixed(3)})"></b></div>`;
}
function vBilan() {
  const p = D().profile;
  let h = J.suiviHead('bilan');
  if (!p) return h + `<button class="card pcta" data-act="nav" data-to="profil" style="margin-top:14px">${ic('user')}<span class="t"><b>Complète ton profil</b><span>Âge, taille, poids : le bilan en a besoin.</span></span><span class="go">→</span></button>`;
  snapToday();
  const v = verdict(), st = stats(7), tr = trendW(14), tg = N().targets(), sl = sleepStats(7), fe = feelStats(7), sp = stepStats(7), A = alerts(), real = realTdee(), cy = cycleInfo();
  const ses = D().sessions.filter(s => s.start >= Date.now() - 7 * DAY).length;
  const k = today(), done = !!(SL()[k] || FE()[k]);
  h += J.hook('tip', 'bilan');
  h += `<div class="card bv lv-${v.lvl}"><div class="lrow"><span class="lb">Cette semaine</span><span class="lvp">${LV[v.lvl]}</span></div><b class="h2">${esc(v.t)}</b><p>${esc(v.d)}</p>${v.acts && v.acts.length ? `<div class="bv-b">${vActs(v)}</div>` : ''}${v.art ? `<button class="lk" data-act="art" data-id="${v.art}">Comprendre ›</button>` : ''}</div>`;
  const fiG = N().fiberGoal();
  h += `<div class="sec"><span class="lb ink">7 derniers jours</span><span class="dim" style="font-size:12.5px">${plural(st.ok.length, 'jour')} noté${st.ok.length > 1 ? 's' : ''}</span></div>
  <div class="card bk">
    ${kv('Poids', tr.ok ? kgS(tr.wk, 2) + '<small> /sem.</small>' : '–', tr.ok ? `tendance · ${fk(r1(tr.now))} kg` : `${plural(tr.n, 'pesée')} en 14 j`)}
    ${kv('Calories', st.kcal != null ? fk(Math.round(st.kcal)) : '–', st.kcal != null && st.tgK ? `objectif ${fk(Math.round(st.tgK))}` : 'par jour')}
    ${kv('Protéines', st.p != null ? fk(Math.round(st.p)) + '<small> g</small>' : '–', st.ok.length ? `${st.pOk}/${st.ok.length} jours ≥ objectif` : `objectif ${tg ? tg.p : '–'} g`, st.p != null && tg && st.p < tg.p * 0.8 ? 'lo' : '')}
    ${kv('Fibres', st.fi != null ? fk(Math.round(st.fi)) + '<small> g</small>' : '–', `objectif ${fiG} g`, st.fi != null && st.fi < fiG * 0.7 ? 'lo' : '')}
    ${kv('Sommeil', sl.h != null ? hTxt(sl.h) : '–', sl.n ? `${plural(sl.n, 'nuit')} notée${sl.n > 1 ? 's' : ''}` : 'check-in du matin', sl.h != null && sl.h < sleepMin() ? 'lo' : '')}
    ${kv('Énergie', fe.en != null ? fk(r1(fe.en)) + '<small>/5</small>' : '–', fe.en != null ? feelWord('en', fe.en).toLowerCase() : 'check-in du matin', fe.en != null && fe.en <= 2.2 ? 'lo' : '')}
    ${kv('Pas', sp.avg != null ? fk(Math.round(sp.avg / 100) * 100) : '–', sp.n ? 'par jour' : 'non notés')}
    ${kv('Séances', String(ses), 'en 7 jours')}
  </div>`;
  if (A.length) h += `<div class="sec"><span class="lb ink">À surveiller</span><span class="dim" style="font-size:12.5px">${A.length}</span></div><div class="als">${A.map((a, i) => alertRow(a, i)).join('')}</div>`;
  /* dépense réelle */
  h += `<div class="sec"><span class="lb ink">Ta dépense réelle</span><button class="lk" data-act="tdeeInfo">Comment ?</button></div>`;
  if (real.ok) h += `<div class="card rt2"><div class="lrow"><div><b class="big">${fk(real.kcal)}</b><span class="dim"> kcal / jour</span></div><span class="pill">${real.q === 'bonne' ? 'Fiable' : real.q === 'moyenne' ? 'Assez fiable' : 'À confirmer'}</span></div>
    <p class="tline">Calcul de ton profil : ${fk(real.form)} kcal · ${real.kcal < real.form - 80 ? `tu dépenses <b>${fk(real.form - real.kcal)} kcal de moins</b> que prévu` : real.kcal > real.form + 80 ? `tu dépenses <b>${fk(real.kcal - real.form)} kcal de plus</b> que prévu` : 'proche du calcul'}${real.early ? ' · début de sèche : l’eau perdue la surestime' : ''}</p></div>`;
  else h += `<div class="card rt2 dim0"><p>${real.odd ? 'Les chiffres ne collent pas (des jours oubliés ?). Note tout pendant 2 semaines pour la mesurer.' : `Il faut 3 semaines de données : encore <b>${plural(Math.max(0, 10 - real.logged), 'jour')}</b> de repas notés et <b>${plural(Math.max(0, 4 - real.wn), 'pesée')}</b>${real.span < 10 && real.wn >= 2 ? ' sur au moins 10 jours' : ''}.`}</p></div>`;
  /* sommeil et ressenti */
  h += `<div class="sec"><span class="lb ink">Sommeil et ressenti</span><button class="lk" data-act="ciOpen">${done ? 'Modifier' : '+ Noter'}</button></div>
  <div class="card slw">${sleepChart()}<div class="slk"><span><i class="b"></i>heures de sommeil</span><span><i class="l"></i>${sleepMin()} h conseillées</span><span><i class="e"></i>énergie : <b class="eg">bonne</b> / <b class="eb">basse</b></span></div>
    ${fe.n ? `<div class="fe4">${FEEL.filter(([x]) => x !== 'li' || (!minor() && fe.liN)).map(([x, l]) => fe[x] != null ? `<div><span>${l}</span><b>${esc(feelWord(x, fe[x]))}</b></div>` : '').join('')}</div>` : '<p class="tline">Fais le check-in le matin pour suivre ton énergie, ta faim, ton humeur et ton stress.</p>'}
    ${cy ? `<p class="tline">Cycle : jour ${cy.day}${cy.known ? ` sur ${cy.len}` : ''} · prochaines règles vers le ${esc(DF.short.format(cy.next))}</p>` : ''}</div>`;
  /* plan */
  const ph = D().phase;
  h += `<div class="sec"><span class="lb ink">Mon plan</span></div>`;
  if (ph && ph.type === 'seche') h += `<div class="opts"><button class="opt two" data-act="nav" data-to="objectif">${ic('cal')}<span style="flex:1">${ph.end ? `Sèche jusqu’au ${esc(DF.short.format(ph.end))}` : 'Choisir une date de fin'}<small>${typeof ph.pace === 'number' ? `${fk(ph.pace)} % par semaine · ` : ''}${tg ? fk(tg.kcal) + ' kcal par jour' : ''}${tg && tg.brk ? ' · pause diète' : ''}</small></span>${ic('right')}</button>
      <button class="opt two" data-act="whyOpen">${ic('pulse')}<span style="flex:1">Pourquoi je ne perds pas ?<small>Vérifie les causes avec tes données</small></span>${ic('right')}</button>
      <button class="opt two" data-act="breakAdd">${ic('timer')}<span style="flex:1">Pause diète d’une semaine<small>Calories au maintien 7 jours, puis tu reprends</small></span>${ic('right')}</button>
      <button class="opt two" data-act="revOpen">${ic('flame')}<span style="flex:1">Finir et remonter mes calories<small>Reverse diet sur 2 à 8 semaines</small></span>${ic('right')}</button></div>`;
  else if (ph && ph.type === 'reverse') h += `<div class="opts"><button class="opt two" data-act="revOpen">${ic('flame')}<span style="flex:1">Remontée : ${tg && tg.rev ? `semaine ${Math.min(tg.rev.wk, tg.rev.of)}/${tg.rev.of}` : ''}<small>${tg ? fk(tg.kcal) + ' kcal par jour' : ''} · modifier</small></span>${ic('right')}</button><button class="opt two" data-act="revDone"><span style="flex:1">Passer au maintien<small>Fin de la remontée</small></span>${ic('right')}</button></div>`;
  else h += `<div class="opts"><button class="opt two" data-act="nav" data-to="objectif">${ic('cal')}<span style="flex:1">${ph && ph.type === 'masse' ? 'Plan de prise de masse' : 'Planifier une sèche'}<small>Poids visé + date : gros ou petit déficit, calories, pauses</small></span>${ic('right')}</button></div>`;
  h += `<div class="opts" style="margin-top:12px"><button class="opt two" data-act="nav" data-to="savoir">${ic('book')}<span style="flex:1">Comprendre<small>${minor() ? 'Ados, sommeil, protéines…' : 'Déficit, plateau, hormones, sommeil…'} : les fiches avec les études</small></span>${ic('right')}</button></div>
  <p class="src">Le bilan utilise tes repas notés, tes pesées, tes pas et ton check-in. Ce sont des repères : en cas de doute sur ta santé, demande l’avis d’un médecin.</p>`;
  return h;
}

/* accueil, « ma journée » : la nuit (check-in du matin) et le poids */
const PHS = { seche: 'Sèche', masse: 'Masse', maintien: 'Maintien', reverse: 'Remontée' };
J.on('homeTiles', () => {
  if (!D().profile) return '';
  snapToday();
  const k = today(), s = SL()[k], f = FE()[k], ph = D().phase, kg = N().kgNow();
  const ci = s || f ? `<button class="card hc" data-act="ciOpen"><span class="lb">Sommeil</span><b class="big">${s && s.h ? hTxt(s.h) : '✓'}</b><small>${f && f.en ? 'énergie ' + esc(feelWord('en', f.en).toLowerCase()) : 'check-in fait'}</small></button>`
    : `<button class="card hc hci" data-act="ciOpen"><span class="lb">Ce matin</span><b>Check-in</b><small>sommeil, énergie · 20 s</small></button>`;
  return ci + `<button class="card hc" data-act="nav" data-to="body"><span class="lb">${ph ? `${PHS[ph.type] || 'Phase'} · J${N().phaseDay(ph)}` : 'Poids'}</span><b class="big">${kg ? fk(kg) : '–'}</b><small>${kg ? 'kg' + (ph && ph.startKg ? ' · ' + N().sign(kg - ph.startKg) + ' kg' : '') : 'ajoute une pesée'}</small></button>`;
});
J.on('homeAlert', () => {
  if (!D().profile) return '';
  const A = alerts().filter(a => a.lvl !== 'ok'), top = A[0]; if (!top) return '';
  return `<button class="al-h lv-${top.lvl}" data-act="nav" data-to="bilan"><i aria-hidden="true">!</i><span><b>${esc(top.t)}</b>${A.length > 1 ? `<small>+ ${A.length - 1} ${A.length > 2 ? 'autres points' : 'autre point'} dans ton bilan</small>` : '<small>Voir le bilan</small>'}</span>${ic('right')}</button>`;
});

/* ---------- contexte pour le coach IA ---------- */
function ctx() {
  if (!D().profile) return {};
  const st = stats(7), sl = sleepStats(7), fe = feelStats(7), tr = trendW(14), real = realTdee(), v = verdict(), A = alerts(), ph = D().phase, cy = cycleInfo();
  const o = {
    bilan_semaine: { verdict: v.t + ' : ' + v.d, tendance_poids: tr.ok ? `${r1(tr.wk)} kg/sem (${Math.round(tr.pct * 100) / 100} %/sem)` : 'pas assez de pesées',
      jours_notes_7j: st.ok.length, kcal_moy: st.kcal != null ? Math.round(st.kcal) : null, proteines_moy_g: st.p != null ? Math.round(st.p) : null,
      fibres_moy_g: st.fi != null ? Math.round(st.fi) : null, objectif_fibres_g: N().fiberGoal(), lipides_moy_g: st.f != null ? Math.round(st.f) : null },
    sommeil_7j: sl.n ? { heures_moy: r1(sl.h), nuits_notees: sl.n, qualite_moy_sur_5: sl.q ? r1(sl.q) : null, conseille_h: sleepMin() } : 'non noté',
    ressenti_7j: fe.n ? Object.fromEntries(FEEL.filter(([x]) => fe[x] != null).map(([x, l]) => [l.toLowerCase(), `${r1(fe[x])}/5 (${feelWord(x, fe[x])})`])) : 'non noté',
    depense_reelle: real.ok ? { kcal: real.kcal, fiabilite: real.q, calcul_profil: real.form } : 'pas assez de données (3 semaines de repas + pesées)',
    alertes: A.map(a => a.t)
  };
  if (ph && (ph.end || typeof ph.pace === 'number')) o.plan = { fin: ph.end ? dk(ph.end) : null, rythme_pct_par_sem: ph.pace || null, pauses_diete: (ph.breaks || []).map(b => b.s + ' → ' + b.e), apres: ph.after || null };
  if (ph && ph.type === 'reverse' && ph.rev) o.remontee = ph.rev;
  if (cy) o.cycle = { jour: cy.day, longueur: cy.len };
  return o;
}

/* ---------- actions ---------- */
J.on('input', (k, t) => {
  if (k === 'plt' && pl) { pl.target = t.value.trim(); clearTimeout(plT); plT = setTimeout(plRefresh, 350); }
  else if (k === 'pld' && pl) { if (t.value) { pl.date = t.value; plRefresh(); } }
});
let plT = 0;
function plRefresh() { if (J.route[0] !== 'objectif') return; const a = document.activeElement, id = a && a.id, pos = a && a.selectionStart; const y = scrollY; J.render(); scrollTo(0, y); if (id) { const e = document.getElementById(id); if (e) { e.focus(); try { if (pos != null) e.setSelectionRange(pos, pos); } catch (er) { /* date */ } } } }
Object.assign(J.A, {
  ciOpen: el => ciOpen(el && el.dataset && el.dataset.k ? el.dataset.k : today()),
  ciSet: el => { const key = el.dataset.k, v = +el.dataset.v; ci[key] = ci[key] === v ? 0 : v; el.parentNode.querySelectorAll('button').forEach(b => { const on = +b.dataset.v === ci[key]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); },
  ciH: el => { ci.h = Math.max(0, Math.min(16, Math.round((ci.h + +el.dataset.d) * 4) / 4)); $('#cih').textContent = hTxt(ci.h); },
  ciHs: el => { ci.h = +el.dataset.v; $('#cih').textContent = hTxt(ci.h); },
  ciRg: () => { ci.rg = !ci.rg; const s = $('#cirg'); if (s) s.classList.toggle('on', ci.rg); },
  cyOn: () => { CY().on = true; J.save(); const w = $('#cicy'); if (w) w.innerHTML = cycleRow(); },
  ciSave: () => {
    if (!ci) return;
    const k = ci.k, s = SL(), f = FE(), i = $('#cikg'), raw = i && i.value.trim();
    if (raw) { const v = parseFloat(raw.replace(',', '.')); if (!(v > 25 && v < 350)) { J.toast('Poids invalide'); return; } N().addWeight(r1(v), k === today() ? Date.now() : fromKey(k) + 8 * 3600e3); }
    if (ci.h > 0) s[k] = { h: ci.h, ...(ci.q ? { q: ci.q } : {}) };
    const fv = {}; for (const [x] of FEEL) if (ci[x]) fv[x] = ci[x];
    if (Object.keys(fv).length) f[k] = fv; else delete f[k];
    if (fem() && CY().on) { const C = CY(); C.starts = C.starts.filter(x => x !== k); if (ci.rg) C.starts.push(k); C.starts.sort(); }
    const short = ci.h > 0 && ci.h < sleepMin(); ci = null;
    J.save(true); J.closeSheet(); J.render();
    J.toast(short ? 'Check-in noté · nuit courte : essaie de te coucher plus tôt ce soir' : 'Check-in noté');
  },
  kcalSet: el => { const v = +el.dataset.v; if (v > 0) { J.closeSheet(); applyKcal(v); } },
  breakAdd: () => { J.closeSheet(); addBreak(1); },
  whyOpen: () => whySheet(),
  revOpen: () => revOpen(),
  revW: el => { rv.weeks = +el.dataset.v; revRender(); },
  revGo: () => revStart(),
  revDone: () => toMaintien(),
  phStop: () => { freezePast(); const db = D(), ph = db.phase; if (ph) db.phases.push({ ...ph, end: Date.now(), endKg: N().kgNow() }); db.phase = null; J.save(true); J.closeSheet(); J.render(); J.toast('Suivi arrêté'); },
  tdeeInfo: () => J.openSheet(`<div class="sh"><b class="h2">Ta dépense réelle</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Le calcul du profil (Mifflin-St Jeor × activité) peut se tromper de plusieurs centaines de kcal. Ta vraie dépense se lit dans tes données : sur 3 semaines, les calories mangées moins l’évolution de ton poids (1 kg ≈ 7 700 kcal).</p>
    <p class="tx">Il faut au moins 10 jours de repas bien notés et 4 pesées sur 10 jours. Plus tu notes, plus c’est fiable ; l’app mélange la mesure et le calcul selon la fiabilité.</p>
    <p class="tx">Elle sert à recalculer ton plan de sèche et ton maintien en fin de sèche.</p>`),
  plMode: el => { pl.mode = el.dataset.v; plRefresh(); },
  plPace: el => { pl.pace = +el.dataset.v; plRefresh(); },
  plBrk: el => { pl.brk = +el.dataset.v; plRefresh(); },
  plAfter: el => { pl.after = el.dataset.v; plRefresh(); },
  plSugg: el => { pl.mode = 'date'; pl.date = el.dataset.v; plRefresh(); },
  plSave: () => plSave(),
  plClear: () => { const ph = D().phase; if (!ph) return; ph.rate = 'normale'; for (const x of ['pct', 'pace', 'end', 'breaks', 'brkN', 'after', 'rw']) delete ph[x]; pl = null; J.save(true); J.toast('Rythme simple : sèche normale (−20 %)'); J.go('body'); }
});
/* rester une semaine de plus au même palier : on décale le début de la remontée */
J.A.revHold = () => { const ph = D().phase; if (!ph || ph.type !== 'reverse') return; freezePast(); ph.start += 7 * DAY; J.save(true); J.render(); J.toast('Palier prolongé d’une semaine'); };
J.VIEWS.bilan = vBilan;
J.VIEWS.objectif = vObjectif;
window.addEventListener('hashchange', () => { const r = location.hash.replace(/^#\//, '').split('/')[0]; if (r !== 'objectif') pl = null; });
J.suivi = { freezePast, ctx, alerts, verdict, realTdee, trendW, stats, sleepStats, feelStats, causes, applyKcal, addBreak, ciOpen, hTxt, SL, FE, CY, FEEL, plannedPct, revOpen, planFor, revBegin, LVL };
})();
