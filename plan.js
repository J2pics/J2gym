/* J2shape — planning des séances.
   db.plan = { week: [[…lundi], …, […dimanche]], one: [{ oid, d:'AAAA-MM-JJ', k, id?, a? }], skip: ['AAAA-MM-JJ|clé'], time:'HH:MM', since:'AAAA-MM-JJ' }
   (since = création de la semaine type : avant, pas de séance « manquée »)
   Élément : { k:'r', id: routine } · { k:'f' } (séance libre) · { k:'a', a: activité de moves.js }.
   Fait = séance de cette routine ce jour-là (n'importe quelle séance pour « libre »), ou activité du même sport notée ce jour-là.
   Rappels : fichier agenda .ics (événements hebdomadaires + alerte 15 min avant) servi par le serveur du classement. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const API = 'https://script.google.com/macros/s/AKfycbzlqe6PvV_S7qZ7ShsmJHg6F1LuquJRogk_A59YV0i1w5MQN6UBgX8NSABaDLzrF8igEA/exec';
const WD = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], WS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const ICS_D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const P = () => D().plan;
const dkey = t => J.nutr.dkey(t), fromKey = k => J.nutr.fromKey(k);
const wdOf = t => (new Date(t).getDay() + 6) % 7;
const keyI = it => it.k + ':' + (it.id || it.a || '');
const today = () => dkey(Date.now());
const addDays = (k, n) => dkey(fromKey(k) + n * 864e5 + 3 * 3600e3);

function lab(it) {
  if (!it) return null;
  if (it.k === 'r') { const r = D().routines.find(x => x.id === it.id); return r ? { e: '🏋️', n: r.name } : null; }
  if (it.k === 'f') return { e: '🏋️', n: 'Séance libre' };
  const A = J.moves && J.moves.A_BY[it.a]; return A ? { e: A[2], n: A[1] } : null;
}
function dayItems(k) {
  const w = wdOf(fromKey(k)), out = [];
  if (!P().since || k >= P().since) for (const it of P().week[w]) if (lab(it) && !P().skip.includes(k + '|' + keyI(it))) out.push({ ...it, src: 'w' });   /* la semaine type compte à partir de sa création */
  for (const o of P().one) if (o.d === k && lab(o)) out.push({ ...o, src: 'o' });
  return out;
}
function doneInfo(k) { return { S: D().sessions.filter(s => dkey(s.start) === k), A: ((D().moves[k] || {}).acts) || [] }; }
function isDone(it, info) {
  if (it.k === 'r') return info.S.some(s => s.routine === it.id);
  if (it.k === 'f') return info.S.length > 0;
  return info.A.some(a => a.k === it.a);
}
const hasPlan = () => P().week.some(x => x.length) || P().one.some(o => o.d >= today());
/* jours de la semaine (à partir du lundi ws) qui ont quelque chose de prévu */
function weekMarks(ws) { return [0, 1, 2, 3, 4, 5, 6].map(i => dayItems(dkey(ws + i * 864e5 + 3 * 3600e3)).length > 0); }

