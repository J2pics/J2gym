/* J2shape — dépense du jour (TDEE) = métabolisme de base + activité quotidienne (NEAT : les pas) + sport + digestion.
   - métabolisme de base sur 24 h (nutrition.js bmrOf : Mifflin-St Jeor, Henry avant 18 ans, ou réglé par l'adulte : % de gras / son chiffre) ;
   - pas : distance (une foulée ≈ 41,4 % de la taille) × 0,8 kcal par kg et par km = dépense totale de la marche
     (≈ 0,04 kcal par pas à 70 kg ; 10 000 pas ≈ 450 kcal à 75 kg / 1,80 m). Une journée calme compte au moins 4 000 pas ;
     les pas des marches / courses notées sont retirés (déjà comptés dans le sport) ;
   - sport : MET × poids × heures (Compendium des activités physiques, 2024) ; séances de l'app : 5 MET (muscu normale),
     sauf les blocs de cardio notés (tapis, vélo, rameur…), comptés selon la machine et ses réglages (cardio.js) ;
   - boulot et maison (v34 : boulot debout ou physique, ménage, bricolage) : (MET − 1) × poids × heures, rangés avec les pas
     dans l'activité du quotidien (NEAT) ; « Raconte ta journée » : l'IA les remplit d'après un récit, l'app calcule ;
   - digestion (effet thermique des aliments) : 10 % du reste.
   Repères : 4 000 pas sans sport ≈ métabolisme × 1,2 (« sédentaire ») ; 10 000 pas + 1 h de muscu ≈ × 1,55 (« actif »).
   db.moves['AAAA-MM-JJ'] = { steps, acts: [{ id, k, min, km, int, t }] } ; tout est recalculé avec le poids actuel. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;

/* [clé, nom, emoji, MET tranquille / normal / à fond, distance ?, pas par minute (téléphone en poche), quotidien ?] */
const ACTS = [
  ['course', 'Course à pied', '🏃', [7, 9.8, 11.5], 1, 165],
  ['marche', 'Marche', '🚶', [3, 3.8, 4.8], 1, 110],
  ['rando', 'Randonnée', '🥾', [5.3, 6.5, 7.8], 1, 100],
  ['velo', 'Vélo', '🚴', [5.8, 7.5, 10], 1, 0],
  ['velo-app', 'Vélo d’appartement', '🚲', [4.8, 6.8, 8.8], 0, 0],
  ['natation', 'Natation', '🏊', [5.8, 7, 9.8], 1, 0],
  ['rameur', 'Rameur', '🚣', [4.8, 7, 8.5], 1, 0],
  ['elliptique', 'Elliptique', '🏃‍♀️', [4.8, 5.8, 7], 0, 0],
  ['foot', 'Foot / futsal', '⚽', [6, 7.5, 9.5], 0, 0],
  ['basket', 'Basket', '🏀', [6, 6.5, 8], 0, 0],
  ['raquette', 'Tennis / padel', '🎾', [5, 7, 8], 0, 0],
  ['combat', 'Boxe / combat', '🥊', [6, 7.8, 10], 0, 0],
  ['hiit', 'HIIT / circuit', '🔥', [6, 8, 10], 0, 0],
  ['corde', 'Corde à sauter', '🪢', [8.8, 11.8, 12.3], 0, 0],
  ['danse', 'Danse', '💃', [4.5, 5.5, 7.3], 0, 0],
  ['escalade', 'Escalade', '🧗', [5.8, 7.5, 8], 0, 0],
  ['yoga', 'Yoga / étirements', '🧘', [2.3, 2.8, 4], 0, 0],
  ['ski', 'Ski / snowboard', '⛷️', [5.3, 7, 8], 0, 0],
  ['muscu', 'Muscu (hors appli)', '🏋️', [3.5, 5, 6], 0, 0],
  ['autre', 'Autre sport', '⭐', [4, 6, 8], 0, 0],
  /* boulot et maison (v34, user : « on peut ajouter une dépense… si t'as taffé ou quoi ») — Compendium 2024 : debout 11600 / 11115 / 11610
     (vendeur, cuisinier, mise en rayon), physique 11475 / 11620 / 11830 (manutention légère, charges soulevées par moments, charges de
     23-34 kg portées : sur une journée entière on ne porte pas en continu, d'où 3,8 et pas 4,5 pour « normal »), ménage 05025-05027
     (plusieurs tâches à la fois), bricolage 06126 / 06072 / 06128 (bricolage léger, rénovation modérée, intense).
     Comptés AU-DESSUS du repos, (MET − 1) × poids × durée : ça dure des heures et le
     métabolisme de base compte déjà ce temps-là (en MET bruts, 8 h de boulot compteraient ≈ 600 kcal de repos en double). Les pas faits
     pendant (téléphone en poche) sont retirés du compteur, comme pour une marche notée. */
  ['debout', 'Boulot debout', '🧍', [1.8, 2.5, 3.3], 0, 15, 1],
  ['physique', 'Boulot physique', '📦', [2.8, 3.8, 5.5], 0, 20, 1],
  ['menage', 'Ménage, rangement', '🧹', [2.8, 3.3, 4.3], 0, 10, 1],
  ['bricolage', 'Bricolage, jardinage', '🔨', [2.5, 4, 6], 0, 5, 1]
];
const A_BY = Object.fromEntries(ACTS.map(a => [a[0], a]));
const isLife = k => !!(A_BY[k] && A_BY[k][6]);
const INT = [['leg', 'Tranquille'], ['mod', 'Normal'], ['fort', 'À fond']];
/* MET selon la vitesse (km/h) quand la distance est notée */
const SPEED = {
  course: [[6.4, 6], [8, 8.3], [9.7, 9.8], [11.3, 11], [12.9, 11.8], [14.5, 12.8], [16.1, 14.5], [17.7, 16], [19.3, 19]],
  marche: [[3.2, 2.8], [4, 3], [4.8, 3.5], [5.6, 4.3], [6.4, 5], [7.2, 7]],
  rando: [[2.5, 4.5], [4, 6], [5.5, 7.8]],
  velo: [[12, 3.5], [16, 4], [19, 6.8], [22, 8], [25.5, 10], [30, 12], [35, 15.8]]
};
const interp = (T, v) => {
  if (v <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [x0, y0] = T[i - 1], [x1, y1] = T[i]; return y0 + (y1 - y0) * (v - x0) / (x1 - x0); }
  return T[T.length - 1][1];
};
const kgNow = () => N().kgNow() || 70;
const today = () => N().dkey(Date.now());
const okDay = k => /^\d{4}-\d\d-\d\d$/.test(k || '');
const speedOf = a => a.km > 0 && a.min > 0 ? a.km / (a.min / 60) : 0;
function metOf(a) {
  const A = A_BY[a.k] || A_BY.autre, v = speedOf(a);
  if (v && SPEED[a.k]) return interp(SPEED[a.k], v);
  return A[3][Math.max(0, INT.findIndex(x => x[0] === (a.int || 'mod')))];
}
const actKcal = (a, w = kgNow()) => Math.round(Math.max(0, metOf(a) - (isLife(a.k) ? 1 : 0)) * w * (a.min || 0) / 60);
const STEP_MIN = 4000, WALK_K = 0.8, STRIDE = 0.414, SESS_MET = 5, TEF = 0.1;
const heightM = () => { const p = D().profile; return ((p && p.cm) || (p && p.sex === 'f' ? 164 : 176)) / 100; };
const stepKm = n => n * STRIDE * heightM() / 1000;
const stepKcal = (n, w = kgNow()) => Math.round(stepKm(n) * WALK_K * w);
const kmTxt = km => fk(Math.round(km * 10) / 10) + ' km';
const pace = (min, km) => { const s = Math.round(min * 60 / km); return Math.floor(s / 60) + ':' + J.pad2(s % 60); };
function actLine(a) {
  const out = [J.dur((a.min || 0) * 60)];
  if (a.km > 0) {
    out.push(fk(Math.round(a.km * 100) / 100) + ' km');
    if (a.k === 'course' || a.k === 'marche' || a.k === 'rando') out.push(pace(a.min, a.km) + ' /km');
    else if (a.k === 'velo') out.push(fk(Math.round(speedOf(a) * 10) / 10) + ' km/h');
    else if (a.k === 'natation') out.push(pace(a.min, a.km * 10) + ' /100 m');
    else if (a.k === 'rameur') out.push(pace(a.min, a.km * 2) + ' /500 m');
  } else if (!(SPEED[a.k] && a.km)) out.push(INT.find(x => x[0] === (a.int || 'mod'))[1].toLowerCase());
  return out.join(' · ');
}
/* dépense d'un jour : { steps (notés), own (sans ceux des activités notées), counted (au moins 4 000), calm,
   neat (pas + boulot / maison), stepK, life, lifeK, sport, acts, sess, bmr, tef, total = TDEE (0 sans profil),
   calmTotal = TDEE d'une journée calme, extra = total − calmTotal } */
