/* J2shape — jeûne intermittent : minuteur programmable (fenêtre repas tous les jours choisis), jeûne manuel,
   historique, rappels dans l'agenda (.ics servi par le serveur du classement, k:'fast'), explications.
   Réservé aux 18 ans et plus (croissance, risque de troubles alimentaires) : en dessous, l'app explique pourquoi.
   db.fast = { plan: { on, eat: heures de fenêtre repas, start: 'HH:MM' début de la fenêtre, days: [7 × 0/1] jours où le jeûne
               SE TERMINE (lundi = 0), since }, cur: null | { s, goal } (jeûne manuel), brk: fin du jeûne programmé arrêté,
               rec: dernière vérification, log: [{ s, e, goal, ok }] } */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const H = 3600e3;
const PROTO = [[12, 'Pour démarrer'], [14, 'Facile'], [16, 'Le classique'], [18, 'Avancé'], [20, 'Expert']];
const WS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const ICS_D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const ageNow = () => (J.nutr && J.nutr.ageNow ? J.nutr.ageNow() : null);
const adult = () => { const a = ageNow(); return a != null && a >= 18; };

function F() {
  const d = D();
  if (d.fast && d.fast.plan && Array.isArray(d.fast.log)) return d.fast;
  const f = d.fast && typeof d.fast === 'object' ? d.fast : {}, p = f.plan && typeof f.plan === 'object' ? f.plan : {};
  d.fast = {
    plan: { on: !!p.on, eat: [4, 6, 8, 10, 12].includes(p.eat) ? p.eat : 8, start: /^\d\d:\d\d$/.test(p.start || '') ? p.start : '12:00',
      days: Array.isArray(p.days) && p.days.length === 7 ? p.days.map(x => (x ? 1 : 0)) : [1, 1, 1, 1, 1, 1, 1], since: +p.since || 0 },
    cur: f.cur && f.cur.s > 0 && f.cur.goal > 0 ? f.cur : null, brk: +f.brk || 0, rec: +f.rec || 0, log: Array.isArray(f.log) ? f.log : []
  };
  return d.fast;
}

