/* J2shape — dépense du jour (TDEE) = métabolisme de base + activité quotidienne (NEAT : les pas) + sport + digestion.
   - métabolisme de base : Mifflin-St Jeor sur 24 h (nutrition.js) ;
   - pas : distance (une foulée ≈ 41,4 % de la taille) × 0,8 kcal par kg et par km = dépense totale de la marche
     (≈ 0,04 kcal par pas à 70 kg ; 10 000 pas ≈ 450 kcal à 75 kg / 1,80 m). Une journée calme compte au moins 4 000 pas ;
     les pas des marches / courses notées sont retirés (déjà comptés dans le sport) ;
   - sport : MET × poids × heures (Compendium des activités physiques, 2024) ; séances de l'app : 5 MET (muscu normale) ;
   - digestion (effet thermique des aliments) : 10 % du reste.
   Repères : 4 000 pas sans sport ≈ métabolisme × 1,2 (« sédentaire ») ; 10 000 pas + 1 h de muscu ≈ × 1,55 (« actif »).
   db.moves['AAAA-MM-JJ'] = { steps, sk: 'sante'|'main', st, acts: [{ id, k, min, km, int, t }] } ; tout est recalculé avec le poids actuel.
   Pas automatiques (iPhone) : voir plus bas « pas automatiques ». */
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
const actKcal = (a, w = kgNow()) => Math.round(metOf(a) * w * (a.min || 0) / 60);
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
/* dépense d'un jour : { steps (notés), own (sans ceux des marches / courses notées), counted (au moins 4 000), calm,
   neat, sport, acts, sess, bmr, tef, total = TDEE (0 sans profil), calmTotal = TDEE d'une journée calme, extra = total − calmTotal } */