/* ---------- vue Planning ---------- */
function chip(it, k, st) {
  const L = lab(it);
  return `<button class="pl-i ${st}" data-act="plItem" data-d="${k}" data-key="${esc(keyI(it))}" data-src="${it.src}"><span>${L.e}</span>${esc(L.n)}${st === 'done' ? ' ✓' : ''}</button>`;
}
function agenda(from, n) {
  const tk = today();
  return Array.from({ length: n }, (_, i) => {
    const k = addDays(from, i), its = dayItems(k), info = doneInfo(k), past = k < tk, isT = k === tk;
    const used = new Set();
    const chips = its.map(it => { const d = isDone(it, info); if (d && it.k === 'r') info.S.forEach(s => { if (s.routine === it.id) used.add(s.id); });
      if (d && it.k === 'f' && info.S[0]) used.add(info.S[0].id);
      return chip(it, k, d ? 'done' : past ? 'miss' : isT ? 'now' : ''); }).join('');
    const extra = info.S.filter(s => !used.has(s.id)).map(s => `<button class="pl-x" data-act="nav" data-to="s/${s.id}">✓ ${esc(s.name)}</button>`).join('')
      + info.A.filter(a => !its.some(it => it.k === 'a' && it.a === a.k)).map(a => { const A = J.moves.A_BY[a.k]; return A ? `<span class="pl-x">✓ ${A[2]} ${esc(A[1])}</span>` : ''; }).join('');
    const d = new Date(fromKey(k));
    return `<div class="pl-a ${isT ? 'today' : ''} ${past ? 'past' : ''}"><div class="dt"><b>${WS[wdOf(d)]}</b><span>${d.getDate()}</span></div>
      <div class="its">${chips}${extra}${!chips && !extra ? `<span class="pl-r">${past ? '—' : 'Repos'}</span>` : ''}</div>
      ${past ? '' : `<button class="icb pl-add" data-act="plAdd" data-d="${k}" aria-label="Ajouter le ${esc(DF.day.format(d))}">${ic('plus')}</button>`}</div>`;
  }).join('');
}
function weekStartKey(k) { return addDays(k, -wdOf(fromKey(k))); }
function vPlan() {
  const tk = today(), ws = weekStartKey(tk), P0 = P();
  const nWeek = P0.week.reduce((n, x) => n + x.length, 0);
  let h = J.head('Planning', '', { back: true });
  h += `<div class="sec"><span class="lb ink">Semaine type</span><span class="dim" style="font-size:12.5px">${nWeek ? plural(nWeek, 'séance') + ' / sem' : 'se répète chaque semaine'}</span></div>
  <div class="card pl-wk">${WD.map((l, w) => `<div class="pl-w"><b>${WS[w]}</b><div class="its">${P0.week[w].filter(lab).map(it => { const L = lab(it); return `<button class="pl-i" data-act="plWk" data-w="${w}" data-key="${esc(keyI(it))}"><span>${L.e}</span>${esc(L.n)}</button>`; }).join('') || '<span class="pl-r">Repos</span>'}</div>
    <button class="icb pl-add" data-act="plAdd" data-w="${w}" aria-label="Ajouter le ${l.toLowerCase()}">${ic('plus')}</button></div>`).join('')}</div>`;
  h += J.hook('planShare', nWeek > 0);
  h += `<div class="sec"><span class="lb ink">Cette semaine</span></div><div class="card pl-ag">${agenda(ws, 7)}</div>`;
  h += `<div class="sec"><span class="lb ink">Semaine prochaine</span></div><div class="card pl-ag">${agenda(addDays(ws, 7), 7)}</div>`;
  h += `<div class="sec"><span class="lb ink">Rappels</span></div>
  <div class="card pl-rem"><label class="pl-tm"><span><b>Heure de tes séances</b><small>Rappel 15 min avant</small></span><input class="inp" type="time" value="${P0.time}" data-in="plTime" aria-label="Heure des séances"></label>
    ${nWeek ? `<a class="btn wide" id="plics" href="${icsUrl()}" target="_blank" rel="noopener">Ajouter à mon agenda</a>
    <p class="src">Ouvre un fichier agenda : sur iPhone « Ajouter tout », sur Android ouvre-le avec Agenda. Chaque jour de ta semaine type devient un rendez-vous qui se répète, avec une alerte. Si tu changes ton planning, supprime les anciens rendez-vous « J2shape » de ton agenda puis rajoute-les.</p>`
    : '<p class="src">Remplis ta semaine type pour recevoir des rappels dans l’agenda de ton téléphone.</p>'}</div>`;
  return h;
}

