/* J2shape — Défis (v43). Demande du user : « ajoute une case défi avec plusieurs cases objectif à remplir etc., et mets celui des
   1 pompe par jour puis 2 puis 3… jusqu'à la fin de l'année 365 pompes : on est le 2 janvier, tu mets 2 pompes à faire. Un calculateur
   de pompes : une interface où c'est écrit 0/2, on pose le tel devant nous et on appuie avec le nez, ça se remplit petit à petit ».
   - db.defis = { list: [défi] } (normalize dans app.js ; la première fois, les pompes de l'année sont mises à tout le monde).
     défi = { id, k (modèle PRE ou 'perso'), x (exercice EXS), nm (nom choisi, sinon nom automatique), u ('r' répétitions | 's' secondes),
     m ('an' = le numéro du jour dans l'année : 1 le 1er janvier … 365 le 31 décembre | 'prog' = a + b × jours depuis s | 'fixe' = a par jour),
     a, b, s (premier jour 'YYYY-MM-DD'), e (dernier jour ou ''), log: { jour: fait } }. Noter un jour avant s recule s.
   - Accueil : « Défis du jour » (hook homeDefi), une case par défi : anneau qui se remplit + 0/2 ; la toucher ouvre le compteur.
   - Muscu : ligne « Défis » (hook muscuOrg) → #/defis (liste, ajouter), #/defis/<id> (aujourd'hui, série, l'année en cases,
     calendrier du mois : toucher un jour pour le noter à la main).
   - #/compte/<id> : compteur plein écran. Répétitions : chaque appui (le nez, téléphone posé par terre sous le visage) = +1 ; un seul
     compte par appui (2e point de contact et rebond < 350 ms ignorés) ; bip, vibration, autre bip toutes les 10, fanfare à
     l'objectif, on peut continuer (bonus), −1 pour corriger. Secondes (gainage) : un appui = 5 s pour se mettre en place, puis le
     chrono monte et s'arrête tout seul à l'objectif ; un appui l'arrête avant. Écran gardé allumé. Pas de rechargement auto ici. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const L = () => D().defis.list;
const byId = id => L().find(c => c.id === id);
const PLAY = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>';

/* ---------- dates (jours locaux 'YYYY-MM-DD') ---------- */
const p2 = n => String(n).padStart(2, '0');
const keyOf = dt => `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-${p2(dt.getDate())}`;
const today = () => keyOf(new Date());
const ymd = k => k.split('-').map(Number);
const dateOf = k => { const [y, m, d] = ymd(k); return new Date(y, m - 1, d, 12); };
const addD = (k, n) => { const [y, m, d] = ymd(k); return keyOf(new Date(y, m - 1, d + n, 12)); };
const diffD = (a, b) => { const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5); };
const doy = k => diffD(k.slice(0, 4) + '-01-01', k) + 1;
const yLen = y => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
const F_M = new Intl.DateTimeFormat('fr-FR', { month: 'long' }), F_WD = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const MON3 = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const WD1 = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dTxt = k => { const d = dateOf(k); return `${d.getDate() === 1 ? '1er' : d.getDate()}\u00a0${F_M.format(d)}`; };
const dLong = k => `${F_WD.format(dateOf(k))} ${dTxt(k)}`;

/* ---------- exercices et modèles ---------- */
const EXS = {   /* [nom, un, plusieurs, unité] */
  pompes: ['Pompes', 'pompe', 'pompes', 'r'], squats: ['Squats', 'squat', 'squats', 'r'], abdos: ['Abdos', 'abdo', 'abdos', 'r'],
  tractions: ['Tractions', 'traction', 'tractions', 'r'], dips: ['Dips', 'dip', 'dips', 'r'], burpees: ['Burpees', 'burpee', 'burpees', 'r'],
  fentes: ['Fentes', 'fente', 'fentes', 'r'], corde: ['Corde à sauter', 'saut', 'sauts', 'r'], gainage: ['Gainage', 'seconde', 'secondes', 's'],
  autre: ['Autre', 'répétition', 'répétitions', 'r']
};
const PRE = {
  pompes: { x: 'pompes', m: 'an', e: '💪', d: '1 le 1er janvier, 2 le 2… jusqu’à 365 le 31 décembre' },
  squats: { x: 'squats', m: 'an', e: '🦵', d: '1 le 1er janvier, 2 le 2… jusqu’à 365 le 31 décembre' },
  abdos: { x: 'abdos', m: 'an', e: '🔥', d: '1 le 1er janvier, 2 le 2… jusqu’à 365 le 31 décembre' },
  gainage: { x: 'gainage', m: 'an', e: '⏱️', d: '1 seconde le 1er janvier… jusqu’à 6 min 05 le 31 décembre' },
  plus1: { x: 'pompes', m: 'prog', a: 1, b: 1, len: 365, e: '📈', d: 'Tu commences en cours d’année ? 1 pompe aujourd’hui, 1 de plus chaque jour pendant 1 an' }
};
const ex = c => EXS[c.x] || EXS.autre;
const word = (c, n) => (c.u === 's' ? (n > 1 ? 'secondes' : 'seconde') : n > 1 ? ex(c)[2] : ex(c)[1]);
const sTxt = s => (s < 60 ? `${s}\u00a0s` : `${Math.floor(s / 60)}\u00a0min${s % 60 ? '\u00a0' + p2(s % 60) : ''}`);
const amt = (c, n) => (c.u === 's' ? sTxt(n) : `${fk(n)}\u00a0${word(c, n)}`);
const short = c => c.nm || (c.m === 'an' ? ex(c)[0] : c.m === 'prog' ? `${ex(c)[0]} +${c.b > 1 ? c.b : 1}/jour` : `${ex(c)[0]} ${c.u === 's' ? sTxt(c.a) : fk(c.a)}/jour`);
function name(c) {
  if (c.nm) return c.nm;
  const x = ex(c)[0];
  if (c.m === 'an') return `${x} de l’année`;
  if (c.m === 'fixe') return `${x} : ${c.u === 's' ? sTxt(c.a) : fk(c.a)} par jour`;
  return `${x} : ${c.b > 1 ? c.b : 1} de plus par jour`;
}
const fromPre = k => { const p = PRE[k]; return { id: uid(), k, x: p.x, nm: '', u: EXS[p.x][3], m: p.m, a: p.a || 1, b: p.b ?? 1, s: today(), e: p.len ? addD(today(), p.len - 1) : '', log: {} }; };
const pompe = c => c.u === 'r' && c.x === 'pompes';