/* ---------- temps ---------- */
const at = (day, hhmm) => { const d = new Date(day), [h, m] = hhmm.split(':').map(Number); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime(); };
const addDay = (day, n) => { const d = new Date(day); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
const wdOf = t => (new Date(t).getDay() + 6) % 7;
const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const p2 = n => String(n).padStart(2, '0');
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; };
const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${p2(m % 60)}` : `${m} min`; };
const dayLab = t => { const d0 = J.dayStart(Date.now()), d = J.dayStart(t); return d === d0 ? 'aujourd’hui' : d === addDay(d0, 1) ? 'demain' : d === addDay(d0, -1) ? 'hier' : DF.day.format(t); };

/* jeûne programmé qui se termine le jour « day » (au début de la fenêtre repas) */
function fastOf(day) {
  const p = F().plan; if (!p.on || !p.days[wdOf(day)]) return null;
  const e = at(day, p.start);
  return { s: at(addDay(day, -1), p.start) + p.eat * H, e, goal: 24 - p.eat };
}
function nextFast(now) {
  const d0 = J.dayStart(now);
  for (let i = 0; i < 9; i++) { const x = fastOf(addDay(d0, i)); if (x && x.s > now) return x; }
  return null;
}
function status(now = Date.now()) {
  const f = F(), p = f.plan;
  if (f.cur) return { k: 'fast', s: f.cur.s, e: f.cur.s + f.cur.goal * H, goal: f.cur.goal, man: true };
  if (!p.on) return { k: 'off' };
  const d0 = J.dayStart(now);
  for (const d of [d0, addDay(d0, 1)]) {
    const x = fastOf(d);
    /* premier jeûne après l'activation : on compte depuis l'activation (on ne sait pas si tu avais mangé avant) */
    if (x && x.s <= now && now < x.e) return x.e === f.brk ? { k: 'broke', e: x.e, next: nextFast(x.e) } : { k: 'fast', ...x, s: Math.max(x.s, Math.min(p.since, x.e - 60e3)) };
  }
  const ws = at(d0, p.start), we = ws + p.eat * H;
  if (ws <= now && now < we) return { k: 'eat', s: ws, e: we, next: nextFast(now) };
  return { k: 'free', next: nextFast(now) };
}
/* les jeûnes programmés terminés sans interruption s'ajoutent tout seuls à l'historique */
function reconcile(now = Date.now()) {
  const f = F(), p = f.plan;
  if (!p.on) { f.rec = now; return false; }
  const from = Math.max(f.rec, p.since, now - 40 * 864e5);
  let ch = false;
  for (let d = J.dayStart(from); d <= now; d = addDay(d, 1)) {
    const x = fastOf(d);
    if (x && x.e > from && x.e <= now && x.e > p.since && x.e !== f.brk && !f.log.some(l => l.e === x.e)) { f.log.push({ s: Math.max(x.s, p.since), e: x.e, goal: x.goal, ok: true }); ch = true; }
  }
  f.rec = now;
  if (ch) { f.log.sort((a, b) => a.e - b.e); f.log = f.log.slice(-120); J.save(); }
  return ch;
}

/* ---------- affichage ---------- */
/* clé d'état : quand elle change (jeûne fini, fenêtre ouverte…), le minuteur redessine la page */
const keyOf = (st, now) => st.k + (st.k === 'fast' && now >= st.e ? 'ok' : '') + (st.e || (st.next && st.next.s) || '');
const C = 2 * Math.PI * 54;
const ringSvg = (pct, cls) => `<svg viewBox="0 0 128 128" class="fs-r ${cls}" aria-hidden="true"><circle cx="64" cy="64" r="54" class="bg"/><circle cx="64" cy="64" r="54" class="fg" data-fs-ring stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, Math.max(0, pct)))).toFixed(1)}"/></svg>`;
function phase(ms) {
  const h = ms / H;
  if (h < 4) return 'Digestion du dernier repas : le corps utilise ce que tu viens de manger.';
  if (h < 8) return 'Glycémie et insuline redescendent : le corps commence à puiser dans ses réserves.';
  if (h < 12) return 'Le foie libère ses réserves de glucose (glycogène) pour garder une glycémie stable.';
  if (h < 16) return 'Les réserves de glycogène baissent : le corps utilise de plus en plus de graisses comme carburant.';
  if (h < 18) return 'Tu y es presque : bois de l’eau, ta fenêtre repas arrive.';
  return 'Jeûne long : écoute ton corps et arrête en cas de malaise ou de vertiges.';
}
function mainCard(st, now) {
  if (st.k === 'fast') {
    const el = now - st.s, tot = st.e - st.s, done = el >= tot;
    return `<div class="card fs-main" data-fs="${keyOf(st, now)}"><div class="fs-ring">${ringSvg(el / tot, done ? 'ok' : '')}<div class="in"><span class="lb">${done ? 'Objectif atteint' : 'Jeûne en cours'}</span><b class="num" data-fs-el>${hms(el)}</b><small>objectif ${st.goal} h</small></div></div>
      <p class="fs-end" data-fs-end>${done ? `🎉 Bravo ! ${st.man ? 'Tu peux arrêter quand tu veux.' : 'Ta fenêtre repas est ouverte.'}` : `Fin ${dayLab(st.e)} à ${hhmm(st.e)} · encore <b data-fs-left>${hm(tot - el)}</b>`}</p>
      <p class="fs-ph" data-fs-ph>${phase(el)}</p>
      <button class="ghost wide" data-act="fsStop">${st.man ? (done ? 'Terminer le jeûne' : 'Arrêter le jeûne') : 'J’ai mangé : arrêter ce jeûne'}</button></div>`;
  }
  if (st.k === 'eat') {
    const el = now - st.s, tot = st.e - st.s;
    return `<div class="card fs-main" data-fs="${keyOf(st, now)}"><div class="fs-ring">${ringSvg(el / tot, 'eat')}<div class="in"><span class="lb">Fenêtre repas</span><b class="num" data-fs-left>${hm(st.e - now)}</b><small>avant le jeûne</small></div></div>
      <p class="fs-end">Mange jusqu’à ${hhmm(st.e)}${st.next ? ` · jeûne jusqu’à ${dayLab(st.next.e)} ${hhmm(st.next.e)}` : ''}</p>
      <p class="fs-ph">Vise de vrais repas avec des protéines à chaque fois, et ton objectif de calories (onglet Nutrition).</p></div>`;
  }
  const nx = st.next;
  const msg = st.k === 'broke' ? `<span class="lb">Jeûne arrêté</span><b>Pas grave !</b><small>${nx ? `Prochain jeûne ${dayLab(nx.s)} à ${hhmm(nx.s)}` : ''}</small>`
    : st.k === 'free' ? `<span class="lb">Pas de jeûne en ce moment</span><b>${nx ? hhmm(nx.s) : '—'}</b><small>${nx ? `prochain jeûne ${dayLab(nx.s)}` : ''}</small>`
    : `<span class="lb">Aucun jeûne en cours</span><b>Prêt ?</b><small>Démarre maintenant ou programme-le</small>`;
  return `<div class="card fs-main" data-fs="${keyOf(st, now)}"><div class="fs-ring">${ringSvg(0, '')}<div class="in">${msg}</div></div>
    <button class="btn wide" data-act="fsStart">Démarrer un jeûne maintenant</button></div>`;
}
function planCard() {
  const p = F().plan;
  if (!p.on) return `<button class="card fs-plan off" data-act="fsPlan"><span class="t"><b>Programmer mon jeûne</b><span>Choisis ton rythme (ex. 16:8) et tes heures : le minuteur se lance tout seul chaque jour.</span></span>${ic('right')}</button>`;
  const we = at(Date.now(), p.start) + p.eat * H, nd = p.days.reduce((a, b) => a + b, 0);
  return `<div class="card fs-plan"><div class="t"><span class="lb">Mon programme</span><b>${24 - p.eat}:${p.eat} · repas de ${p.start} à ${hhmm(we)}</b>
      <span>${nd === 7 ? 'Tous les jours' : p.days.map((x, i) => (x ? WD[i] : '')).filter(Boolean).join(', ')}</span></div>
    <div class="fs-pb"><button class="ghost" data-act="fsPlan">${ic('edit')}Modifier</button><a class="ghost" id="fsics" href="${icsUrl()}" target="_blank" rel="noopener">${ic('cal')}Rappels agenda</a></div></div>`;
}
function stats() {
  const L = F().log; if (!L.length) return '';
  const ok = L.filter(l => l.ok), now = Date.now();
  let streak = 0; for (let i = L.length - 1; i >= 0 && L[i].ok; i--) streak++;
  const wk = ok.filter(l => l.e > now - 7 * 864e5).length, best = Math.max(...L.map(l => l.e - l.s));
  const last = L.slice(-7);
  return `<div class="sec"><span class="lb ink">Tes jeûnes</span></div>
  <div class="card kpis3 fs-k"><div><b>${streak}</b><span>réussis d’affilée</span></div><div><b>${wk}</b><span>sur 7 jours</span></div><div><b>${hm(best).replace(' 00', ' h')}</b><span>record</span></div></div>
  <div class="card fs-hist">${last.slice().reverse().map(l => `<div class="${l.ok ? 'ok' : ''}"><span>${esc(DF.day.format(l.e))}</span><i style="width:${Math.min(100, (l.e - l.s) / (24 * H) * 100).toFixed(0)}%"></i><b>${hm(l.e - l.s)}</b><em>${l.ok ? '✓' : 'arrêté'}</em></div>`).join('')}</div>`;
}
function vFast() {
  let h = J.head('Jeûne intermittent', '', { back: true });
  const a = ageNow();
  if (a == null || !(a > 0)) return h + `<div class="card empty"><b>Indique ton âge</b>Le jeûne intermittent est réservé aux 18 ans et plus : renseigne ton âge dans ton profil.</div><button class="btn wide" data-act="nav" data-to="profil" style="margin-top:12px">Mon profil</button>${infoLinks()}`;
  if (a < 18) return h + `<div class="card empty"><b>Réservé aux 18 ans et plus</b>Avant 18 ans, le corps est encore en croissance : il a besoin de repas réguliers (petit-déj compris), surtout si tu fais du sport. Pour progresser en muscu, vise plutôt 3 repas + 1 collation avec des protéines.</div>${infoLinks()}`;
  reconcile();
  const now = Date.now(), st = status(now);
  h += J.hook('tip', 'jeune');
  h += mainCard(st, now) + planCard() + stats() + infoLinks();
  J.after(startTick);
  return h;
}
const infoLinks = () => `<div class="sec"><span class="lb ink">Comprendre</span></div><div class="card" style="padding:0">
  <button class="srow2" data-act="fsInfo" data-k="why"><div class="t"><b>Pourquoi faire un jeûne intermittent ?</b><span>Ce que ça fait vraiment (et ce que ça ne fait pas)</span></div>${ic('right')}</button>
  <button class="srow2" data-act="fsInfo" data-k="how"><div class="t"><b>Bien le faire</b><span>Démarrer, boire, manger, s’entraîner</span></div>${ic('right')}</button>
  <button class="srow2" data-act="fsInfo" data-k="who"><div class="t"><b>Pour qui ce n’est pas adapté</b><span>À lire avant de commencer</span></div>${ic('right')}</button></div>`;