function dayBurn(k) {
  const m = D().moves[k] || {}, w = kgNow();
  const acts = (m.acts || []).map(a => ({ ...a, kcal: actKcal(a, w) }));
  const SS = D().sessions.filter(s => s.end && N().dkey(s.start) === k);
  const sess = SS.map(s => { const min = Math.round((s.end - s.start) / 6e4), b = J.sessBurn ? J.sessBurn(s, w) : null; return { id: s.id, name: s.name, min, kcal: Math.round(b ? b.kcal : SESS_MET * w * min / 60), car: b ? Math.round(b.cs / 60) : 0 }; }).filter(s => s.min >= 5 || s.car > 0);
  /* pas des marches / courses notées et du tapis de course (le téléphone en poche les a comptés) */
  const walk = acts.reduce((n, a) => n + (A_BY[a.k] ? A_BY[a.k][5] : 0) * (a.min || 0), 0) + SS.reduce((n, s) => n + (J.carSteps ? J.carSteps(s) : 0), 0);
  const steps = m.steps || 0, own = Math.max(0, steps - walk), calm = own < STEP_MIN, counted = calm ? STEP_MIN : own;
  const life = acts.filter(a => isLife(a.k)), lifeK = life.reduce((n, a) => n + a.kcal, 0), stepK = stepKcal(counted, w);
  const neat = stepK + lifeK, sport = acts.reduce((n, a) => n + (isLife(a.k) ? 0 : a.kcal), 0) + sess.reduce((n, s) => n + s.kcal, 0);
  const b = N().bmr(), bmr = b ? Math.round(b) : 0;
  const tef = bmr ? Math.round((bmr + neat + sport) * TEF) : 0, total = bmr ? bmr + neat + sport + tef : 0;
  const calmTotal = bmr ? Math.round((bmr + stepKcal(STEP_MIN, w)) * (1 + TEF)) : 0;
  return { steps, walk, own, counted, calm, km: stepKm(counted), neat, stepK, life, lifeK, ownKcal: stepKcal(own, w), sport, acts, sess, bmr, tef, total, calmTotal, extra: total ? Math.max(0, total - calmTotal) : 0 };
}
/* toutes les activités sportives notées (pour les rangs : pas le boulot ni le ménage), avec le cardio fait pendant les séances (tapis, rameur…) */
function allActs() {
  const out = [];
  for (const [day, m] of Object.entries(D().moves)) for (const a of (m && m.acts) || []) if (!isLife(a.k)) out.push({ ...a, day });
  if (J.cardioActs) for (const s of D().sessions) out.push(...J.cardioActs(s));
  return out;
}
function stepDays(n = 14) {
  const out = [];
  for (let i = 0; i < n; i++) { const k = N().dkey(Date.now() - i * 864e5), m = D().moves[k]; if (m && m.steps > 0) out.push(m.steps); }
  return out;
}
const stepGoal = () => D().settings.stepGoal || 10000;
function mv(k) { const M = D().moves; return M[k] || (M[k] = { steps: 0, acts: [] }); }
function tidy(k) { const m = D().moves[k]; if (m && !m.steps && !(m.acts || []).length) delete D().moves[k]; }
const changed = () => { J.save(true); J.hook('movesChanged'); };