/* ---------- objectif du jour, réussite, séries ---------- */
function target(c, k) {
  if (c.e && k > c.e) return 0;
  if (c.m === 'an') return doy(k);
  if (k < c.s) return 0;
  return Math.min(99999, c.m === 'fixe' ? c.a : c.a + c.b * diffD(c.s, k));
}
const got = (c, k) => c.log[k] || 0;
const won = (c, k) => { const t = target(c, k); return t > 0 && got(c, k) >= t; };
const ended = (c, k = today()) => !!(c.e && k > c.e);
/* jours réussis d'affilée jusqu'à aujourd'hui (ou hier, tant qu'aujourd'hui n'est pas encore fait) */
function streak(c, k = today()) {
  let d = won(c, k) ? k : addD(k, -1), n = 0;
  while (n < 4000 && won(c, d)) { n++; d = addD(d, -1); }
  return n;
}
/* l'année y : fait, objectif jusqu'ici (aujourd'hui compté une fois réussi), jours réussis / comptés, meilleure série, objectif de l'année */
function yearStats(c, y, k = today()) {
  const y0 = `${y}-01-01`, y1 = `${y}-12-31`, to = k < y1 ? k : y1;
  let sum = 0, goal = 0, days = 0, ok = 0, best = 0, run = 0, all = 0;
  for (const [d, v] of Object.entries(c.log)) if (d >= y0 && d <= y1) sum += v;
  for (let d = c.s > y0 ? c.s : y0; d <= to; d = addD(d, 1)) {
    const t = target(c, d); if (!t) { run = 0; continue; }
    if (got(c, d) >= t) { ok++; days++; goal += t; best = Math.max(best, ++run); }
    else if (d < k) { days++; goal += t; run = 0; }
  }
  if (c.m === 'an') all = yLen(y) * (yLen(y) + 1) / 2;
  else if (c.e) for (let d = c.s > y0 ? c.s : y0, e = c.e < y1 ? c.e : y1; d <= e; d = addD(d, 1)) all += target(c, d);
  return { sum, goal, days, ok, best, all };
}
/* état d'une case : fu futur · td aujourd'hui · ok réussi · pa commencé · ms raté · pre avant le début · no pas d'objectif */
function cst(c, d, k) {
  if (d > k) return 'fu';
  const t = target(c, d), g = got(c, d);
  const s = !t ? 'no' : g >= t ? 'ok' : g > 0 ? 'pa' : d < c.s ? 'pre' : d < k ? 'ms' : '';
  return (d === k ? 'td ' + s : s).trim();
}
const fill = (c, d) => { const t = target(c, d); return t ? Math.min(1, got(c, d) / t).toFixed(2) : '0'; };
const anTxt = (c, y) => (c.u === 's' ? `1 seconde le 1er janvier, 2 le 2… jusqu’à ${sTxt(yLen(y))} le 31 décembre` : `1 ${word(c, 1)} le 1er janvier, 2 le 2… jusqu’à ${yLen(y)} le 31 décembre`);
const dayLine = (c, k) => (c.m === 'an' ? `Jour ${doy(k)} · ${dTxt(k)}` : `Jour ${diffD(c.s, k) + 1}${c.e ? ` sur ${diffD(c.s, c.e) + 1}` : ''} · ${dTxt(k)}`);

/* ---------- morceaux d'interface ---------- */
const RR = 52, RC = 2 * Math.PI * RR;
const ringSvg = (p, cls = '') => { const q = Math.max(0, Math.min(1, p || 0)); return `<svg class="df-rg${cls ? ' ' + cls : ''}" viewBox="0 0 120 120" aria-hidden="true"><circle class="t" cx="60" cy="60" r="${RR}"/><circle class="p" cx="60" cy="60" r="${RR}" stroke-dasharray="${RC.toFixed(1)}" stroke-dashoffset="${(RC * (1 - q)).toFixed(1)}"${q ? '' : ' style="opacity:0"'}/></svg>`; };
const nc = s => (s.length > 7 ? ' s3' : s.length > 5 ? ' s2' : '');
const miniRing = (c, k) => { const t = target(c, k), g = got(c, k), s = `${fk(g)}/${fk(t)}`; return `<span class="df-mr">${ringSvg(t ? g / t : 0)}<b class="${nc(s).trim()}">${fk(g)}<small>/${fk(t)}</small></b></span>`; };
function todayTxt(c, k) {
  const t = target(c, k), g = got(c, k);
  if (ended(c, k)) return 'Défi terminé';
  if (!t) return 'Pas d’objectif aujourd’hui';
  return g >= t ? `Réussi aujourd’hui${g > t ? ` · ${amt(c, g)}` : ''} ✓` : g ? `Encore ${amt(c, t - g)} aujourd’hui` : `${cap(amt(c, t))} aujourd’hui`;
}

