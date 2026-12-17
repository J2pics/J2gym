/* J2shape — dépenses du jour : pas, activités (sport) et séances de l'app.
   Dépense comptée = en plus du repos : (MET − 1) × poids × heures (Compendium des activités physiques, 2024).
   db.moves['AAAA-MM-JJ'] = { steps, acts: [{ id, k, min, km, int, t }] } ; la dépense est recalculée avec le poids actuel. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;

/* [clé, nom, emoji, MET tranquille / normal / à fond, distance ?, pas par minute (téléphone en poche)] */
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
  ['autre', 'Autre sport', '⭐', [4, 6, 8], 0, 0]
];
const A_BY = Object.fromEntries(ACTS.map(a => [a[0], a]));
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
const actKcal = (a, w = kgNow()) => Math.round(Math.max(0, metOf(a) - 1) * w * (a.min || 0) / 60);
/* pas : seuls ceux au-delà de la vie de bureau (≈ 3 500) comptent, et pas ceux déjà comptés dans une marche / course notée */
const STEP_BASE = 3500, STEP_K = 0.00045;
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
function dayBurn(k) {
  const m = D().moves[k] || {}, w = kgNow();
  const acts = (m.acts || []).map(a => ({ ...a, kcal: actKcal(a, w) }));
  const sess = D().sessions.filter(s => N().dkey(s.start) === k).map(s => { const min = Math.round((s.end - s.start) / 6e4); return { id: s.id, name: s.name, min, kcal: Math.round(4 * w * min / 60) }; }).filter(s => s.min >= 5);
  const actSteps = acts.reduce((n, a) => n + (A_BY[a.k] ? A_BY[a.k][5] : 0) * (a.min || 0), 0);
  const steps = m.steps || 0, stepsKcal = steps ? Math.round(Math.max(0, steps - actSteps - STEP_BASE) * STEP_K * w) : 0;
  const total = stepsKcal + acts.reduce((n, a) => n + a.kcal, 0) + sess.reduce((n, s) => n + s.kcal, 0);
  return { steps, stepsKcal, acts, sess, total };
}
/* toutes les activités notées (pour les rangs cardio) */
function allActs() {
  const out = [];
  for (const [day, m] of Object.entries(D().moves)) for (const a of (m && m.acts) || []) out.push({ ...a, day });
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
  const B = dayBurn(day), g = D().goal || {};
  return `<button class="kdep" data-act="nav" data-to="dep/${day}"><span class="kd-i">${ic('flame')}</span>
    <span class="t"><b>${B.total ? '≈ ' + fk(B.total) + ' kcal dépensées' : 'Dépenses du jour'}</b><span>${B.steps ? fk(B.steps) + ' pas' : 'Pas, sport'}${B.acts.length ? ' · ' + plural(B.acts.length, 'activité') : ''}${B.sess.length ? ' · ' + plural(B.sess.length, 'séance') : ''}${B.total && g.daily ? ' · ajoutées à l’objectif' : ''}</span></span>${ic('right')}</button>`;
}

/* ---------- page « Dépenses » ---------- */
let navDay = null;
function vDep(k) {
  navDay = okDay(k) ? k : today();
  const day = navDay, isToday = day === today(), B = dayBurn(day), G = D().goal || {}, sg = stepGoal();
  const kd = N().fromKey(day);
  let h = J.head('Dépenses', '', { back: true });
  h += `<div class="dnav"><button class="icb f" data-act="depDay" data-d="-1" aria-label="Jour précédent">${ic('left')}</button>
    <button class="dl" data-act="depDay" data-d="0">${isToday ? 'Aujourd’hui' : esc(DF.day.format(kd))}</button>
    <button class="icb f" data-act="depDay" data-d="1" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>${ic('right')}</button></div>`;
  h += `<div class="card deps"><div class="dtot"><span class="lb">Dépensé en plus du repos</span><b class="big">≈ ${fk(B.total)} <small>kcal</small></b></div>
    <button class="dmode" data-act="goalSheet">${G.daily ? `${ic('check')}<span>Ajoutées à ton objectif du jour</span>` : `<span>Pas ajoutées à ton objectif : ton niveau d’activité compte déjà une moyenne de tes séances.</span>`}<i>Changer</i></button></div>`;
  /* pas */
  const pct = Math.min(100, Math.round(B.steps / sg * 100));
  h += `<div class="sec"><span class="lb ink">Pas</span><button class="lk" data-act="stepGoalSheet">Objectif : ${fk(sg)}</button></div>
  <button class="card dstep" data-act="stepsEdit" data-d="${day}"><span class="kd-i">👣</span><span class="t"><b>${B.steps ? fk(B.steps) : 'Ajouter tes pas'}</b><span>${B.steps ? (B.stepsKcal ? '≈ ' + fk(B.stepsKcal) + ' kcal · ' : '') + pct + ' % de l’objectif' : 'Recopie le compteur de ton téléphone (Santé, Google Fit…)'}</span>
    <span class="kbar"><i style="width:${pct}%"></i></span></span><span class="go">${ic('edit')}</span></button>`;
  /* activités */
  h += `<div class="sec"><span class="lb ink">Sport</span><button class="lk" data-act="actAdd" data-d="${day}">+ Activité</button></div>`;
  h += B.acts.length || B.sess.length ? `<div class="card dl2">${B.acts.map(a => { const A = A_BY[a.k] || A_BY.autre; return `<button class="drow" data-act="actEdit" data-d="${day}" data-id="${a.id}"><span class="em">${A[2]}</span><span class="t"><b>${esc(A[1])}</b><span>${esc(actLine(a))}</span></span><span class="k">+${fk(a.kcal)}</span></button>`; }).join('')}
    ${B.sess.map(s => `<button class="drow" data-act="nav" data-to="s/${s.id}"><span class="em">🏋️</span><span class="t"><b>${esc(s.name)}</b><span>Séance de l’app · ${J.dur(s.min * 60)}</span></span><span class="k">+${fk(s.kcal)}</span></button>`).join('')}</div>`
    : `<button class="card empty dadd" data-act="actAdd" data-d="${day}"><b>Rien de noté</b>Foot, course, vélo, natation… ajoute ce que tu as fait.</button>`;
  h += `<p class="src">Estimations : dépense de l’activité au-dessus du repos (MET du Compendium des activités physiques) × ton poids (${fk(kgNow())} kg). Les pas de tes marches et courses notées ne sont pas comptés deux fois ; les séances de l’app comptent pour 4 MET.</p>`;
  return h;
}