const INFO = {
  why: ['Pourquoi jeûner ?', [
    'C’est une façon d’organiser tes repas : tu manges sur une plage horaire (par exemple de 12 h à 20 h) et tu ne manges pas le reste du temps.',
    'Ce qui fait perdre du gras, c’est surtout le déficit calorique. Manger moins longtemps aide souvent à manger moins, par exemple en coupant le grignotage du soir.',
    'À calories égales, les études montrent des résultats proches d’un régime classique : ce n’est pas magique, mais beaucoup de gens trouvent ça plus simple à tenir.',
    'Effets possibles en plus : sensibilité à l’insuline un peu meilleure chez certaines personnes, horaires de repas plus réguliers.',
    'En muscu, tu peux garder (et même prendre) du muscle si tu manges assez de protéines dans ta fenêtre et que tu continues à t’entraîner.']],
  how: ['Bien le faire', [
    'Commence doucement : 12:12 ou 14:10 pendant une semaine, puis passe à 16:8 si tu te sens bien.',
    'Pendant le jeûne : eau, eau gazeuse, thé ou café sans sucre ni lait. Pas de jus ni de soda.',
    'Dans ta fenêtre : 2 ou 3 vrais repas, des protéines à chaque repas (viande, poisson, œufs, laitages, légumineuses), des légumes et des féculents autour de l’entraînement.',
    'Muscu à jeun : c’est possible, mais si tu te sens faible, place ta séance dans ta fenêtre repas.',
    'Ne compense pas avec un énorme repas : suis ton objectif de calories dans l’onglet Nutrition.',
    'Un jour sans ? Aucun souci : reprends le lendemain, la régularité compte plus que la perfection.']],
  who: ['Pas pour tout le monde', [
    'Moins de 18 ans : le corps est encore en croissance.',
    'Grossesse ou allaitement.',
    'Diabète traité (insuline ou certains médicaments) ou maladie chronique : demande d’abord l’avis de ton médecin.',
    'Antécédents de troubles du comportement alimentaire (anorexie, boulimie, crises d’hyperphagie).',
    'Si tu as des vertiges, des malaises, de gros maux de tête, ou si tu penses tout le temps à la nourriture : arrête et parles-en à un médecin ou à un diététicien.']]
};