/* accueil : une case par défi, on touche = compteur */
function cell(c, k) {
  const t = target(c, k), g = got(c, k), w = g >= t, sk = streak(c, k);
  return `<button class="df-cell${w ? ' ok' : ''}" data-act="dfGo" data-id="${c.id}" aria-label="${esc(name(c))} : ${g} sur ${t}${w ? ', réussi' : ''}. Toucher pour compter">
    ${miniRing(c, k)}<span class="df-cn"><b>${esc(short(c))}</b><small>${w ? 'Réussi ✓' : g ? `Encore ${c.u === 's' ? sTxt(t - g) : fk(t - g)}` : t < 1000 && c.u === 'r' && ex(c)[2].length <= 8 ? `${amt(c, t)} à faire` : 'À faire aujourd’hui'}${sk > 1 ? ` · 🔥\u00a0${sk}\u00a0j` : ''}</small></span>
    ${w ? '' : `<span class="df-gi" aria-hidden="true">${PLAY}</span>`}</button>`;
}
J.on('homeDefi', () => {
  const k = today(), A = L().filter(c => target(c, k) > 0);
  if (!A.length) return '';
  return `<div class="df-home"><div class="df-hs"><span class="lb ink">Défis du jour</span><button class="lk" data-act="nav" data-to="defis">Tous les défis</button></div>
    <div class="df-cells${A.length > 1 ? ' n2' : ''}">${A.map(c => cell(c, k)).join('')}</div></div>`;
});
J.on('muscuOrg', () => {
  const k = today(), A = L().filter(c => target(c, k) > 0);
  const sub = A.length ? A.slice(0, 2).map(c => `${short(c)} ${fk(got(c, k))}/${fk(target(c, k))}`).join(' · ') + ' aujourd’hui' : 'Pompes, squats, gainage : un objectif chaque jour';
  return `<button class="opt two" data-act="nav" data-to="defis">${ic('trophy')}<span style="flex:1">Défis<small>${esc(sub)}</small></span>${ic('right')}</button>`;
});

/* ---------- #/defis ---------- */
function card(c, k) {
  const t = target(c, k), g = got(c, k), sk = streak(c, k), fin = ended(c, k);
  const days = Array.from({ length: 7 }, (_, i) => addD(k, i - 6));
  const sub = fin ? `Terminé le ${dTxt(c.e)}` : t ? dayLine(c, k) : `Commence le ${dTxt(c.s)}`;
  return `<div class="card df-card${t && g >= t ? ' ok' : ''}">
    <button class="df-ch" data-act="nav" data-to="defis/${c.id}">${miniRing(c, k)}
      <span class="df-ct"><b>${esc(name(c))}</b><small>${esc(sub)}</small><small class="df-tt">${esc(todayTxt(c, k))}</small></span></button>
    ${t && !fin ? `<button class="df-pl" data-act="dfGo" data-id="${c.id}" aria-label="Compter : ${esc(name(c))}">${PLAY}</button>` : ''}
    <div class="df-7" aria-label="7 derniers jours">${days.map(d => `<span class="${cst(c, d, k)}" style="--p:${fill(c, d)}"><i></i>${WD1[(dateOf(d).getDay() + 6) % 7]}</span>`).join('')}</div>
    <p class="df-sk">${sk ? `🔥 ${plural(sk, 'jour')} d’affilée` : 'Pas encore de série : remplis ta case du jour'}</p>
  </div>`;
}
function vDefis() {
  const k = today(), A = L();
  let h = J.head('Défis', `<button class="icb f" data-act="dfAdd" aria-label="Ajouter un défi">${ic('plus')}</button>`, { back: true, sub: 'Un objectif chaque jour : remplis ta case' });
  h += J.hook('tip', 'defis');
  h += A.length ? A.map(c => card(c, k)).join('') : '<div class="card empty"><b>Aucun défi</b>Ajoute les pompes de l’année, des squats, du gainage, ou crée le tien.</div>';
  return h + `<button class="df-new" data-act="dfAdd">${ic('plus')}Ajouter un défi</button>`;
}