/* ---------- feuille activité ---------- */
let av = null;
function actSheet() {
  const A = A_BY[av.k], hasD = A && A[4], speed = hasD && av.km > 0 && SPEED[av.k];
  const hd = `<div class="sh"><b class="h2">${av.id ? 'Modifier' : 'Activité'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>`;
  if (!A || av.pick) { J.openSheet(`${hd}<p class="tx">Qu’est-ce que tu as fait ?</p>
    <div class="acg">${ACTS.map(([k, n, e]) => `<button class="${k === av.k ? 'on' : ''}" data-act="avK" data-k="${k}"><span>${e}</span>${esc(n)}</button>`).join('')}</div>`, 'top'); return; }
  J.openSheet(`${hd}
    <button class="acsel" data-act="avPick"><span>${A[2]}</span><b>${esc(A[1])}</b><i>Changer</i></button>
    ${A ? `<label class="field-l" for="avmin">Durée <small>(minutes)</small></label>
    <div class="acr"><input class="inp" id="avmin" type="text" inputmode="numeric" value="${av.min || ''}" placeholder="ex. 45" data-in="avmin" autocomplete="off">
      ${[15, 30, 45, 60, 90].map(v => `<button class="chip ${av.min === v ? 'on' : ''}" data-act="avMin" data-v="${v}">${v}</button>`).join('')}</div>
    ${hasD ? `<label class="field-l" for="avkm">Distance <small>(km, facultatif)</small></label><input class="inp" id="avkm" type="text" inputmode="decimal" value="${av.km ? String(av.km).replace('.', ',') : ''}" placeholder="${av.k === 'natation' ? 'ex. 1,5' : 'ex. 5'}" data-in="avkm" autocomplete="off">` : ''}
    <div id="avint" ${speed ? 'hidden' : ''}><label class="field-l">Intensité</label><div class="seg segw" style="margin-top:0">${INT.map(([k, l]) => `<button class="${(av.int || 'mod') === k ? 'on' : ''}" data-act="avInt" data-v="${k}">${l}</button>`).join('')}</div></div>
    <p class="avk" id="avk">${avTxt()}</p>
    <div class="btns2">${av.id ? '<button class="ghost red" data-act="avDel">Supprimer</button>' : '<button class="ghost" data-act="sheetClose">Annuler</button>'}<button class="btn plain" data-act="avOk">${av.id ? 'Enregistrer' : 'Ajouter'}</button></div>` : ''}`, 'top');
}
function avTxt() {
  if (!av || !av.k || !(av.min > 0)) return 'Indique la durée pour voir la dépense.';
  const a = { k: av.k, min: av.min, km: av.km, int: av.int }, m = metOf(a), sp = speedOf(a);
  return `≈ <b>${fk(actKcal(a))} kcal</b> en plus du repos <small>(${fk(Math.round(m * 10) / 10)} MET${sp ? ' · ' + (a.k === 'velo' ? fk(Math.round(sp * 10) / 10) + ' km/h' : a.k === 'natation' ? pace(a.min, a.km * 10) + ' /100 m' : a.k === 'rameur' ? pace(a.min, a.km * 2) + ' /500 m' : pace(a.min, a.km) + ' /km') : ''})</small>`;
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
    if (i >= 0) m.acts[i] = { ...m.acts[i], ...rec, km: rec.km || undefined }; else m.acts.push(rec);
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
J.VIEWS.dep = vDep;
window.addEventListener('hashchange', () => { if (!/^#\/dep/.test(location.hash)) navDay = null; av = null; });
J.moves = { dayBurn, allActs, stepDays, ringRow, ACTS, A_BY, actKcal, metOf, actLine, stepGoal };
})();