/* ---------- carte « Dépenses » sous l'anneau des calories ---------- */
function ringRow(day) {
  const B = dayBurn(day);
  const sub = [B.steps ? fk(B.steps) + ' pas' : 'ajoute tes pas', B.acts.length ? plural(B.acts.length, 'activité') : '', B.sess.length ? plural(B.sess.length, 'séance') : ''].filter(Boolean).join(' · ');
  return `<button class="kdep" data-act="nav" data-to="dep/${day}"><span class="kd-i">${ic('flame')}</span>
    <span class="t"><b>${B.total ? `Dépense du jour ≈ ${fk(B.total)} kcal` : 'Dépense du jour'}</b><span>${sub}</span></span>${ic('right')}</button>`;
}
/* carte « Dépense totale · TDEE » : 4 parts, une barre, une ligne par part avec son explication */
const pctTxt = r => (r < 0 ? '−\u00a0' : '+\u00a0') + Math.round(Math.abs(r) * 100) + '\u00a0%';   /* insécables : « − 20 % » ne se coupe pas */
function tdeeCard(B) {
  if (!B.bmr) return `<button class="card pcta" data-act="nav" data-to="profil">${ic('user')}<span class="t"><b>Complète ton profil</b><span>Âge, taille, poids : pour calculer ta dépense totale (TDEE).</span></span><span class="go">→</span></button>`;
  const tg = N().targets(navDay), G = D().goal || {};
  const sp = B.acts.filter(a => !isLife(a.k)).map(a => (A_BY[a.k] || A_BY.autre)[1]).concat(B.sess.length ? [plural(B.sess.length, 'séance')] : []);
  const stp = B.calm ? (B.own ? `${fk(B.own)} pas : on compte une journée calme (4 000)` : 'journée calme (4 000 pas) · note tes pas') : `${fk(B.counted)} pas · ${kmTxt(B.km)}`;
  const lf = B.life.map(a => `${A_BY[a.k][1]} ${J.dur(a.min * 60)}`).join(' · ');
  const L = [
    ['c0', 'Métabolisme de base', `au repos sur 24 h · ${N().bmrName ? N().bmrName() : 'Mifflin-St Jeor'}`, B.bmr, 'bmInfo'],
    ['c1', lf ? 'Pas, boulot, maison · NEAT' : 'Pas · NEAT', lf ? stp + ' · ' + lf : stp, B.neat],
    ['c2', 'Sport', sp.length ? sp.join(' · ') : 'rien de noté', B.sport],
    ['c3', 'Digestion des repas', '≈ 10 % de ta dépense', B.tef]
  ];
  let mode;
  if (!tg) mode = '';
  else if (tg.src === 'jour') mode = `${ic('check')}<span>Ton objectif suit cette dépense : <b>${fk(tg.kcal)} kcal</b>${tg.low ? ' (minimum conseillé)' : tg.r ? ` (${pctTxt(tg.r)})` : ''}</span>`;
  else if (tg.src === 'perso') mode = G.daily ? `${ic('check')}<span>Tes pas au-delà de 4 000 et ton sport s’ajoutent à ton objectif (+${fk(tg.addK)})</span>` : `<span>Ton objectif est fixe : ${fk(tg.kcal)} kcal, choisi par toi.</span>`;
  else mode = `<span>Ton objectif est fixe (${fk(tg.kcal)} kcal) : il suit ta dépense moyenne (${fk(tg.tdee)}), pas celle du jour.</span>`;
  return `<div class="card tdee"><span class="lb">Dépense totale · TDEE</span><b class="big">≈ ${fk(B.total)} <small>kcal</small></b>
    <div class="tbar" aria-hidden="true">${L.map(x => x[3] ? `<i class="${x[0]}" style="flex:${x[3]}"></i>` : '').join('')}</div>
    <div class="tdl">${L.map(([c, l, s, v, act]) => { const row = `<i class="${c}"></i><span class="t"><b>${l}</b><small>${esc(s)}</small></span><b class="v">${v ? fk(v) : '0'}</b>`;
      return act ? `<button class="tdb" data-act="${act}" aria-label="${l} : ${v ? fk(v) : 0} kcal. Voir le calcul">${row}${ic('right')}</button>` : `<div>${row}</div>`; }).join('')}</div>
    ${mode ? `<button class="dmode" data-act="goalSheet">${mode}<i>Changer</i></button>` : ''}</div>`;
}