/* ---------- #/defis/<id> ---------- */
let CM = null;   /* mois affiché : { id, y, m } */
function monthGrid(c, y, m, k) {
  const n = new Date(y, m + 1, 0).getDate(), off = (new Date(y, m, 1).getDay() + 6) % 7;
  let h = `<div class="df-wk" aria-hidden="true">${WD1.map(x => `<span>${x}</span>`).join('')}</div><div class="df-mo">`;
  for (let i = 0; i < off; i++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const key = `${y}-${p2(m + 1)}-${p2(d)}`, s = cst(c, key, k), t = target(c, key), g = got(c, key);
    const off2 = s.includes('fu') || s.includes('no');
    h += `<button class="df-d ${s}" style="--p:${fill(c, key)}" data-act="dfDay" data-id="${c.id}" data-k="${key}"${off2 ? ' disabled' : ''} aria-label="${esc(dTxt(key))} : ${t ? `${g} sur ${t}` : 'pas d’objectif'}"><b>${d}</b></button>`;
  }
  return h + '</div>';
}
function yearGrid(c, y, k) {
  let h = '<div class="df-yr">';
  for (let m = 0; m < 12; m++) {
    const n = new Date(y, m + 1, 0).getDate();
    let r = '';
    for (let d = 1; d <= 31; d++) { if (d > n) { r += '<i class="x"></i>'; continue; } const key = `${y}-${p2(m + 1)}-${p2(d)}`; r += `<i class="${cst(c, key, k)}" style="--p:${fill(c, key)}"></i>`; }
    h += `<button class="df-yrow${CM && CM.y === y && CM.m === m ? ' on' : ''}" data-act="dfMon" data-m="${m}" aria-label="Voir ${F_M.format(new Date(y, m, 1))}"><span>${MON3[m]}</span>${r}</button>`;
  }
  return h + '</div>';
}
function vDefi(id) {
  const c = byId(id);
  if (!c) { history.replaceState(null, '', '#/defis'); return vDefis(); }
  const k = today(), [ty, tm] = ymd(k), t = target(c, k), g = got(c, k), fin = ended(c, k);
  if (!CM || CM.id !== id) CM = { id, y: ty, m: tm - 1 };
  const y0 = Math.min(ymd(c.s)[0], ty);
  const st = yearStats(c, CM.y, k), sk = streak(c, k), w = t > 0 && g >= t;
  const big = `${fk(g)}/${fk(t)}`, unit = c.u === 's' ? 'secondes' : word(c, 2);
  const sumTxt = c.u === 's' ? sTxt(st.sum) : fk(st.sum);
  let h = J.head(esc(name(c)), '', { back: true, small: esc(short(c)), sub: esc(c.m === 'an' ? anTxt(c, ty) : fin ? `Terminé le ${dTxt(c.e)}` : `Depuis le ${dTxt(c.s)}${c.e ? ` jusqu’au ${dTxt(c.e)}` : ''}`) });
  h += `<div class="card df-today${w ? ' ok' : ''}">
    <div class="df-bigr">${ringSvg(t ? g / t : 0)}<div class="df-rc"><b class="${nc(big).trim()}">${fk(g)}<small>/${fk(t)}</small></b><span>${esc(unit)}</span></div></div>
    <p class="df-tl">${t ? esc(dayLine(c, k)) : ''}</p><p class="df-tl2">${esc(todayTxt(c, k))}</p>
    ${t && !fin ? `<button class="btn wide" data-act="dfGo" data-id="${c.id}">${c.u === 's' ? 'Lancer le chrono' : pompe(c) ? 'Compter mes pompes' : 'Compter'}</button>
    <button class="ghost wide" data-act="dfDay" data-id="${c.id}" data-k="${k}">${ic('edit')}Noter à la main</button>` : ''}</div>`;
  h += `<div class="card df-st"><div class="kpis k0"><div><b>${sk}</b><span>Série</span></div><div><b>${sumTxt}</b><span>${c.u === 's' ? 'Gainage' : esc(cap(word(c, 2)))} ${CM.y}</span></div><div><b>${st.ok}${st.days ? `<small>/${st.days}</small>` : ''}</b><span>Jours réussis</span></div></div>
    ${st.all ? `<div class="df-yp"><i style="width:${Math.min(100, st.sum / st.all * 100).toFixed(1)}%"></i></div><p class="df-ypt">${c.u === 's' ? sTxt(st.sum) : fk(st.sum)} sur ${c.u === 's' ? sTxt(st.all) : fk(st.all)} ${c.m === 'an' ? `en ${CM.y}` : 'pour tout le défi'}${st.best > 1 ? ` · meilleure série : ${st.best}\u00a0jours` : ''}</p>` : ''}</div>`;
  h += `<div class="sec"><span class="lb ink">${CM.y === ty ? 'Ton année' : `Année ${CM.y}`}</span>${y0 < ty ? `<span class="df-ys">${Array.from({ length: ty - y0 + 1 }, (_, i) => y0 + i).map(y => `<button class="chip${y === CM.y ? ' on' : ''}" data-act="dfYear" data-y="${y}">${y}</button>`).join('')}</span>` : ''}</div>
    <div class="card df-yc">${yearGrid(c, CM.y, k)}<p class="df-lg"><i class="ok"></i>Réussi<i class="pa"></i>Commencé<i class="ms"></i>Raté</p></div>`;
  const canPrev = CM.y > y0 || CM.m > 0, canNext = CM.y < ty || CM.m < 11;
  h += `<div class="sec df-ms"><span class="lb ink">${esc(cap(F_M.format(new Date(CM.y, CM.m, 1))))} ${CM.y}</span><span class="df-mn"><button class="icb" data-act="dfMonth" data-d="-1" aria-label="Mois précédent"${canPrev ? '' : ' disabled'}>${ic('left')}</button><button class="icb" data-act="dfMonth" data-d="1" aria-label="Mois suivant"${canNext ? '' : ' disabled'}>${ic('right')}</button></span></div>
    <div class="card df-cal">${monthGrid(c, CM.y, CM.m, k)}<p class="df-hint">Touche un jour pour noter ce que tu as fait.</p></div>`;
  const R = [c.m === 'an' ? `L’objectif du jour = le numéro du jour dans l’année : 1 le 1er janvier, 2 le 2… ${yLen(ty)} le 31 décembre.` : c.m === 'prog' ? `${cap(amt(c, c.a))} le premier jour, puis ${c.b > 1 ? c.b : 1} de plus chaque jour.` : `${cap(amt(c, c.a))} chaque jour.`,
    'En une ou plusieurs fois dans la journée : tout s’additionne.',
    pompe(c) ? 'Le compteur : pose ton téléphone par terre sous ton visage. En bas de chaque pompe, touche l’écran avec le nez.' : c.u === 's' ? 'Le chrono : touche l’écran, tu as 5 secondes pour te mettre en place, et il s’arrête tout seul à l’objectif.' : 'Le compteur : touche l’écran à chaque répétition, ou note ton total à la main.',
    pompe(c) ? 'Trop dur ? Sur les genoux ou les mains sur un banc, ça compte aussi. Et rien ne t’empêche de les faire en 5 ou 10 fois.' : 'Trop dur ? Fais-le en plusieurs fois, ou une version plus facile : ça compte aussi.',
    'Une vraie douleur (poignet, coude, épaule, dos), pas juste la fatigue : arrête pour aujourd’hui.'];
  h += `<details class="card df-how"><summary><b>Comment ça marche</b>${ic('down')}</summary><ul>${R.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
    <div class="btns2 df-end"><button class="ghost" data-act="dfRen" data-id="${c.id}">${ic('edit')}Renommer</button><button class="ghost df-stop" data-act="dfDel" data-id="${c.id}">${ic('trash')}Arrêter</button></div>`;
  return h;
}