/* ---------- feuilles ---------- */
let pick = null;
function addSheet() {
  const where = pick.w != null ? `Chaque ${WD[pick.w].toLowerCase()}` : DF.day.format(fromKey(pick.d));
  const R = D().routines;
  J.openSheet(`<div class="sh"><b class="h2">Prévoir</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(where)}</p>
    <p class="lb grp">Muscu</p>
    <div class="pl-pk">${R.map(r => `<button data-act="plPick" data-k="r" data-id="${r.id}"><span>🏋️</span>${esc(r.name)}</button>`).join('')}<button data-act="plPick" data-k="f"><span>➕</span>Séance libre</button></div>
    ${J.moves ? `<p class="lb grp">Sport</p><div class="acg">${J.moves.ACTS.filter(a => a[0] !== 'muscu').map(([k, n, e]) => `<button data-act="plPick" data-k="a" data-a="${k}"><span>${e}</span>${esc(n)}</button>`).join('')}</div>` : ''}`, 'top');
}
function itemFromEl(el) { const [k, x] = el.dataset.key.split(':'); return k === 'r' ? { k, id: x } : k === 'a' ? { k, a: x } : { k: 'f' }; }
function itemSheet(k, it, src, oid) {
  const L = lab(it), info = doneInfo(k), done = isDone(it, info), tk = today(), isT = k === tk, past = k < tk;
  const sess = it.k === 'r' ? info.S.find(s => s.routine === it.id) : it.k === 'f' ? info.S[0] : null;
  J.openSheet(`<div class="sh"><b class="h2">${L.e} ${esc(L.n)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(DF.day.format(fromKey(k)))}${src === 'w' ? ' · semaine type' : ''}${done ? ' · fait ✓' : past ? ' · pas fait' : ''}</p>
    <div class="stack">
      ${sess ? `<button class="btn wide lt" data-act="nav" data-to="s/${sess.id}">Voir la séance</button>` : ''}
      ${!done && isT && it.k !== 'a' ? `<button class="btn wide" data-act="plStart" data-id="${it.id || ''}">Démarrer maintenant</button>` : ''}
      ${!done && (isT || past) && it.k === 'a' ? `<button class="btn wide" data-act="plAct" data-a="${it.a}" data-d="${k}">Noter l’activité</button>` : ''}
      ${!done && !past ? `<div class="pl-mv"><input class="inp" type="date" id="plmv" min="${tk}" value="${addDays(k, 1)}" aria-label="Nouvelle date"><button class="ghost" data-act="plMove">Décaler</button></div>` : ''}
      ${!done ? `<button class="ghost wide red" data-act="plSkip">${src === 'o' ? 'Retirer du planning' : 'Annuler ce jour-là'}</button>` : ''}
    </div>`);
  pick = { d: k, it, src, oid };
}
function icsUrl() {
  const P0 = P(), ev = [], now = new Date();
  for (let w = 0; w < 7; w++) {
    const L = P0.week[w].map(lab).filter(Boolean); if (!L.length) continue;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((w - wdOf(now) + 7) % 7));
    ev.push([`${d.getFullYear()}${J.pad2(d.getMonth() + 1)}${J.pad2(d.getDate())}`, ICS_D[w], L.map(x => x.n).join(' + ').slice(0, 60)]);
  }
  const o = { e: ev, t: P0.time.replace(':', ''), m: 75, a: 15 };
  return API + '?a=ics&p=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(o)))));
}