/* ---------- page « Dépenses » ---------- */
let navDay = null;
function vDep(k) {
  navDay = okDay(k) ? k : today();
  const day = navDay, isToday = day === today(), B = dayBurn(day), sg = stepGoal();
  const kd = N().fromKey(day);
  let h = J.head('Dépense du jour', '', { back: true, small: 'Dépense' });
  h += `<div class="dnav"><button class="icb f" data-act="depDay" data-d="-1" aria-label="Jour précédent">${ic('left')}</button>
    <button class="dl" data-act="depDay" data-d="0">${isToday ? 'Aujourd’hui' : esc(DF.day.format(kd))}</button>
    <button class="icb f" data-act="depDay" data-d="1" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>${ic('right')}</button></div>`;
  h += tdeeCard(B);
  /* v35 : mangé − dépensé = déficit / surplus du jour (même ligne que sur Nutrition) */
  const bal = N().balRow ? N().balRow(day) : ''; if (bal) h += `<div class="card kb-card">${bal}</div>`;
  /* pas */
  const pct = Math.min(100, Math.round(B.steps / sg * 100));
  h += `<div class="sec"><span class="lb ink">Pas</span><button class="lk" data-act="stepGoalSheet">Objectif : ${fk(sg)}</button></div>
  <button class="card dstep" data-act="stepsEdit" data-d="${day}"><span class="kd-i">👣</span><span class="t"><b>${B.steps ? fk(B.steps) : 'Ajouter tes pas'}</b><span>${B.steps ? `≈ ${fk(B.ownKcal)} kcal · ${kmTxt(stepKm(B.own))}${B.walk ? ' (hors activités notées)' : ''} · ${pct} %` : 'Recopie le compteur de ton téléphone (Santé, Google Fit…)'}</span>
    <span class="kbar"><i style="width:${pct}%"></i></span></span><span class="go">${ic('edit')}</span></button>`;
  /* activités */
  h += `<div class="sec"><span class="lb ink">Activités</span><button class="lk" data-act="actAdd" data-d="${day}">+ Ajouter</button></div>`;
  if (J.ai && J.ai.offer()) h += `<button class="card jr-cta" data-act="depAI" data-d="${day}"><span class="kd-i">✨</span><span class="t"><b>Raconte ta journée</b><span>Boulot, sport, ménage : l’IA remplit pour toi</span></span>${ic('right')}</button>`;
  h += B.acts.length || B.sess.length ? `<div class="card dl2">${B.acts.map(a => { const A = A_BY[a.k] || A_BY.autre; return `<button class="drow" data-act="actEdit" data-d="${day}" data-id="${a.id}"><span class="em">${A[2]}</span><span class="t"><b>${esc(a.n || A[1])}</b><span>${esc((a.n ? A[1] + ' · ' : '') + actLine(a))}</span></span><span class="k">+${fk(a.kcal)}</span></button>`; }).join('')}
    ${B.sess.map(s => `<button class="drow" data-act="nav" data-to="s/${s.id}"><span class="em">🏋️</span><span class="t"><b>${esc(s.name)}</b><span>Séance de l’app · ${J.dur(s.min * 60)}${s.car ? ` · dont ${s.car} min de cardio` : ''}</span></span><span class="k">+${fk(s.kcal)}</span></button>`).join('')}</div>`
    : `<button class="card empty dadd" data-act="actAdd" data-d="${day}"><b>Rien de noté</b>Sport, boulot debout ou physique, ménage… ajoute ce que tu as fait.</button>`;
  h += `<p class="src">Estimations pour ${fk(kgNow())} kg et ${fk(Math.round(heightM() * 100))} cm. Métabolisme de base : ${esc(N().bmrName ? N().bmrName() : 'Mifflin-St Jeor')} (touche sa ligne pour voir le calcul). Pas : une foulée ≈ 41 % de ta taille, 0,8 kcal par kg et par km (10 000 pas ≈ ${fk(stepKcal(10000))} kcal pour toi) ; au moins 4 000 pas comptés, sans ceux faits pendant les activités notées (marche, course, boulot…). Sport : MET du Compendium des activités physiques × ton poids × la durée (séances de l’app : 5 MET). Boulot et maison : (MET − 1) × ton poids × la durée, car ça dure des heures et ton métabolisme de base compte déjà ce temps-là. Digestion : 10 %. Vérifie avec ton poids sur 2 à 3 semaines.</p>`;
  return h;
}