/* ---------- #/compte/<id> : le compteur ---------- */
let Z = null, zT = 0, wl = null;
const GAP = 350, PREP = 5000;
async function wakeOn(on) {
  try {
    if (on && !wl && 'wakeLock' in navigator && document.visibilityState === 'visible') { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    else if (!on && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; }
}
const curVal = c => { const r = Z && Z.run; if (r && r.t0) return r.base + Math.floor((Date.now() - r.t0) / 1000); return got(c, Z.day); };
function goMsg(c, t, v) {
  const r = Z.run;
  if (c.u === 's') {
    if (r && !r.t0) return 'Mets-toi en position…';
    if (r) return t && v < t ? 'Tiens bon ! Touche l’écran pour arrêter.' : 'Bonus ! Touche l’écran pour arrêter.';
    if (t && v >= t) return 'Bravo, défi du jour réussi ! Touche encore pour continuer en bonus.';
    return v ? `Encore ${sTxt(t - v)}. Touche l’écran : 5 secondes pour te mettre en place, puis le chrono démarre.` : 'Touche l’écran : tu as 5 secondes pour te mettre en place, puis le chrono démarre et s’arrête tout seul à l’objectif.';
  }
  if (t && v >= t) return v > t ? `Bravo ! ${fk(v - t)} en bonus 💪` : 'Bravo, défi du jour réussi ! Tu peux continuer : ça compte en bonus.';
  if (v) return `Encore ${fk(t - v)}`;
  return pompe(c) ? 'Pose ton téléphone par terre, sous ton visage. En bas de chaque pompe, touche l’écran avec le nez.' : 'Touche l’écran à chaque répétition.';
}
function vCompte(id) {
  const c = byId(id);
  if (!c) { history.replaceState(null, '', '#/defis'); return vDefis(); }
  if (!Z || Z.id !== id) Z = { id, day: today(), ptr: new Map(), last: 0, run: null, won: false };
  const t = target(c, Z.day), v = curVal(c);
  Z.won = t > 0 && v >= t;
  J.after(goAfter);
  const dots = Array.from({ length: 14 }, (_, i) => `<i style="--a:${Math.round(i * 360 / 14)}deg"></i>`).join('');
  return `<div class="df-go ${c.u === 's' ? 'df-s' : 'df-r'}${Z.won ? ' win' : ''}" id="dfgo">
    <div class="df-top"><button class="icb f" data-act="dfQuit" aria-label="Fermer">${ic('x')}</button>
      <div class="df-ti"><b>${esc(name(c))}</b><span>${esc(t ? dayLine(c, Z.day) : 'Pas d’objectif aujourd’hui')}</span></div>
      ${c.u === 's' ? '<span class="df-sp"></span>' : '<button class="icb f df-m1" data-act="dfMinus" aria-label="Enlever 1">−1</button>'}</div>
    <div class="df-zone" id="dfz" role="button" tabindex="0" aria-label="${c.u === 's' ? 'Toucher pour lancer ou arrêter le chrono' : 'Toucher pour compter'}">
      <div class="df-big">${ringSvg(t ? Math.min(1, v / t) : 0, 'gr')}<div class="df-num" aria-live="polite"><b id="dfn">${numTxt(c, v)}</b><span id="dfo">/${fk(t)}</span><small id="dfu">${c.u === 's' ? 'secondes' : esc(word(c, 2))}</small></div><div class="df-burst" aria-hidden="true">${dots}</div></div>
      <p class="df-msg" id="dfm">${esc(goMsg(c, t, v))}</p>
    </div>
    <button class="df-foot" data-act="nav" data-to="defis/${c.id}">Calendrier et séries ›</button></div>`;
}
const numTxt = (c, v) => { const r = Z && Z.run; if (c.u === 's' && r && !r.t0) return String(Math.max(1, Math.ceil((r.prep + PREP - Date.now()) / 1000))); return fk(v); };
function paintGo(c, bump) {
  const root = $('#dfgo'), n = $('#dfn'); if (!root || !n || !Z) return;
  const t = target(c, Z.day), v = curVal(c), r = Z.run, prep = !!(r && !r.t0);
  n.textContent = numTxt(c, v);
  const o = $('#dfo'); if (o) o.textContent = prep ? '' : '/' + fk(t);
  const u = $('#dfu'); if (u) u.textContent = prep ? 'prépare-toi' : c.u === 's' ? 'secondes' : word(c, 2);
  const p = root.querySelector('.df-rg .p'), q = t ? Math.min(1, v / t) : 0;
  if (p) { p.setAttribute('stroke-dashoffset', (RC * (1 - q)).toFixed(1)); p.style.opacity = q ? '' : '0'; }
  const m = $('#dfm'); if (m) { const s = goMsg(c, t, v); if (m.textContent !== s) m.textContent = s; }
  const w = t > 0 && v >= t;
  if (w && !Z.won) { root.classList.remove('boom'); void root.offsetWidth; root.classList.add('boom'); setTimeout(() => root.classList.remove('boom'), 1300); }
  Z.won = w; root.classList.toggle('win', w); root.classList.toggle('run', !!r);
  if (bump) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); const z = $('#dfz'); if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); } }
}
function add(c, n) {
  const k = Z.day, t = target(c, k), before = got(c, k), v = Math.max(0, before + n);
  if (v === before) return;
  if (v) c.log[k] = v; else delete c.log[k];
  if (v && k < c.s) c.s = k;
  J.save();
  if (n > 0) {
    if (t && before < t && v >= t) { J.beep('end'); J.buzz([120, 80, 120, 80, 260]); }
    else if (v % 10 === 0) { J.beep('ding'); J.buzz(45); }
    else { J.beep('pip'); J.buzz(25); }
  }
  paintGo(c, n > 0);
}
/* un appui = un compte : pas pendant qu'un autre point touche encore (nez large, doigt en plus), ni moins de 350 ms après le précédent */
function zDown(ev) {
  if (!Z) return;
  if (ev.cancelable) ev.preventDefault();
  const now = performance.now();
  for (const [id, t0] of Z.ptr) if (now - t0 > 2500) Z.ptr.delete(id);   /* un « lâcher » perdu ne bloque pas le compteur */
  const first = Z.ptr.size === 0;
  Z.ptr.set(ev.pointerId, now);
  if (!first || now - Z.last < GAP) return;
  Z.last = now;
  hit();
}
function zUp(ev) { if (Z) Z.ptr.delete(ev.pointerId); }
function hit() {
  const c = Z && byId(Z.id); if (!c) return;
  J.unlockAudio();
  if (c.u === 's') { secTap(c); return; }
  if (!target(c, Z.day)) return;
  add(c, 1);
}
function goAfter() {
  const z = $('#dfz'); if (!z) return;
  z.addEventListener('pointerdown', zDown);
  z.addEventListener('pointerup', zUp); z.addEventListener('pointercancel', zUp);
  z.addEventListener('contextmenu', e => e.preventDefault());
  z.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hit(); } });
  wakeOn(true);
  if (Z && Z.run) startTick();
}
/* gainage : préparation 5 s → chrono → arrêt tout seul à l'objectif (ou au toucher) */
function secTap(c) {
  if (Z.run) { stopRun(c); return; }
  if (!target(c, Z.day)) return;
  Z.run = { prep: Date.now(), t0: 0, base: got(c, Z.day), pip: 6 };
  J.beep('pip'); J.buzz(40);
  startTick(); paintGo(c, true);
}
function startTick() { if (!zT) zT = setInterval(tickGo, 200); }
function stopTick() { if (zT) { clearInterval(zT); zT = 0; } }
function tickGo() {
  const c = Z && byId(Z.id), r = Z && Z.run;
  if (!c || !r) { stopTick(); return; }
  const now = Date.now();
  if (!r.t0) {
    const left = Math.ceil((r.prep + PREP - now) / 1000);
    if (left <= 0) { r.t0 = now; J.beep('go'); J.buzz(200); paintGo(c, true); return; }
    if (left !== r.pip) { r.pip = left; if (left <= 3) { J.beep('pip'); J.buzz(40); } paintGo(c, true); }
    return;
  }
  const t = target(c, Z.day), v = r.base + Math.floor((now - r.t0) / 1000);
  if (t && r.base < t && v >= t) { stopRun(c, t); J.beep('end'); J.buzz([120, 80, 120, 80, 260]); return; }
  const n = $('#dfn'), s = fk(v); if (n && n.textContent !== s) paintGo(c);
}
function stopRun(c, cap) {
  const r = Z && Z.run; if (!r) return;
  Z.run = null; stopTick();
  if (r.t0) {
    const v = cap != null ? cap : r.base + Math.floor((Date.now() - r.t0) / 1000);
    if (v > r.base) { c.log[Z.day] = v; if (Z.day < c.s) c.s = Z.day; J.save(); }
  }
  paintGo(c);
}
/* on quitte le compteur (autre page, appli en arrière-plan) : le chrono s'arrête, ce qui est fait est gardé */
window.addEventListener('hashchange', () => {
  if (location.hash.indexOf('#/compte/') === 0) return;
  if (Z) { const c = byId(Z.id); if (c && Z.run) stopRun(c); Z = null; }
  stopTick(); wakeOn(false);
});
document.addEventListener('visibilitychange', () => {
  if (!Z) return;
  if (document.hidden) { const c = byId(Z.id); if (c && Z.run) stopRun(c); }
  else if (J.route[0] === 'compte') wakeOn(true);
});

