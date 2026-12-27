/* J2shape — suivi du sommeil (v39, user : « pour le suivi du sommeil fais vraiment quelque chose, genre avec une roue
   qui tourne, où on met de telle heure à telle heure, pour vraiment bien le tracker »).
   - La roue : cadran de 24 h (minuit en haut, midi en bas). On glisse la lune (coucher) et le soleil (réveil), ou l'arc
     pour décaler les deux ; toucher la piste y amène la poignée la plus proche. Pas de 5 min, de 1 h à 16 h au lit.
     Les champs heure au-dessus (précis) et les flèches du clavier font pareil.
   - Temps éveillé au lit (s'endormir + réveils) : retiré du temps au lit → heures vraiment dormies (h).
   - db.sleep[jour du réveil] = { h, q (1-5), b (coucher, minutes depuis minuit), w (réveil), aw (minutes éveillé) }
     (les nuits notées avant la v39 n'ont que h et q).
   - Page #/sommeil : la dernière nuit, 7 nuits (durée, dette, coucher, réveil, régularité, qualité), frise de 14 nuits
     (touche une nuit pour la noter ou la corriger), ce que ça dit (avec les études), les bases.
   - J.sleep.range / advice / timeline / itemCard servent au compte rendu de la semaine (semaine.js). */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr, SV = () => J.suivi;
const DAY = 864e5;
J.P.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>';