function dayBurn(k) {
  const m = D().moves[k] || {}, w = kgNow();
  const acts = (m.acts || []).map(a => ({ ...a, kcal: actKcal(a, w) }));
  const sess = D().sessions.filter(s => s.end && N().dkey(s.start) === k).map(s => { const min = Math.round((s.end - s.start) / 6e4); return { id: s.id, name: s.name, min, kcal: Math.round(SESS_MET * w * min / 60) }; }).filter(s => s.min >= 5);
  const walk = acts.reduce((n, a) => n + (A_BY[a.k] ? A_BY[a.k][5] : 0) * (a.min || 0), 0);
  const steps = m.steps || 0, own = Math.max(0, steps - walk), calm = own < STEP_MIN, counted = calm ? STEP_MIN : own;
  const neat = stepKcal(counted, w), sport = acts.reduce((n, a) => n + a.kcal, 0) + sess.reduce((n, s) => n + s.kcal, 0);
  const b = N().bmr(), bmr = b ? Math.round(b) : 0;
  const tef = bmr ? Math.round((bmr + neat + sport) * TEF) : 0, total = bmr ? bmr + neat + sport + tef : 0;
  const calmTotal = bmr ? Math.round((bmr + stepKcal(STEP_MIN, w)) * (1 + TEF)) : 0;
  return { steps, walk, own, counted, calm, km: stepKm(counted), neat, ownKcal: stepKcal(own, w), sport, acts, sess, bmr, tef, total, calmTotal, extra: total ? Math.max(0, total - calmTotal) : 0 };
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
  wPull();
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
  const sp = B.acts.map(a => (A_BY[a.k] || A_BY.autre)[1]).concat(B.sess.length ? [plural(B.sess.length, 'séance')] : []);
  const L = [
    ['c0', 'Métabolisme de base', 'ton corps au repos, sur 24 h', B.bmr],
    ['c1', 'Pas · NEAT', B.calm ? (B.own ? `${fk(B.own)} pas : on compte une journée calme (4 000)` : 'journée calme (4 000 pas) · note tes pas') : `${fk(B.counted)} pas · ${kmTxt(B.km)}`, B.neat],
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
    <div class="tdl">${L.map(([c, l, s, v]) => `<div><i class="${c}"></i><span class="t"><b>${l}</b><small>${s}</small></span><b class="v">${v ? fk(v) : '0'}</b></div>`).join('')}</div>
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
  /* pas */
  const pct = Math.min(100, Math.round(B.steps / sg * 100)), M = D().moves[day] || {}, S = D().settings, auto = !!(S.wk && wOk());
  J.after(() => wPull(30e3));
  h += `<div class="sec"><span class="lb ink">Pas</span><button class="lk" data-act="stepGoalSheet">Objectif : ${fk(sg)}</button></div>
  <button class="card dstep" data-act="stepsEdit" data-d="${day}"><span class="kd-i">👣</span><span class="t"><b>${B.steps ? fk(B.steps) : 'Ajouter tes pas'}</b><span>${B.steps ? `≈ ${fk(B.ownKcal)} kcal · ${kmTxt(stepKm(B.own))}${B.walk ? ' (hors marche / course notée)' : ''} · ${pct} %${M.sk === 'sante' ? ' · Santé' : ''}` : auto ? 'Ils arrivent tout seuls depuis Santé (ou touche pour les noter)' : 'Recopie le compteur de ton téléphone (Santé, Google Fit…)'}</span>
    <span class="kbar"><i style="width:${pct}%"></i></span></span><span class="go">${ic('edit')}</span></button>
  ${auto ? `<button class="wlk on" data-act="wSheet">${ic('check')}<span>Pas automatiques depuis Santé · ${S.wt ? 'reçus ' + agoTxt(S.wt) : 'en attente du raccourci'}</span>${ic('right')}</button>`
    : wOk() && !isAndroid ? `<button class="wlk" data-act="wSheet"><span>📲 Recevoir mes pas tout seuls depuis Santé (iPhone)</span>${ic('right')}</button>` : ''}`;
  /* activités */
  h += `<div class="sec"><span class="lb ink">Sport</span><button class="lk" data-act="actAdd" data-d="${day}">+ Activité</button></div>`;
  h += B.acts.length || B.sess.length ? `<div class="card dl2">${B.acts.map(a => { const A = A_BY[a.k] || A_BY.autre; return `<button class="drow" data-act="actEdit" data-d="${day}" data-id="${a.id}"><span class="em">${A[2]}</span><span class="t"><b>${esc(A[1])}</b><span>${esc(actLine(a))}</span></span><span class="k">+${fk(a.kcal)}</span></button>`; }).join('')}
    ${B.sess.map(s => `<button class="drow" data-act="nav" data-to="s/${s.id}"><span class="em">🏋️</span><span class="t"><b>${esc(s.name)}</b><span>Séance de l’app · ${J.dur(s.min * 60)}</span></span><span class="k">+${fk(s.kcal)}</span></button>`).join('')}</div>`
    : `<button class="card empty dadd" data-act="actAdd" data-d="${day}"><b>Rien de noté</b>Foot, course, vélo, natation… ajoute ce que tu as fait.</button>`;
  h += `<p class="src">Estimations pour ${fk(kgNow())} kg et ${fk(Math.round(heightM() * 100))} cm. Métabolisme de base : Mifflin-St Jeor. Pas : une foulée ≈ 41 % de ta taille, 0,8 kcal par kg et par km (10 000 pas ≈ ${fk(stepKcal(10000))} kcal pour toi) ; au moins 4 000 pas comptés, sans ceux des marches et courses notées. Sport : MET du Compendium des activités physiques × ton poids × la durée (séances de l’app : 5 MET). Digestion : 10 %. Vérifie avec ton poids sur 2 à 3 semaines.</p>`;
  return h;
}

/* ---------- pas automatiques (iPhone) ----------
   Une web app ne peut pas lire l'app Santé (Apple la réserve aux apps de l'App Store). Le raccourci iPhone « J2shape pas »
   lit les pas du jour dans Santé et les envoie au serveur des ligues (GET ?a=pas&k=<code>&n=<pas>) ; une automatisation
   le lance quand on ouvre une app de tous les jours (Santé n'est lisible que téléphone déverrouillé). L'app relit
   (?a=wget) à l'ouverture, au retour dans l'app et toutes les 5 min. db.settings.wk = code (16 caractères tirés au sort,
   sans lien avec le profil), wt = dernier envoi du raccourci ; db.moves[jour].sk = 'sante' | 'main', st = heure :
   la valeur la plus récente gagne (une saisie à la main reste jusqu'au prochain envoi). 15 ans et plus (serveur). */
const API = 'https://script.google.com/macros/s/AKfycbzlqe6PvV_S7qZ7ShsmJHg6F1LuquJRogk_A59YV0i1w5MQN6UBgX8NSABaDLzrF8igEA/exec';
const W_ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const wOk = () => { const a = N().ageNow(); return a != null && a >= 15; };
const isAndroid = /Android/i.test(navigator.userAgent);
const wLink = k => `${API}?a=pas&k=${k}&n=`;
const ws = { busy: false, at: 0, err: '', prep: false };
function agoTxt(t) {
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60); return h < 24 ? `il y a ${h} h` : J.ago(t);
}
async function wCall(q) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(API + '?' + q, { cache: 'no-store', signal: ctl.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
const wCode = () => { const a = new Uint32Array(16); crypto.getRandomValues(a); return Array.from(a, x => W_ALPH[x % W_ALPH.length]).join(''); };
async function wReg(k) {
  let z = 'Europe/Paris'; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || z; } catch (e) { /* fuseau inconnu */ }
  const r = await wCall(`a=wnew&k=${k}&z=${encodeURIComponent(z)}`);
  if (!r.ok) throw new Error(r.error || 'serveur');
}
/* relit les pas envoyés par le raccourci (au plus une fois toutes les `min` ms) */
async function wPull(min = 120e3) {
  const S = D().settings, k = S.wk, w0 = S.wt;
  if (!k || ws.busy || !wOk() || navigator.onLine === false || Date.now() - ws.at < min) return;
  ws.busy = true; ws.at = Date.now();
  let ch = false;
  try {
    let r = await wCall('a=wget&k=' + k);
    if (r.error === 'absent') { await wReg(k); r = { ok: true, d: {}, t: 0 }; }   /* effacé du serveur (60 j sans envoi) : réinscrit */
    if (!r.ok) throw new Error(r.error || 'serveur');
    for (const [day, v] of Object.entries(r.d || {})) {
      const n = Array.isArray(v) ? Math.round(+v[0]) : NaN, t = Array.isArray(v) ? +v[1] : 0, m = D().moves[day] || {};
      if (!okDay(day) || !(n >= 0) || !(t > 0) || (m.st || 0) >= t || (!n && !m.steps)) continue;
      Object.assign(mv(day), { steps: n, sk: 'sante', st: t }); tidy(day); ch = true;
    }
    if (r.t) S.wt = r.t;
    ws.err = '';
  } catch (e) { ws.err = navigator.onLine === false ? 'offline' : 'err'; }
  finally { ws.busy = false; }
  if (ch) changed(); else J.save();
  const st = $('#wstat'), sh = $('#sheets .sheet');
  if (st) st.outerHTML = wStat();
  /* la page derrière (aussi sous la feuille « Pas automatiques ») : nouveaux pas ou nouvel envoi du raccourci */
  if ((ch || S.wt !== w0) && ['dep', 'nut', 'home'].includes(J.route[0]) && (!sh || sh.classList.contains('wsh')) && !document.body.classList.contains('pad')) { const y = scrollY; J.render(); scrollTo(0, y); }
}
function wStat() {
  const S = D().settings, n = (D().moves[today()] || {}).steps || 0;
  const txt = ws.busy ? 'Vérification…' : ws.err === 'offline' ? 'Pas de connexion : réessaie plus tard.' : ws.err ? 'Serveur injoignable : réessaie dans un moment.'
    : S.wt ? `<b>Ça marche !</b> Reçu ${agoTxt(S.wt)} · ${fk(n)} pas aujourd’hui` : 'En attente : lance le raccourci une fois (▶︎) pour tester.';
  return `<div class="wstat ${S.wt && !ws.err ? 'ok' : ''}" id="wstat">${S.wt && !ws.err ? ic('check') : ''}<span>${txt}</span><button data-act="wCheck">Vérifier</button></div>`;
}
const W_STEPS = `<ol class="wst">
  <li><b>Copie ton lien</b><span>Il contient ton code secret : garde-le pour toi.</span><button class="btn plain" data-act="wCopy">${ic('copy')}Copier mon lien</button></li>
  <li><b>Crée le raccourci</b><span>App <b>Raccourcis</b> → <b>+</b>, puis ajoute ces 3 actions (cherche leur nom) :</span>
    <ul><li><b>Rechercher des échantillons de santé</b> : Type <b>Nombre de pas</b>, Date de début <b>aujourd’hui</b>, Regrouper par <b>Jour</b></li>
      <li><b>Calculer les statistiques</b> : <b>Somme</b></li>
      <li><b>Obtenir le contenu de l’URL</b> : colle ton lien, puis ajoute la variable <b>Statistiques</b> tout au bout</li></ul>
    <span>Nomme-le « J2shape pas », touche ▶︎ et autorise tout (Santé, connexion).</span></li>
  <li><b>Rends-le automatique</b><span>Onglet <b>Automatisation</b> → <b>+</b> → <b>App</b> → une app que tu ouvres souvent (WhatsApp, Snapchat…) → <b>Est ouverte</b> → <b>Exécuter immédiatement</b> → « J2shape pas ».</span></li>
</ol>
<p class="src">L’iPhone ne laisse lire Santé que téléphone déverrouillé : c’est pour ça que le raccourci part quand tu ouvres une app. Seul ton nombre de pas passe par notre serveur, avec ce code tiré au sort : ni ton nom, ni rien d’autre.</p>`;
function wSheet() {
  const S = D().settings, hd = `<div class="sh"><b class="h2">Pas automatiques</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>`;
  if (!wOk()) { J.openSheet(`${hd}<p class="tx">À partir de 15 ans : tes pas passeraient par notre serveur. En attendant, note-les à la main : le soir, recopie le compteur de l’app Santé.</p>`, 'wsh'); return; }
  if (isAndroid && !S.wk) { J.openSheet(`${hd}<p class="tx">Sur Android, une web app ne peut pas lire tes pas : Google le réserve aux vraies apps. Note-les à la main : le soir, recopie le compteur de Google Fit ou Samsung Health.</p>`, 'wsh'); return; }
  const intro = '<p class="tx">L’app ne peut pas lire Santé elle-même : Apple le réserve aux apps de l’App Store. Un raccourci de ton iPhone le fait pour toi et envoie tes pas à J2shape tout seul. À régler une fois (3 min).</p>';
  if (!S.wk) { J.openSheet(`${hd}${intro}<button class="btn wide" data-act="wOn">Activer</button>`, 'wsh'); return; }
  J.openSheet(`${hd}${wStat()}${W_STEPS}<button class="ghost wide red" data-act="wStop" style="margin-top:14px">Arrêter les pas automatiques</button>`, 'wsh');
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
  return `≈ <b>${fk(actKcal(a))} kcal</b> dépensées <small>(${fk(Math.round(m * 10) / 10)} MET${sp ? ' · ' + (a.k === 'velo' ? fk(Math.round(sp * 10) / 10) + ' km/h' : a.k === 'natation' ? pace(a.min, a.km * 10) + ' /100 m' : a.k === 'rameur' ? pace(a.min, a.km * 2) + ' /500 m' : pace(a.min, a.km) + ' /km') : ''})</small>`;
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
  wSheet: () => wSheet(),
  wOn: async el => {
    if (ws.prep) return; ws.prep = true; el.textContent = 'Activation…';
    try { const k = wCode(); await wReg(k); Object.assign(D().settings, { wk: k, wt: 0 }); J.save(true); J.render(); wSheet(); }
    catch (e) { el.textContent = 'Activer'; J.toast(navigator.onLine === false ? 'Pas de connexion' : 'Serveur injoignable : réessaie'); }
    finally { ws.prep = false; }
  },
  wCopy: async () => {
    const k = D().settings.wk; if (!k) return;
    try { await navigator.clipboard.writeText(wLink(k)); J.toast('Lien copié : colle-le dans « Obtenir le contenu de l’URL »'); }
    catch (e) { J.promptText('Ton lien (copie-le)', wLink(k), { ok: 'OK' }); }
  },
  wCheck: () => { const st = $('#wstat'); ws.at = 0; wPull(0); if (st && ws.busy) st.outerHTML = wStat(); },
  wStop: async () => {
    const k = D().settings.wk;
    if (!await J.ask('Arrêter les pas automatiques ?', 'Les pas déjà reçus restent. Pense aussi à supprimer le raccourci et l’automatisation sur ton iPhone.', 'Arrêter', true)) return;
    if (k) wCall('a=wdel&k=' + k).catch(() => {});
    delete D().settings.wk; delete D().settings.wt; ws.err = ''; J.save(true); J.closeSheet(); J.render(); J.toast('Pas automatiques arrêtés');
  },
  depDay: el => { const d = +el.dataset.d, k = d === 0 ? today() : N().dkey(N().fromKey(navDay || today()) + d * 864e5 + 3 * 3600e3); location.replace('#/dep/' + k); },
  stepsEdit: async el => {
    const k = el.dataset.d || today(), cur = (D().moves[k] || {}).steps || 0;
    const v = await J.promptText('Pas de la journée', cur ? String(cur) : '', { mode: 'numeric', ph: 'ex. 8 540', ok: 'Enregistrer' });
    if (v == null) return;
    const n = Math.round(num(v) || 0);
    if (n < 0 || n > 120000) { J.toast('Nombre de pas invalide'); return; }
    Object.assign(mv(k), { steps: n, sk: 'main', st: Date.now() }); tidy(k); changed(); J.render();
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
J.moves = { dayBurn, allActs, stepDays, ringRow, ACTS, A_BY, actKcal, metOf, actLine, stepGoal, stepKcal, STEP_MIN, wPull };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wPull(20e3); });   /* retour dans l'app (après WhatsApp…) */
setInterval(() => { if (!document.hidden) wPull(); }, 300e3);
})();