/* ---------- feuilles : noter un jour, ajouter un défi, créer le sien ---------- */
let ED = null;
function daySheet(id, k) {
  const c = byId(id); if (!c) return;
  const t = target(c, k), g = got(c, k);
  ED = { id, k };
  J.openSheet(`<div class="sh"><b class="h2">${esc(cap(dLong(k)))}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(name(c))} · objectif : ${esc(amt(c, t))}</p>
    <div class="df-ed"><button class="df-eb" data-act="dfEdStep" data-v="-1" aria-label="1 de moins">−</button>
      <label class="df-ei"><input class="inp" id="dfe" type="number" inputmode="numeric" min="0" max="99999" step="1" value="${g}" aria-label="${c.u === 's' ? 'Secondes faites' : 'Nombre fait'}"><span>${c.u === 's' ? 'secondes' : esc(word(c, 2))}</span></label>
      <button class="df-eb" data-act="dfEdStep" data-v="1" aria-label="1 de plus">+</button></div>
    <div class="df-ec"><button class="chip" data-act="dfEdSet" data-v="${t}">Objectif : ${fk(t)}</button><button class="chip" data-act="dfEdStep" data-v="5">+5</button><button class="chip" data-act="dfEdStep" data-v="10">+10</button><button class="chip" data-act="dfEdSet" data-v="0">0</button></div>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="dfEdOk">Enregistrer</button></div>`, 'top');
}
const edVal = () => { const i = $('#dfe'); const v = i ? Math.round(+String(i.value).replace(',', '.')) : 0; return Number.isFinite(v) ? Math.max(0, Math.min(99999, v)) : 0; };
function addSheet() {
  const have = new Set(L().filter(c => !ended(c)).map(c => c.k));
  J.openSheet(`<div class="sh"><b class="h2">Ajouter un défi</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="opts df-pre">${Object.entries(PRE).map(([k, p]) => { const on = have.has(k), c = fromPre(k); return `<button class="opt two" data-act="dfAddP" data-k="${k}"${on ? ' disabled' : ''}><span class="df-e" aria-hidden="true">${p.e}</span><span style="flex:1">${esc(name(c))}<small>${on ? 'Déjà dans tes défis' : esc(p.d)}</small></span>${on ? ic('check') : ic('plus')}</button>`; }).join('')}
    <button class="opt two" data-act="dfNew"><span class="df-e" aria-hidden="true">✏️</span><span style="flex:1">Crée ton défi<small>Ton exercice, ton objectif, ta durée</small></span>${ic('right')}</button></div>`);
}
let NF = null;
const LENS = [[30, '30 jours'], [100, '100 jours'], [-1, 'Jusqu’au 31 déc.'], [0, 'Sans fin']];
function nfLen() { const f = NF; if (f.m === 'an') return 0; return f.len === -1 ? diffD(today(), today().slice(0, 4) + '-12-31') + 1 : f.len; }
function nfPrev() {
  const f = NF, u = f.x === 'autre' ? f.u : EXS[f.x][3], c = { x: f.x, u, m: f.m, a: f.a, b: f.b, s: today(), e: '', log: {}, nm: '' }, n = nfLen(), k = today();
  const A = v => amt(c, v);
  if (f.m === 'an') return `Aujourd’hui : ${A(doy(k))} · le 31 décembre : ${A(yLen(+k.slice(0, 4)))}`;
  if (f.m === 'fixe') return `${cap(A(f.a))} par jour${n ? ` · en tout : ${A(f.a * n)} en ${n} jours` : ''}`;
  return `Aujourd’hui : ${A(f.a)}${n ? ` · dernier jour : ${A(f.a + f.b * (n - 1))} · en tout : ${A(n * f.a + f.b * n * (n - 1) / 2)}` : ` · dans 30 jours : ${A(f.a + f.b * 30)}`}`;
}
function nfHtml() {
  const f = NF, u = f.x === 'autre' ? f.u : EXS[f.x][3];
  const num = (k, v, lo, hi, lab) => `<input class="inp" type="number" inputmode="numeric" data-in="${k}" value="${v}" min="${lo}" max="${hi}" step="1" aria-label="${lab}">`;
  return `<div class="sh"><b class="h2">Crée ton défi</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="field-l">Exercice</p>
    <div class="df-wrap">${Object.entries(EXS).map(([k, e]) => `<button class="chip${f.x === k ? ' on' : ''}" data-act="dfNfX" data-k="${k}" aria-pressed="${f.x === k}">${esc(e[0])}</button>`).join('')}</div>
    ${f.x === 'autre' ? `<input class="inp df-nm" data-in="dfnm" maxlength="40" placeholder="Son nom : vélo, marche, gainage latéral…" value="${esc(f.nm)}" autocomplete="off" aria-label="Nom du défi">
      <div class="seg df-us">${[['r', 'Répétitions'], ['s', 'Secondes']].map(([k, l]) => `<button class="${f.u === k ? 'on' : ''}" data-act="dfNfU" data-k="${k}">${l}</button>`).join('')}</div>` : ''}
    <p class="field-l">Objectif de chaque jour</p>
    <div class="seg df-mseg">${[['an', 'Le jour de l’année'], ['prog', 'Qui monte'], ['fixe', 'Toujours pareil']].map(([k, l]) => `<button class="${f.m === k ? 'on' : ''}" data-act="dfNfM" data-k="${k}">${l}</button>`).join('')}</div>
    ${f.m === 'an' ? `<p class="df-nx">1 le 1er janvier, 2 le 2… ${yLen(+today().slice(0, 4))} le 31 décembre.</p>`
      : f.m === 'prog' ? `<div class="df-nr"><label>Commence à ${num('dfa', f.a, 1, 1000, 'Premier jour')}</label><label>puis + ${num('dfb', f.b, 1, 100, 'De plus chaque jour')} par jour</label></div>`
      : `<div class="df-nr"><label>${num('dfa', f.a, 1, 5000, 'Chaque jour')} ${u === 's' ? 'secondes' : 'par jour'}</label></div>`}
    ${f.m !== 'an' ? `<p class="field-l">Durée</p><div class="df-wrap">${LENS.map(([v, l]) => `<button class="chip${f.len === v ? ' on' : ''}" data-act="dfNfL" data-v="${v}">${l}</button>`).join('')}</div>` : ''}
    <p class="df-pv" id="dfpv">${esc(nfPrev())}</p>
    <button class="btn wide" data-act="dfNfOk">Créer le défi</button>`;
}
function nfRedraw() { const s = $('#sheets .sheet'); if (s) s.innerHTML = '<div class="grab"></div>' + nfHtml(); }
J.on('input', (k, t) => {
  if (!NF || !['dfa', 'dfb', 'dfnm'].includes(k)) return;
  if (k === 'dfnm') NF.nm = t.value.slice(0, 40);
  else { const v = Math.round(+t.value); if (Number.isFinite(v) && v > 0) NF[k === 'dfa' ? 'a' : 'b'] = Math.min(k === 'dfa' ? (NF.m === 'fixe' ? 5000 : 1000) : 100, v); }
  const p = $('#dfpv'); if (p) p.textContent = nfPrev();
});