const dk = t => N().dkey(t), today = () => dk(Date.now()), fromKey = k => N().fromKey(k);
const addD = (k, n) => dk(fromKey(k) + n * DAY + 3 * 3600e3);   /* +3 h : pas de souci au changement d'heure */
const lastN = (n, end = today()) => Array.from({ length: n }, (_, i) => addD(end, i - n + 1));
const SL = () => SV().SL();
const avg = L => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : null);
const med = L => { const s = [...L].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const md = m => ((Math.round(m) % 1440) + 1440) % 1440;
const r5 = m => md(Math.round(m / 5) * 5), r15 = m => md(Math.round(m / 15) * 15);
const wrap = d => ((((d + 720) % 1440) + 1440) % 1440) - 720;   /* plus court écart sur le cadran, de −720 à 720 min */
const p2 = n => String(n).padStart(2, '0');
const hm = m => { const x = md(m); return p2(Math.floor(x / 60)) + ':' + p2(x % 60); };
const parseHM = s => { const r = /^\s*(\d{1,2})\s*[:h]\s*(\d{2})/.exec(String(s == null ? '' : s)); if (!r) return null; const h = +r[1], m = +r[2]; return h < 24 && m < 60 ? h * 60 + m : null; };
const span = (b, w) => md(w - b);                     /* minutes au lit */
const bedMap = b => (b >= 720 ? b - 1440 : b);        /* coucher autour de minuit : 23:30 → −30, 01:30 → 90 */
/* espaces insécables : « 7 h 30 » ne se coupe pas en fin de ligne */
const mTxt = m => { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + '\u00a0h' + (m % 60 ? '\u00a0' + p2(m % 60) : ''); };
const minTxt = m => (Math.round(m) < 60 ? Math.round(m) + '\u00a0min' : mTxt(m));
const minor = () => { const a = N().ageNow(); return a != null && a < 18; };
/* American Academy of Sleep Medicine : au moins 7 h pour un adulte (Watson 2015), 8 à 10 h de 13 à 18 ans (Paruthi 2016) */
const reco = () => (minor() ? 8 : 7);
const recoTxt = () => (minor() ? '8 à 10 h' : '7 h ou plus');
const IN_MIN = 60, IN_MAX = 960;
const QUAL = ['Très mal', 'Mal', 'Moyen', 'Bien', 'Très bien'];
const AW = [[0, '0'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], [90, '1 h 30']];
const nearAW = v => AW.reduce((a, [x]) => (Math.abs(x - v) < Math.abs(a - v) ? x : a), 0);
const timed = e => !!(e && e.h > 0 && e.b != null && e.w != null);
const lowAvg = h => h < reco() - 0.1;   /* moyenne sous la reco, à 6 min près (6 h 55 ≈ 7 h) */

/* ---------- données ---------- */
/* heures habituelles : médianes des 21 dernières nuits notées avec les heures, avant le jour k */
function usual(k = addD(today(), 1)) {
  const S = SL(), T = Object.keys(S).filter(x => x < k).sort().map(x => S[x]).filter(timed).slice(-21);
  if (!T.length) return null;
  return { b: r5(med(T.map(e => bedMap(e.b)))), w: r5(med(T.map(e => e.w))), aw: nearAW(med(T.map(e => e.aw || 0))) };
}
/* brouillon d'une nuit pour la roue : la nuit notée, sinon tes heures habituelles, sinon 23:00 → 07:00 */
function draft(k = today()) {
  const e = SL()[k], u = usual(k);
  if (timed(e)) return { k, b: md(e.b), w: md(e.w), aw: e.aw || 0, q: e.q || 0 };
  const w = u ? u.w : 7 * 60;
  if (e && e.h > 0) return { k, b: r5(w - e.h * 60), w, aw: 0, q: e.q || 0 };
  return { k, b: u ? u.b : 23 * 60, w, aw: u ? u.aw : 0, q: 0 };
}
/* nuit à enregistrer, ou null si les heures ne vont pas */
function entry(o) {
  const d = span(o.b, o.w); if (!(d >= IN_MIN && d <= IN_MAX)) return null;
  const aw = Math.max(0, Math.min(d - 30, Math.round(o.aw || 0))), h = Math.round((d - aw) / 60 * 100) / 100;
  return { h, b: md(o.b), w: md(o.w), ...(aw ? { aw } : {}), ...(o.q ? { q: o.q } : {}) };
}
/* statistiques d'un ensemble de nuits (jours du réveil) */
function range(keys) {
  const S = SL(), R0 = reco(), L = keys.map(k => ({ k, e: S[k] })).filter(x => x.e && x.e.h > 0), T = L.filter(x => timed(x.e));
  const bm = T.map(x => bedMap(x.e.b)), bed = med(bm), Q = L.map(x => x.e.q).filter(q => q > 0);
  const wd = x => new Date(fromKey(x.k)).getDay(), WK = L.filter(x => wd(x) >= 1 && wd(x) <= 5), WE = L.filter(x => wd(x) === 0 || wd(x) === 6);
  const mid = A => med(A.filter(x => timed(x.e)).map(x => bedMap(x.e.b) + span(x.e.b, x.e.w) / 2));
  const a = mid(WK), b = mid(WE);
  return { n: L.length, nT: T.length, h: avg(L.map(x => x.e.h)), q: Q.length >= 3 ? avg(Q) : null, qN: Q.length,
    bed: bed == null ? null : md(bed), wake: T.length ? md(med(T.map(x => x.e.w))) : null,
    mad: bm.length >= 3 ? avg(bm.map(v => Math.abs(v - bed))) : null, bMin: bm.length ? md(Math.min(...bm)) : null, bMax: bm.length ? md(Math.max(...bm)) : null,
    aw: T.length ? avg(T.map(x => x.e.aw || 0)) : null,
    debt: L.reduce((s, x) => s + Math.max(0, R0 - x.e.h), 0), short: L.filter(x => x.e.h < R0).length,
    wk: WK.length >= 2 ? avg(WK.map(x => x.e.h)) : null, we: WE.length ? avg(WE.map(x => x.e.h)) : null,
    jet: a != null && b != null && WK.filter(x => timed(x.e)).length >= 2 ? b - a : null, L };
}

/* ---------- ce que ça dit : à améliorer (pr = priorité, goal = objectif chiffré) et points forts ---------- */
function advice(st, o = {}) {
  const imp = [], good = [], R0 = reco(), mi = minor(), ph = o.phase !== undefined ? o.phase : D().phase ? D().phase.type : null;
  const tgt = (R0 + 0.5) * 60;                         /* objectif : 7 h 30 (adulte), 8 h 30 (13-18 ans) */
  const u = usual(), wake = st.wake != null ? st.wake : u ? u.w : null;
  const bedT = wake != null ? r15(wake - tgt - Math.round(st.aw || 0)) : null;
  const sGoal = { k: 'sleep', v: tgt, bed: bedT, t: bedT != null ? `Au lit à ${hm(bedT)} (réveil ${hm(wake)}) : ${mTxt(tgt)} de sommeil` : `${mTxt(tgt)} de sommeil par nuit` };
  if (st.n < 3) {
    imp.push({ id: 'slLog', pr: 30, t: 'Note tes nuits', d: `${st.n ? `Seulement ${st.n} nuit notée` : 'Aucune nuit notée'} : chaque matin, glisse la lune et le soleil sur la roue (10 secondes).`,
      why: 'Le sommeil joue sur ta faim, ta récupération et ta perte de gras : sans tes nuits, l’app ne peut pas te dire s’il te freine.', goal: { k: 'slLog', v: 5, t: 'Noter au moins 5 nuits' }, act: ['slOpen', '', 'Noter ma nuit'] });
    return { imp, good };
  }
  const weTxt = st.wk != null && st.we != null && st.we - st.wk >= 1.5 && st.wk < R0
    ? `En semaine ${mTxt(st.wk * 60)}, le week-end ${mTxt(st.we * 60)} : rattraper le week-end ne compense pas une semaine de nuits courtes (Depner 2019).` : '';
  /* moyenne sous la reco (à 6 min près), ou la moitié des nuits trop courtes avec 2 h de dette (une grosse nuit ne rattrape pas tout) */
  const short = lowAvg(st.h) || (st.short >= Math.max(3, Math.ceil(st.n / 2)) && st.debt >= 2);
  if (short) {
    const why = mi
      ? `À ton âge, dormir moins que conseillé de façon régulière est lié à plus de problèmes d’attention et d’apprentissage, de blessures et de déprime (Paruthi 2016).${ph === 'seche' ? ' Et en sèche, mal dormir fait perdre moins de gras et plus de muscle (Nedeltcheva 2010).' : ''}`
      : ph === 'seche'
      ? 'En sèche, c’est ta perte de gras qui trinque : au même régime pendant 2 semaines, des personnes qui dormaient 5 h 30 au lieu de 8 h 30 ont perdu 55 % de gras en moins et 60 % de muscle en plus (Nedeltcheva 2010).'
      : ph === 'masse'
        ? 'Ton muscle se construit quand tu récupères : une seule nuit blanche fait baisser la fabrication de muscle de 18 % et la testostérone de 24 % le lendemain (Lamon 2021).'
        : 'Dormir trop peu donne faim : en moyenne 385 kcal de plus mangées par jour (Al Khatib 2017). Et tu récupères moins bien de tes séances.';
    imp.push({ id: 'sleep', pr: ph === 'seche' ? 95 : 85, t: 'Dors plus',
      d: `${mTxt(st.h * 60)} par nuit en moyenne, ${st.short} nuit${st.short > 1 ? 's' : ''} sur ${st.n} sous les ${R0} h conseillées${mi ? ' à ton âge' : ''}.${st.debt >= 0.25 ? ` Il t’a manqué ${mTxt(st.debt * 60)} de sommeil en tout.` : ''}${weTxt ? ' ' + weTxt : ''}`,
      why, goal: sGoal, src: [...(mi ? ['paruthi'] : []), ...(ph === 'seche' ? ['nedel'] : mi ? [] : ph === 'masse' ? ['lamon'] : ['alkhatib']), mi ? 'aasmTeen' : 'aasmAd', ...(weTxt ? ['depner'] : [])], art: 'sommeil' });
  } else if (weTxt) imp.push({ id: 'slWeek', pr: 50, t: 'Nuits courtes en semaine', d: weTxt, why: 'Vise des nuits complètes tous les soirs plutôt que de rattraper le samedi et le dimanche.', goal: sGoal, src: ['depner'] });
  else good.push(`Sommeil : ${mTxt(st.h * 60)} par nuit en moyenne`);
  const regAt = short && bedT != null ? bedT : st.bed, regT = short ? 'Même heure de coucher chaque soir, à 30 min près, week-end compris' : `Au lit vers ${hm(regAt)} chaque soir, à 30 min près, même le week-end`;
  if (st.mad != null && st.nT >= 4 && st.mad > 45) {
    imp.push({ id: 'reg', pr: 60, t: 'Couche-toi à heure fixe', d: `Tes couchers vont de ${hm(st.bMin)} à ${hm(st.bMax)} : en moyenne à ${minTxt(st.mad)} de ton heure habituelle (${hm(st.bed)}).`,
      why: 'Des horaires réguliers comptent autant que la durée : chez 60 000 personnes suivies, la régularité du sommeil prédisait mieux le risque de mortalité que sa durée (Windred 2024). Décaler ses heures le week-end (le « jet lag social ») est aussi lié à plus de poids (Roenneberg 2012).',
      goal: { k: 'reg', v: 30, bed: regAt, t: regT }, src: ['windred', 'roenneberg'] });
  } else if (st.jet != null && st.jet >= 90) {
    imp.push({ id: 'jet', pr: 40, t: 'Horaires décalés le week-end', d: `Le week-end, ta nuit est décalée de ${minTxt(st.jet)} par rapport à la semaine.`,
      why: 'Ce décalage, le « jet lag social », est lié à plus de poids (Roenneberg 2012) : garde des heures proches tous les jours.', goal: { k: 'reg', v: 30, bed: regAt, t: regT }, src: ['roenneberg'] });
  } else if (st.mad != null && st.nT >= 4 && st.mad <= 30) good.push(`Horaires réguliers : au lit vers ${hm(st.bed)}, à ${Math.round(st.mad)} min près`);
  const badQ = st.q != null && st.q <= 2.5, longAw = st.aw != null && st.nT >= 3 && st.aw >= 45;
  if (badQ || longAw) {
    imp.push({ id: 'qual', pr: 45, t: badQ ? 'Nuits de mauvaise qualité' : 'Long à t’endormir',
      d: badQ ? `Qualité « ${QUAL[Math.round(st.q) - 1].toLowerCase()} » en moyenne (${st.qN} nuits).${st.aw >= 30 ? ` ${minTxt(st.aw)} éveillé au lit par nuit.` : ''}` : `${minTxt(st.aw)} éveillé au lit par nuit en moyenne.`,
      why: 'Les bases qui aident : pas de café ni de boisson énergisante dans les 6 h avant de dormir (même pris 6 h avant, il perturbe le sommeil, Drake 2013), les écrans coupés 30 min avant, une chambre fraîche et sombre. Si tu es épuisé malgré des nuits complètes, parles-en à un médecin.', src: ['drake'] });
  } else if (st.q != null && st.q >= 3.8) good.push('Nuits de bonne qualité');
  return { imp, good };
}

/* ---------- la roue : 24 h, minuit en haut ---------- */
let SD = null;   /* nuit affichée dans la roue : brouillon de la feuille Sommeil, ou l'objet du check-in (suivi.js) */
const use = o => { SD = o; };
const C = 160, R = 128;
const f1 = v => v.toFixed(1);
const pt = (m, r, c = C) => { const a = m / 1440 * 2 * Math.PI; return [c + r * Math.sin(a), c - r * Math.cos(a)]; };
function arcD(b, w, r = R, c = C) { const d = span(b, w), [x1, y1] = pt(b, r, c), [x2, y2] = pt(b + Math.max(d, 1), r, c); return `M${f1(x1)} ${f1(y1)}A${r} ${r} 0 ${d > 720 ? 1 : 0} 1 ${f1(x2)} ${f1(y2)}`; }
let FACE = '';
function face() {
  if (FACE) return FACE;
  let s = `<circle class="sd-tr" cx="${C}" cy="${C}" r="${R}"/>`;
  for (let i = 0; i < 96; i++) { const big = i % 4 === 0, [x1, y1] = pt(i * 15, 104), [x2, y2] = pt(i * 15, big ? 97 : 100.5); s += `<line class="${big ? 'sd-t1' : 'sd-t2'}" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"/>`; }
  for (let h = 0; h < 24; h += 2) { const [x, y] = pt(h * 60, 84); s += `<text class="sd-h${h % 6 ? '' : ' m'}" x="${f1(x)}" y="${f1(y)}" text-anchor="middle" dominant-baseline="central">${h}</text>`; }
  return (FACE = s);
}
const slept = () => Math.max(0, span(SD.b, SD.w) - (SD.aw || 0));
const knob = k => { const m = SD[k], [x, y] = pt(m, R); return `<g class="sd-k" id="sd${k}" data-k="${k}" transform="translate(${f1(x)} ${f1(y)})" tabindex="0" role="slider" aria-label="${k === 'b' ? 'Heure de coucher' : 'Heure de réveil'}" aria-valuemin="0" aria-valuemax="1435" aria-valuenow="${m}" aria-valuetext="${hm(m)}"><circle r="18"/><g class="sd-ic" transform="translate(-9 -9) scale(.75)">${J.P[k === 'b' ? 'moon' : 'sun']}</g></g>`; };
function dial() {
  const s = slept();
  return `<svg class="sld" id="sld" viewBox="0 0 320 320" role="group" aria-label="Roue du sommeil : glisse la lune sur ton coucher et le soleil sur ton réveil">${face()}<path class="sd-arc" id="sda" d="${arcD(SD.b, SD.w)}"/>${knob('b')}${knob('w')}
    <text class="sd-d${s < reco() * 60 ? ' lo' : ''}" id="sdd" x="160" y="146" text-anchor="middle" dominant-baseline="central">${mTxt(s)}</text>
    <text class="sd-s" x="160" y="178" text-anchor="middle" dominant-baseline="central">de sommeil</text>
    <text class="sd-s sd-i" id="sdi" x="160" y="198" text-anchor="middle" dominant-baseline="central">${SD.aw ? `${mTxt(span(SD.b, SD.w))} au lit` : ''}</text></svg>`;
}
function sumTxt() {
  const d = span(SD.b, SD.w), s = slept(), R0 = reco() * 60;
  if (d < IN_MIN || d > IN_MAX) return `<b class="red">${d < IN_MIN ? 'Moins d’1 h au lit' : 'Plus de 16 h au lit'} : vérifie les heures</b>`;
  return s >= R0 ? `<b class="ok">✓</b> ${recoTxt()} conseillées${minor() ? ' à ton âge' : ''}` : `<b class="lo">${mTxt(R0 - s)} de moins</b> que les ${reco()} h conseillées${minor() ? ' à ton âge' : ''}`;
}
/* bloc complet : heures, roue, temps éveillé (le check-in ajoute la qualité et le ressenti) */
function block() {
  return `<div class="sl-io">
    <label class="sl-t"><span>${ic('moon')}Couché</span><input class="inp" type="time" step="300" id="slb" value="${hm(SD.b)}" data-in="slt" data-k="b" aria-label="Heure de coucher"></label>
    <label class="sl-t"><span>${ic('sun')}Réveil</span><input class="inp" type="time" step="300" id="slw" value="${hm(SD.w)}" data-in="slt" data-k="w" aria-label="Heure de réveil"></label></div>
  <div class="sl-dial noswipe">${dial()}</div>
  <p class="sl-sum" id="sls">${sumTxt()}</p>
  <div class="ci-r"><span class="ci-l">Éveillé dans le lit <small>(pour t’endormir et les réveils)</small></span><div class="ci-s sl-aw" role="radiogroup" aria-label="Temps éveillé dans le lit">${AW.map(([v, l]) => `<button class="${(SD.aw || 0) === v ? 'on' : ''}" data-act="slAw" data-v="${v}" role="radio" aria-checked="${(SD.aw || 0) === v}">${l}</button>`).join('')}</div></div>`;
}
/* mise à jour sur place pendant qu'on glisse (sans tout redessiner) */
function paint(skip) {
  const a = $('#sda'); if (!a || !SD) return;
  a.setAttribute('d', arcD(SD.b, SD.w));
  for (const k of ['b', 'w']) {
    const g = $('#sd' + k), [x, y] = pt(SD[k], R);
    if (g) { g.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`); g.setAttribute('aria-valuenow', SD[k]); g.setAttribute('aria-valuetext', hm(SD[k])); }
    const i = $('#sl' + k); if (i && i !== skip && i.value !== hm(SD[k])) i.value = hm(SD[k]);
  }
  const s = slept(), t = $('#sdd'); if (t) { t.textContent = mTxt(s); t.classList.toggle('lo', s < reco() * 60); }
  const u = $('#sdi'); if (u) u.textContent = SD.aw ? `${mTxt(span(SD.b, SD.w))} au lit` : '';
  const x = $('#sls'); if (x) x.innerHTML = sumTxt();
}
/* glisser : poignée (coucher ou réveil, la durée change) ou arc (les deux bougent, la durée reste) */
let dg = null;
function apply() {
  const g = dg; let b = g.b0, w = g.w0;
  if (g.mode === 'b') { g.acc = Math.max(g.d0 - IN_MAX, Math.min(g.d0 - IN_MIN, g.acc)); b = r5(g.w0 - (g.d0 - g.acc)); }
  else if (g.mode === 'w') { g.acc = Math.max(IN_MIN - g.d0, Math.min(IN_MAX - g.d0, g.acc)); w = r5(g.b0 + g.d0 + g.acc); }
  else { b = r5(g.b0 + g.acc); w = md(b + g.d0); }
  const hr = Math.floor((g.mode === 'w' ? w : b) / 60); if (g.hr != null && hr !== g.hr) J.buzz(6); g.hr = hr;
  if (b !== SD.b || w !== SD.w) { SD.b = b; SD.w = w; paint(); }
}
const minAt = (svg, e) => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320 - C, y = (e.clientY - r.top) / r.height * 320 - C; return { m: ((Math.atan2(x, -y) / (2 * Math.PI) * 1440) % 1440 + 1440) % 1440, r: Math.hypot(x, y) }; };
document.addEventListener('pointerdown', e => {
  const svg = e.target.closest && e.target.closest('#sld'); if (!svg || !SD || e.button > 0) return;
  const p = minAt(svg, e); if (p.r < 58) return;   /* le centre (la durée) ne bouge rien */
  const kEl = e.target.closest('.sd-k'), d0 = span(SD.b, SD.w);
  const db = Math.abs(wrap(p.m - SD.b)), dw = Math.abs(wrap(p.m - SD.w)), inArc = md(p.m - SD.b) <= d0;
  const mode = kEl ? kEl.dataset.k : Math.min(db, dw) <= 75 ? (db <= dw ? 'b' : 'w') : inArc ? 'arc' : db <= dw ? 'b' : 'w';
  dg = { id: e.pointerId, mode, last: p.m, acc: 0, b0: SD.b, w0: SD.w, d0, hr: null };
  if (!kEl && mode !== 'arc' && Math.min(db, dw) > 20) dg.acc = mode === 'b' ? wrap(p.m - SD.b) : wrap(p.m - SD.w);   /* toucher la piste : la poignée y saute */
  try { svg.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
  svg.classList.add('drag'); e.preventDefault();
  apply();
});
document.addEventListener('pointermove', e => {
  if (!dg || e.pointerId !== dg.id) return;
  const svg = $('#sld'); if (!svg) { dg = null; return; }
  const p = minAt(svg, e); dg.acc += wrap(p.m - dg.last); dg.last = p.m;
  apply(); e.preventDefault();
});
const dEnd = e => { if (!dg || (e && e.pointerId !== dg.id)) return; dg = null; const svg = $('#sld'); if (svg) svg.classList.remove('drag'); };
document.addEventListener('pointerup', dEnd);
document.addEventListener('pointercancel', dEnd);
document.addEventListener('keydown', e => {
  const g = e.target && e.target.closest && e.target.closest('#sld .sd-k'); if (!g || !SD) return;
  const st = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 60, PageDown: -60 }[e.key]; if (!st) return;
  e.preventDefault();
  dg = { mode: g.dataset.k, acc: st, b0: SD.b, w0: SD.w, d0: span(SD.b, SD.w), hr: null }; apply(); dg = null;
});
/* champs heure (précis) : certains navigateurs n'envoient que « change » */
function slIn(t) { if (!SD) return; const v = parseHM(t.value); if (v == null) return; SD[t.dataset.k] = v; paint(t); }
J.on('input', (k, t) => { if (k === 'slt') slIn(t); });
document.addEventListener('change', ev => { const t = ev.target; if (t && t.dataset && t.dataset.in === 'slt') slIn(t); });

/* ---------- feuille « Ta nuit » ---------- */
const qScale = () => `<div class="ci-r"><span class="ci-l">Qualité</span><div class="ci-s" role="radiogroup" aria-label="Qualité">${QUAL.map((x, i) => `<button class="${SD.q === i + 1 ? 'on' : ''}" data-act="slQ" data-v="${i + 1}" role="radio" aria-checked="${SD.q === i + 1}">${x}</button>`).join('')}</div></div>`;
function sheet(k = today()) {
  if (k > today()) k = today();
  SD = draft(k);
  const has = !!(SL()[k] && SL()[k].h > 0);
  J.openSheet(`<div class="sh"><b class="h2">${k === today() ? 'Ta nuit' : esc(J.cap(DF.day.format(fromKey(k))))}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">La nuit qui finit ${k === today() ? 'ce matin' : 'ce matin-là'}. Glisse la lune sur ton coucher et le soleil sur ton réveil.</p>
    ${block()}
    ${qScale()}
    <button class="btn wide" style="margin-top:16px" data-act="slSave">Enregistrer</button>
    ${has ? '<button class="ghost wide red" style="margin-top:6px" data-act="slDel">Effacer cette nuit</button>' : ''}`, 'ci-sh sl-sh');
}
const radio = (el, v) => el.parentNode.querySelectorAll('button').forEach(b => { const on = +b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });

/* ---------- page #/sommeil ---------- */
const kv = (l, b, s, cls = '') => `<div class="${cls}"><span>${l}</span><b>${b}</b>${s ? `<small>${s}</small>` : ''}</div>`;
function mini(e) {
  const a = timed(e) ? `<path class="sm-a${e.h < reco() ? ' lo' : ''}" d="${arcD(e.b, e.w, 38, 50)}"/>` : '';
  return `<svg class="slm" viewBox="0 0 100 100" aria-hidden="true"><circle class="sm-tr" cx="50" cy="50" r="38"/><line class="sm-t" x1="50" y1="4" x2="50" y2="10"/>${a}</svg>`;
}
/* frise : une ligne par nuit, de 20 h à midi */
function timeline(keys) {
  const S = SL(), R0 = reco(), T0 = -240, W = 960, X = v => Math.max(0, Math.min(100, (v - T0) / W * 100)), td = today();
  const ax = [-120, 0, 120, 240, 360, 480, 600].map(v => `<i style="left:${X(v).toFixed(2)}%">${md(v) / 60} h</i>`).join('');
  const rows = keys.map(k => {
    const e = S[k], d = new Date(fromKey(k)), lab = `${DF.wd.format(d).replace('.', '')} ${d.getDate()}`;
    let bar = '', al = 'pas notée';
    if (e && e.h > 0) {
      const lo = e.h < R0 ? ' lo' : '';
      if (timed(e)) { const s = bedMap(e.b), x0 = X(s), x1 = X(s + span(e.b, e.w)); bar = `<b class="${lo}" style="left:${x0.toFixed(2)}%;width:${Math.max(2, x1 - x0).toFixed(2)}%"><em>${mTxt(e.h * 60)}</em></b>`; al = `${mTxt(e.h * 60)}, de ${hm(e.b)} à ${hm(e.w)}`; }
      else { const x1 = X(420), x0 = X(420 - e.h * 60); bar = `<b class="nt${lo}" style="left:${x0.toFixed(2)}%;width:${(x1 - x0).toFixed(2)}%"><em>${mTxt(e.h * 60)}</em></b>`; al = `${mTxt(e.h * 60)}, heures non notées`; }
    }
    return `<button class="slt-r${k === td ? ' td' : ''}" data-act="slOpen" data-k="${k}" aria-label="Nuit du ${esc(DF.day.format(d))} : ${al}"><span class="slt-d">${esc(lab)}</span><span class="slt-b">${bar || '<i class="nd">+ noter</i>'}</span></button>`;
  }).join('');
  return `<div class="slt"><div class="slt-ax"><span></span><span>${ax}</span></div>${rows}</div>`;
}
/* une chose à améliorer : titre, chiffres, pourquoi (études), objectif, boutons (aussi pour semaine.js) */
function itemCard(x, i) {
  const acts = x.acts || (x.act ? [x.act] : []);
  return `<div class="card wr-i${x.pr >= 100 ? ' red' : ''}"><div class="wr-t"><i aria-hidden="true">${i + 1}</i><b>${esc(x.t)}</b></div>
    <p>${esc(x.d)}</p>${x.why ? `<p class="wr-y">${esc(x.why)}</p>` : ''}${x.tip ? `<p class="wr-y">${esc(x.tip)}</p>` : ''}
    ${x.goal ? `<p class="wr-o"><span aria-hidden="true">🎯</span><span>${esc(x.goal.t)}</span></p>` : ''}
    ${acts.length || x.art ? `<div class="wr-b">${acts.map(([a, v, l]) => `<button class="chip" data-act="${a}" ${a === 'nav' ? `data-to="${esc(String(v))}"` : `data-v="${esc(String(v))}"`}>${esc(l)}</button>`).join('')}${x.art ? `<button class="chip" data-act="art" data-id="${x.art}">Comprendre</button>` : ''}</div>` : ''}</div>`;
}
function srcList(keys) {
  const S = J.savoir && J.savoir.S, L = S ? keys.map(k => S[k]).filter(Boolean) : [];
  return L.length ? `<p class="lb grp" style="margin:22px 2px 8px">Sources</p><ol class="srcs">${L.map(([l, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join('')}</ol>` : '';
}
function vSommeil() {
  const k = today(), e = SL()[k], st = range(lastN(7)), adv = advice(st), I = adv.imp.sort((a, b) => b.pr - a.pr);
  let h = J.head('Sommeil', '', { back: true, sub: 'Tes nuits sur la roue : durée, horaires, régularité' });
  h += J.hook('tip', 'sommeil');
  h += e && e.h > 0
    ? `<button class="card sl-last" data-act="slOpen" data-k="${k}">${mini(e)}<span class="t"><span class="lb">Cette nuit</span><b class="big${e.h < reco() ? ' lo' : ''}">${mTxt(e.h * 60)}</b><span>${timed(e) ? `${hm(e.b)} → ${hm(e.w)}` : 'heures non notées'}${e.q ? ` · ${QUAL[e.q - 1].toLowerCase()}` : ''}</span></span>${ic('edit')}</button>`
    : `<button class="card pcta" data-act="slOpen" data-k="${k}">${ic('moon')}<span class="t"><b>Note ta nuit</b><span>Glisse la lune et le soleil sur la roue : 10 secondes</span></span><span class="go">→</span></button>`;
  h += `<div class="sec"><span class="lb ink">7 dernières nuits</span><span class="dim" style="font-size:12.5px">${st.n} notée${st.n > 1 ? 's' : ''}</span></div>`;
  h += st.n ? `<div class="card bk">${kv('Durée moyenne', mTxt(st.h * 60), `${recoTxt()} conseillées`, lowAvg(st.h) ? 'lo' : '')}${kv('Dette', st.debt >= 0.25 ? mTxt(st.debt * 60) : '0', st.short ? `${st.short} nuit${st.short > 1 ? 's' : ''} trop courte${st.short > 1 ? 's' : ''}` : 'aucune nuit trop courte', st.debt >= 2 ? 'lo' : '')}
    ${kv('Coucher', st.bed != null ? hm(st.bed) : '–', st.bed != null ? 'en général' : 'heures non notées')}${kv('Réveil', st.wake != null ? hm(st.wake) : '–', st.wake != null ? 'en général' : 'heures non notées')}
    ${kv('Régularité', st.mad != null ? '± ' + minTxt(st.mad) : '–', st.mad != null ? (st.mad <= 30 ? 'très régulier' : st.mad <= 45 ? 'assez régulier' : 'irrégulier') : 'il faut 3 nuits avec les heures', st.mad > 45 ? 'lo' : '')}${kv('Qualité', st.q != null ? QUAL[Math.round(st.q) - 1] : '–', st.q != null ? `sur ${st.qN} nuits` : 'note-la sur la roue')}</div>`
    : '<div class="card empty"><b>Pas encore de nuits</b>Note ta nuit chaque matin : tu verras ta durée, tes horaires et ta régularité.</div>';
  h += `<div class="sec"><span class="lb ink">14 nuits</span><span class="dim" style="font-size:12.5px">touche une nuit pour la noter</span></div>
    <div class="card sl-tl">${timeline(lastN(14).reverse())}<div class="slk"><span><i class="b"></i>${reco()} h ou plus</span><span><i class="w"></i>moins de ${reco()} h</span><span><i class="n"></i>heures non notées</span></div></div>`;
  if (I.length || adv.good.length) h += `<div class="sec"><span class="lb ink">Ce que ça dit</span></div>${I.map(itemCard).join('')}${adv.good.length ? `<div class="card"><div class="why">${adv.good.map(t => `<div class="wy ok"><i aria-hidden="true">✓</i><div><b>${esc(t)}</b></div></div>`).join('')}</div></div>` : ''}`;
  h += `<div class="sec"><span class="lb ink">Les bases d’un bon sommeil</span></div><div class="card sl-tips"><ul>
    <li>Même heure de coucher et de réveil tous les jours, week-end compris.</li>
    <li>Pas de café ni de boisson énergisante dans les 6 h avant de dormir.</li>
    <li>Écrans coupés 30 min avant, chambre fraîche, sombre et calme.</li>
    <li>De la lumière du jour le matin, du sport dans la journée.</li>
    <li>${minor() ? 'À ton âge : 8 à 10 h par nuit.' : 'Adulte : au moins 7 h par nuit.'}</li></ul></div>`;
  h += `<div class="opts" style="margin-top:12px">${J.savoir ? J.savoir.cards(['sommeil']) : ''}<button class="opt two" data-act="nav" data-to="semaine">${ic('note')}<span style="flex:1">Compte rendu de la semaine<small>Sommeil, séances, repas : ce qui va, quoi améliorer</small></span>${ic('right')}</button></div>`;
  h += srcList([...new Set([...I.flatMap(x => x.src || []), 'drake', minor() ? 'aasmTeen' : 'aasmAd'])]);
  return h + '<p class="src">Des repères tirés des études citées. Si tu dors mal depuis longtemps, ronfles fort ou es épuisé malgré des nuits complètes, parles-en à un médecin.</p>';
}

/* ---------- actions ---------- */
Object.assign(J.A, {
  slOpen: el => sheet(el && el.dataset && /^\d{4}-\d\d-\d\d$/.test(el.dataset.k || '') ? el.dataset.k : today()),
  slAw: el => { if (!SD) return; SD.aw = +el.dataset.v; radio(el, SD.aw); paint(); },
  slQ: el => { if (!SD) return; const v = +el.dataset.v; SD.q = SD.q === v ? 0 : v; radio(el, SD.q); },
  slSave: () => {
    if (!SD) return;
    const e = entry(SD); if (!e) { J.toast('Vérifie les heures : entre 1 h et 16 h au lit'); return; }
    SL()[SD.k] = e; SD = null;
    J.save(true); J.closeSheet(); J.render();
    J.toast(`Nuit notée : ${mTxt(e.h * 60)}${e.h < reco() ? ' · essaie de te coucher plus tôt ce soir' : ''}`);
  },
  slDel: async () => {
    if (!SD) return; const k = SD.k;
    if (!(await J.ask('Effacer cette nuit ?', 'Elle ne comptera plus dans tes moyennes.', 'Effacer', true))) return;
    delete SL()[k]; SD = null; J.save(true); J.render(); J.toast('Nuit effacée');
  }
});
J.VIEWS.sommeil = vSommeil;
J.sleep = { range, advice, timeline, itemCard, srcList, entry, draft, use, block, sheet, usual, parseHM, hm, mTxt, minTxt, reco, recoTxt, lowAvg, timed, lastN, QUAL, span };
})();