/* ---------- actions ---------- */
const same = (a, b) => keyI(a) === keyI(b);
Object.assign(J.A, {
  plAdd: el => { pick = el.dataset.w != null ? { w: +el.dataset.w } : { d: el.dataset.d }; addSheet(); },
  plPick: el => {
    const it = el.dataset.k === 'r' ? { k: 'r', id: el.dataset.id } : el.dataset.k === 'a' ? { k: 'a', a: el.dataset.a } : { k: 'f' };
    if (pick.w != null) { const L = P().week[pick.w]; if (!L.some(x => same(x, it))) L.push(it); if (!P().since) P().since = today(); }
    else {
      const sk = pick.d + '|' + keyI(it), si = P().skip.indexOf(sk);
      if (si >= 0) P().skip.splice(si, 1);   /* séance type annulée puis remise */
      else if (!dayItems(pick.d).some(x => same(x, it))) P().one.push({ ...it, oid: J.uid(), d: pick.d });
    }
    pick = null; J.save(true); J.closeSheet(); J.render();
  },
  plWk: el => {
    const w = +el.dataset.w, it = itemFromEl(el), L = lab(it);
    J.ask(`Retirer « ${L.n} » du ${WD[w].toLowerCase()} ?`, 'Ta semaine type sera modifiée pour les semaines suivantes.', 'Retirer', true).then(ok => {
      if (!ok) return; P().week[w] = P().week[w].filter(x => !same(x, it)); J.save(true); J.render();
    });
  },
  plItem: el => {
    const k = el.dataset.d, it = itemFromEl(el), src = el.dataset.src;
    const o = src === 'o' ? P().one.find(x => x.d === k && same(x, it)) : null;
    itemSheet(k, it, src, o ? o.oid : '');
  },
  plStart: el => { const id = el.dataset.id; J.closeSheet(); J.A.start({ dataset: id ? { id } : {} }); },
  plAct: el => {
    const a = el.dataset.a, k = el.dataset.d; J.closeSheet(); J.go('dep/' + k);
    setTimeout(() => { if (J.A.actAdd) { J.A.actAdd({ dataset: { d: k } }); J.A.avK({ dataset: { k: a } }); } }, 80);
  },
  plMove: () => {
    const i = $('#plmv'), to = i && i.value, { d, it, src, oid } = pick || {};
    if (!to || !/^\d{4}-\d\d-\d\d$/.test(to) || to < today()) { J.toast('Choisis une date à venir'); return; }
    if (to === d) { J.closeSheet(); return; }
    if (src === 'o') { const o = P().one.find(x => x.oid === oid); if (o) o.d = to; }
    else { P().skip.push(d + '|' + keyI(it)); P().one.push({ ...{ k: it.k, id: it.id, a: it.a }, oid: J.uid(), d: to }); }
    pick = null; J.save(true); J.closeSheet(); J.render(); J.toast('Décalé au ' + DF.day.format(fromKey(to)));
  },
  plSkip: () => {
    const { d, it, src, oid } = pick || {}; if (!d) return;
    if (src === 'o') P().one = P().one.filter(x => x.oid !== oid); else P().skip.push(d + '|' + keyI(it));
    pick = null; J.save(true); J.closeSheet(); J.render();
  }
});
J.on('input', (k, t) => {
  if (k !== 'plTime' || !/^\d\d:\d\d$/.test(t.value)) return;
  P().time = t.value; J.save(true);
  const a = $('#plics'); if (a) a.href = icsUrl();
});
/* ménage : ajouts ponctuels et annulations de plus de 30 jours */
J.on('start', () => {
  const lim = addDays(today(), -30), P0 = P();
  P0.one = P0.one.filter(o => o.d >= lim); P0.skip = P0.skip.filter(s => s.slice(0, 10) >= lim);
});

/* ---------- accueil ---------- */
J.on('homePlan', () => {
  const k = today(), its = dayItems(k), info = doneInfo(k);
  const left = its.filter(it => !isDone(it, info));
  if (!its.length) return '';
  if (!left.length) return `<button class="card pl-home done" data-act="nav" data-to="plan"><span class="lb">Aujourd’hui</span><b>Programme du jour fait ✓</b><span class="dim">${its.map(it => lab(it).n).join(' · ')}</span></button>`;
  const r = left.find(it => it.k !== 'a');
  return `<div class="card pl-home"><button class="pl-hd" data-act="nav" data-to="plan"><span class="lb">Prévu aujourd’hui</span><span class="its">${left.map(it => { const L = lab(it); return `<span>${L.e} ${esc(L.n)}</span>`; }).join('')}</span>${ic('right')}</button>
    ${r && !D().active ? `<button class="btn wide" data-act="plStart" data-id="${r.id || ''}">Démarrer « ${esc(lab(r).n)} »</button>` : ''}</div>`;
});
J.on('homeWeek', ws => {
  const n = weekMarks(ws).filter(Boolean).length;
  return `<button class="pl-link" data-act="nav" data-to="plan">${ic('cal')}<span>${hasPlan() ? `${plural(n, 'jour')} prévu${n > 1 ? 's' : ''} cette semaine` : 'Planifie ta semaine'}</span>${ic('right')}</button>`;
});

J.VIEWS.plan = vPlan;
J.plan = { weekMarks, dayItems, isDone, doneInfo, lab, icsUrl };
})();