/* ---------- feuille activité ---------- */
let av = null;
function actSheet() {
  const A = A_BY[av.k], hasD = A && A[4], speed = hasD && av.km > 0 && SPEED[av.k];
  const hd = `<div class="sh"><b class="h2">${av.id ? 'Modifier' : 'Activité'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>`;
  if (!A || av.pick) { const g = L => L.map(([k, n, e]) => `<button class="${k === av.k ? 'on' : ''}" data-act="avK" data-k="${k}"><span>${e}</span>${esc(n)}</button>`).join('');
    J.openSheet(`${hd}<p class="tx">Qu’est-ce que tu as fait ?</p>
    ${!av.id && J.ai && J.ai.offer() ? `<div class="opts jr-opt"><button class="opt two" data-act="depAI" data-d="${av.day}"><span class="sn">✨</span><span style="flex:1">Le raconter à l’IA<small>« 7 h à l’entrepôt, puis foot le soir »</small></span>${ic('right')}</button></div>` : ''}
    ${!av.id ? `<div class="opts ps-opt"><button class="opt two" data-act="pastNew" data-d="${av.day}"><span class="sn">🏋️</span><span style="flex:1">Une séance de muscu de l’app<small>Avec tes exercices et tes séries : elle va dans ton historique</small></span>${ic('right')}</button></div>` : ''}
    <p class="lb grp">Sport</p><div class="acg">${g(ACTS.filter(a => !a[6]))}</div>
    <p class="lb grp">Boulot, maison</p><div class="acg">${g(ACTS.filter(a => a[6]))}</div>`, 'top'); return; }
  J.openSheet(`${hd}
    <button class="acsel" data-act="avPick"><span>${A[2]}</span><b>${esc(A[1])}</b><i>Changer</i></button>
    ${A ? `<label class="field-l" for="avmin">Durée <small>(minutes)</small></label>
    <div class="acr"><input class="inp" id="avmin" type="text" inputmode="numeric" value="${av.min || ''}" placeholder="ex. 45" data-in="avmin" autocomplete="off">
      ${(isLife(av.k) ? [[30, '30'], [60, '1 h'], [120, '2 h'], [240, '4 h'], [420, '7 h']] : [[15, '15'], [30, '30'], [45, '45'], [60, '60'], [90, '90']]).map(([v, l]) => `<button class="chip ${av.min === v ? 'on' : ''}" data-act="avMin" data-v="${v}">${l}</button>`).join('')}</div>
    ${hasD ? `<label class="field-l" for="avkm">Distance <small>(km, facultatif)</small></label><input class="inp" id="avkm" type="text" inputmode="decimal" value="${av.km ? String(av.km).replace('.', ',') : ''}" placeholder="${av.k === 'natation' ? 'ex. 1,5' : 'ex. 5'}" data-in="avkm" autocomplete="off">` : ''}
    <div id="avint" ${speed ? 'hidden' : ''}><label class="field-l">Intensité</label><div class="seg segw" style="margin-top:0">${INT.map(([k, l]) => `<button class="${(av.int || 'mod') === k ? 'on' : ''}" data-act="avInt" data-v="${k}">${l}</button>`).join('')}</div></div>
    <p class="avk" id="avk">${avTxt()}</p>
    <div class="btns2">${av.id ? '<button class="ghost red" data-act="avDel">Supprimer</button>' : '<button class="ghost" data-act="sheetClose">Annuler</button>'}<button class="btn plain" data-act="avOk">${av.id ? 'Enregistrer' : 'Ajouter'}</button></div>` : ''}`, 'top');
}
function avTxt() {
  if (!av || !av.k || !(av.min > 0)) return 'Indique la durée pour voir la dépense.';
  const a = { k: av.k, min: av.min, km: av.km, int: av.int }, m = metOf(a), sp = speedOf(a);
  return `≈ <b>${fk(actKcal(a))} kcal</b> ${isLife(a.k) ? 'en plus du repos' : 'dépensées'} <small>(${fk(Math.round(m * 10) / 10)} MET${sp ? ' · ' + (a.k === 'velo' ? fk(Math.round(sp * 10) / 10) + ' km/h' : a.k === 'natation' ? pace(a.min, a.km * 10) + ' /100 m' : a.k === 'rameur' ? pace(a.min, a.km * 2) + ' /500 m' : pace(a.min, a.km) + ' /km') : ''})</small>`;
}
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return isFinite(x) ? x : null; };
function avRefresh() {
  const k = $('#avk'); if (k) k.innerHTML = avTxt();
  const s = $('#avint'); if (s) s.hidden = !!(A_BY[av.k] && A_BY[av.k][4] && av.km > 0 && SPEED[av.k]);
  document.querySelectorAll('[data-act="avMin"]').forEach(b => b.classList.toggle('on', +b.dataset.v === av.min));
}

J.on('input', (k, t) => {
  if (!av) return;
  if (k === 'avmin') { const v = num(t.value); av.min = v > 0 ? Math.min(1440, Math.round(v)) : 0; avRefresh(); }
  else if (k === 'avkm') { const v = num(t.value); av.km = v > 0 ? Math.min(500, v) : 0; avRefresh(); }
});

Object.assign(J.A, {
  depDay: el => { const d = +el.dataset.d, k = d === 0 ? today() : N().dkey(N().fromKey(navDay || today()) + d * 864e5 + 3 * 3600e3); location.replace('#/dep/' + k); },
  stepsEdit: async el => {
    const k = el.dataset.d || today(), cur = (D().moves[k] || {}).steps || 0;
    const v = await J.promptText('Pas de la journée', cur ? String(cur) : '', { mode: 'numeric', ph: 'ex. 8 540', ok: 'Enregistrer' });
    if (v == null) return;
    const n = Math.round(num(v) || 0);
    if (n < 0 || n > 120000) { J.toast('Nombre de pas invalide'); return; }
    mv(k).steps = n; tidy(k); changed(); J.render();
    if (n) J.toast(`${fk(n)} pas enregistrés`);
  },
  stepGoalSheet: () => {
    const cur = stepGoal();
    J.openSheet(`<div class="sh"><b class="h2">Objectif de pas</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <p class="tx">Repère santé : 7 000 à 10 000 pas par jour.</p>
      <div class="chips wrap">${[5000, 6000, 7000, 8000, 10000, 12000, 15000].map(v => `<button class="chip ${v === cur ? 'on' : ''}" data-act="stepGoalSet" data-v="${v}">${fk(v)}</button>`).join('')}</div>`, 'top');
  },
  stepGoalSet: el => { D().settings.stepGoal = +el.dataset.v; J.save(true); J.closeSheet(); J.render(); },
  actAdd: el => { av = { day: el.dataset.d || today(), id: '', k: '', min: 0, km: 0, int: 'mod' }; actSheet(); },
  actEdit: el => {
    const k = el.dataset.d, a = ((D().moves[k] || {}).acts || []).find(x => x.id === el.dataset.id); if (!a) return;
    av = { day: k, id: a.id, k: a.k, min: a.min, km: a.km || 0, int: a.int || 'mod' }; actSheet();
  },
  avK: el => { av.k = el.dataset.k; av.pick = false; if (!(A_BY[av.k] && A_BY[av.k][4])) av.km = 0; actSheet(); const i = $('#avmin'); if (i && !av.min) i.focus(); },
  avPick: () => { av.pick = true; actSheet(); },
  avMin: el => { av.min = +el.dataset.v; const i = $('#avmin'); if (i) i.value = av.min; avRefresh(); },
  avInt: el => { av.int = el.dataset.v; document.querySelectorAll('[data-act="avInt"]').forEach(b => b.classList.toggle('on', b === el)); avRefresh(); },
  avOk: () => {
    if (!av || !av.k) return;
    if (!(av.min > 0)) { J.toast('Indique la durée'); return; }
    const k = av.day, m = mv(k), A = A_BY[av.k];
    const rec = { id: av.id || uid(), k: av.k, min: av.min, int: av.int || 'mod', t: Date.now() };
    if (A[4] && av.km > 0) rec.km = Math.round(av.km * 100) / 100;
    const i = m.acts.findIndex(x => x.id === rec.id);
    if (i >= 0) { const o = m.acts[i]; m.acts[i] = { ...o, ...rec, km: rec.km || undefined, n: o.k === rec.k ? o.n : undefined }; } else m.acts.push(rec);
    const kc = actKcal(rec), edit = !!av.id; av = null;
    changed(); J.closeSheet();
    if (J.route[0] === 'dep' && navDay === k) J.render(); else J.go('dep/' + k);
    J.toast(edit ? 'Activité modifiée' : `${A[1]} · ≈ ${fk(kc)} kcal`);
  },
  avDel: async () => {
    const k = av.day, id = av.id;
    if (!await J.ask('Supprimer cette activité ?', '', 'Supprimer', true)) { actSheet(); return; }
    const m = D().moves[k]; if (m) m.acts = m.acts.filter(x => x.id !== id);
    tidy(k); av = null; changed(); J.render();
  }
});
/* ---------- IA : « Raconte ta journée » (v34, user : « on peut ajouter une dépense… tu racontes ce que t'as fait, si t'as taffé
   ou quoi, avec l'IA ça remplit ») — l'IA choisit le type, la durée vraiment active et l'intensité ; l'app calcule les kcal comme pour
   une activité ajoutée à la main. Rien ne change avant « Ajouter » (toast Annuler). 18 ans et + (Gemini), comme le reste de l'IA. ---------- */