Object.assign(J.A, {
  dfGo: el => J.go('compte/' + el.dataset.id),
  dfQuit: () => { if (Z) { const c = byId(Z.id); if (c && Z.run) stopRun(c); } J.A.back(); },
  dfMinus: () => { const c = Z && byId(Z.id); if (c) add(c, -1); },
  dfAdd: () => addSheet(),
  dfAddP: el => {
    const k = el.dataset.k; if (!PRE[k]) return;
    const c = fromPre(k); L().push(c); J.save(true); J.closeSheet();
    J.toast(`${name(c)} · ajouté`, '', { label: 'Voir', fn: () => J.go('defis/' + c.id) }); J.render();
  },
  dfNew: () => { NF = NF || { x: 'pompes', nm: '', u: 'r', m: 'prog', a: 10, b: 1, len: 30 }; J.openSheet(nfHtml(), 'top df-nf'); },
  dfNfX: el => { NF.x = el.dataset.k; nfRedraw(); if (NF.x === 'autre') { const i = $('#sheets .df-nm'); if (i) i.focus(); } },
  dfNfU: el => { NF.u = el.dataset.k; nfRedraw(); },
  dfNfM: el => { NF.m = el.dataset.k; if (NF.m === 'fixe' && NF.a < 5) NF.a = 20; nfRedraw(); },
  dfNfL: el => { NF.len = +el.dataset.v; nfRedraw(); },
  dfNfOk: () => {
    const f = NF; if (!f) return;
    if (f.x === 'autre' && !f.nm.trim()) { J.toast('Donne un nom à ton défi'); const i = $('#sheets .df-nm'); if (i) i.focus(); return; }
    const n = nfLen(), k = today();
    const c = { id: uid(), k: 'perso', x: f.x, nm: f.x === 'autre' ? f.nm.trim() : '', u: f.x === 'autre' ? f.u : EXS[f.x][3], m: f.m, a: Math.max(1, f.a | 0), b: f.m === 'prog' ? Math.max(1, f.b | 0) : 0, s: k, e: n ? addD(k, n - 1) : '', log: {} };
    L().push(c); J.save(true); NF = null; J.closeSheet();
    J.toast(`${name(c)} · créé`); J.go('defis/' + c.id);
  },
  dfDay: el => daySheet(el.dataset.id, el.dataset.k),
  dfEdStep: el => { const i = $('#dfe'); if (i) i.value = Math.max(0, Math.min(99999, edVal() + +el.dataset.v)); },
  dfEdSet: el => { const i = $('#dfe'); if (i) i.value = el.dataset.v; },
  dfEdOk: () => {
    const c = ED && byId(ED.id); if (!c) { J.closeSheet(); return; }
    const k = ED.k, v = edVal(), t = target(c, k);
    if (k > today()) { J.closeSheet(); return; }
    if (v) c.log[k] = v; else delete c.log[k];
    if (v && k < c.s) c.s = k;
    J.save(true); J.closeSheet();
    J.toast(t && v >= t ? `${cap(dTxt(k))} : ${fk(v)}/${fk(t)} ✓ réussi` : `${cap(dTxt(k))} : ${fk(v)}/${fk(t)}`); J.render();
  },
  dfMon: el => { if (CM) { CM.m = +el.dataset.m; J.render(); } },
  dfYear: el => { if (CM) { CM.y = +el.dataset.y; CM.m = CM.y === ymd(today())[0] ? ymd(today())[1] - 1 : 11; J.render(); } },
  dfMonth: el => {
    if (!CM) return;
    const c = byId(CM.id), ty = ymd(today())[0], y0 = c ? Math.min(ymd(c.s)[0], ty) : ty;
    let m = CM.m + +el.dataset.d, y = CM.y;
    if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
    if (y < y0 || y > ty) return;
    CM.m = m; CM.y = y; J.render();
  },
  dfRen: async el => {
    const c = byId(el.dataset.id); if (!c) return;
    const v = await J.promptText('Nom du défi', name(c), { ph: 'Ex. : Mes pompes 2027' });
    if (v == null) return;
    const s = v.trim().slice(0, 40), auto = name({ ...c, nm: '' });
    c.nm = s && s !== auto ? s : '';
    J.save(true); J.render();
  },
  dfDel: async el => {
    const i = L().findIndex(x => x.id === el.dataset.id); if (i < 0) return;
    const c = L()[i], n = Object.keys(c.log).length;
    if (!(await J.ask(`Arrêter « ${name(c)} » ?`, n ? `Tes ${plural(n, 'jour')} noté${n > 1 ? 's' : ''} seront effacé${n > 1 ? 's' : ''}.` : 'Tu pourras le remettre quand tu veux.', 'Arrêter', true))) return;
    L().splice(i, 1); J.save(true); J.go('defis');
    J.toast('Défi arrêté', '', { label: 'Annuler', fn: () => { L().splice(Math.min(i, L().length), 0, c); J.save(true); J.go('defis/' + c.id); } });
  }
});

/* coach : où en sont les défis */
function ctx() {
  const k = today(), A = L(); if (!A.length) return {};
  return { defis: A.map(c => { const t = target(c, k), st = yearStats(c, +k.slice(0, 4), k); return { nom: name(c), aujourd_hui: t ? `${got(c, k)}/${t} ${c.u === 's' ? 'secondes' : word(c, 2)}` : 'pas d’objectif', serie_jours: streak(c, k), jours_reussis_cette_annee: `${st.ok}/${st.days}`, total_cette_annee: st.sum }; }) };
}
J.VIEWS.defis = id => (id ? vDefi(id) : vDefis());
J.VIEWS.compte = vCompte;
J.defis = { target, got, streak, yearStats, name, ctx, today, doy, fromPre, get Z() { return Z; } };
})();