/* ---------- feuilles ---------- */
let pg = null;
function planSheet() {
  const p = pg, we = at(Date.now(), p.start) + p.eat * H;
  J.openSheet(`<div class="sh"><b class="h2">Programmer mon jeûne</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="lb grp">Rythme <small>(jeûne : repas)</small></p>
    <div class="fs-pro">${PROTO.map(([g, l]) => `<button class="${24 - p.eat === g ? 'on' : ''}" data-act="fsPro" data-g="${g}"><b>${g}:${24 - g}</b><small>${l}</small></button>`).join('')}</div>
    <p class="lb grp">Ta fenêtre repas</p>
    <div class="fs-win"><label><span>Premier repas</span><input class="inp" type="time" id="fsst" value="${p.start}" data-in="fsStart"></label><div><span>Dernier repas avant</span><b id="fswe">${hhmm(we)}</b></div></div>
    <p class="lb grp">Jours de jeûne <small>(le matin où il se termine)</small></p>
    <div class="fs-days">${WS.map((l, i) => `<button class="${p.days[i] ? 'on' : ''}" data-act="fsDay" data-i="${i}" aria-label="${WD[i]}" aria-pressed="${!!p.days[i]}">${l}</button>`).join('')}</div>
    <p class="tx fs-sum" id="fssum">${summary(p)}</p>
    <button class="btn wide" data-act="fsPlanOk">${F().plan.on ? 'Enregistrer' : 'Activer le programme'}</button>
    ${F().plan.on ? '<button class="ghost wide red" data-act="fsPlanOff" style="margin-top:8px">Désactiver le programme</button>' : ''}`, 'top');
}
function summary(p) {
  const n = p.days.reduce((a, b) => a + b, 0);
  if (!n) return 'Choisis au moins un jour.';
  const we = at(Date.now(), p.start) + p.eat * H;
  return `Tu jeûnes de <b>${hhmm(we)}</b> à <b>${p.start}</b> le lendemain (${24 - p.eat} h), ${n === 7 ? 'tous les jours' : `${plural(n, 'jour')} par semaine`}. Le minuteur démarre tout seul.`;
}
function startSheet() {
  const p = F().plan;
  J.openSheet(`<div class="sh"><b class="h2">Démarrer un jeûne</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="lb grp">Objectif</p>
    <div class="fs-pro">${PROTO.map(([g, l]) => `<button class="${g === 24 - p.eat ? 'on' : ''}" data-act="fsGoal" data-g="${g}"><b>${g} h</b><small>${l}</small></button>`).join('')}</div>
    <label class="field-l" for="fsat" style="margin-top:14px">Dernier repas terminé à</label>
    <input class="inp" type="time" id="fsat" value="${hhmm(Date.now())}">
    <p class="src">Laisse l’heure actuelle si tu commences maintenant. Une heure plus tard que maintenant = hier soir.</p>
    <button class="btn wide" data-act="fsGo">Démarrer</button>`, 'top');
}
function icsUrl() {
  const p = F().plan, now = new Date();
  const first = (list, time) => { for (let i = 0; i < 8; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i); if (list.includes((d.getDay() + 6) % 7) && (i > 0 || at(d, time) > Date.now())) return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`; } return null; };
  const endD = [0, 1, 2, 3, 4, 5, 6].filter(i => p.days[i]), startD = endD.map(i => (i + 6) % 7);
  const we = hhmm(at(Date.now(), p.start) + p.eat * H);
  const e = [];
  const a = first(endD, p.start), b = first(startD, we);
  if (a) e.push([a, endD.map(i => ICS_D[i]).join(','), 'Fin du jeûne : tu peux manger', p.start.replace(':', '')]);
  if (b) e.push([b, startD.map(i => ICS_D[i]).join(','), 'Début du jeûne : dernier repas', we.replace(':', '')]);
  const o = { k: 'fast', e, m: 15, a: 0 };
  return J.ranks.net.API + '?a=ics&p=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(o)))));
}
let goal = 16;
Object.assign(J.A, {
  fsPlan: () => { pg = JSON.parse(JSON.stringify(F().plan)); planSheet(); },
  fsPro: el => { pg.eat = 24 - +el.dataset.g; planSheet(); },
  fsDay: el => { const i = +el.dataset.i; pg.days[i] = pg.days[i] ? 0 : 1; el.classList.toggle('on', !!pg.days[i]); el.setAttribute('aria-pressed', !!pg.days[i]); const s = $('#fssum'); if (s) s.innerHTML = summary(pg); },
  fsPlanOk: () => {
    if (!pg.days.some(Boolean)) { J.toast('Choisis au moins un jour'); return; }
    const f = F(), was = f.plan.on;
    f.plan = { ...pg, on: true, since: was ? f.plan.since : Date.now() };
    f.cur = null; f.brk = 0; f.rec = Date.now();
    J.save(true); J.closeSheet(); J.render(); J.toast(was ? 'Programme modifié' : 'Programme activé ⏳');
  },
  fsPlanOff: async () => {
    if (!await J.ask('Désactiver le programme ?', 'Ton historique est gardé.', 'Désactiver', true)) return;
    const f = F(); reconcile(); f.plan.on = false; J.save(true); J.render();
  },
  fsStart: () => { goal = 24 - F().plan.eat; startSheet(); },
  fsGoal: el => { goal = +el.dataset.g; document.querySelectorAll('.fs-pro button').forEach(b => b.classList.toggle('on', b === el)); },
  fsGo: () => {
    const v = ($('#fsat') || {}).value || '', now = Date.now();
    let s = /^\d\d:\d\d$/.test(v) ? at(now, v) : now;
    if (s > now + 60e3) s = at(addDay(now, -1), v);
    if (now - s > 20 * H) s = now;
    const f = F(); f.cur = { s: Math.min(s, now), goal }; J.save(true); J.closeSheet(); J.go('jeune'); J.toast('Jeûne démarré ⏳');
  },
  fsStop: async () => {
    const f = F(), now = Date.now(), st = status(now); if (st.k !== 'fast') return;
    const done = now >= st.e;
    if (!done && !await J.ask('Arrêter le jeûne ?', `${hm(now - st.s)} sur ${st.goal} h. Pas grave, ça arrive : il sera noté comme arrêté.`, 'Arrêter', true)) return;
    f.log.push({ s: st.s, e: st.man ? now : (done ? st.e : now), goal: st.goal, ok: done });
    if (st.man) f.cur = null; else f.brk = st.e;
    f.log.sort((a, b) => a.e - b.e); f.log = f.log.slice(-120);
    J.save(true); J.render(); J.toast(done ? 'Jeûne terminé 🎉' : 'Jeûne arrêté');
  },
  fsInfo: el => {
    const [t, L] = INFO[el.dataset.k] || INFO.why;
    J.openSheet(`<div class="sh"><b class="h2">${t}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <ul class="fs-info">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="src">Informations générales : elles ne remplacent pas l’avis d’un médecin.</p>`);
  }
});
J.on('input', (k, t) => {
  if (k !== 'fsStart' || !pg || !/^\d\d:\d\d$/.test(t.value)) return;
  pg.start = t.value;
  const w = $('#fswe'); if (w) w.textContent = hhmm(at(Date.now(), pg.start) + pg.eat * H);
  const s = $('#fssum'); if (s) s.innerHTML = summary(pg);
});

/* ---------- minuteur : 1 s, seulement quand un compteur est affiché ---------- */
let tk = 0;
const told = new Set();
function startTick() { if (!tk) tk = setInterval(tickF, 1000); }
function tickF() {
  const els = document.querySelectorAll('[data-fs]');
  if (!els.length) { clearInterval(tk); tk = 0; return; }
  const now = Date.now(), st = status(now), key = keyOf(st, now);
  if (st.k === 'fast' && now >= st.e && !told.has(st.e) && now - st.e < 120e3) { told.add(st.e); J.toast('Objectif de jeûne atteint 🎉'); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  if ([...els].some(el => el.dataset.fs !== key)) {
    reconcile(now);
    if (!document.querySelector('#sheets .sheet')) J.render();
    return;
  }
  const ms = st.k === 'fast' ? now - st.s : st.e ? st.e - now : 0, tot = st.e && st.s ? st.e - st.s : 0;
  document.querySelectorAll('[data-fs-el]').forEach(n => { n.textContent = hms(ms); });
  if (st.e) document.querySelectorAll('[data-fs-left]').forEach(n => { n.textContent = hm(st.e - now); });
  if (tot) document.querySelectorAll('[data-fs-ring]').forEach(n => { n.setAttribute('stroke-dashoffset', (C * (1 - Math.min(1, (now - st.s) / tot))).toFixed(1)); });
  if (st.k === 'fast') document.querySelectorAll('[data-fs-ph]').forEach(n => { const t = phase(ms); if (n.textContent !== t) n.textContent = t; });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.querySelector('[data-fs]')) tickF(); });

/* ---------- accueil + nutrition ---------- */
function mini(where) {
  if (!adult()) return '';
  const f = F(), now = Date.now();
  if (!f.cur && !f.plan.on) return where === 'nut' ? `<button class="card fs-mini off" data-act="nav" data-to="jeune"><span class="i">⏳</span><span class="t"><b>Jeûne intermittent</b><span>Minuteur programmable (16:8…)</span></span>${ic('right')}</button>` : '';
  reconcile(now);
  const st = status(now), key = keyOf(st, now);
  let txt = '';
  if (st.k === 'fast') txt = `<b>Jeûne · <span data-fs-el>${hms(now - st.s)}</span></b><span>${now >= st.e ? 'Objectif atteint 🎉' : `objectif ${st.goal} h · fin ${dayLab(st.e)} ${hhmm(st.e)}`}</span>`;
  else if (st.k === 'eat') txt = `<b>Fenêtre repas · encore <span data-fs-left>${hm(st.e - now)}</span></b><span>jeûne à partir de ${hhmm(st.e)}</span>`;
  else txt = `<b>Jeûne</b><span>${st.next ? `prochain ${dayLab(st.next.s)} à ${hhmm(st.next.s)}` : 'programme en pause'}</span>`;
  J.after(startTick);
  const pct = st.k === 'fast' || st.k === 'eat' ? (now - st.s) / (st.e - st.s) : 0;
  return `<button class="card fs-mini" data-act="nav" data-to="jeune" data-fs="${key}">${ringSvg(pct, st.k === 'eat' ? 'eat' : '')}<span class="t">${txt}</span>${ic('right')}</button>`;
}
J.on('homeFast', () => mini('home'));
J.on('nutExtra', () => mini('nut'));
J.on('start', () => { if (D().fast) { F(); reconcile(); } });
J.VIEWS.jeune = vFast;
J.fast = { status, reconcile, adult, F };
})();