const JR_INT = { tranquille: 'leg', normale: 'mod', a_fond: 'fort' };
const JR_FIX = ['Moins longtemps', 'Plus longtemps', 'Moins intense', 'Plus intense', 'Avec des pauses'];
/* le prompt doit commencer par « Tu estimes la dépense » : le banc d'essai (_test/harness.js) s'y repère */
const jrSys = () => `Tu estimes la dépense d'énergie d'une journée. La personne raconte ce qu'elle a fait : transforme son récit en activités de la liste, sans rien inventer.
Types (clé = nom) : ${ACTS.map(a => a[0] + ' = ' + a[1]).join(' ; ')}.
- debout : vente, caisse, service en salle, cuisine, coiffure, animation. physique : manutention, entrepôt, chantier, livraison à pied, déménagement, ménage en tant que métier. menage : les tâches de la maison. bricolage : bricolage, jardinage, peinture. Trajet à vélo ou à pied : velo ou marche. Muscu faite hors de l'app : muscu. Sport absent de la liste : autre.
- minutes : le temps vraiment actif, sans les pauses, les repas ni les trajets assis (8 h de boulot ≈ 6 h 30 à 7 h actives). Durée pas dite : prends une durée courante et dis-le dans la remarque.
- intensite : tranquille, normale ou a_fond. Dans le doute, prends la plus basse : on surestime presque toujours ce qu'on dépense.
- km : seulement si une distance est dite (course, marche, rando, vélo, natation, rameur), sinon 0.
- nom : 2 à 5 mots, avec ses mots (ex. « Manutention à l'entrepôt »).
Ne compte pas le travail assis (bureau, cours, conduite, écrans) ni le repos : c'est déjà dans sa dépense de base. Ne remets pas ce qui est déjà noté ce jour-là (liste fournie).
pas : le nombre de pas seulement s'il est écrit, sinon 0.
analyse : 1 ou 2 phrases sur ce que tu as compris, avant la liste. remarque : une phrase pour la personne sur ce qui reste incertain (durée, intensité), sinon vide.
Réponds uniquement en JSON.`;
const jrSchema = () => ({ type: 'OBJECT', properties: {
  analyse: { type: 'STRING' },
  activites: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    type: { type: 'STRING', enum: ACTS.map(a => a[0]) }, nom: { type: 'STRING' }, minutes: { type: 'NUMBER' }, km: { type: 'NUMBER' },
    intensite: { type: 'STRING', enum: Object.keys(JR_INT) } }, required: ['type', 'nom', 'minutes', 'intensite'] } },
  pas: { type: 'NUMBER' }, remarque: { type: 'STRING' } }, required: ['analyse', 'activites'] });
let jr = null;
function openDayAI(day) {
  const ai = J.ai; if (!ai) return;
  if (!ai.ready()) { ai.needAI(); return; }
  jr = { day: okDay(day) ? day : today(), text: '', items: [], steps: 0, stepsOn: true, note: '', hist: [], fix: '' };
  jrInput();
}
const jrDayTxt = () => jr.day === today() ? 'aujourd’hui' : DF.day.format(N().fromKey(jr.day));
function jrInput() {
  J.openSheet(`<div class="sh"><b class="h2">Raconte ta journée</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Pour ${esc(jrDayTxt())} : dis ce que tu as fait, combien de temps, et si c’était tranquille ou dur. L’IA remplit tes activités, tu vérifies avant d’ajouter.</p>
    <textarea class="inp" id="jrtxt" placeholder="ex. J’ai bossé de 9 h à 17 h à l’entrepôt, je portais des cartons. 20 min de vélo pour y aller, et foot le soir 1 h." data-in="jrtxt">${esc(jr.text)}</textarea>
    <p class="mtip">Le boulot assis (bureau, cours, conduite) est déjà compté dans ta dépense de base.</p>
    <button class="btn wide" style="margin-top:12px" data-act="jrGo">Remplir avec l’IA</button>`, 'top');
}
/* ce qui est déjà noté ce jour-là (l'IA ne doit pas le remettre) */
function jrAlready() {
  const B = dayBurn(jr.day), L = B.acts.map(a => `${a.n || (A_BY[a.k] || A_BY.autre)[1]} ${a.min} min`);
  for (const s of B.sess) L.push(`séance « ${s.name} » dans l’app, ${s.min} min`);
  if (B.steps) L.push(`${B.steps} pas`);
  return L.join(' ; ');
}
/* réponse → lignes { k, min, int, km?, n, on } (bornées comme une saisie à la main) */
function jrItems(r) {
  const L = Array.isArray(r && r.activites) ? r.activites : [];
  return L.filter(x => x && +x.minutes > 0).slice(0, 12).map(x => {
    const k = A_BY[x.type] ? x.type : 'autre', A = A_BY[k], min = Math.round(Math.min(720, Math.max(1, +x.minutes)));
    const km = A[4] && +x.km > 0 ? Math.round(Math.min(300, +x.km) * 100) / 100 : 0;
    const n = String(x.nom || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return { k, min, int: JR_INT[x.intensite] || 'mod', ...(km ? { km } : {}), n: n && J.norm(n) !== J.norm(A[1]) ? n : '', on: true };
  });
}
async function jrAsk(parts, fix) {
  const ai = J.ai, sig = ai.loadingSheet(fix ? 'Je corrige…' : 'Je lis ta journée…');
  try {
    const r = await ai.gemini({ system: jrSys(), schema: jrSchema(), history: fix ? jr.hist : [], parts, signal: sig, wait: 40000 });
    if (!ai.stillLoading() || !jr) return;
    jr.hist = [...(fix ? jr.hist : []), { role: 'user', parts }, { role: 'model', parts: [{ text: JSON.stringify(r) }] }];
    const p = Math.round(+(r && r.pas) || 0);
    jr.items = jrItems(r); jr.steps = p >= 100 && p <= 120000 ? p : 0; jr.stepsOn = true; jr.fix = '';
    jr.note = String((r && r.remarque) || '').trim().slice(0, 300);
    if (!jr.items.length && !jr.steps) { jrNone(String((r && r.analyse) || '').trim().slice(0, 300)); return; }
    jrResult();
  } catch (e) { if (e.code !== 'cancel') ai.errorSheet(e, fix ? 'jrFixAgain' : 'jrGo2'); }
}
function jrNone(why) {
  J.openSheet(`<div class="sh"><b class="h2">Rien à ajouter</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(jr.note || why || 'Je n’ai pas trouvé d’activité à compter dans ton récit.')}</p>
    ${/assis/.test(J.norm(jr.note + ' ' + why)) ? '' : '<p class="mtip">Le travail assis, les cours et le repos sont déjà dans ta dépense de base.</p>'}
    <div class="btns2"><button class="ghost" data-act="sheetClose">Fermer</button><button class="btn plain" data-act="jrBack">Changer le texte</button></div>`, 'top');
}
/* dépense du jour avant / après, calculée comme si c'était ajouté (même retrait des pas, même digestion) */
function jrPreview() {
  const M = D().moves, k = jr.day, had = Object.prototype.hasOwnProperty.call(M, k), old = M[k], base = old || { steps: 0, acts: [] };
  const before = dayBurn(k).total;
  M[k] = { ...base, steps: jr.steps && jr.stepsOn ? jr.steps : base.steps || 0, acts: [...(base.acts || []), ...jr.items.filter(x => x.on).map((x, i) => ({ id: 'jr' + i, k: x.k, min: x.min, int: x.int, km: x.km }))] };
  let after; try { after = dayBurn(k).total; } finally { if (had) M[k] = old; else delete M[k]; }
  return { before, after };
}
const jrSub = x => { const A = A_BY[x.k]; return `${esc((x.n ? A[1] + ' · ' : '') + actLine(x))} · <span class="nw">≈ ${fk(actKcal(x))} kcal</span>`; };
const jrRow = (x, i) => { const A = A_BY[x.k]; return `<div class="air ${x.on ? '' : 'off'}" id="jrr${i}"><button class="ck2b" data-act="jrTog" data-i="${i}" aria-label="Garder ${esc(x.n || A[1])}" aria-pressed="${x.on}">${x.on ? ic('check') : ''}</button>
  <span class="jr-em" aria-hidden="true">${A[2]}</span><div class="t"><b>${esc(x.n || A[1])}</b><span>${jrSub(x)}</span></div></div>`; };
function jrStepRow() {
  const cur = (D().moves[jr.day] || {}).steps || 0;
  return `<div class="air ${jr.stepsOn ? '' : 'off'}" id="jrrs"><button class="ck2b" data-act="jrTogS" aria-label="Garder les pas" aria-pressed="${jr.stepsOn}">${jr.stepsOn ? ic('check') : ''}</button>
  <span class="jr-em" aria-hidden="true">👣</span><div class="t"><b>${fk(jr.steps)} pas</b><span>${cur && cur !== jr.steps ? `remplace ${fk(cur)} pas` : 'pas de la journée'}</span></div></div>`;
}
function jrTot() {
  const P = jrPreview(), d = P.after - P.before, kc = jr.items.filter(x => x.on).reduce((n, x) => n + actKcal(x), 0);
  return P.before ? `Dépense du jour : <b>${fk(P.before)} → ${fk(P.after)} kcal</b>${d ? ` (${d > 0 ? '+' : '−'}${fk(Math.abs(d))})` : ''}<small>Les pas faits pendant ces activités ne comptent qu’une fois. Tu pourras modifier chaque activité ensuite.</small>`
    : `Total : <b>≈ +${fk(kc)} kcal</b> d’activité<small>Complète ton profil pour voir ta dépense du jour.</small>`;
}
function jrResult() {
  J.openSheet(`<div class="sh"><b class="h2">Ta journée</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="airs">${jr.items.map(jrRow).join('')}${jr.steps ? jrStepRow() : ''}</div>
    <p class="aitot" id="jrtot">${jrTot()}</p>
    ${jr.note ? `<p class="tx" style="font-size:12.5px">${esc(jr.note)}</p>` : ''}
    <div class="btns2"><button class="ghost" data-act="jrFix">${ic('edit')}Préciser</button><button class="btn plain" data-act="jrAdd">Ajouter</button></div>`, 'top');
}
/* une ligne mise à jour sur place */
function jrUpd(row, on) {
  const el = $(row); if (!el) return;
  el.classList.toggle('off', !on);
  const b = el.querySelector('.ck2b'); b.innerHTML = on ? ic('check') : ''; b.setAttribute('aria-pressed', String(on));
  const t = $('#jrtot'); if (t) t.innerHTML = jrTot();
}
const jrFixParts = () => String(jr.fix || '').split(',').map(x => x.trim()).filter(Boolean);
const jrFixHas = s => jrFixParts().some(x => J.norm(x) === J.norm(s));
function jrFixSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Préciser</b><button class="icb f" data-act="jrFixBack" aria-label="Retour à ta journée">${ic('x')}</button></div>
    <p class="tx">Dis ce qui ne va pas : l’IA garde ton récit et corrige.</p>
    <div class="chips wrap">${JR_FIX.map(s => `<button class="chip ${jrFixHas(s) ? 'on' : ''}" data-act="jrFixS">${esc(s)}</button>`).join('')}</div>
    <textarea class="inp" id="jrfix" style="margin-top:12px" placeholder="ex. j’ai bossé 8 h, pas 6 · le foot c’était tranquille" data-in="jrfix">${esc(jr.fix)}</textarea>
    <div class="btns2"><button class="ghost" data-act="jrBack">Changer le texte</button><button class="btn plain" data-act="jrFixGo">Corriger</button></div>`, 'top');
}
J.on('input', (k, t) => { if (!jr) return; if (k === 'jrtxt') jr.text = t.value; else if (k === 'jrfix') jr.fix = t.value; });
Object.assign(J.A, {
  depAI: el => openDayAI(el.dataset.d || navDay || today()),
  jrGo: () => {
    if (!jr) return;
    const t = $('#jrtxt'); if (t) jr.text = t.value.trim();
    if (jr.text.length < 3) { J.toast('Raconte ce que tu as fait'); if (t) t.focus(); return; }
    jrAsk([{ text: `Jour : ${jrDayTxt()}.\nDéjà noté ce jour-là : ${jrAlready() || 'rien'}.\nRécit : ${jr.text}` }], false);
  },
  jrGo2: () => { if (!jr) return; jrInput(); J.A.jrGo(); },
  jrBack: () => { if (jr) jrInput(); },
  jrTog: el => { const i = +el.dataset.i, x = jr && jr.items[i]; if (!x) return; x.on = !x.on; jrUpd('#jrr' + i, x.on); },
  jrTogS: () => { if (!jr) return; jr.stepsOn = !jr.stepsOn; jrUpd('#jrrs', jr.stepsOn); },
  jrFix: () => { if (jr) jrFixSheet(); },
  jrFixAgain: () => { if (jr) jrFixSheet(); },
  jrFixBack: () => { if (jr) jrResult(); },
  jrFixS: el => {
    const t = $('#jrfix'); if (!t || !jr) return;
    jr.fix = t.value; const s = el.textContent, has = jrFixHas(s), P = jrFixParts();
    t.value = jr.fix = has ? P.filter(x => J.norm(x) !== J.norm(s)).join(', ') : [...P, P.length ? s.charAt(0).toLowerCase() + s.slice(1) : s].join(', ');
    el.classList.toggle('on', !has);
  },
  jrFixGo: () => {
    const t = $('#jrfix'), v = ((t && t.value) || '').trim();
    if (!v) { J.toast('Dis ce qui ne va pas'); if (t) t.focus(); return; }
    jr.fix = v; jrAsk([{ text: 'Correction : ' + v + '\nRedonne la liste complète, corrigée.' }], true);
  },
  jrAdd: () => {
    if (!jr) return;
    const kept = jr.items.filter(x => x.on), st = jr.steps && jr.stepsOn ? jr.steps : 0;
    if (!kept.length && !st) { J.toast('Rien à ajouter'); return; }
    const k = jr.day, before = dayBurn(k).total, m = mv(k), prev = m.steps || 0, ids = [];
    if (!Array.isArray(m.acts)) m.acts = [];
    for (const x of kept) { const rec = { id: uid(), k: x.k, min: x.min, int: x.int, t: Date.now(), ...(x.km ? { km: x.km } : {}), ...(x.n ? { n: x.n } : {}) }; m.acts.push(rec); ids.push(rec.id); }
    if (st) m.steps = st;
    const after = dayBurn(k).total, d = after - before;
    jr = null; changed(); J.closeSheet();
    if (J.route[0] === 'dep' && navDay === k) J.render(); else J.go('dep/' + k);
    J.toast(after ? `Dépense du jour ≈ ${fk(after)} kcal${d ? ` (${d > 0 ? '+' : '−'}${fk(Math.abs(d))})` : ''}` : kept.length ? `${plural(kept.length, 'activité')} ajoutée${kept.length > 1 ? 's' : ''}` : `${fk(st)} pas enregistrés`, '', { label: 'Annuler', fn: () => {
      const M = D().moves[k]; if (!M) return;
      M.acts = (M.acts || []).filter(a => !ids.includes(a.id)); if (st) M.steps = prev;
      tidy(k); changed(); J.render();
    } });
  }
});
J.VIEWS.dep = vDep;
window.addEventListener('hashchange', () => { if (!/^#\/dep/.test(location.hash)) navDay = null; av = null; jr = null; });
J.moves = { dayBurn, allActs, stepDays, ringRow, ACTS, A_BY, actKcal, metOf, actLine, stepGoal, stepKcal, STEP_MIN, isLife, openDayAI };
})();
