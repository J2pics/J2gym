/* J2shape — carnet de muscu et de nutrition. Données 100 % locales (localStorage), fonctionne hors ligne. */
(() => {
'use strict';
const M = window.J2_MUSCLES, EQ = window.J2_EQUIP, CAR = window.J2_CARDIO;
const TYPES = { wr: 'Charge × répétitions', bw: 'Poids du corps (+ lest)', dur: 'Durée (gainage…)', car: 'Cardio (durée, vitesse, niveau…)' };
const KEY = 'j2gym.v1';
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- icônes ---------- */
const P = {
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>',
  chat: '<path d="M4.5 5h15v10.5h-8L7 19v-3.5H4.5z"/><path d="M9 10.2h.01M12 10.2h.01M15 10.2h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></g>',
  down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  note: '<path d="M5 4.5h14v15H5zM8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  del: '<path d="M9 6h11v12H9l-5-6z"/><path d="m12 10 4 4M16 10l-4 4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  scan: '<path d="M3 7.5V4h3.5M17.5 4H21v3.5M21 16.5V20h-3.5M6.5 20H3v-3.5M7 8v8M10 8v8M13.5 8v8M17 8v8"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  spark: '<path d="M11 3.5l1.7 4.8 4.8 1.7-4.8 1.7L11 16.5l-1.7-4.8L4.5 10l4.8-1.7z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.3 9.3a5.2 5.2 0 0 1 7.4 0L13.6 12h-3.2z"/>',
  send: '<path d="M4.5 12 20 4.5 14.5 20l-2.7-6.3z"/><path d="m11.8 13.7 3.4-3.4"/>',
  food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2.2 0-3.5 2.7-3.5 6.5 0 2.6 1.4 3.5 3.5 3.5V21"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.6 4-5.3 7.5-5.3s6.3 1.7 7.5 5.3"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.9-3.2 3.2-4.8 6-4.8s5.1 1.6 6 4.8M15.5 5.6a3.3 3.3 0 0 1 0 6.1M17.5 14.9c1.7.6 2.9 2.1 3.5 4.6"/>',
  trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5c0 2.8 1.2 4.3 3.4 4.6M16.5 6h3c0 2.8-1.2 4.3-3.4 4.6M12 13.5V17M8.5 20.5h7M9.5 20.5c0-2 1-3.5 2.5-3.5s2.5 1.5 2.5 3.5"/>',
  share: '<path d="M12 15V3.8M8 7.5l4-4 4 4M6.5 11H5v9.5h14V11h-1.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V4.5h-11v11h4"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.4 3.6-7.6.4 1.6 1.2 2.6 2.2 3.1C11.6 6.8 13 4.4 15.5 3c-.4 2.6.5 4.6 1.8 6.3 1 1.4 1.7 3 1.7 5.1 0 3.9-3 6.6-7 6.6z"/>'
};
const ic = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* ---------- formats ---------- */
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const fk = n => (n == null || n === '' || isNaN(n)) ? '' : nf.format(n);
const pad2 = n => String(n).padStart(2, '0');
function clock(sec) { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`; }
function dur(sec) { const m = Math.max(0, Math.round(sec / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad2(m % 60); }
function vol(kg) { return kg >= 10000 ? nf1.format(kg / 1000) + ' t' : nf.format(Math.round(kg)) + ' kg'; }
const restTxt = s => s < 60 ? s + ' s' : s % 60 ? `${Math.floor(s / 60)} min ${pad2(s % 60)}` : s / 60 + ' min';
const restLabel = s => s ? restTxt(s) : 'Aucun';

/* ---------- extensions (nutrition.js, ai.js) + thème ---------- */
const HOOKS = {};
const hook = (name, ...a) => (HOOKS[name] || []).map(f => { try { return f(...a) || ''; } catch (e) { console.error(e); return ''; } }).join('');
/* couleurs définies dans app.css ([data-theme=…]) ; ici : nom + description */
const APP_V = '43';
const THEMES = {   /* [nom, description, clair ?] */
  bois: ['Bois', 'Graphite et orange bois'], nuit: ['Nuit', 'Noir profond et ambre'], salle: ['Salle', 'Graphite et jaune'],
  lave: ['Lave', 'Braise et rouge orangé'], framboise: ['Framboise', 'Prune et rose'], amethyste: ['Améthyste', 'Violet sombre et lilas'],
  cobalt: ['Cobalt', 'Bleu nuit et bleu vif'], ocean: ['Océan', 'Bleu nuit et turquoise'], foret: ['Forêt', 'Vert sombre et vert vif'],
  carbone: ['Carbone', 'Noir et blanc'],
  sable: ['Sable', 'Clair, sable et orange', 1], peche: ['Pêche', 'Clair, pêche et corail', 1], studio: ['Studio', 'Clair, crème et noir', 1],
  ciel: ['Ciel', 'Clair, bleu ciel', 1], lavande: ['Lavande', 'Clair, lilas et violet', 1], menthe: ['Menthe', 'Clair, menthe et vert', 1]
};
function themeCards(light) {
  const cur = db.settings.theme;
  return `<div class="thg">${Object.entries(THEMES).filter(([, t]) => !!t[2] === light).map(([k, [n, d]]) => `<button class="thm${cur === k ? ' on' : ''}" data-theme="${k}" data-act="setTheme" data-k="${k}" aria-pressed="${cur === k}" aria-label="${n} : ${d}"><span class="tv"><i class="tl"></i><i class="tl s"></i><i class="ta"></i></span><b>${n}</b>${cur === k ? `<span class="tk">${ic('check')}</span>` : ''}</button>`).join('')}</div>`;
}
function themeSheet() {
  openSheet(`<div class="sh"><b class="h2">Thème</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="ths-ic"><img data-appicon src="${iconDir()}icon-192.png" width="56" height="56" alt="Icône de l’app"><p><b>L’icône de l’app prend la couleur du thème.</b> Android : l’icône installée se met à jour toute seule (1 à 2 jours). iPhone : elle change seulement en réinstallant l’app.</p></div>
    <p class="lb grp">Sombres</p>${themeCards(false)}<p class="lb grp">Clairs</p>${themeCards(true)}`, 'ths');
}
/* icônes de l'app aux couleurs du thème : icons/<thème>/ (Bois = icons/ et manifest.webmanifest) */
const iconDir = (t = db.settings.theme) => t && t !== 'bois' && THEMES[t] ? 'icons/' + t + '/' : 'icons/';
function applyIcons(t) {
  const d = iconDir(t), L = (sel, h) => { const el = document.querySelector(sel); if (el && el.getAttribute('href') !== h) el.setAttribute('href', h); };
  L('link[rel="manifest"]', t === 'bois' ? 'manifest.webmanifest' : d + 'manifest.webmanifest');
  L('link[rel="apple-touch-icon"]', d + 'apple-touch-icon.png');
  L('link[rel="icon"]', d + 'favicon-64.png');
  document.querySelectorAll('img[data-appicon]').forEach(i => { i.src = d + 'icon-192.png'; });
}
function applyTheme() {
  const t = THEMES[db.settings.theme] ? db.settings.theme : 'bois', html = document.documentElement;
  applyIcons(t);
  html.dataset.theme = t; html.style.removeProperty('--acc');
  const bg = getComputedStyle(html).getPropertyValue('--bg').trim(), m = document.querySelector('meta[name="theme-color"]');
  if (m && bg) m.setAttribute('content', bg);
  try { localStorage.setItem('j2gym.theme', t); if (bg) localStorage.setItem('j2gym.tc', bg); localStorage.removeItem('j2gym.acc'); } catch (e) { /* stockage plein */ }
}
const DF = {
  day: new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }),
  long: new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
  month: new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }),
  wd: new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }),
  short: new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }),
  time: new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
};
function dayStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
function ago(t) { const d = Math.round((dayStart(Date.now()) - dayStart(t)) / 864e5); if (d <= 0) return "aujourd'hui"; if (d === 1) return 'hier'; if (d < 14) return `il y a ${d} j`; if (d < 60) return `il y a ${Math.round(d / 7)} sem.`; return `il y a ${Math.round(d / 30)} mois`; }
function weekStart(t) { const d = new Date(dayStart(t)); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }
function isoWeek(t) { const d = new Date(dayStart(t)); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }

/* ---------- données ---------- */
const defaultSettings = () => ({ rest: 180, restBw: 120, sound: true, vibrate: true, wake: true, step: 2.5, bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], theme: 'bois', stepGoal: 10000 });
/* v28 : repos par défaut 3 min (2 min au poids du corps), réglables, au lieu d'un repos propre à chaque exercice de base.
   Un exercice de base qui a encore son repos d'origine passe au nouveau défaut ; un repos changé à la main est gardé. */
const OLD_REST = { 45: 'crunch cable-crunch plank side-plank russian wrist-curl bw-calf superman hollow mountain', 60: 'lateral cable-lateral rear-delt face-pull reverse-deck curl ez-curl db-curl hammer incline-curl preacher cable-curl skull pushdown-rope pushdown oh-ext kickback leg-ext lying-curl seated-curl abductor adductor glute-kick calf-stand calf-seat calf-press leg-raise ab-wheel l-sit air-squat bw-lunge jump-squat wall-sit glute-bridge knee-pushup incline-pushup bench-dips scap-pullup dead-hang burpee frog-stand tuck-lsit', 75: 'box-pistol decline-pushup diamond-pushup pike-pushup wall-handstand inverted-row', 90: 'farmer handstand pistol archer-pushup band-pullup negative-pullup tuck-front-lever tuck-planche', 120: 'db-bench db-incline decline smith-bench dips-chest pullup chinup row tbar-row db-ohp dips cgbp leg-press hack smith-squat db-rdl good-morning hip-thrust muscle-up-band hspu front-lever planche', 150: 'bench incline ohp rdl muscle-up', 180: 'deadlift squat front-squat' };
const seedRoutines = () => (window.J2_SEED_ROUTINES || []).map(r => ({ id: uid(), name: r.name, items: r.items.map(([ex, sets, reps]) => ({ ex, sets, reps })) }));
let db, rev = 0;
function normalize(d) {
  const s0 = d.settings || {};
  d.settings = Object.assign(defaultSettings(), s0);
  if (s0.accent && !s0.theme) d.settings.theme = s0.accent === 'jaune' ? 'salle' : 'bois';   /* ancien réglage « couleur » */
  delete d.settings.accent;
  if (!THEMES[d.settings.theme]) d.settings.theme = 'bois';
  const restMig = !(s0.rv >= 28);   /* sauvegarde d'avant la v28 : repos 1 min 30 par défaut, repos propres aux exercices */
  if (restMig) { if (s0.rest == null || s0.rest === 90) d.settings.rest = 180; d.settings.rv = 28; }
  for (const k of ['exercises', 'routines', 'sessions', 'weights', 'phases', 'foodRecent', 'coach', 'measures', 'friends', 'maxes', 'leagues', 'shares', 'programs']) if (!Array.isArray(d[k])) d[k] = [];
  d.programs = d.programs.filter(p => p && p.id && Array.isArray(p.rids));
  d.leagues = d.leagues.filter(l => l && /^[A-Z0-9]{8}$/.test(l.lg)).map(l => ({ ...l, m: Array.isArray(l.m) ? l.m : [], p: Array.isArray(l.p) ? l.p : [], sh: Array.isArray(l.sh) ? l.sh : [] }));
  d.shares = d.shares.filter(s => s && /^[A-Z0-9]{8}$/.test(s.sh));
  d.maxes.sort((a, b) => a.t - b.t);
  const pl = d.plan && typeof d.plan === 'object' ? d.plan : {};
  d.plan = { week: Array.isArray(pl.week) && pl.week.length === 7 ? pl.week.map(x => (Array.isArray(x) ? x : [])) : [[], [], [], [], [], [], []], one: Array.isArray(pl.one) ? pl.one : [], skip: Array.isArray(pl.skip) ? pl.skip : [], time: /^\d\d:\d\d$/.test(pl.time || '') ? pl.time : '18:00', since: /^\d{4}-\d\d-\d\d$/.test(pl.since || '') ? pl.since : '' };
  for (const k of ['food', 'moves', 'water', 'sleep', 'feel', 'tgDay']) if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {};
  /* v31 : sommeil { jour: { h, q } }, ressenti { jour: { en, fa, hu, st, li } }, cycle { on, starts: [jours] } */
  for (const [k, x] of Object.entries(d.sleep)) if (!x || !(x.h > 0 && x.h <= 16) || !/^\d{4}-\d\d-\d\d$/.test(k)) delete d.sleep[k];
    else {   /* v39 : coucher b et réveil w en minutes depuis minuit (les deux ou aucun), temps éveillé aw */
      const okM = v => Number.isInteger(v) && v >= 0 && v < 1440;
      if (x.b != null || x.w != null) { if (!okM(x.b) || !okM(x.w)) { delete x.b; delete x.w; delete x.aw; } }
      if (x.aw != null && !(Number.isInteger(x.aw) && x.aw > 0 && x.aw <= 600)) delete x.aw;
    }
  for (const [k, x] of Object.entries(d.feel)) if (!x || typeof x !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(k)) delete d.feel[k];
  const cy = d.cycle && typeof d.cycle === 'object' ? d.cycle : {};
  d.cycle = { on: !!cy.on, starts: Array.isArray(cy.starts) ? [...new Set(cy.starts.filter(s => /^\d{4}-\d\d-\d\d$/.test(s)))].sort() : [] };
  /* v41 : Courses saines (courses.js) — magasin choisi + liste de courses (produit = code-barres c, article libre = texte t) */
  const cs = d.courses && typeof d.courses === 'object' ? d.courses : {};
  d.courses = { shop: typeof cs.shop === 'string' && /^[a-z]{1,20}$/.test(cs.shop) ? cs.shop : '',
    list: (Array.isArray(cs.list) ? cs.list : []).filter(x => x && typeof x.id === 'string' && (/^\d{8,14}$/.test(x.c || '') || (typeof x.t === 'string' && x.t.trim()))).slice(0, 300)
      .map(x => (x.c ? { id: x.id, c: x.c, done: !!x.done } : { id: x.id, t: x.t.trim().slice(0, 60), done: !!x.done })) };
  /* v43 : Défis (defis.js). La première fois (pas encore de db.defis), les pompes de l'année sont mises à tout le monde ;
     un défi arrêté ne revient pas. Jours invalides, nombres hors limites et défis cassés sont retirés. */
  const dRe = /^\d{4}-\d\d-\d\d$/, dfs = d.defis && typeof d.defis === 'object' ? d.defis : null, dInt = (v, lo, hi, df) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : df);
  const tk = (t => `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`)(new Date());
  d.defis = { list: !dfs ? [{ id: uid(), k: 'pompes', x: 'pompes', nm: '', u: 'r', m: 'an', a: 1, b: 1, s: tk, e: '', log: {} }]
    : (Array.isArray(dfs.list) ? dfs.list : []).filter(x => x && typeof x.id === 'string' && (x.u === 'r' || x.u === 's') && ['an', 'prog', 'fixe'].includes(x.m) && dRe.test(x.s || '')).slice(0, 30).map(x => {
      const log = {};
      if (x.log && typeof x.log === 'object') for (const [k, v] of Object.entries(x.log)) if (dRe.test(k) && Number.isInteger(v) && v > 0 && v < 1e5) log[k] = v;
      return { id: x.id, k: typeof x.k === 'string' ? x.k.slice(0, 16) : 'perso', x: typeof x.x === 'string' ? x.x.slice(0, 16) : 'autre', nm: typeof x.nm === 'string' ? x.nm.trim().slice(0, 40) : '',
        u: x.u, m: x.m, a: dInt(x.a, 1, 5000, 1), b: dInt(x.b, 0, 500, 1), s: x.s, e: dRe.test(x.e || '') && x.e >= x.s ? x.e : '', log };
    }) };
  if (!d.goal || typeof d.goal !== 'object') d.goal = null;
  if (!d.league || typeof d.league !== 'object' || !d.league.id) d.league = null;
  if (!d.rkSeen || typeof d.rkSeen !== 'object') d.rkSeen = null;
  if (!d.ai || typeof d.ai !== 'object') d.ai = { key: '', model: '' };
  if (d.profile === undefined) d.profile = null;
  /* v37 : métabolisme de base réglé à la main (% de gras ou chiffre) ; invalide → calcul automatique */
  if (d.profile && d.profile.bm != null) { const b = d.profile.bm; if (!(b && (b.m === 'bf' ? b.bf >= 3 && b.bf <= 60 : b.m === 'kc' && b.kc >= 800 && b.kc <= 4000))) delete d.profile.bm; }
  if (d.phase === undefined) d.phase = null;
  d.weights.sort((a, b) => a.t - b.t);
  const have = new Set(d.exercises.map(e => e.id));
  if (restMig) {
    const old = {}; for (const [v, ids] of Object.entries(OLD_REST)) for (const id of ids.split(' ')) old[id] = +v;
    for (const e of d.exercises) if (!e.custom && e.rest != null && old[e.id] === e.rest) e.rest = null;
    /* routines des programmes prêts ou créés dans l'appli : le repos des Réglages aussi (sauf les circuits de la sèche) */
    const R = new Set(d.programs.filter(p => (p.src === 'pdc' && p.tpl !== 'seche') || (p.src === 'gen' && !(p.gc && p.gc.g === 'seche'))).flatMap(p => p.rids));
    for (const r of d.routines) if (R.has(r.id) && Array.isArray(r.items)) for (const it of r.items) delete it.rest;
  }
  for (const b of window.J2_BASE) if (!have.has(b.id)) d.exercises.push({ ...b });
  d.sessions.sort((a, b) => a.start - b.start);
  return d;
}
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
  if (!d || d.v !== 1) d = { v: 1, settings: {}, exercises: [], routines: seedRoutines(), sessions: [], active: null, timer: null };
  db = normalize(d); rev++;
}
let saveT = 0, saveAt = 0;
function write() { clearTimeout(saveT); saveT = 0; saveAt = 0; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Stockage plein : exporte une sauvegarde'); } }
/* l'écriture (JSON de toutes les données) prend du temps quand l'historique grossit : jamais pendant le geste.
   save(true) écrit juste après l'affichage (40 ms), save() regroupe (250 ms) ; une écriture prévue n'est jamais repoussée ;
   quitter ou cacher l'app écrit immédiatement (pagehide / visibilitychange). */
function save(now) {
  const at = Date.now() + (now ? 40 : 250);
  if (saveT && saveAt <= at) return;
  clearTimeout(saveT); saveAt = at; saveT = setTimeout(write, at - Date.now());
}

const GONE = { name: 'Exercice supprimé', muscle: '', equip: '', type: 'wr', rest: null };
const exById = id => db.exercises.find(e => e.id === id) || { ...GONE, id };
const isCar = e => e.type === 'car';   /* cardio : blocs avec les réglages de la machine (cardio.js) */
const fieldsOf = e => isCar(e) ? CAR.cols(e) : e.type === 'dur' ? ['d'] : ['w', 'r'];
const COL = { w: e => e.type === 'bw' ? 'Lest' : 'kg', r: () => 'Reps', d: () => 'Durée' };
const PADL = { w: e => e.type === 'bw' ? 'Lest · kg' : 'Charge · kg', r: () => 'Répétitions', d: () => 'Durée · secondes' };
/* repos par défaut : 3 min (charges, machines), 2 min au poids du corps, aucun entre deux blocs de cardio ; réglables dans Réglages */
const defRest = e => e.type === 'car' ? 0 : e.equip === 'pdc' ? db.settings.restBw : db.settings.rest;
const restOf = it => { if (it.rest != null) return it.rest; const e = exById(it.ex); return e.rest ?? defRest(e); };   /* it.rest : repos fixé par la routine (programmes) */
const blankSet = (t = 'n') => ({ t, w: null, r: null, d: null, done: false });
const kindOf = st => st.t === 'w' ? 'w' : 'n';
function valid(st, e) { if (e.type === 'dur' || isCar(e)) return st.d > 0; if (e.type === 'bw') return st.r > 0; return st.w != null && st.w >= 0 && st.r > 0; }
const fmtF = (f, v) => f === 'd' ? clock(v) : fk(v);
/* une case de saisie, quel que soit l'exercice : en-tête, question du pavé, unité, pas des − / +, valeur montrée / tapée */
function FX(e, f, n = 2) {
  if (isCar(e)) { const D = CAR.fd(e, f); return { col: n > 3 ? D.s : D.l, aria: D.L, q: D.q, u: D.u, nm: D.n, step: D.st, sl: f === 'd' ? '1 min' : fk(D.st), dec: D.dec, lo: D.lo, hi: D.hi, h: D.h,
    raw: v => CAR.raw(f, v), cell: v => CAR.cell(f, v), toP: v => CAR.toP(f, v), fromP: x => CAR.fromP(e, f, x), back: v => CAR.part(e, f, v) }; }
  const st = stepOf(f);
  return { col: COL[f](e), aria: PADL[f](e), q: PADQ[f](e), u: PADU[f], nm: PADN[f], step: st, sl: f === 'w' ? fk(st) : f === 'r' ? '1' : '15 s', dec: f === 'w' ? 2 : 0, lo: f === 'w' ? 0 : 1, hi: 1e6, h: '',
    raw: v => rawOf(v, f), cell: v => fmtF(f, v), toP: v => v, fromP: x => f === 'w' ? x : Math.round(x), back: v => `${fmtF(f, v)} ${PADU[f]}` };
}
function setTxt(st, e, short) {
  if (isCar(e)) return CAR.txt(st, e);
  if (e.type === 'dur') return clock(st.d || 0);
  if (e.type === 'bw') return st.w ? `+${fk(st.w)}${short ? '' : ' kg'} × ${st.r}` : `${st.r} reps`;
  return `${fk(st.w)}${short ? '' : ' kg'} × ${st.r}`;
}
function lastWeight() { const w = db.weights; return w.length ? w[w.length - 1].kg : (db.profile && db.profile.kg) || null; }
/* dépense d'une séance de muscu : MET 5 × poids × durée (Compendium des activités physiques : 3,5 modéré → 6 intense) */
function burnKcal(sec) { const kg = lastWeight(); return kg && sec >= 300 ? Math.round(5 * kg * sec / 3600 / 5) * 5 : null; }
const burnLine = s => {
  const b = sessBurn(s); if (!b || (b.sec < 300 && !b.cs)) return '';
  const k = Math.round(b.kcal / 5) * 5, c = Math.round(b.car / 5) * 5;
  return `<p class="burn">${ic('flame')}<span>≈ <b>${k} kcal</b> dépensées pendant la séance <small>(estimation${c ? `, dont ${c} kcal de cardio` : ''})</small></span></p>`;
};
/* les 3 chiffres d'une séance : durée, volume (ou reps, ou minutes de cardio), séries (ou distance / blocs de cardio) */
function sumKpis(s) {
  const [vv, vl] = volOrReps([s]), ws = workSets(s), c = carOf([s]), k2 = vv === '–' && c.sec ? [CAR.durTxt(c.sec), 'Cardio'] : [vv, vl];
  const k3 = ws || !c.sec ? [ws, 'Séries'] : c.km ? [fk(Math.round(c.km * 10) / 10) + ' km', 'Distance'] : [c.n, c.n > 1 ? 'Blocs' : 'Bloc'];
  return `<div class="sumg"><div><b>${dur((s.end - s.start) / 1000)}</b><span>Durée</span></div><div><b>${k2[0]}</b><span>${k2[1]}</span></div><div><b>${k3[0]}</b><span>${k3[1]}</span></div></div>`;
}
function setNumber(it, si) { let n = 0; for (let j = 0; j <= si; j++) if (it.sets[j].t !== 'w') n++; return n; }
const workSets = s => s.items.reduce((n, it) => n + (isCar(exById(it.ex)) ? 0 : it.sets.filter(x => x.t !== 'w').length), 0);
/* cardio d'une liste de séances : secondes, km, blocs */
function carOf(L) { const o = { sec: 0, km: 0, n: 0 }; for (const s of L) for (const it of s.items) { if (!isCar(exById(it.ex))) continue; for (const st of it.sets) if (st.d > 0 && st.done !== false) { o.sec += st.d; o.km += CAR.dist(st); o.n++; } } return o; }
/* dépense d'une séance : muscu 5 MET sur le temps hors cardio + chaque bloc de cardio selon sa machine et ses réglages */
function sessBurn(s, kg = lastWeight()) {
  if (!kg) return null;
  const sec = Math.max(0, (s.end - s.start) / 1000); let car = 0, cs = 0;
  for (const it of s.items) { const e = exById(it.ex); if (!isCar(e)) continue; for (const st of it.sets) if (st.d > 0 && st.done !== false) { cs += st.d; car += CAR.kcal(e, st, kg); } }
  return { kcal: 5 * kg * Math.max(0, sec - cs) / 3600 + car, car, cs, sec };
}
/* pas faits sur le tapis (le téléphone en poche les compte : retirés des pas du jour, comme une marche notée) */
const carSteps = s => s.items.reduce((n, it) => { const e = exById(it.ex); return isCar(e) ? n + it.sets.reduce((a, st) => a + CAR.steps(e, st), 0) : n; }, 0);
function sessVol(s) { let v = 0; for (const it of s.items) { const ty = exById(it.ex).type; if (ty === 'dur' || ty === 'car') continue; for (const st of it.sets) if (st.t !== 'w') v += (st.w || 0) * (st.r || 0); } return v; }

/* records : 1RM estimé (Epley), charge, reps, durée */
const e1rm = (w, r) => (!w || !r) ? 0 : r === 1 ? w : w * (1 + r / 30);
const EMPTYB = { e1: 0, w: 0, r: 0, d: 0, vol: 0, n: 0, km: 0, v: 0 };
function bump(b, st) { b.e1 = Math.max(b.e1, e1rm(st.w, st.r)); b.w = Math.max(b.w, st.w || 0); b.r = Math.max(b.r, st.r || 0); b.d = Math.max(b.d, st.d || 0); b.km = Math.max(b.km || 0, CAR.dist(st)); b.v = Math.max(b.v || 0, st.v || 0); b.n++; }
/* cardio : record = la plus longue distance d'une traite (sinon la plus longue durée) */
function score(e, st) { if (isCar(e)) { const k = CAR.dist(st); return k > 0 ? 1e6 + k : st.d || 0; } if (e.type === 'dur') return st.d || 0; if (e.type === 'bw') return st.w ? 1e4 + e1rm(st.w, st.r) : st.r || 0; return e1rm(st.w, st.r); }
function beats(e, st, b) { if (isCar(e)) { const k = CAR.dist(st); return k > 0 ? k > (b.km || 0) + 1e-9 : (st.d || 0) > b.d; } if (e.type === 'dur') return (st.d || 0) > b.d; if (e.type === 'bw' && !st.w) return (st.r || 0) > b.r; return e1rm(st.w, st.r) > b.e1 + 1e-9; }
/* un seul record par exercice et par séance : la meilleure série, si elle bat l'ancien record */
function itemFlags(e, sets, base, isDone) {
  const flags = sets.map(() => false);
  if (!base.n) return flags;
  let bi = -1, bs = -1;
  sets.forEach((st, i) => { if (st.t === 'w' || !isDone(st) || !valid(st, e)) return; const sc = score(e, st); if (sc > bs) { bs = sc; bi = i; } });
  if (bi >= 0 && beats(e, sets[bi], base)) flags[bi] = true;
  return flags;
}
let prCache = null;
function prPass() {
  if (prCache && prCache.rev === rev) return prCache;
  const best = {}, last = {}, by = {};
  /* records notés à la main (db.maxes) : pris en compte à leur date, comme une série */
  const M = db.maxes; let mi = 0;
  const feedMax = t => { while (mi < M.length && M[mi].t <= t) { const m = M[mi++]; bump(best[m.ex] || (best[m.ex] = { ...EMPTYB }), m); } };
  for (const s of db.sessions) {
    feedMax(s.start);
    let count = 0; const flags = [];
    s.items.forEach((it, ii) => {
      const e = exById(it.ex), b = best[it.ex] || (best[it.ex] = { ...EMPTYB });
      flags[ii] = itemFlags(e, it.sets, { ...b }, () => true);
      if (flags[ii].includes(true)) count++;
      let v = 0;
      for (const st of it.sets) { if (st.t === 'w') continue; bump(b, st); v += (st.w || 0) * (st.r || 0); }
      b.vol = Math.max(b.vol, v);
      last[it.ex] = s.start;
    });
    by[s.id] = { count, flags };
  }
  feedMax(Infinity);
  return (prCache = { rev, best, last, by });
}
function bestBefore(exId, t, excl) {
  const b = { ...EMPTYB };
  for (const s of db.sessions) { if (s.start >= t || s.id === excl) continue; for (const it of s.items) if (it.ex === exId) for (const st of it.sets) if (st.t !== 'w') bump(b, st); }
  for (const m of db.maxes) if (m.ex === exId && m.t < t) bump(b, m);
  return b;
}
function prBase(exId) { const a = db.active; return a && a.editing ? bestBefore(exId, a.start, a.editing) : (prPass().best[exId] || EMPTYB); }
function lastItem(exId, excl, before = Infinity) {
  for (let i = db.sessions.length - 1; i >= 0; i--) { const s = db.sessions[i]; if (s.id === excl || s.start >= before) continue; const it = s.items.find(x => x.ex === exId); if (it) return { s, it }; }
  return null;
}
/* séance modifiée ou ajoutée après coup : « la dernière fois » = avant ce jour-là */
const lastFor = exId => { const a = db.active; return lastItem(exId, a && a.editing, a && a.editing ? a.start : Infinity); };
function prevOf(it, si, L) {
  if (!L) return null;
  const kind = kindOf(it.sets[si]); let k = 0;
  for (let j = 0; j < si; j++) if (kindOf(it.sets[j]) === kind) k++;
  return L.it.sets.filter(x => kindOf(x) === kind)[k] || null;
}
/* valeur grisée proposée : la série de travail juste au-dessus si elle est notée aujourd'hui (on enchaîne avec la même charge),
   sinon la même série la dernière fois, sinon la série du dessus (jamais un échauffement pour une série de travail),
   sinon l'objectif de la routine (« 8–12 » → 8 reps, « 30–45 s » → 30 s). Échauffements et drop sets : la dernière fois d'abord. */
const isWork = s => s.t === 'n' || s.t === 'f';
function placeholder(it, si, L, e) {
  const work = isWork(it.sets[si]);
  if (work) for (let j = si - 1; j >= 0; j--) { const s = it.sets[j]; if (isWork(s) && valid(s, e)) return s; }
  const pv = prevOf(it, si, L); if (pv) return pv;
  for (let j = si - 1; j >= 0; j--) {
    const s = it.sets[j]; if (work && s.t === 'w') continue;
    if (valid(s, e)) return s; const p = prevOf(it, j, L); if (p) return p;
  }
  const n = work ? parseInt(String(it.target || ''), 10) : 0;
  if (n > 0 && isCar(e)) return /min/.test(it.target) || !/s\b|sec/.test(it.target) ? { d: n * 60 } : { d: n };   /* cardio : « 10 min », « 10 » = minutes */
  if (n > 0) return e.type !== 'dur' ? { r: n } : /min/.test(it.target) ? { d: n * 60 } : /s\b|sec/.test(it.target) ? { d: n } : null;
  return null;
}
/* valeurs notées pour un exercice : poids du corps sans lest → reps seules (« + Lest » dans le pavé) */
const hasLest = (it, L) => !!(it.lest || it.sets.some(s => s.w > 0) || (L && L.it.sets.some(s => s.w > 0)));
const colsOf = (e, it, L) => isCar(e) ? CAR.cols(e) : e.type === 'dur' ? ['d'] : e.type === 'bw' && !hasLest(it, L) ? ['r'] : ['w', 'r'];
/* séries de travail d'une séance passée en une ligne : « 40 kg × 8 · 8 · 7 » (la charge n'est réécrite que si elle change) */
function lastTxt(it, e) {
  if (isCar(e)) return CAR.sumTxt(it.sets.filter(s => s.done !== false), e);   /* cardio : l'échauffement compte aussi */
  const S = it.sets.filter(s => s.t !== 'w' && s.done !== false), T = S.slice(0, 5), more = S.length > 5 ? ' …' : '';
  if (!T.length) return '';
  if (e.type === 'dur') return T.map(s => clock(s.d || 0)).join(' · ') + more;
  if (!T.some(s => s.w > 0)) return T.map(s => s.r || 0).join(' · ') + ' reps' + more;
  let pw = null;
  return T.map(s => { const w = s.w || 0, t = w !== pw ? `${e.type === 'bw' ? '+' : ''}${fk(w)} kg × ${s.r || 0}` : String(s.r || 0); pw = w; return t; }).join(' · ') + more;
}
function bestSetTxt(it, e) { let b = null; for (const st of it.sets) if (st.t !== 'w' && (!b || score(e, st) > score(e, b))) b = st; return b ? setTxt(b, e) : ''; }
function recentEx(n) { const out = []; for (let i = db.sessions.length - 1; i >= 0 && out.length < n; i--) for (const it of db.sessions[i].items) if (!out.includes(it.ex) && out.length < n) out.push(it.ex); return out.map(exById).filter(e => e.name !== GONE.name); }

/* ---------- son, vibration, écran allumé ---------- */
let actx = null;
function unlockAudio() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume(); } catch (e) { /* pas d'audio */ } }
/* fin du repos façon départ de course : bip (3), bip (2), bip (1), biiiip (c'est reparti) */
function tone(f, at, len, vol) {
  const t0 = actx.currentTime + .02 + at, o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + .015);
  g.gain.setValueAtTime(vol, t0 + Math.max(.02, len - .05)); g.gain.exponentialRampToValueAtTime(.0001, t0 + len);
  o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + len + .02);
}
function beep(kind = 'go') {
  if (!db.settings.sound || !actx) return;
  try {
    if (kind === 'pip') tone(880, 0, .1, .25);
    else if (kind === 'demo') { [0, .55, 1.1].forEach(d => tone(880, d, .1, .25)); tone(1320, 1.65, .6, .45); }
    else if (kind === 'ding') { tone(1046, 0, .12, .3); tone(1318, .14, .22, .3); }   /* changement de côté (échauffement / étirements) */
    else if (kind === 'end') { [[784, 0], [988, .16], [1175, .32]].forEach(([f, d]) => tone(f, d, .14, .3)); tone(1568, .5, .7, .4); }   /* routine terminée */
    else tone(1320, 0, .6, .45);
  } catch (e) { /* pas d'audio */ }
}
const buzz = p => { if (db.settings.vibrate && navigator.vibrate) navigator.vibrate(p); };
let wl = null;
async function wake() {
  const want = !!(db.active && !db.active.editing && db.settings.wake && document.visibilityState === 'visible');
  try {
    if (want && !wl && 'wakeLock' in navigator) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    else if (!want && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; }
}

/* ---------- repos : UN seul minuteur, en bas de la séance (basé sur l'heure de fin : survit à la mise en veille).
   db.timer = { start, end, total, ex, si (série qui l'a lancé), w (après un échauffement), rang (fini), pip (dernier bip 3-2-1) }.
   Lancé tout seul à chaque ✓ (1 min max après un échauffement, rien après la dernière série de la séance) ; − / + 15 s, Passer ;
   toucher le temps = le changer (maintenant et pour les prochaines fois) ; à la fin : bips 3-2-1 + long bip, barre verte
   « C'est reparti ! » pendant 1 min. Décocher la série qui l'a lancé l'arrête. ---------- */
const WARM_REST = 60, GO_KEEP = 60;
let tickI = 0;
const restLeft = t => (t.end - Date.now()) / 1000;
function startRest(sec, exId, si = -1, warm = false) {
  if (!sec) db.timer = null;
  else { const now = Date.now(); db.timer = { start: now, end: now + sec * 1000, total: sec, ex: exId || null, si, w: !!warm, rang: false, pip: 0 }; }
  restChanged(); tick();
}
/* nouvelle durée pour le repos en cours (− / + 15 s, réglage) : le début reste, la fin bouge */
function retime(sec) {
  const t = db.timer; if (!t) return;
  if (!(sec > 0)) { db.timer = null; restChanged(); return; }
  const st = t.start ?? t.end - t.total * 1000;
  Object.assign(t, { start: st, total: sec, end: Math.max(Date.now(), st + sec * 1000), rang: false, pip: 0 });
  restChanged(); tick();
}
function restChanged() { renderRest(); renderLive(); const w = $('#pad .rcw'); if (w) w.innerHTML = padRest(); }
function tick() {
  const now = Date.now(), a = db.active, t = db.timer;
  if (a && !a.editing) document.querySelectorAll('[data-tk="el"]').forEach(n => { n.textContent = clock((now - a.start) / 1000); });
  if (t) {
    const left = (t.end - now) / 1000;
    if (left <= 0 && !t.rang) {
      if (-left > GO_KEEP) { db.timer = null; save(); restChanged(); toast('Repos terminé'); }
      else { t.rang = true; beep(); buzz([400, 120, 400]); save(); restChanged(); }
    } else if (t.rang) { if (-left > GO_KEEP) { db.timer = null; save(); restChanged(); } }
    else {
      const s = Math.ceil(left);
      if (s <= 3 && t.pip !== s) { t.pip = s; beep('pip'); buzz(60); }
      document.querySelectorAll('[data-tk="rest"]').forEach(n => { n.textContent = clock(Math.max(0, s)); });
      const pg = $('#rest .pg'); if (pg) pg.style.width = Math.max(0, Math.min(100, (1 - left / t.total) * 100)) + '%';
    }
  }
  const need = !!((a && !a.editing) || db.timer);
  if (need && !tickI) tickI = setInterval(tick, 250);
  if (!need && tickI) { clearInterval(tickI); tickI = 0; }
}
/* prochaine série à faire, avec ce qui est prévu : « Squat · série 2 · 40 kg × 8 » */
function nextUp() {
  const a = db.active; if (!a) return '';
  for (const it of a.items) {
    const si = it.sets.findIndex(s => !s.done); if (si < 0) continue;
    const e = exById(it.ex), st = it.sets[si], ph = placeholder(it, si, lastFor(it.ex), e) || {}, v = {};
    for (const f of fieldsOf(e)) v[f] = st[f] ?? ph[f] ?? null;
    const ok = e.type === 'dur' || isCar(e) ? v.d > 0 : v.r > 0 && (e.type !== 'wr' || v.w != null);
    return `${e.name}${isCar(e) ? '' : ' · ' + (st.t === 'w' ? 'échauffement' : 'série ' + setNumber(it, si))}${ok ? ' · ' + setTxt(v, e) : ''}`;
  }
  return '';
}
/* barre du repos (en bas) : sombre avec le temps en grand tant qu'il tourne, verte quand c'est reparti */
function renderRest() {
  const el = $('#rest'), t = db.timer;
  if (!t) { el.classList.add('off'); el.classList.remove('go'); el.innerHTML = ''; return; }
  const nx = nextUp();
  if (t.rang) el.innerHTML = `<div class="in"><div class="tm"><span class="lb">Repos terminé</span><b>C’est reparti !</b></div>
    <button class="sk" data-act="restSkip">OK</button></div>${nx ? `<p class="nx">À toi : ${esc(nx)}</p>` : ''}`;
  else el.innerHTML = `<i class="pg"></i><div class="in"><button class="tm" data-act="restEdit" aria-label="Repos de ${restTxt(t.total)} : toucher pour le changer"><span class="lb">Repos</span><b><span data-tk="rest" role="timer">${clock(Math.max(0, Math.ceil(restLeft(t))))}</span>${ic('edit')}</b></button>
    <button class="rb" data-act="restAdd" data-v="-15" aria-label="15 secondes de moins">−15 s</button><button class="rb" data-act="restAdd" data-v="15" aria-label="15 secondes de plus">+15 s</button>
    <button class="sk" data-act="restSkip">Passer</button></div>${nx ? `<p class="nx">Ensuite : ${esc(nx)}</p>` : ''}`;
  el.classList.remove('off'); el.classList.toggle('go', !!t.rang);
  const pg = $('#rest .pg'); if (pg) pg.style.width = Math.max(0, Math.min(100, (1 - restLeft(t) / t.total) * 100)) + '%';
}
/* le repos dans le pavé (la barre du bas est cachée dessous) et dans le bandeau des autres onglets */
const padRest = () => { const t = db.timer; if (!t) return ''; return t.rang ? '<span class="rc go">C’est reparti</span>' : `<span class="rc" aria-label="Repos">${ic('timer')}<b data-tk="rest">${clock(Math.max(0, Math.ceil(restLeft(t))))}</b></span>`; };
const liveRest = t => !t ? '' : t.rang ? '<span class="rs go"><small>Repos</small><b>Go !</b></span>' : `<span class="rs"><small>Repos</small><b data-tk="rest">${clock(Math.max(0, Math.ceil(restLeft(t))))}</b></span>`;

/* ---------- routeur ---------- */
let route = ['home'], after = [];
const parseRoute = () => { const h = location.hash.replace(/^#\/?/, ''); return h ? h.split('/').map(decodeURIComponent) : ['home']; };
function go(path) { const h = '#/' + path; if (location.hash === h) render(); else location.hash = h; }
const VIEWS = { home: vHome, muscu: vMuscu, wk: vWorkout, hist: vHistory, s: vSession, ex: vExercises, e: vExercise, r: vRoutine, set: vSettings };
function render() {
  route = parseRoute();
  if (route[0] === 'wk' && !db.active) { history.replaceState(null, '', '#/home'); route = ['home']; }
  if (!VIEWS[route[0]]) route = ['home'];
  document.body.classList.toggle('wk', route[0] === 'wk');
  document.body.dataset.r = route[0];
  after = [];
  app.innerHTML = VIEWS[route[0]](...route.slice(1));
  const tb = app.querySelector(':scope > .topbar'), h1 = app.querySelector('h1');
  if (tb && h1 && !tb.querySelector('.ab-t')) tb.insertAdjacentHTML('beforeend', `<b class="ab-t">${esc(h1.textContent)}</b>`);
  const bar = app.querySelector(':scope > .ab, :scope > .topbar');
  abTh = bar && h1 ? Math.max(4, h1.getBoundingClientRect().bottom + scrollY - bar.offsetHeight - 6) : 4;
  if (bar && bar.classList.contains('ab')) { const l = bar.querySelector('.ab-l'), r = bar.querySelector('.ab-r'); if (l && r) bar.style.setProperty('--abw', Math.max(44, l.scrollWidth, r.scrollWidth) + 'px'); }
  after.forEach(f => f());
  renderTabs(); renderLive(); renderRest(); onScroll(); tick(); wake();
}
const update = () => { render(); renderPad(); };
const TAB = { home: 'home', set: 'home', partage: 'home', aide: 'home',
  muscu: 'muscu', hist: 'muscu', s: 'muscu', ex: 'muscu', e: 'muscu', r: 'muscu', plan: 'muscu', prog: 'muscu', mob: 'muscu', go: 'muscu', defis: 'muscu', compte: 'muscu',
  nut: 'nut', dep: 'nut', jeune: 'nut', courses: 'nut',
  bilan: 'prog', body: 'prog', rang: 'prog', ligue: 'prog', ami: 'prog', photos: 'prog', objectif: 'prog', savoir: 'prog', profil: 'prog', sommeil: 'prog', semaine: 'prog' };
const TROOT = { home: 'home', muscu: 'muscu', nut: 'nut', prog: 'bilan' }, lastSeg = { muscu: 'muscu', prog: 'bilan' };
function renderTabs() {
  const t = TAB[route[0]] || '';
  if (SEGS[t] && SEGS[t].some(x => x[0] === route[0])) lastSeg[t] = route[0];
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $('#tabs .tb-main span').textContent = db.active ? (db.active.editing ? 'À finir' : 'En cours') : 'Séance';
}
function renderLive() {
  const el = $('#live'), a = db.active;
  if (!a || route[0] === 'wk' || route[0] === 'go') { el.hidden = true; return; }
  el.innerHTML = `<span class="t"><b>${a.editing ? (a.retro ? 'Séance passée · ' : 'Modification · ') : ''}${esc(a.name)}</b><span class="num">${a.editing ? (a.retro ? 'Pas encore ajoutée' : 'Non enregistrée') : 'En cours · <span data-tk="el"></span>'}</span></span>${a.editing ? '' : liveRest(db.timer)}`;
  el.hidden = false; tick();
}
let abTh = 4;
function onScroll() {
  const h = $('#wkh'); if (h) h.classList.toggle('sc', scrollY > 4);
  const b = $('#app > .ab, #app > .topbar'); if (b) { b.classList.toggle('sc', scrollY > 2); b.classList.toggle('ti', scrollY > abTh); }
}
/* en-tête des pages : barre fixe (retour, titre compact, actions) + gros titre qui défile dessous */
const coachBtn = () => window.J2 && window.J2.ai && window.J2.ai.offer() ? `<button class="icb f" data-act="nav" data-to="coach" aria-label="Coach">${ic('chat')}</button>` : '';
const head = (title, right = '', o = {}) => `<header class="ab"><div class="ab-l">${o.back ? `<button class="back" data-act="back">${ic('left')}Retour</button>` : o.coach ? coachBtn() : ''}</div><b class="ab-t">${o.small || title}</b><div class="ab-r">${right}</div></header>
  <h1 class="ptl${o.cls ? ' ' + o.cls : ''}">${title}</h1>${o.sub ? `<p class="psub">${o.sub}</p>` : ''}`;
const SEGS = { muscu: [['muscu', 'Séances'], ['hist', 'Historique'], ['ex', 'Exercices']], prog: [['bilan', 'Bilan'], ['body', 'Corps'], ['rang', 'Rangs']] };
const suiviHead = (cur, right = '') => { const g = SEGS.muscu.some(x => x[0] === cur) ? 'muscu' : 'prog';
  return `${head(g === 'muscu' ? 'Muscu' : 'Progrès', right, { coach: true })}<div class="seg segw">${SEGS[g].map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" data-act="navr" data-to="${k}">${l}</button>`).join('')}</div>`; };
const notFound = () => `<div class="card empty"><b>Introuvable</b><button class="ghost" data-act="nav" data-to="home">Retour à l’accueil</button></div>`;
const chips = (act, cur) => [['all', 'Tous'], ['cardio', M.cardio], ...Object.entries(M).filter(([k]) => k !== 'cardio')].map(([k, v]) => `<button class="chip ${k === cur ? 'on' : ''}" data-act="${act}" data-m="${k}">${v}</button>`).join('');

/* ---------- accueil (v34 : celui d'avant la v33, à la demande du user ; + la bulle du coach, qui n'est plus un onglet) ---------- */
function vHome() {
  const now = Date.now(), ws = weekStart(now);
  const wk = db.sessions.filter(s => s.start >= ws);
  const days = new Set(wk.map(s => Math.round((dayStart(s.start) - ws) / 864e5)));
  const today = Math.round((dayStart(now) - ws) / 864e5);
  const plw = window.J2 && window.J2.plan ? window.J2.plan.weekMarks(ws) : [];
  const week = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return `<div class="${days.has(i) ? 'on' : ''} ${i === today ? 'today' : ''} ${plw[i] ? 'pl' : ''}">${l}<i>${d.getDate()}</i></div>`; }).join('');
  const vt = wk.reduce((x, s) => x + sessVol(s), 0), tt = wk.reduce((x, s) => x + (s.end - s.start) / 1000, 0), st = wk.reduce((x, s) => x + workSets(s), 0);
  const mc = {};
  for (const s of wk) for (const it of s.items) { const e = exById(it.ex), m = e.muscle, n = it.sets.filter(x => x.t !== 'w').length; if (m && n && !isCar(e)) mc[m] = (mc[m] || 0) + n; }
  const wc = carOf(wk), [wv, wl] = volOrReps(wk), wcar = wv === '–' && wc.sec > 0;
  const ms = Object.entries(mc).sort((a, b) => b[1] - a[1]), mx = ms.length ? ms[0][1] : 1;
  const last = db.sessions[db.sessions.length - 1];
  const a = db.active;
  const inProg = new Set(db.programs.flatMap(p => p.rids)), rts = db.routines.filter(r => !inProg.has(r.id));   /* les séances des programmes sont dans leur carte */
  return `
  ${head('J2<em>shape</em>', `<button class="icb f" data-act="nav" data-to="aide" aria-label="Comment ça marche">?</button><button class="icb f" data-act="nav" data-to="set" aria-label="Réglages">${ic('gear')}</button>`, { coach: true, small: 'J2<em>shape</em>', cls: 'brand', sub: `${esc(cap(new Date(now).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })))} · semaine ${isoWeek(now)}` })}
  ${hook('homeStart')}
  ${hook('tip', 'nav33')}
  ${hook('homeTop')}
  <div class="card">
    <div class="lrow"><span class="lb ink">Cette semaine</span><span class="dim" style="font-size:13px">${plural(wk.length, 'séance')}</span></div>
    <div class="week">${week}</div>
    ${wk.length ? `<div class="kpis"><div><b>${wcar ? CAR.durTxt(wc.sec) : wv}</b><span>${wcar ? 'Cardio' : wl}</span></div><div><b>${st || !wc.sec ? st : wc.km ? fk(Math.round(wc.km * 10) / 10) + ' km' : wc.n}</b><span>${st || !wc.sec ? 'Séries' : wc.km ? 'Distance' : 'Blocs'}</span></div><div><b>${dur(tt)}</b><span>À la salle</span></div></div>${wc.sec && !wcar ? `<p class="wkcar">${ic('flame')}<span>+ <b>${CAR.durTxt(wc.sec)}</b> de cardio${wc.km ? ' · ' + fk(Math.round(wc.km * 10) / 10) + ' km' : ''}</span></p>` : ''}` : ''}
  </div>
  ${hook('homeQuick', ws)}
  ${a ? '' : hook('homePlan')}
  ${hook('homeDefi')}
  ${hook('homeFast')}
  ${a ? `<button class="btn wide start" data-act="nav" data-to="wk">Reprendre « ${esc(a.name)} »</button>` : `<button class="btn wide start" data-act="start">Démarrer une séance libre</button>`}
  ${hook('homeProg')}
  ${hook('homeMid')}
  <div class="sec"><span class="lb ink">Routines</span><button class="lk" data-act="nav" data-to="r/new">+ Nouvelle</button></div>
  <div class="stack">${rts.map(rtCard).join('') || (db.programs.length ? '' : '<div class="card empty"><b>Aucune routine</b>Crée ta routine, ou choisis un programme tout prêt.</div>')}</div>
  ${ms.length ? `<div class="sec"><span class="lb ink">Séries par muscle · semaine</span></div><div class="card mus">${ms.map(([m, n]) => `<span>${M[m]}</span><div class="bar"><i style="width:${Math.round(n / mx * 100)}%"></i></div><b>${n}</b>`).join('')}</div>` : ''}
  ${last ? `<div class="sec"><span class="lb ink">Dernière séance</span><button class="lk" data-act="nav" data-to="hist">Historique</button></div>${histCard(last)}` : ''}`;
}
/* ---------- onglet Muscu : ce qu'on lance (programme, routines, échauffements), le planning et la semaine ---------- */
function vMuscu() {
  const now = Date.now(), ws = weekStart(now), wk = db.sessions.filter(s => s.start >= ws);
  const tt = wk.reduce((x, s) => x + (s.end - s.start) / 1000, 0), st = wk.reduce((x, s) => x + workSets(s), 0);
  const mc = {};
  for (const s of wk) for (const it of s.items) { const e = exById(it.ex), m = e.muscle, n = it.sets.filter(x => x.t !== 'w').length; if (m && n && !isCar(e)) mc[m] = (mc[m] || 0) + n; }
  const wc = carOf(wk), [wv, wl] = volOrReps(wk), wcar = wv === '–' && wc.sec > 0;
  const ms = Object.entries(mc).sort((a, b) => b[1] - a[1]), mx = ms.length ? ms[0][1] : 1;
  const inProg = new Set(db.programs.flatMap(p => p.rids)), rts = db.routines.filter(r => !inProg.has(r.id));   /* les séances des programmes sont dans leur carte */
  const J2 = window.J2, pa = J2.prog && J2.prog.active(), n = J2.plan ? J2.plan.weekMarks(ws).filter(Boolean).length : 0;
  return `${suiviHead('muscu')}
  ${hook('muscuProg')}
  <div class="opts mu-org">${pa ? '' : `<button class="opt two" data-act="nav" data-to="prog">${ic('note')}<span style="flex:1">Programmes<small>Tout prêts, créés par toi ou par l’IA</small></span>${ic('right')}</button>`}
    <button class="opt two" data-act="nav" data-to="plan">${ic('cal')}<span style="flex:1">Planning<small>${n ? `${n} jour${n > 1 ? 's' : ''} prévu${n > 1 ? 's' : ''} cette semaine` : 'Remplis ta semaine type : l’accueil te dit quoi faire'}</small></span>${ic('right')}</button>${hook('muscuOrg')}</div>
  <div class="sec"><span class="lb ink">Routines</span><button class="lk" data-act="nav" data-to="r/new">+ Nouvelle</button></div>
  <div class="stack">${rts.map(rtCard).join('') || (db.programs.length ? '' : '<div class="card empty"><b>Aucune routine</b>Crée ta routine, ou choisis un programme tout prêt.</div>')}</div>
  ${hook('muscuQuick')}
  ${wk.length ? `<div class="sec"><span class="lb ink">Cette semaine</span><span class="dim" style="font-size:13px">${plural(wk.length, 'séance')}</span></div>
  <div class="card"><div class="kpis k0"><div><b>${wcar ? CAR.durTxt(wc.sec) : wv}</b><span>${wcar ? 'Cardio' : wl}</span></div><div><b>${st || !wc.sec ? st : wc.km ? fk(Math.round(wc.km * 10) / 10) + ' km' : wc.n}</b><span>${st || !wc.sec ? 'Séries' : wc.km ? 'Distance' : 'Blocs'}</span></div><div><b>${dur(tt)}</b><span>À la salle</span></div></div>${wc.sec && !wcar ? `<p class="wkcar">${ic('flame')}<span>+ <b>${CAR.durTxt(wc.sec)}</b> de cardio${wc.km ? ' · ' + fk(Math.round(wc.km * 10) / 10) + ' km' : ''}</span></p>` : ''}
    ${ms.length ? `<p class="lb mu-l">Séries par muscle</p><div class="mus">${ms.map(([m, k]) => `<span>${M[m]}</span><div class="bar"><i style="width:${Math.round(k / mx * 100)}%"></i></div><b>${k}</b>`).join('')}</div>` : ''}</div>` : ''}`;
}
function rtCard(r) {
  let lastR = null; for (let i = db.sessions.length - 1; i >= 0; i--) if (db.sessions[i].routine === r.id) { lastR = db.sessions[i]; break; }
  return `<div class="card rt"><div class="t"><b class="h2">${esc(r.name)}</b><p>${r.items.map(x => esc(exById(x.ex).name)).join(' · ') || 'Aucun exercice'}</p><p>${plural(r.items.length, 'exercice')} · ${lastR ? 'faite ' + ago(lastR.start) : 'jamais faite'}</p></div>
    <button class="icb ed" data-act="nav" data-to="r/${r.id}" aria-label="Modifier ${esc(r.name)}">${ic('edit')}</button>
    <button class="go" data-act="start" data-id="${r.id}" aria-label="Démarrer ${esc(r.name)}">→</button></div>`;
}
/* séances au poids du corps : pas de « 0 kg », on compte les reps */
const repsOf = s => s.items.reduce((n, it) => n + it.sets.reduce((a, x) => a + (x.t !== 'w' && x.r > 0 ? x.r : 0), 0), 0);
function volOrReps(L) { const v = L.reduce((x, s) => x + sessVol(s), 0); if (v > 0) return [vol(v), 'Volume']; const r = L.reduce((x, s) => x + repsOf(s), 0); return [r ? fk(r) : '–', 'Reps']; }
function histCard(s) {
  const pr = (prPass().by[s.id] || {}).count || 0, d = new Date(s.start), [vv, vl] = volOrReps([s]), ws = workSets(s), cs = carOf([s]).sec;
  return `<button class="card hs" data-act="nav" data-to="s/${s.id}"><div class="date"><span class="ser">${d.getDate()}</span><span>${DF.wd.format(d).replace('.', '')}</span></div>
  <div class="t"><b>${esc(s.name)}</b>${pr ? `<span class="pr">${pr} PR</span>` : ''}<p class="m">${dur((s.end - s.start) / 1000)}${vv !== '–' ? ' · ' + vv + (vl === 'Reps' ? ' reps' : '') : ''}${ws || !cs ? ` · ${ws} séries` : ''}${cs ? ' · cardio ' + CAR.durTxt(cs) : ''}</p>
  <ul>${s.items.slice(0, 5).map(it => { const e = exById(it.ex); return isCar(e) ? `<li>${esc(e.name)} <i>· ${esc(CAR.sumTxt(it.sets, e))}</i></li>` : `<li>${it.sets.length} × ${esc(e.name)} <i>· ${bestSetTxt(it, e)}</i></li>`; }).join('')}${s.items.length > 5 ? `<li class="dim">+ ${s.items.length - 5} autres</li>` : ''}</ul></div></button>`;
}

/* ---------- séance en cours ---------- */
function autoName(t = Date.now()) { const h = new Date(t).getHours(); return h < 11 ? 'Séance du matin' : h < 14 ? 'Séance du midi' : h < 18 ? 'Séance de l’après-midi' : 'Séance du soir'; }
function newItem(exId, n, target) {
  const L = lastItem(exId);
  let sets;
  const car = isCar(exById(exId));
  if (n) { const warm = L ? L.it.sets.filter(x => x.t === 'w').length : 0, nn = car && L && warm === L.it.sets.length ? 0 : n; sets = [...Array(warm)].map(() => blankSet('w')).concat([...Array(nn)].map(() => blankSet('n'))); }
  else if (L) sets = L.it.sets.map(x => blankSet(x.t || 'n'));
  else sets = car ? [blankSet()] : [blankSet(), blankSet(), blankSet()];
  return { ex: exId, target: target || '', sets };
}
let askedPersist = false;
function startWorkout(rid) {
  if (db.active) { go('wk'); return; }
  const r = rid && db.routines.find(x => x.id === rid);
  db.active = { id: uid(), name: r ? r.name : autoName(), routine: r ? r.id : null, start: Date.now(), items: [] };
  if (r) r.items.forEach(x => { const it = newItem(x.ex, x.sets, x.reps); if (x.rest > 0) it.rest = x.rest; db.active.items.push(it); });
  if (!askedPersist && navigator.storage && navigator.storage.persist) { askedPersist = true; navigator.storage.persist().catch(() => {}); }
  unlockAudio(); save(true); go('wk');
}
let nxs = null;   /* prochaine série à faire { ii, si } : mise en avant dans la séance */
function vWorkout() {
  const a = db.active, ed = !!a.editing;
  nxs = null;
  if (!ed) for (let i = 0; i < a.items.length && !nxs; i++) { const j = a.items[i].sets.findIndex(s => !s.done); if (j >= 0) nxs = { ii: i, si: j }; }
  const done = a.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0), tot = a.items.reduce((n, it) => n + it.sets.length, 0);
  const onlyCar = a.items.length > 0 && a.items.every(it => isCar(exById(it.ex)));   /* que du cardio : des blocs, pas des séries */
  return `
  <div class="wkh" id="wkh">
    <button class="icb" data-act="nav" data-to="home" aria-label="Réduire la séance">${ic('down')}</button>
    <button class="ttl" data-act="${ed ? 'wkWhen' : 'rename'}" aria-label="${ed ? 'Nom, jour et heures de la séance' : 'Renommer la séance'}"><b>${esc(a.name)}</b><span class="num">${ed ? esc(`${DF.short.format(a.start)} · ${DF.time.format(a.start)}–${DF.time.format(a.end)}`) : `Séance · <span data-tk="el">${clock((Date.now() - a.start) / 1000)}</span>`}</span></button>
    <button class="fin" data-act="finish">${ed ? (a.retro ? 'Ajouter' : 'Enregistrer') : 'Terminer'}</button>
  </div>
  ${hook('tip', 'wk3')}
  ${ed ? '' : hook('wkTop')}
  <div class="lrow wkl"><span class="lb">${ed ? (a.retro ? 'Séance passée' : 'Modification') : 'En cours'}</span><span class="lb">${plural(a.items.length, 'exercice')}</span><span class="lb num">${done}/${tot} ${onlyCar ? 'blocs' : 'séries'}</span></div>
  ${ed && tot > done ? `<div class="pa-all"><span>${a.retro ? 'Coche ✓ les séries faites. Gris = ta dernière fois avant ce jour-là.' : 'Les séries pas cochées ne seront pas gardées.'}</span><button class="ghost sm" data-act="pastAll">Tout cocher</button></div>` : ''}
  ${a.items.map(excCard).join('') || '<div class="card empty"><b>Séance vide</b>Ajoute ton premier exercice.</div>'}
  <div class="wk-end">
    <button class="btn wide" data-act="addEx">Ajouter des exercices</button>
    <button class="ghost wide red" data-act="discard">${ed ? (a.retro ? 'Ne pas ajouter cette séance' : 'Annuler les modifications') : 'Abandonner la séance'}</button>
  </div>`;
}
/* une ligne par série : numéro (touche = type de série / supprimer), valeurs (grises = proposées, touche = pavé), ✓.
   Le nom ouvre « comment faire » ; repos, note, objectif… sont dans « … ». */
function excCard(it, ii) {
  const a = db.active, e = exById(it.ex), car = isCar(e);
  const L = lastFor(it.ex), C = colsOf(e, it, L);
  const flags = itemFlags(e, it.sets, prBase(it.ex), s => s.done);
  const rows = it.sets.map((st, si) => {
    const ph = placeholder(it, si, L, e);
    const lab = flags[si] ? '🏆' : st.t === 'w' ? 'é' : st.t === 'd' ? 'd' : st.t === 'f' ? 'f' : setNumber(it, si);
    const cur = pad && pad.ii === ii && pad.si === si, nx = !cur && nxs && nxs.ii === ii && nxs.si === si;
    const cells = C.map(f => {
      const v = st[f], has = v != null, X = FX(e, f, C.length);
      const show = has ? X.cell(v) : (ph && ph[f] != null ? X.cell(ph[f]) : '–');
      return `<button class="fv ${has ? '' : 'ph'} ${cur && pad.f === f ? 'cur' : ''}" data-act="pad" data-f="${f}" aria-label="${X.aria}">${show}</button>`;
    }).join('');
    return `<div class="srow ${st.done ? 'done' : ''} ${cur ? 'edit' : ''} ${nx ? 'nx' : ''}" data-ii="${ii}" data-si="${si}">
      <button class="sn ${st.t !== 'n' ? st.t : ''} ${flags[si] ? 'rec' : ''}" data-act="setType" aria-label="${flags[si] ? 'Record. ' : ''}Type de série">${lab}</button>
      ${cells}<button class="ck" data-act="toggle" aria-label="Valider la série">${ic('check')}</button></div>`;
  }).join('');
  const rest = restOf(it), rp = rest ? `repos <b>${restTxt(rest)}</b>` : 'sans repos';
  const tg = car ? `${it.target ? `Objectif <b>${esc(it.target)}${/\d$/.test(it.target) ? ' min' : ''}</b> · ` : ''}${rest ? rp + ' · ' : ''}<button class="mlk" data-act="carCols" data-id="${e.id}">Tu notes : ${esc(CAR.colsTxt(e))} ›</button>`
    : it.target ? `Objectif <b>${esc(it.target)}${/\d$/.test(it.target) && e.type !== 'dur' ? ' reps' : ''}</b> · ${rp}` : rp.charAt(0).toUpperCase() + rp.slice(1);
  const last = L && lastTxt(L.it, e);
  return `<section class="exc" data-ii="${ii}">
    <div class="hd"><button class="nm" data-act="exHow" data-id="${e.id}"><b>${esc(e.name)}</b><span>${car ? 'Cardio' : (M[e.muscle] || '') + (e.equip ? ' · ' + EQ[e.equip] : '')}</span></button>
      <button class="icb" data-act="exMenu" aria-label="Options de l’exercice">${ic('dots')}</button></div>
    <p class="meta">${tg}${last ? `<br>La dernière fois (${ago(L.s.start)}) : <b>${last}</b>` : ''}</p>
    ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
    <div class="sets${car ? ' car' : ''}${C.length > 3 ? ' n4' : ''}" style="--n:${C.length}"><div class="srow th"><span>${car ? 'Bloc' : 'Série'}</span>${C.map(f => `<span>${FX(e, f, C.length).col}</span>`).join('')}<span></span></div>${rows}</div>
    <button class="addset" data-act="addSet">${car ? '+ Ajouter un bloc' : '+ Ajouter une série'}</button>
  </section>`;
}
const pos = el => { const r = el.closest('[data-si]'); return { ii: +el.closest('[data-ii]').dataset.ii, si: r ? +r.dataset.si : -1 }; };
function toggleSet(ii, si) {
  const a = db.active, it = a.items[ii], st = it && it.sets[si]; if (!st) return;
  const e = exById(it.ex);
  unlockAudio();
  if (st.done) { st.done = false; const t = db.timer; if (t && t.ex === it.ex && t.si === si) db.timer = null; save(true); update(); return; }
  const ph = placeholder(it, si, lastFor(it.ex), e);
  for (const f of fieldsOf(e)) if (st[f] == null && ph && ph[f] != null) st[f] = ph[f];
  const cm = isCar(e) ? fieldsOf(e).find(f => !(st[f] > 0) && !(st[f] === 0 && FX(e, f).lo === 0)) : null;   /* cardio : chaque réglage noté */
  if (cm || !valid(st, e)) { const miss = cm || fieldsOf(e).find(f => f === 'w' ? (e.type === 'wr' && st.w == null) : !(st[f] > 0)) || fieldsOf(e)[0]; openPad(ii, si, miss); return; }   /* le pavé pose la question */
  const base = prBase(it.ex), before = itemFlags(e, it.sets, base, s => s.done).indexOf(true);
  st.done = true;
  const now = itemFlags(e, it.sets, base, s => s.done).indexOf(true);
  buzz(15);
  const last = !a.items.some(x => x.sets.some(s => !s.done)), R = restOf(it);
  if (!a.editing) { if (last) db.timer = null; else startRest(st.t === 'w' ? Math.min(R, WARM_REST) : R, it.ex, si, st.t === 'w'); }
  save(true); closePad(); render();
  if (now === si && before !== si) toast(`Record · ${e.name} · ${isCar(e) ? CAR.recTxt(st) : setTxt(st, e)}`, 'gold');
  else if (last && !a.editing) toast(a.items.every(x => isCar(exById(x.ex))) ? 'Tout est fait 💪' : 'Toutes les séries sont faites 💪', '', { label: 'Terminer', fn: () => A.finish() });
}

/* ---------- pavé de saisie : UNE question à la fois (le poids, puis les reps), grosses touches, sans clavier système.
   Une case : − / + (pas écrit sur le bouton) ou les chiffres ; un seul bouton en bas (« Suivant » puis « Valider »). ---------- */
let pad = null;
function openPad(ii, si, f) {
  const it = db.active.items[ii], e = exById(it.ex), C = colsOf(e, it, lastFor(it.ex));
  pad = { ii, si, f: C.includes(f) ? f : C[0], buf: '', fresh: true };
  document.body.classList.add('pad');
  update();
  requestAnimationFrame(() => {
    const row = app.querySelector(`.srow[data-ii="${ii}"][data-si="${si}"]`); if (!row) return;
    const r = row.getBoundingClientRect(), limit = innerHeight - $('#pad').offsetHeight - 14;
    if (r.bottom > limit) scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
    else if (r.top < 80) scrollBy({ top: r.top - 90, behavior: 'smooth' });
  });
}
function closePad() { if (!pad) return; pad = null; document.body.classList.remove('pad'); $('#pad').hidden = true; }
function padCtx() { const a = db.active; if (!pad || !a) return null; const it = a.items[pad.ii], st = it && it.sets[pad.si]; if (!st) return null; const e = exById(it.ex); const L = lastFor(it.ex), pv = prevOf(it, pad.si, L); return { a, it, st, e, pv, L, ph: placeholder(it, pad.si, L, e), cols: colsOf(e, it, L) }; }
const stepOf = f => f === 'w' ? db.settings.step : f === 'r' ? 1 : 15;
const rawOf = (v, f) => f === 'w' ? String(v).replace('.', ',') : String(v);
const key = n => `<button data-act="padKey" data-k="${n}">${n}</button>`;
const PADQ = { w: e => e.type === 'bw' ? 'Combien de kg de lest ?' : 'Combien de kg ?', r: () => 'Combien de répétitions ?', d: () => 'Combien de secondes ?' };
const PADU = { w: 'kg', r: 'reps', d: 's' }, PADN = { w: 'le poids', r: 'les reps', d: 'la durée' };
/* ligne d'aide sous la valeur (toujours là : le pavé garde la même hauteur d'une question à l'autre) */
function padInfo(c) {
  const { e, it, f } = c, T = s => `<span class="t">${s}</span>`;
  if (isCar(e)) {   /* cardio : à quoi correspond le réglage ; la durée tapée en minutes est traduite (2,5 → 2 min 30) */
    const v = c.st[f] ?? (c.ph ? c.ph[f] : null), more = `<button class="plk" data-act="carCols" data-id="${e.id}">+ Réglage</button>`;
    if (f === 'd' && v > 0 && v % 60) return T('= <b>' + CAR.durTxt(v) + '</b>') + more;
    if (f === 'd' && it.target) return T(`Objectif <b>${esc(it.target)}${/\d$/.test(it.target) ? ' min' : ''}</b>`) + more;
    return T(esc(FX(e, f).h)) + more;
  }
  if (f === 'w') {
    const calc = hook('padCalc', c);   /* barre, EZ, Smith, presse : les disques à mettre (exinfo.js) */
    if (calc) return calc;
    if (e.type === 'bw') return T('Le poids ajouté : ceinture, gilet, haltère…');
    if (e.equip === 'halteres' || e.equip === 'kb') return T(`Le poids d’${e.equip === 'kb' ? 'une seule kettlebell' : 'un seul haltère'}`);
    if (e.equip === 'machine' || e.equip === 'poulie') return T('Le poids choisi sur la machine');
    return '';
  }
  const tg = it.target ? `Objectif <b>${esc(it.target)}${/\d$/.test(it.target) && f === 'r' ? ' reps' : ''}</b>` : f === 'd' ? 'Le temps tenu, en secondes' : 'Compte les répétitions bien faites';
  return T(tg) + (f === 'r' && e.type === 'bw' && !c.cols.includes('w') ? '<button class="plk" data-act="padLest">+ Lest</button>' : '');
}
function renderPad() {
  const el = $('#pad'), c = padCtx();
  if (!c) { el.hidden = true; return; }
  const { it, st, e, pv, ph, cols: C } = c;
  if (!C.includes(pad.f)) pad.f = C[0];
  const f = pad.f, k = C.indexOf(f), last = k === C.length - 1, X = FX(e, f), car = isCar(e);
  let txt, cls = '';
  if (!pad.fresh) txt = pad.buf || '0';
  else if (st[f] != null) { txt = X.raw(st[f]); cls = 'fr'; }
  else if (ph && ph[f] != null) { txt = X.raw(ph[f]); cls = 'ph'; }
  else { txt = '–'; cls = 'ph'; }
  const sl = X.sl;
  /* question précédente (le poids) rappelée en haut à droite : la toucher pour y revenir */
  const pf = k > 0 ? C[k - 1] : null, pvv = pf ? st[pf] ?? (ph ? ph[pf] : null) : null, XP = pf ? FX(e, pf) : null;
  const back = pf ? `<button class="pbk" data-act="padF" data-f="${pf}" aria-label="Changer ${XP.nm}">${pvv != null ? XP.back(pvv) : '– ' + XP.u}${ic('edit')}</button>` : '';
  const N = it.sets.filter(s => s.t !== 'w').length;
  el.innerHTML = `<div class="ph"><div class="t"><b>${esc(e.name)}</b><span>${st.t === 'w' ? 'Échauffement' : car ? (N > 1 ? `Bloc ${setNumber(it, pad.si)} sur ${N}` : 'Cardio') : `Série ${setNumber(it, pad.si)} sur ${N}`}${pv ? ' · la dernière fois ' + setTxt(pv, e) : ''}</span></div>
    <span class="rcw">${padRest()}</span>
    <button class="icb f" data-act="padClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="pq"><b>${X.q}</b>${back}</div>
    <div class="pv1"><button class="fm" data-act="padStep" data-v="-1" aria-label="${sl} de moins">−${sl}</button>
      <div class="fval"><b class="${cls}">${txt}</b><small>${X.u}</small></div>
      <button class="fm" data-act="padStep" data-v="1" aria-label="${sl} de plus">+${sl}</button></div>
    <div class="pinfo">${padInfo({ ...c, f })}</div>
    <div class="keys">${[7, 8, 9, 4, 5, 6, 1, 2, 3].map(key).join('')}<button data-act="padKey" data-k="," ${X.dec ? '' : 'disabled'} aria-label="Virgule">,</button>${key(0)}<button data-act="padKey" data-k="del" aria-label="Effacer">${ic('del')}</button></div>
    <button class="ok" data-act="padOk">${last ? (st.done ? 'OK' : car ? 'Valider ✓' : 'Valider la série ✓') : `Suivant : ${FX(e, C[k + 1]).nm} ›`}</button>`;
  el.hidden = false; tick();
  document.body.style.setProperty('--padh', el.offsetHeight + 20 + 'px');   /* on peut faire défiler la dernière série au-dessus du pavé */
}
function padPress(k) {
  const c = padCtx(); if (!c) return;
  const { st } = c, f = pad.f, X = FX(c.e, f);
  let b = pad.fresh ? '' : pad.buf;
  if (k === 'del') { if (pad.fresh) b = st[f] != null ? X.raw(st[f]) : ''; b = b.slice(0, -1); }
  else if (k === ',') { if (!X.dec || b.includes(',')) return; b = (b || '0') + ','; }
  else {
    const nb = (b === '0' ? '' : b) + k;
    if (nb.replace(',', '').length > 5) return;
    if (nb.includes(',') && nb.split(',')[1].length > X.dec) return;
    b = nb;
  }
  pad.buf = b; pad.fresh = false;
  st[f] = b === '' ? null : X.fromP(parseFloat(b.replace(',', '.')));
  save(); update();
}

/* ---------- feuilles ---------- */
let sheetRes = null;
function openSheet(html, cls = '') {
  closeSheet();
  const w = $('#sheets');
  w.innerHTML = `<div class="scrim" data-act="sheetClose"></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  return w.querySelector('.sheet');
}
let sheetCleanup = null;
function closeSheet() { if (sheetCleanup) { const f = sheetCleanup; sheetCleanup = null; try { f(); } catch (e) { /* rien */ } } const r = sheetRes; sheetRes = null; $('#sheets').innerHTML = ''; if (r) r(null); }
function resolveSheet(v) { const r = sheetRes; sheetRes = null; closeSheet(); if (r) r(v); }
/* glisser une feuille vers le bas pour la fermer, comme sur iPhone (v31 : « quand on appuie sur + on ne peut pas retirer la page
   en swipant vers le bas »). Depuis la poignée / le titre, ou n'importe où quand le contenu est tout en haut. Les feuilles du haut
   (saisie au clavier) et les gestes horizontaux (rangées de puces) ne sont pas concernés. */
let sw = null;
function scrollBox(el, stop) {
  for (let n = el; n && n !== stop.parentNode; n = n.parentNode) {
    if (n.nodeType !== 1) continue;
    if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
}
document.addEventListener('touchstart', e => {
  sw = null;
  if (e.touches.length !== 1 || !e.target.closest) return;
  const s = e.target.closest('#sheets .sheet');
  if (!s || s.classList.contains('top') || e.target.closest('input, textarea, select, [contenteditable], .noswipe')) return;
  const head = !!e.target.closest('.grab, .sh'), sc = head ? null : scrollBox(e.target, s);
  if (sc && sc.scrollTop > 0) return;
  sw = { s, sc, y0: e.touches[0].clientY, x0: e.touches[0].clientX, t0: Date.now(), dy: 0, on: false, scrim: s.previousElementSibling };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const t = e.touches[0], dy = t.clientY - sw.y0, dx = t.clientX - sw.x0;
  if (!sw.on) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { sw = null; return; }   /* geste horizontal */
    if (dy < -4) { sw = null; return; }   /* vers le haut : on laisse défiler */
    if (dy < 8) return;
    if (sw.sc && sw.sc.scrollTop > 0) { sw = null; return; }
    sw.on = true; sw.s.style.transition = 'none'; sw.s.style.animation = 'none';
  }
  if (e.cancelable) e.preventDefault();
  sw.dy = Math.max(0, dy - 8); sw.tl = Date.now();
  sw.s.style.transform = `translateY(${sw.dy}px)`;
  if (sw.scrim) sw.scrim.style.opacity = String(Math.max(0.15, 1 - sw.dy / Math.max(240, sw.s.offsetHeight)));
}, { passive: false });
function swEnd() {
  const g = sw; sw = null; if (!g || !g.on) return;
  const s = g.s, v = g.dy / Math.max(1, Date.now() - g.t0), H = s.offsetHeight || 400;
  if (g.dy > Math.min(140, H * 0.3) || (v > 0.5 && g.dy > 40)) {
    s.style.transition = 'transform .2s cubic-bezier(.3,.6,.4,1)'; s.style.transform = `translateY(${H + 40}px)`;
    if (g.scrim) { g.scrim.style.transition = 'opacity .2s'; g.scrim.style.opacity = '0'; }
    setTimeout(() => { if (s.isConnected) closeSheet(); }, 200);
  } else {
    s.style.transition = 'transform .25s var(--m-sheet)'; s.style.transform = '';
    if (g.scrim) { g.scrim.style.transition = 'opacity .25s'; g.scrim.style.opacity = ''; }
    setTimeout(() => { if (s.isConnected) s.style.transition = ''; }, 280);
  }
}
document.addEventListener('touchend', swEnd);
document.addEventListener('touchcancel', swEnd);
function ask(title, text, ok = 'Confirmer', danger = false) {
  return new Promise(res => {
    openSheet(`<div class="sh"><b class="h2">${esc(title)}</b></div>${text ? `<p class="tx">${esc(text)}</p>` : ''}<div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain ${danger ? 'red' : ''}" data-act="askOk">${esc(ok)}</button></div>`);
    sheetRes = res;
  });
}
function promptText(title, value = '', o = {}) {
  return new Promise(res => {
    const s = openSheet(`<div class="sh"><b class="h2">${esc(title)}</b></div>${o.multi
      ? `<textarea class="inp" id="pt" placeholder="${esc(o.ph || '')}">${esc(value)}</textarea>`
      : `<input class="inp" id="pt" type="text" value="${esc(value)}" placeholder="${esc(o.ph || '')}" enterkeyhint="done" autocomplete="off" ${o.mode ? `inputmode="${o.mode}"` : ''}>`}
      <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="ptOk">${esc(o.ok || 'Enregistrer')}</button></div>`, 'top');
    sheetRes = res;
    const i = s.querySelector('#pt'); i.focus();
    if (!o.multi) i.addEventListener('keydown', ev => { if (ev.key === 'Enter') A.ptOk(); });
  });
}
function pickRest(cur, title, top = '', foot = '') {
  return new Promise(res => {
    const PR = [30, 45, 60, 75, 90, 120, 150, 180, 210, 240, 300, 0];
    openSheet(`<div class="sh"><b class="h2">${esc(title)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>${top}<div class="presets">${PR.map(v => `<button class="${v === cur ? 'on' : ''}" data-act="restVal" data-v="${v}">${restLabel(v)}</button>`).join('')}</div>${foot ? `<div class="pr-ft">${foot}</div>` : ''}`);
    sheetRes = res;
  });
}
/* repos d'un exercice de la séance (menu « … » ou en touchant le temps du repos en cours) */
async function editRest(ii) {
  const a = db.active, it = a && a.items[ii]; if (!it) return;
  const e = exById(it.ex), t = db.timer, live = !!(t && !t.rang && !t.w && t.ex === it.ex);
  const rt = it.rest != null && a.routine ? db.routines.find(x => x.id === a.routine) : null, ri = rt && rt.items.find(x => x.ex === it.ex && x.rest > 0);
  const def = it.rest != null ? e.rest ?? defRest(e) : defRest(e);
  const v = await pickRest(restOf(it), 'Repos · ' + e.name,
    `<p class="tx">${ri ? `Gardé pour cet exercice dans « ${esc(rt.name)} »` : 'Gardé pour cet exercice, à chaque séance'}${live ? ' ; le repos en cours change aussi' : ''}.</p>`,
    `<button class="ghost wide" data-act="restVal" data-v="-1">Repos par défaut (${restLabel(def)})</button>${a.editing || live ? '' : `<button class="ghost wide" data-act="restVal" data-v="-2">Lancer ce repos maintenant</button>`}`);
  if (v == null) return;
  if (v === 'now') { if (restOf(it)) startRest(restOf(it), it.ex); save(); return; }
  if (it.rest != null) { if (v === 'default') { delete it.rest; if (ri) delete ri.rest; } else { it.rest = v; if (ri) ri.rest = v; } }
  else e.rest = v === 'default' ? null : v;
  if (live) retime(restOf(it));
  save(); update();
}
/* recherche d'exercices : synonymes, ordre des mots libre, sans accents */
const ALIAS = window.J2_ALIASES || {};
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function exScore(e, q) {
  const toks = q.split(/\s+/).filter(Boolean); if (!toks.length) return 1;
  const name = norm(e.name), al = norm(ALIAS[e.id] || ''), all = name + ' ' + al + ' ' + norm((M[e.muscle] || '') + ' ' + (EQ[e.equip] || ''));
  let sc = 0;
  for (const t of toks) {
    const w = new RegExp('(^|[^a-z0-9])' + reEsc(t));
    if (name.startsWith(t)) sc += 4; else if (w.test(name)) sc += 3; else if (w.test(al)) sc += 2.5; else if (all.includes(t)) sc += 1; else return 0;
  }
  return sc - name.length / 200;
}
function searchEx(q, m = 'all') {
  const nq = norm(String(q || '').trim());
  return db.exercises.filter(e => m === 'all' || e.muscle === m).map(e => [e, exScore(e, nq)]).filter(x => x[1] > 0)
    .sort((a, b) => nq ? b[1] - a[1] : a[0].name.localeCompare(b[0].name, 'fr')).map(x => x[0]);
}
/* « squat 4x8 100, dc 3x10 60kg, tractions » → exercices + séries pré-remplies */
function parseQuick(text) {
  return String(text || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).map(seg => {
    let rest = ' ' + seg + ' ', sets = null, reps = null, w = null, m;
    if ((m = rest.match(/(\d+)\s*[x×*]\s*(\d+)/i))) { sets = Math.min(+m[1], 12); reps = +m[2]; rest = rest.replace(m[0], ' '); }
    if ((m = rest.match(/(\d+(?:[.,]\d+)?)\s*kg/i)) || (m = rest.match(/[@à]\s*(\d+(?:[.,]\d+)?)/i)) || (sets && (m = rest.match(/\s(\d+(?:[.,]\d+)?)\s/)))) { w = parseFloat(m[1].replace(',', '.')); rest = rest.replace(m[0], ' '); }
    const q = rest.replace(/\s+/g, ' ').trim();
    return { seg, q, sets, reps, w, ex: q ? searchEx(q)[0] || null : null };
  });
}
const spec = x => typeof x === 'string' ? { id: x } : x;
function itemFromSpec(x) {
  const sp = spec(x), it = newItem(sp.id, sp.sets || null);
  if (sp.reps || sp.w != null) it.sets.forEach(st => { if (st.t === 'w') return; if (sp.reps) st.r = sp.reps; if (sp.w != null) st.w = sp.w; });
  return it;
}

/* sélecteur d'exercices */
let pk = null;
/* o.top = ids montrés en premier (« Les classiques ») ; o.mx = choix pour « Noter un max » (ton record sous chaque nom, toucher = fiche du max) */
function pickExercises(multi = true, title = 'Ajouter des exercices', o = {}) {
  return new Promise(res => {
    pk = { sel: [], q: '', m: o.m || 'all', multi, top: o.top || null, mx: o.mx || '' };
    openSheet(`<div class="pk-top"><div class="sh"><b class="h2">${esc(title)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <div class="search">${ic('search')}<input class="inp" type="search" placeholder="Rechercher" data-in="pkq" autocomplete="off" aria-label="Rechercher un exercice"></div>
      <div class="chips" style="margin-top:10px" id="pkm">${chips('pkm', pk.m)}</div>${multi ? `<p class="pk-tip">Astuce : tape « squat 4x8 100, dc 3x10 60 » pour tout ajouter d’un coup.</p>` : ''}${hook('pickerTools', multi)}</div>
      <div class="pk-list" id="pkl"></div><div class="pk-foot" id="pkf"></div>`, 'full');
    sheetRes = res; pkRender();
  });
}
const exSub = e => isCar(e) ? 'Cardio · ' + CAR.colsTxt(e) : `${M[e.muscle] || ''} · ${EQ[e.equip] || ''}`;
function pkSub(e) {
  if (isCar(e)) return exSub(e);
  const b = pk.mx && prPass().best[e.id];
  const t = !b || !b.n ? '' : e.type === 'dur' ? (b.d ? clock(b.d) : '') : e.type === 'bw' ? (b.r ? b.r + ' reps' : '') : (b.w ? fk(b.w) + ' kg' : '');
  return t ? 'Record : ' + t : `${M[e.muscle] || ''} · ${EQ[e.equip] || ''}`;
}
function pkRow(e) { const on = pk.sel.includes(e.id); return `<button class="xr ${on ? 'on' : ''}" data-act="${pk.mx ? 'mxPickGo' : 'pkTog'}" data-id="${e.id}"><div class="t"><b>${esc(e.name)}</b><span>${pkSub(e)}</span></div>${pk.multi ? `<span class="ck2">${on ? ic('check') : ''}</span>` : `<span class="ar">${ic('right')}</span>`}</button>`; }
function pkRender() {
  const q = norm(pk.q);
  let h = '';
  const Q = pk.multi ? parseQuick(pk.q) : [];
  pk.quick = (Q.length > 1 || Q.some(x => x.sets || x.w != null)) ? Q : null;
  if (pk.quick) {
    const ok = pk.quick.filter(x => x.ex).length;
    h += '<p class="lb grp">Ajout rapide</p>' + pk.quick.map((x, i) => x.ex
      ? `<div class="xr qk"><div class="t"><b>${esc(x.ex.name)}</b><span>${x.sets ? x.sets + ' × ' + (x.reps || '?') : 'séries habituelles'}${x.w != null ? ' · ' + fk(x.w) + ' kg' : ''}</span></div><button class="ghost sm" data-act="pkQuick" data-i="${i}">Ajouter</button></div>`
      : `<div class="xr qk"><div class="t"><b>« ${esc(x.q || x.seg)} »</b><span>Pas dans ta liste</span></div><button class="ghost sm" data-act="newExQ" data-i="${i}">Créer</button></div>`).join('')
      + (ok > 1 ? `<button class="btn wide" style="margin:10px 0 4px" data-act="pkQuickAll">Tout ajouter (${ok})</button>` : '');
    $('#pkl').innerHTML = h; $('#pkf').innerHTML = ''; return;
  }
  const L = searchEx(pk.q, pk.m).filter(e => !pk.mx || !isCar(e));
  if (!q && pk.m === 'all') {
    const top = (pk.top || []).map(exById).filter(e => e.name !== GONE.name), rec = recentEx(8).filter(e => !top.includes(e) && (!pk.mx || !isCar(e)));
    if (top.length) h += '<p class="lb grp">Les classiques</p>' + top.map(pkRow).join('');
    if (rec.length) h += '<p class="lb grp">Récents</p>' + rec.map(pkRow).join('');
    if (top.length || rec.length) h += '<p class="lb grp">Tous les exercices</p>';
  }
  h += L.map(pkRow).join('') || '<div class="empty"><b>Aucun résultat</b>Crée-le ci-dessous.</div>';
  h += `<button class="ghost wide" style="margin-top:14px" data-act="newEx">+ Créer ${pk.q ? '« ' + esc(pk.q) + ' »' : 'un exercice'}</button>`;
  $('#pkl').innerHTML = h;
  $('#pkf').innerHTML = pk.multi && pk.sel.length ? `<button class="btn wide" data-act="pkOk">Ajouter ${plural(pk.sel.length, 'exercice')}</button>` : '';
}
let xfEdit = null;
function exForm(name = '', ed = null) {
  return new Promise(res => {
    const used = ed && db.sessions.some(s => s.items.some(it => it.ex === ed.id));
    const opt = (o, cur) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
    openSheet(`<div class="sh"><b class="h2">${ed ? 'Modifier l’exercice' : 'Nouvel exercice'}</b></div>
      <label class="field-l" for="xf-n">Nom</label><input class="inp" id="xf-n" type="text" value="${esc(ed ? ed.name : name)}" placeholder="ex. Développé couché prise large" autocomplete="off">
      <label class="field-l" for="xf-m">Muscle principal</label><select class="inp" id="xf-m">${opt(M, ed ? ed.muscle : 'pecs')}</select>
      <label class="field-l" for="xf-e">Matériel</label><select class="inp" id="xf-e">${opt(EQ, ed ? ed.equip : 'machine')}</select>
      <label class="field-l" for="xf-t">Mesure${used ? ' (bloquée : déjà dans l’historique)' : ''}</label><select class="inp" id="xf-t" ${used ? 'disabled' : ''}>${opt(TYPES, ed ? ed.type : 'wr')}</select>
      <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="xfOk">${ed ? 'Enregistrer' : 'Créer'}</button></div>`, 'top');
    sheetRes = res; xfEdit = ed;
  });
}
/* cardio : ce qu'on note à chaque bloc (la durée toujours, 3 réglages de plus au maximum), gardé pour l'exercice */
const carColsOpts = e => { const m = CAR.mOf(e), C = CAR.cols(e); return m.F.map(f => { const D = CAR.fd(e, f), on = C.includes(f), dis = f === 'd' || (!on && C.length >= CAR.MAXC);
  return `<button class="opt" data-act="carTg" data-id="${e.id}" data-f="${f}" ${dis ? 'disabled' : ''} aria-pressed="${on}"><span style="flex:1">${D.L}${f === 'd' ? '<small>toujours notée</small>' : D.u ? `<small>${esc(D.u)}</small>` : ''}</span>${on ? ic('check') : ''}</button>`; }).join(''); };
function carColsSheet(id) {
  const e = exById(id); if (!isCar(e)) return;
  const back = pad && db.active ? { ii: pad.ii, si: pad.si, f: pad.f } : null; closePad();
  openSheet(`<div class="sh"><b class="h2">Ce que tu notes</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(e.name)} : coche ce que tu veux noter à chaque bloc, comme sur l’écran de la machine (${CAR.MAXC - 1} réglages au plus, en plus de la durée). Gardé pour les prochaines fois.</p>
    <div class="opts" id="cco">${carColsOpts(e)}</div>
    <button class="btn wide" data-act="sheetClose" style="margin-top:14px">OK</button>`);
  sheetCleanup = () => { update(); if (back && db.active && db.active.items[back.ii]) requestAnimationFrame(() => openPad(back.ii, back.si, back.f)); };
}
function openStartSheet() {
  openSheet(`<div class="sh"><b class="h2">Démarrer</b></div><button class="btn wide" data-act="start">Séance libre</button>
    <div class="opts" style="margin-top:12px"><button class="opt two" data-act="pastNew">${ic('cal')}<span style="flex:1">Séance déjà faite<small>Oubliée ou faite avant l’app : jour, heures, séries</small></span>${ic('right')}</button><button class="opt two" data-act="mxNew">${ic('trophy')}<span style="flex:1">Noter un max<small>Un record que tu connais, même fait avant l’app</small></span>${ic('right')}</button>${hook('startOpts')}</div>
    ${db.routines.length ? `<p class="lb grp" style="margin:18px 4px 8px">Routines</p><div class="opts">${db.routines.map(r => `<button class="opt two" data-act="start" data-id="${r.id}"><span style="flex:1">${esc(r.name)}<small>${plural(r.items.length, 'exercice')}</small></span>${ic('right')}</button>`).join('')}</div>` : ''}`);
}

/* ---------- fin de séance ---------- */
let updR = false;
const clean = s => { const o = { t: s.t || 'n' }; if (s.w != null) o.w = s.w; if (s.r != null) o.r = s.r; if (s.d != null) o.d = s.d; for (const k of CAR.K) if (s[k] != null) o[k] = s[k]; return o; };
function buildSession(a) {
  return { id: a.editing || a.id, name: a.name, routine: a.routine || null, start: a.start, end: a.editing ? a.end : Date.now(),
    items: a.items.map(it => ({ ex: it.ex, sets: it.sets.filter(s => s.done && valid(s, exById(it.ex))).map(clean) })).filter(it => it.sets.length) };
}
/* ce qui a changé entre la routine (séance d'un programme) et la séance faite : exercice remplacé / ajouté / retiré,
   nombre de séries, objectif. À la fin, « Garder ces changements pour la prochaine fois » est coché d'office. */
function rtDiff(r, a) {
  const nm = id => exById(id).name, R = r.items.map(x => x.ex), S = a.items.map(it => it.ex), out = [];
  const gone = R.filter(id => !S.includes(id)), added = S.filter(id => !R.includes(id)), n = Math.min(gone.length, added.length);
  for (let i = 0; i < n; i++) out.push(`${nm(gone[i])} → ${nm(added[i])}`);
  gone.slice(n).forEach(id => out.push('sans ' + nm(id)));
  added.slice(n).forEach(id => out.push('+ ' + nm(id)));
  for (const it of a.items) {
    const x = r.items.find(y => y.ex === it.ex); if (!x) continue;
    const ns = it.sets.filter(s => s.t !== 'w').length || 1;
    const car = isCar(exById(it.ex));
    if (ns !== x.sets) out.push(`${nm(it.ex)} : ${plural(ns, car ? 'bloc' : 'série')}`);
    if ((it.target || '') !== (x.reps || '')) out.push(`${nm(it.ex)} : ${it.target ? it.target + (/\d$/.test(it.target) ? (car ? ' min' : ' reps') : '') : 'sans objectif'}`);
  }
  if (!out.length && R.join('|') !== S.join('|')) out.push('exercices dans un autre ordre');
  return out;
}
function discardNow() { const a = db.active, ed = a && a.editing, re = a && a.retro; db.active = null; db.timer = null; closePad(); save(true); go(re ? 'hist' : ed ? 's/' + ed : 'home'); }

/* ---------- séance déjà faite (v37, user : « ajouter des séances que j'avais déjà faites, genre je mets le temps ») ----------
   Même écran que « Modifier » une séance : db.active.editing = id (+ retro = 1) → pas de chrono, pas de repos, valeurs grises =
   la dernière fois AVANT ce jour-là (lastFor), « Tout cocher ». commit la range à sa date (tri) : elle compte partout (historique,
   records, rangs, planning, dépense du jour = 5 MET × poids × durée). Début / fin modifiables aussi en modifiant une séance. */
let ps = null;   /* brouillon : { rid, day 'AAAA-MM-JJ', t0 'HH:MM', t1 'HH:MM', min, edit, t1Set } */
const dkeyL = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const hhmm = t => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const atHM = (day, hm) => { const [y, m, d] = day.split('-').map(Number), [H, M] = String(hm || '').split(':').map(Number); return new Date(y, m - 1, d, H || 0, M || 0).getTime(); };
function usualMin(rid) {   /* durée habituelle : médiane des 5 dernières séances de cette routine (ou de toutes), sinon 1 h */
  const L = db.sessions.filter(s => s.end && (!rid || s.routine === rid)).slice(-5).map(s => Math.round((s.end - s.start) / 6e4)).filter(m => m >= 10 && m <= 240).sort((a, b) => a - b);
  return L.length ? Math.max(10, Math.round(L[L.length >> 1] / 5) * 5) : 60;
}
/* fin avant le début = finie après minuit */
function psWhen() { const s = atHM(ps.day, ps.t0); let e = atHM(ps.day, ps.t1); if (e <= s) e += 864e5; return { s, e, min: Math.round((e - s) / 6e4) }; }
function psErr(w) {
  if (!/^\d{4}-\d\d-\d\d$/.test(ps.day || '') || !ps.t0 || !ps.t1 || !isFinite(w.s) || !isFinite(w.e)) return 'Choisis le jour, le début et la fin';
  if (w.min < 5) return 'Au moins 5 minutes';
  if (w.min > 300) return 'Plus de 5 h : vérifie le début et la fin';
  if (w.e > Date.now() + 6e4) return 'Cette heure-là n’est pas encore passée';
  return '';
}
function psTxt() {
  const w = psWhen(), err = psErr(w); if (err) return `<b class="red">${err}</b>`;
  const ex = ps.edit && db.active ? db.active.editing : null, o = db.sessions.find(x => x.id !== ex && x.end && x.start < w.e && x.end > w.s), k = burnKcal(w.min * 60);
  return `Durée : <b>${dur(w.min * 60)}</b>${dkeyL(w.e) !== ps.day ? ' (finie le lendemain)' : ''}${k ? ` · ≈ ${k} kcal dépensées` : ''}${o ? `<br><b class="red">Tu as déjà « ${esc(o.name)} » à ce moment-là.</b>` : ''}`;
}
function pastSheet(o = {}) {
  if (db.active) { toast(db.active.editing ? 'Termine d’abord la modification en cours' : 'Une séance est déjà en cours'); go('wk'); return; }
  const today = dkeyL(Date.now()), early = new Date().getHours() < 5;   /* avant 5 h du matin : sûrement la séance d'hier soir */
  const day = /^\d{4}-\d\d-\d\d$/.test(o.day || '') && o.day <= today ? o.day : early ? dkeyL(Date.now() - 864e5) : today, m = usualMin(null);
  let t0, t1;
  if (day === today) { const e = Math.floor(Date.now() / 3e5) * 3e5; t1 = hhmm(e); t0 = hhmm(Math.max(dayStart(e), e - m * 6e4)); }
  else { t0 = (db.plan && /^\d\d:\d\d$/.test(db.plan.time || '') && db.plan.time) || '18:00'; t1 = hhmm(atHM(day, t0) + m * 6e4); }
  ps = { rid: null, day, t0, t1, min: m, edit: false, t1Set: false };
  psRender();
}
function psRender() {
  const a = db.active, today = dkeyL(Date.now()), D3 = [[today, 'Aujourd’hui'], [dkeyL(Date.now() - 864e5), 'Hier'], [dkeyL(Date.now() - 2 * 864e5), 'Avant-hier']];
  openSheet(`<div class="sh"><b class="h2">${ps.edit && !a.retro ? 'Date et heure' : 'Séance déjà faite'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${ps.edit ? `<div class="opts"><button class="opt two" data-act="rename"><span style="flex:1">${esc(a.name)}<small>Nom de la séance</small></span>${ic('edit')}</button></div>`
      : `<p class="tx" style="margin-top:0">Oubliée, ou faite avant l’app : elle compte dans ton historique, tes records et ta dépense du jour.</p>
    <p class="lb grp ps-l">Quoi</p><div class="chips wrap ps-r">${[['', 'Séance libre'], ...db.routines.map(r => [r.id, r.name])].map(([id, n]) => `<button class="chip ${(ps.rid || '') === id ? 'on' : ''}" data-act="psR" data-id="${id}">${esc(n)}</button>`).join('')}</div>`}
    <p class="lb grp ps-l">Quand</p>
    <div class="chips wrap ps-r">${D3.map(([k, l]) => `<button class="chip ${ps.day === k ? 'on' : ''}" data-act="psDay" data-d="${k}">${l}</button>`).join('')}</div>
    <label class="ps-f"><span>Jour</span><input class="inp" type="date" id="psd" value="${ps.day}" max="${today}" min="${dkeyL(Date.now() - 5 * 365 * 864e5)}" data-in="psd"></label>
    <div class="ps-t"><label class="ps-f"><span>Début</span><input class="inp" type="time" id="ps0" value="${ps.t0}" data-in="pst" data-k="t0"></label><label class="ps-f"><span>Fin</span><input class="inp" type="time" id="ps1" value="${ps.t1}" data-in="pst" data-k="t1"></label></div>
    <p class="tx" id="psx">${psTxt()}</p>
    <button class="btn wide" data-act="${ps.edit ? 'psOk' : 'psGo'}">${ps.edit ? 'OK' : 'Continuer : les exercices'}</button>`);
}
/* après un choix : puces, champs et durée mis à jour sur place (un sélecteur natif ouvert le reste) */
function psSync() {
  document.querySelectorAll('#sheets [data-act="psDay"]').forEach(b => b.classList.toggle('on', b.dataset.d === ps.day));
  document.querySelectorAll('#sheets [data-act="psR"]').forEach(b => b.classList.toggle('on', b.dataset.id === (ps.rid || '')));
  const d = $('#psd'), e = $('#ps1'), x = $('#psx');
  if (d && d.value !== ps.day) d.value = ps.day;
  if (e && e.value !== ps.t1) e.value = ps.t1;
  if (x) x.innerHTML = psTxt();
}
function psIn(t) {
  if (!ps) return;
  if (t.dataset.in === 'psd') { if (/^\d{4}-\d\d-\d\d$/.test(t.value)) ps.day = t.value; }
  else if (/^\d\d:\d\d/.test(t.value)) {
    const k = t.dataset.k; ps[k] = t.value.slice(0, 5);
    if (k === 't1') { ps.t1Set = true; ps.min = psWhen().min; }
    else if (!ps.t1Set) ps.t1 = hhmm(atHM(ps.day, ps.t0) + ps.min * 6e4);   /* le début bouge : la durée reste */
  }
  psSync();
}

/* ---------- historique ---------- */
let histN = 40;
const monthC = new Map();
const monthOf = t => { const d = new Date(t), k = d.getFullYear() * 12 + d.getMonth(); if (!monthC.has(k)) monthC.set(k, DF.month.format(t)); return monthC.get(k); };
function vHistory() {
  const add = `<button class="ghost wide hs-add" data-act="pastNew">${ic('plus')}Ajouter une séance déjà faite</button>`;
  if (!db.sessions.length) return suiviHead('hist') + '<div class="card empty" style="margin-top:16px"><b>Aucune séance</b>Tes séances terminées apparaîtront ici.</div>' + add;
  const perMonth = {}; for (const s of db.sessions) { const m = monthOf(s.start); perMonth[m] = (perMonth[m] || 0) + 1; }
  let out = '', cur = '';
  const stop = Math.max(0, db.sessions.length - histN);
  for (let i = db.sessions.length - 1; i >= stop; i--) {
    const s = db.sessions[i], m = monthOf(s.start);
    if (m !== cur) { cur = m; out += `<div class="sec"><span class="lb ink">${esc(m)}</span><span class="dim" style="font-size:13px">${plural(perMonth[m], 'séance')}</span></div>`; }
    out += histCard(s);
  }
  if (stop > 0) out += `<button class="ghost wide hist-more" data-act="histMore">Voir les séances plus anciennes (${stop})</button>`;
  return suiviHead('hist') + add + out;
}
function vSession(id) {
  const s = db.sessions.find(x => x.id === id); if (!s) return notFound();
  const P = prPass().by[id] || { flags: [] };
  return `<div class="topbar"><button class="back" data-act="back">${ic('left')}Retour</button></div>
  <div class="lrow"><span class="lb">${esc(DF.long.format(s.start))}</span><span class="lb">${DF.time.format(s.start)}–${DF.time.format(s.end)}</span></div>
  <h1 class="h1" style="margin:12px 0 16px">${esc(s.name)}</h1>
  ${sumKpis(s)}
  ${burnLine(s)}
  ${hook('sessionTop', id)}
  ${s.items.map((it, ii) => { const e = exById(it.ex); return `<div class="card dx"><div class="hd2"><b>${esc(e.name)}</b><span class="lb">${M[e.muscle] || ''}</span></div><table>${it.sets.map((st, si) => {
    const lab = st.t === 'w' ? 'é' : st.t === 'd' ? 'd' : st.t === 'f' ? 'f' : setNumber(it, si);
    return `<tr><td>${lab}</td><td>${setTxt(st, e)}${P.flags[ii] && P.flags[ii][si] ? ' <span class="pr">Record</span>' : ''}</td><td class="r">${isCar(e) ? CAR.info(st, e) : e.type === 'wr' && st.t !== 'w' && st.r ? '1RM ≈ ' + fk(Math.round(e1rm(st.w, st.r) * 2) / 2) : ''}</td></tr>`; }).join('')}</table></div>`; }).join('')}
  <div class="wk-end"><button class="btn wide" data-act="redo" data-id="${id}">Refaire cette séance</button>
    <div class="btns2" style="margin-top:0"><button class="ghost" data-act="editS" data-id="${id}">Modifier</button><button class="ghost" data-act="toRoutine" data-id="${id}">En faire une routine</button></div>
    ${hook('sessionEnd', id)}
    <button class="ghost wide red" data-act="delS" data-id="${id}">Supprimer la séance</button></div>`;
}

/* ---------- exercices ---------- */
let exq = '', exm = 'all', chartM = null;
function exList() {
  const P = prPass(), L = searchEx(exq, exm);
  if (!L.length) return '<div class="empty"><b>Aucun résultat</b>Crée-le avec le bouton ci-dessous.</div>';
  return L.map(e => `<button class="xr" data-act="nav" data-to="e/${e.id}"><div class="t"><b>${esc(e.name)}</b><span>${esc(exSub(e))}${P.last[e.id] ? ' · ' + ago(P.last[e.id]) : ''}</span></div>${hook('exBadge', e.id)}<span class="ar">${ic('right')}</span></button>`).join('');
}
function vExercises() {
  return `${suiviHead('ex')}
  <button class="mxcta" data-act="mxNew">${ic('trophy')}<span><b>Noter un max</b><small>Un record que tu connais : il compte pour ta courbe et ton rang</small></span>${ic('right')}</button>
  <div class="search" style="margin-top:14px">${ic('search')}<input class="inp" type="search" placeholder="Rechercher parmi ${db.exercises.length} exercices" value="${esc(exq)}" data-in="exq" autocomplete="off" aria-label="Rechercher un exercice"></div>
  <div class="chips" style="margin-top:10px">${chips('exm', exm)}</div>
  <div class="list" style="margin-top:12px" id="exl">${exList()}</div>
  <div class="btns2"><button class="ghost" data-act="newEx2">+ Créer un exercice</button>${hook('exTools') || '<span></span>'}</div>`;
}
const METRICS = {
  e1: { l: '1RM estimé', s: '1RM', f: v => fk(Math.round(v * 2) / 2) + ' kg', v: (e, sets) => Math.max(0, ...sets.map(s => e1rm(s.w, s.r))) },
  w: { l: 'Charge max', s: 'Charge', f: v => fk(v) + ' kg', v: (e, sets) => Math.max(0, ...sets.map(s => s.w || 0)) },
  vol: { l: 'Volume', s: 'Volume', f: v => vol(v), v: (e, sets) => sets.reduce((x, s) => x + (s.w || 0) * (s.r || 0), 0) },
  r: { l: 'Reps max', s: 'Reps', f: v => v + ' reps', v: (e, sets) => Math.max(0, ...sets.map(s => s.r || 0)) },
  d: { l: 'Durée max', s: 'Durée', f: v => clock(v), v: (e, sets) => Math.max(0, ...sets.map(s => s.d || 0)) },
  ct: { l: 'Durée', s: 'Durée', f: v => CAR.durTxt(v), v: (e, sets) => sets.reduce((x, s) => x + (s.d || 0), 0) },
  dist: { l: 'Distance', s: 'Distance', f: v => fk(Math.round(v * 100) / 100) + ' km', v: (e, sets) => sets.reduce((x, s) => x + CAR.dist(s), 0) },
  vm: { l: 'Vitesse max', s: 'Vitesse', f: v => fk(v) + ' km/h', v: (e, sets) => Math.max(0, ...sets.map(s => s.v || 0)) }
};
function vExercise(id) {
  const e = db.exercises.find(x => x.id === id); if (!e) return notFound();
  const hist = []; for (const s of db.sessions) for (const it of s.items) if (it.ex === id) hist.push({ s, it });
  const b = prPass().best[id] || EMPTYB;
  const nSets = hist.reduce((n, h) => n + h.it.sets.filter(x => x.t !== 'w').length, 0);
  const car = isCar(e), all = car ? hist.flatMap(h => h.it.sets) : [];   /* cardio : l'échauffement compte aussi */
  const cx = car ? { d: Math.max(0, ...all.map(s => s.d || 0)), km: Math.max(0, ...all.map(CAR.dist)), v: Math.max(0, ...all.map(s => s.v || 0)) } : null;
  const recs = car ? [['Plus long', cx.d ? CAR.durTxt(cx.d) : '–'], ...(cx.km ? [['Plus loin', fk(Math.round(cx.km * 100) / 100) + ' km']] : []), ...(CAR.mOf(e).F.includes('v') ? [['Vitesse max', cx.v ? fk(cx.v) + ' km/h' : '–']] : []), ['Séances', hist.length]]
    : e.type === 'dur' ? [['Durée max', b.d ? clock(b.d) : '–'], ['Séances', hist.length]]
    : e.type === 'bw' ? [['Reps max', b.r || '–'], ['Lest max', b.w ? '+' + fk(b.w) + ' kg' : '–'], ['Séances', hist.length], ['Séries', nSets]]
    : [['1RM estimé', b.e1 ? fk(Math.round(b.e1 * 2) / 2) + ' kg' : '–'], ['Charge max', b.w ? fk(b.w) + ' kg' : '–'], ['Meilleur volume', b.vol ? vol(b.vol) : '–'], ['Séances', hist.length]];
  const opts = car ? ['ct', ...(cx.km ? ['dist'] : []), ...(cx.v ? ['vm'] : [])] : e.type === 'dur' ? ['d'] : e.type === 'bw' ? ['r', 'w'] : ['e1', 'w', 'vol'];
  if (!opts.includes(chartM)) chartM = opts[0];
  const mx = db.maxes.filter(m => m.ex === id);
  const pts = hist.map(h => ({ t: h.s.start, v: METRICS[chartM].v(e, car ? h.it.sets : h.it.sets.filter(x => x.t !== 'w')) }))
    .concat(chartM === 'vol' ? [] : mx.map(m => ({ t: m.t, v: METRICS[chartM].v(e, [m]), m: true })))
    .filter(p => p.v > 0).sort((a, b) => a.t - b.t).slice(-40);
  if (pts.length >= 2) after.push(() => drawChart($('#chart'), pts, METRICS[chartM].f));
  const lab = k => k === 'w' && e.type === 'bw' ? 'Lest' : METRICS[k].s;
  return `<div class="topbar"><button class="back" data-act="back">${ic('left')}Retour</button>${db.active && !db.active.editing ? `<button class="ghost" data-act="addToWk" data-id="${id}">+ À la séance</button>` : ''}</div>
  <div class="lrow"><span class="lb">${M[e.muscle] || ''}</span><span class="lb">${car ? '' : EQ[e.equip] || ''}</span></div>
  <h1 class="h1" style="margin:12px 0 18px">${esc(e.name)}</h1>
  ${hook('tip', 'ex')}${hook('exHead', id)}
  <div class="recs">${recs.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
  ${car ? '' : `<button class="btn wide lt mxb" data-act="mxAdd" data-id="${id}">${e.type === 'dur' ? 'Noter mon temps max' : e.type === 'bw' ? 'Noter mes reps max' : 'Noter un max'}</button>`}
  ${hook('exRank', id)}
  ${pts.length >= 2 ? `<div class="sec"><span class="lb ink">Progression</span>${opts.length > 1 ? `<div class="seg">${opts.map(k => `<button class="${k === chartM ? 'on' : ''}" data-act="chartM" data-m="${k}">${lab(k)}</button>`).join('')}</div>` : ''}</div><div class="card chart" id="chart"></div>`
    : hist.length || mx.length ? '' : '<div class="card empty" style="margin-top:12px"><b>Pas encore fait</b>La courbe de progression apparaît après 2 séances ou 2 maxes notés.</div>'}
  ${mx.length ? `<div class="sec"><span class="lb ink">Maxes notés</span><span class="dim" style="font-size:13px">${plural(mx.length, 'relevé')}</span></div>
  <div class="card mxl">${mx.slice().reverse().map(m => `<button class="mxr" data-act="mxEdit" data-mid="${m.id}"><span class="d">${esc(DF.day.format(m.t))}</span><span class="t"><b>${esc(mxTxt(m, e))}</b>${m.note ? `<span>${esc(m.note)}</span>` : ''}</span>${ic('edit')}</button>`).join('')}</div>` : ''}
  <div class="sec"><span class="lb ink">Réglages</span></div>
  <div class="card" style="padding:0">
    ${car ? `<button class="srow2" data-act="carCols" data-id="${id}"><div class="t"><b>Ce que je note</b><span>${esc(cap(CAR.colsTxt(e)))}</span></div>${ic('right')}</button>` : ''}
    <button class="srow2" data-act="exRest" data-id="${id}"><div class="t"><b>Temps de repos</b><span>${car ? 'Entre deux blocs (aucun d’habitude)' : 'Lancé tout seul après chaque série (1 min max après un échauffement)'}</span></div><span class="v">${restLabel(e.rest ?? defRest(e))}${e.rest == null ? ' · défaut' : ''}</span></button>
    <button class="srow2" data-act="exNote" data-id="${id}"><div class="t"><b>Note</b><span>${e.note ? esc(e.note) : 'Réglage du siège, prise, tempo…'}</span></div>${ic('edit')}</button>
    <button class="srow2" data-act="exEdit" data-id="${id}"><div class="t"><b>Modifier l’exercice</b><span>Nom, muscle, matériel</span></div>${ic('right')}</button>
    ${e.custom && !hist.length ? `<button class="srow2" data-act="exDelete" data-id="${id}" style="color:var(--red)"><div class="t"><b>Supprimer l’exercice</b></div></button>` : ''}
  </div>
  ${hist.length ? `<div class="sec"><span class="lb ink">Historique</span><span class="dim" style="font-size:13px">${plural(hist.length, 'séance')}</span></div>
  ${hist.slice(-25).reverse().map(({ s, it }) => { const fl = (prPass().by[s.id] || { flags: [] }).flags[s.items.indexOf(it)] || []; return `<div class="card dx"><div class="hd2"><b>${esc(DF.day.format(s.start))}</b><span class="dim" style="font-size:12.5px">${esc(s.name)}</span></div><table>${it.sets.map((st, si) => `<tr><td>${st.t === 'w' ? 'é' : st.t === 'd' ? 'd' : st.t === 'f' ? 'f' : setNumber(it, si)}</td><td>${setTxt(st, e)}${fl[si] ? ' <span class="pr">Record</span>' : ''}</td><td class="r">${car ? CAR.info(st, e) : e.type === 'wr' && st.t !== 'w' && st.r ? '1RM ≈ ' + fk(Math.round(e1rm(st.w, st.r) * 2) / 2) : ''}</td></tr>`).join('')}</table></div>`; }).join('')}` : ''}`;
}
function drawChart(el, pts, fmt) {
  if (!el) return;
  const W = Math.max(240, Math.round(el.clientWidth - 36)), H = 170, pl = 8, pr = 8, pt = 12, pb = 26;
  let y0 = Math.min(...pts.map(p => p.v)), y1 = Math.max(...pts.map(p => p.v));
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const py = (y1 - y0) * .18; y0 -= py; y1 += py;
  const x0 = pts[0].t, x1 = pts[pts.length - 1].t === x0 ? x0 + 1 : pts[pts.length - 1].t;
  const X = t => pl + (t - x0) / (x1 - x0) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  const best = pts.reduce((m, p) => p.v > m.v ? p : m, pts[0]), last = pts[pts.length - 1], first = pts[0];
  const diff = last.v - first.v;
  el.innerHTML = `<div class="lrow" style="margin-bottom:10px;align-items:baseline"><span><b class="big">${fmt(last.v)}</b> <span class="dim" style="font-size:12.5px">${last.m ? 'dernier max noté' : 'dernière séance'}</span></span><span class="dim" style="font-size:12.5px">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))} depuis le début</span></div>
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de progression">
    <path class="ar" d="${d} L${X(last.t).toFixed(1)} ${H - pb} L${X(x0).toFixed(1)} ${H - pb} Z"/>
    <line class="base" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>
    <path class="ln" d="${d}"/>
    ${pts.map(p => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${p === best ? 5 : p.m ? 4 : 3}" class="pt${p === best ? ' b' : ''}${p.m ? ' m' : ''}"/>`).join('')}
    <text class="ax" x="${pl}" y="${H - 7}">${DF.short.format(x0)}</text><text class="ax" x="${W - pr}" y="${H - 7}" text-anchor="end">${DF.short.format(last.t)}</text>
  </svg>${pts.some(p => p.m) ? '<p class="chart-k"><i class="s"></i>séance <i class="m"></i>max noté</p>' : ''}`;
}
/* ---------- maxes notés à la main (Muscu › Exercices) ---------- */
function mxTxt(m, e) {
  if (e.type === 'dur') return clock(m.d || 0) + ' tenues';
  if (e.type === 'bw') return (m.w ? `+${fk(m.w)} kg × ${m.r}` : `${m.r} reps d’affilée`);
  return m.r > 1 ? `${fk(m.w)} kg × ${m.r} · 1RM ≈ ${fk(Math.round(e1rm(m.w, m.r) * 2) / 2)} kg` : `${fk(m.w)} kg (charge max)`;
}
let mx = null;
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const keyOf = t => { const d = new Date(t); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
/* « Noter un max » : bouton + (Démarrer), Progrès › Rangs, Muscu › Exercices, fiche d'un rang, page d'un exercice.
   1) l'exercice (les classiques en haut, avec ton record), 2) le poids et les reps d'affilée (1 = ta charge max), daté d'aujourd'hui. */
const MX_TOP = { all: ['bench', 'squat', 'deadlift', 'ohp', 'pullup', 'dips', 'pushup', 'muscle-up'],
  f: ['bench', 'squat', 'deadlift', 'ohp', 'row', 'hip-thrust', 'leg-press', 'curl'], p: ['pullup', 'dips', 'pushup', 'muscle-up', 'chinup', 'plank'] };
async function mxNew(k = '') {
  const ids = await pickExercises(false, 'Noter un max', { top: MX_TOP[k] || MX_TOP.all, mx: k || 'all' });
  const id = ids && ids[0] && spec(ids[0]).id;   /* exercice créé avec « + Créer » (toucher un nom passe par mxPickGo : clavier ouvert tout de suite) */
  if (id) mxStart(id, true, k);
}
function mxStart(id, pick = false, k = '') {
  const e = exById(id); if (e.name === GONE.name || isCar(e)) return;
  mx = { ex: e.id, id: '', w: 0, r: e.type === 'wr' ? 1 : 0, d: 0, day: todayKey(), note: '', pick, k };
  mxSheet();
  const i = $(e.type === 'dur' ? '#mxd' : e.type === 'bw' ? '#mxr' : '#mxw'); if (i) i.focus();
}
function mxSheet() {
  const e = exById(mx.ex), wr = e.type === 'wr', bw = e.type === 'bw', kg = v => v ? String(v).replace('.', ',') : '';
  const num = (id, lab, val, ph, mode = 'decimal') => `<label class="mxf"><span>${lab}</span><input class="inp" id="${id}" type="text" inputmode="${mode}" value="${val ?? ''}" placeholder="${ph}" data-in="mx" autocomplete="off" enterkeyhint="done"></label>`;
  openSheet(`<div class="sh"><b class="h2">${mx.id ? 'Modifier le max' : 'Noter un max'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${mx.pick ? `<button class="mxe" data-act="mxPickEx" aria-label="Changer d’exercice"><b>${esc(e.name)}</b><span>Changer</span></button>` : `<p class="tx">${esc(e.name)}</p>`}
    <div class="mxg">${wr ? num('mxw', 'Poids', kg(mx.w), 'kg') + num('mxr', 'Reps d’affilée', mx.r > 1 ? mx.r : '', '1', 'numeric')
      : bw ? num('mxr', 'Reps d’affilée', mx.r || '', 'ex. 12', 'numeric') + num('mxw', 'Lest (facultatif)', kg(mx.w), 'kg')
      : num('mxd', 'Temps tenu', mx.d ? clock(mx.d) : '', 'ex. 1:30 ou 45', 'text')}</div>
    <p class="mxp" id="mxp">${mxPrev()}</p>
    <label class="mxdl"><span>Fait le</span><input class="inp" id="mxdate" type="date" value="${mx.day}" max="${todayKey()}" data-in="mx"></label>
    <div class="btns2">${mx.id ? '<button class="ghost red" data-act="mxDel">Supprimer</button>' : '<button class="ghost" data-act="sheetClose">Annuler</button>'}<button class="btn plain" data-act="mxSave">Enregistrer</button></div>`, 'top');
}
const pnum = v => { const x = parseFloat(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return isFinite(x) ? x : null; };
const psec = v => { const s = String(v || '').trim(); if (!s) return null; const m = s.match(/^(\d+)\s*[:'m]\s*(\d{1,2})/); if (m) return +m[1] * 60 + +m[2]; const x = pnum(s); return x > 0 ? Math.round(x) : null; };
function mxRead() {
  const g = id => { const el = $('#' + id); return el ? el.value : null; };
  const e = exById(mx.ex);
  if (e.type === 'dur') mx.d = psec(g('mxd')) || 0;
  else { const w = pnum(g('mxw')), r = Math.round(pnum(g('mxr')) || 0); mx.w = w > 0 ? Math.round(w * 100) / 100 : 0; mx.r = e.type === 'wr' ? Math.max(1, r) : r; }   /* reps vides = 1 = charge max */
  const dv = g('mxdate'); if (dv) mx.day = dv;
}
function mxPrev() {
  const e = exById(mx.ex), R = window.J2 && J2.ranks;
  let txt = '';
  if (e.type === 'wr') { if (!(mx.w > 0)) return 'Laisse 1 rep si c’est ta charge max.'; txt = mx.r === 1 ? `<b>${fk(mx.w)} kg</b> = ta charge max` : `1RM estimé ≈ <b>${fk(Math.round(mx.w * (1 + Math.min(mx.r, 12) / 30) * 2) / 2)} kg</b>`; }
  else if (e.type === 'bw') { if (!(mx.r >= 1)) return 'Indique tes reps.'; txt = `<b>${mx.r} reps</b>${mx.w ? ` avec +${fk(mx.w)} kg` : ''}`; }
  else { if (!(mx.d > 0)) return 'Indique le temps (ex. 1:30).'; txt = `<b>${clock(mx.d)}</b> tenues`; }
  const b = prBase(mx.ex), better = e.type === 'dur' ? mx.d > b.d : e.type === 'bw' ? (mx.w ? e1rm(mx.w, mx.r) > b.e1 : mx.r > b.r) : e1rm(mx.w, mx.r) > b.e1 + 1e-9;
  return txt + (b.n ? (better ? ' · <span class="up">nouveau record</span>' : '') : '');
}

/* ---------- routines ---------- */
let draft = null;
function vRoutine(id) {
  if (!draft || draft._for !== id) {
    const r = id === 'new' ? { id: uid(), name: '', items: [] } : db.routines.find(x => x.id === id);
    if (!r) return notFound();
    draft = clone(r); draft._for = id;
  }
  return `<div class="topbar"><button class="back" data-act="back">${ic('left')}Retour</button><button class="btn plain" style="min-height:46px" data-act="rSave">Enregistrer</button></div>
  ${(() => { const pg = id !== 'new' && db.programs.find(p => p.rids.includes(id)); return `<span class="lb">${id === 'new' ? 'Nouvelle routine' : pg ? 'Séance · ' + esc(pg.name) : 'Routine'}</span>`; })()}
  <input class="inp rname" type="text" placeholder="Nom (ex. Push)" value="${esc(draft.name)}" data-in="rname" aria-label="Nom de la routine" autocomplete="off">
  <div class="sec"><span class="lb ink">${plural(draft.items.length, 'exercice')}</span></div>
  <div class="card" style="padding:0">${draft.items.map((x, i) => { const e = exById(x.ex), car = isCar(e), u = car ? 'bloc' : 'série'; return `<div class="ri"><div class="rh"><div class="t"><b>${esc(e.name)}</b><span>${esc(exSub(e))}${x.rest > 0 ? ' · repos ' + restLabel(x.rest) : ''}</span></div><button class="icb" data-act="rDel" data-i="${i}" aria-label="Retirer ${esc(e.name)}">${ic('x')}</button></div>
    <div class="ctl"><div class="step"><button data-act="rSets" data-i="${i}" data-v="-1" aria-label="Un${car ? '' : 'e'} ${u} de moins">−</button><b>${plural(x.sets, u)}</b><button data-act="rSets" data-i="${i}" data-v="1" aria-label="Un${car ? '' : 'e'} ${u} de plus">+</button></div>
    <input class="reps" type="text" placeholder="${car ? 'durée' : 'reps'}" value="${esc(x.reps || '')}" data-in="reps" data-i="${i}" aria-label="${car ? 'Objectif de durée' : 'Objectif de reps'}" autocomplete="off">
    <div class="mv"><button data-act="rMove" data-i="${i}" data-v="-1" aria-label="Monter" ${i ? '' : 'disabled'}>${ic('up')}</button><button data-act="rMove" data-i="${i}" data-v="1" aria-label="Descendre" ${i < draft.items.length - 1 ? '' : 'disabled'}>${ic('down')}</button></div></div></div>`; }).join('') || '<div class="empty"><b>Aucun exercice</b>Ajoute les exercices de ta routine.</div>'}</div>
  <button class="btn wide" style="margin-top:12px" data-act="rAdd">Ajouter des exercices</button>
  ${id !== 'new' ? `<div class="wk-end"><button class="btn wide lt" data-act="rStart">Démarrer cette routine</button>${hook('routineEnd', id)}<button class="ghost wide red" data-act="rRemove">Supprimer la routine</button></div>` : ''}`;
}
function saveDraft() {
  if (!draft) return null;
  const name = draft.name.trim();
  if (!name) { toast('Donne un nom à la routine'); return null; }
  const r = { id: draft.id, name, items: draft.items.map(x => ({ ex: x.ex, sets: x.sets, reps: (x.reps || '').trim(), ...(x.rest > 0 ? { rest: x.rest } : {}) })) };
  const i = db.routines.findIndex(x => x.id === r.id);
  if (i >= 0) db.routines[i] = r; else db.routines.push(r);
  save(true); return r;
}

/* ---------- réglages ---------- */
function vSettings() {
  const S = db.settings;
  const sw = k => `<span class="sw ${S[k] ? 'on' : ''}"></span>`;
  return `${head('Réglages', '', { back: true })}
  <div class="sec"><span class="lb ink">Apparence</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="themeSheet"><div class="t"><b>Thème</b><span>${esc(THEMES[S.theme][0])} · ${esc(THEMES[S.theme][1])}</span></div><span class="tsw" data-theme="${S.theme}" aria-hidden="true"></span>${ic('right')}</button></div>
  <div class="sec"><span class="lb ink">Séance</span></div>
  <div class="card" style="padding:0">
    <button class="srow2" data-act="setRest" data-k="rest"><div class="t"><b>Repos avec charge</b><span>Barres, haltères, machines · chaque exercice peut avoir le sien</span></div><span class="v">${restLabel(S.rest)}</span></button>
    <button class="srow2" data-act="setRest" data-k="restBw"><div class="t"><b>Repos au poids du corps</b><span>Pompes, tractions, gainage…</span></div><span class="v">${restLabel(S.restBw)}</span></button>
    <button class="srow2" data-act="setTg" data-k="sound"><div class="t"><b>Bips de fin de repos</b><span>3, 2, 1… puis un long bip : c’est reparti</span></div>${sw('sound')}</button>
    <button class="srow2" data-act="setTg" data-k="vibrate"><div class="t"><b>Vibration</b><span>Android (l’iPhone ne l’autorise pas aux web apps)</span></div>${sw('vibrate')}</button>
    <button class="srow2" data-act="setTg" data-k="wake"><div class="t"><b>Garder l’écran allumé</b><span>Pendant une séance</span></div>${sw('wake')}</button>
  </div>
  <div class="sec"><span class="lb ink">Charges</span></div>
  <div class="card" style="padding:0">
    <div class="srow2"><div class="t"><b>Pas des boutons − / +</b><span>Sur le pavé de saisie</span></div></div>
    <div class="plates">${[0.5, 1, 1.25, 2, 2.5, 5].map(v => `<button class="chip ${S.step === v ? 'on' : ''}" data-act="setStep" data-v="${v}">${fk(v)} kg</button>`).join('')}</div>
    <div class="srow2"><div class="t"><b>Poids de la barre</b><span>Pour le calcul des disques</span></div></div>
    <div class="plates">${[10, 15, 20].map(v => `<button class="chip ${S.bar === v ? 'on' : ''}" data-act="setBar" data-v="${v}">${v} kg</button>`).join('')}</div>
    <div class="srow2"><div class="t"><b>Disques de ta salle</b><span>Le pavé te dit quoi mettre de chaque côté</span></div></div>
    <div class="plates">${[25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5].map(v => `<button class="chip ${S.plates.includes(v) ? 'on' : ''}" data-act="setPlate" data-v="${v}">${fk(v)}</button>`).join('')}</div>
  </div>
  ${hook('settings')}
  <div class="sec"><span class="lb ink">Données</span></div>
  <div class="card" style="padding:0">
    <button class="srow2" data-act="export"><div class="t"><b>Exporter une sauvegarde</b><span>Fichier .json à garder dans Fichiers / Drive</span></div>${ic('right')}</button>
    <button class="srow2" data-act="import"><div class="t"><b>Importer une sauvegarde</b><span>Remplace les données de ce téléphone</span></div>${ic('right')}</button>
    <button class="srow2" data-act="wipe" style="color:var(--red)"><div class="t"><b>Tout effacer</b></div></button>
  </div>
  <p class="dim" style="font-size:13px;margin:12px 4px 0">Tout reste sur ce téléphone (${plural(db.sessions.length, 'séance')} enregistrée${db.sessions.length > 1 ? 's' : ''}), sans compte et sans connexion. Exporte une sauvegarde de temps en temps.</p>
  <div class="sec"><span class="lb ink">Installer l’app</span></div>
  <div class="card" style="font-size:14px;line-height:1.55"><b>iPhone</b> · Safari → Partager → « Sur l’écran d’accueil ».<br><b>Android</b> · Chrome → menu ⋮ → « Installer l’application ».</div>
  <div class="about"><img data-appicon src="${iconDir()}icon-192.png" width="64" height="64" alt=""><b>J2<em>shape</em></b><span>Version ${APP_V} · muscu &amp; nutrition</span></div>`;
}

/* ---------- actions ---------- */
const A = {
  nav: el => go(el.dataset.to),
  /* onglet : retour à sa dernière sous-page ; déjà dessus → sa page de départ (comme sur iPhone) */
  tab: el => { const k = el.dataset.tab; go(TAB[route[0]] === k ? TROOT[k] : lastSeg[k] || TROOT[k]); },
  back: () => { if (history.length > 1) history.back(); else go('home'); },
  start: el => { if (db.active) { closeSheet(); toast('Une séance est déjà en cours'); go('wk'); return; } startWorkout(el.dataset.id); },
  startMenu: () => db.active ? go('wk') : openStartSheet(),
  sheetClose: () => closeSheet(),
  askOk: () => resolveSheet(true),
  ptOk: () => { const i = $('#pt'); resolveSheet(i ? i.value : null); },
  restVal: el => { const v = +el.dataset.v; resolveSheet(v === -2 ? 'now' : v < 0 ? 'default' : v); },

  /* séance */
  toggle: el => { const { ii, si } = pos(el); toggleSet(ii, si); },
  pad: el => { const { ii, si } = pos(el); openPad(ii, si, el.dataset.f); },
  setType: el => {
    const { ii, si } = pos(el), st = db.active.items[ii].sets[si], car = isCar(exById(db.active.items[ii].ex));
    const o = (t, l) => `<button class="opt" data-act="setTypeV" data-ii="${ii}" data-si="${si}" data-t="${t}"><span class="sn ${t !== 'n' ? t : ''}" style="width:30px;height:30px">${t === 'n' ? '1' : t === 'w' ? 'é' : t}</span><span style="flex:1">${l}</span>${st.t === t ? ic('check') : ''}</button>`;
    openSheet(car ? `<div class="sh"><b class="h2">Type de bloc</b></div><div class="opts">${o('n', 'Normal')}${o('w', 'Échauffement · hors records')}
      <button class="opt red" data-act="setDel" data-ii="${ii}" data-si="${si}">${ic('trash')}Supprimer le bloc</button></div>`
      : `<div class="sh"><b class="h2">Type de série</b></div><div class="opts">${o('n', 'Normale')}${o('w', 'Échauffement · hors records et volume')}${o('d', 'Drop set')}${o('f', 'Jusqu’à l’échec')}
      <button class="opt red" data-act="setDel" data-ii="${ii}" data-si="${si}">${ic('trash')}Supprimer la série</button></div>`);
  },
  setTypeV: el => { const { ii, si } = pos(el); db.active.items[ii].sets[si].t = el.dataset.t; closeSheet(); save(); update(); },
  setDel: el => { const { ii, si } = pos(el); db.active.items[ii].sets.splice(si, 1); closeSheet(); closePad(); save(); update(); },
  addSet: el => { const ii = +el.closest('[data-ii]').dataset.ii; db.active.items[ii].sets.push(blankSet('n')); save(); update(); },
  rename: async () => { const v = await promptText('Nom de la séance', db.active.name); if (v != null && v.trim()) { db.active.name = v.trim(); save(); update(); } },
  restPick: el => editRest(+el.closest('[data-ii]').dataset.ii),
  /* toucher le temps du repos en cours : le changer (gardé pour l'exercice ; après un échauffement, seulement ce repos-ci) */
  restEdit: async () => {
    const t = db.timer, a = db.active; if (!t || !a || t.rang) return;
    unlockAudio();
    const ii = t.w ? -1 : a.items.findIndex(x => x.ex === t.ex);
    if (ii >= 0) { editRest(ii); return; }
    const v = await pickRest(t.total, 'Ce repos', `<p class="tx">${t.w ? 'Repos court après un échauffement : ' : ''}change seulement ce repos-ci.</p>`);
    if (typeof v === 'number' && db.timer === t) { retime(v); save(); }
  },
  restAdd: el => { const t = db.timer; if (!t || t.rang) return; unlockAudio(); retime(Math.max(1, t.total + +el.dataset.v)); save(); },
  restSkip: () => { db.timer = null; save(); restChanged(); },
  exMenu: el => {
    const ii = +el.closest('[data-ii]').dataset.ii, n = db.active.items.length, e = exById(db.active.items[ii].ex), car = isCar(e);
    openSheet(`<div class="sh"><b class="h2">${esc(e.name)}</b></div><div class="opts">
      <button class="opt" data-act="exHow" data-id="${e.id}">${ic('spark')}${car ? 'Muscles et conseils' : 'Muscles visés et conseils'}</button>
      ${car ? `<button class="opt" data-act="carCols" data-id="${e.id}">${ic('edit')}<span style="flex:1">Ce que je note<small>${esc(cap(CAR.colsTxt(e)))}</small></span></button>` : ''}
      <button class="opt" data-act="wkNote" data-ii="${ii}">${ic('note')}${e.note ? 'Modifier la note' : 'Note (réglage du siège, prise…)'}</button>
      <button class="opt" data-act="restPick" data-ii="${ii}">${ic('timer')}Temps de repos · ${restLabel(restOf(db.active.items[ii]))}</button>
      <button class="opt" data-act="wkTarget" data-ii="${ii}">${ic('target')}${car ? 'Objectif de durée' : 'Objectif de reps'}</button>
      <button class="opt" data-act="wkSwap" data-ii="${ii}">${ic('swap')}Remplacer l’exercice</button>
      ${ii > 0 ? `<button class="opt" data-act="wkMove" data-ii="${ii}" data-v="-1">${ic('up')}Monter</button>` : ''}
      ${ii < n - 1 ? `<button class="opt" data-act="wkMove" data-ii="${ii}" data-v="1">${ic('down')}Descendre</button>` : ''}
      <button class="opt red" data-act="wkDel" data-ii="${ii}">${ic('trash')}Retirer de la séance</button></div>`);
  },
  wkNote: async el => { const e = exById(db.active.items[+el.dataset.ii].ex); const v = await promptText('Note · ' + e.name, e.note || '', { multi: true, ph: 'Siège cran 4, prise large, tempo 3-1-1…' }); if (v != null) { e.note = v.trim(); save(); update(); } },
  wkTarget: async el => { const it = db.active.items[+el.dataset.ii], car = isCar(exById(it.ex)); const v = await promptText(car ? 'Objectif de durée' : 'Objectif de reps', it.target || '', { ph: car ? 'ex. 10 min ou 20–30 min' : 'ex. 8–10' }); if (v != null) { it.target = v.trim(); save(); update(); } },
  /* cardio : choisir ce qu'on note ; échauffement en cardio (en haut de la séance, démarrée au besoin) */
  carCols: el => carColsSheet(el.dataset.id),
  carTg: el => {
    const e = exById(el.dataset.id), f = el.dataset.f; if (!isCar(e) || f === 'd') return;
    const C = CAR.cols(e).filter(x => x !== 'd'), i = C.indexOf(f);
    if (i >= 0) C.splice(i, 1); else if (C.length < CAR.MAXC - 1) C.push(f); else return;
    e.cf = C; save(); const o = $('#cco'); if (o) o.innerHTML = carColsOpts(e);
  },
  carWu: async () => {
    if (db.active && db.active.editing) { toast('Termine d’abord la modification en cours'); go('wk'); return; }
    const ids = await pickExercises(false, 'Cardio pour t’échauffer', { m: 'cardio' });
    const id = ids && ids[0] && spec(ids[0]).id; if (!id) return;
    if (!db.active) startWorkout();
    const e = exById(id), it = isCar(e) ? { ex: id, target: '5–10 min', sets: [blankSet('w')] } : newItem(id);
    db.active.items.unshift(it); db.active.nowu = true; save(true); update(); scrollTo(0, 0);
    toast(isCar(e) ? `${e.name} en haut de ta séance · note-le quand c’est fait` : 'Ajouté en haut de ta séance');
  },
  wkSwap: async el => { const it = db.active.items[+el.dataset.ii]; const ids = await pickExercises(false, 'Remplacer par'); if (ids && ids[0]) { it.ex = spec(ids[0]).id; it.sets = it.sets.map(s => blankSet(s.t)); save(); update(); } },
  wkMove: el => { const ii = +el.dataset.ii, j = ii + +el.dataset.v, L = db.active.items; [L[ii], L[j]] = [L[j], L[ii]]; closeSheet(); save(); update(); },
  wkDel: async el => { const ii = +el.dataset.ii, it = db.active.items[ii]; if (it.sets.some(s => s.done) && !await ask('Retirer l’exercice ?', 'Ses séries validées seront perdues.', 'Retirer', true)) return; closeSheet(); db.active.items.splice(ii, 1); closePad(); save(); update(); },
  addEx: async () => {
    closePad(); const ids = await pickExercises(true); if (!ids || !ids.length) return;
    const first = db.active.items.length; ids.forEach(x => db.active.items.push(itemFromSpec(x))); save(true); update();
    const c = app.querySelector(`.exc[data-ii="${first}"]`); if (c) scrollTo({ top: c.getBoundingClientRect().top + scrollY - 76, behavior: 'smooth' });
  },
  finish: () => {
    const a = db.active; closePad();
    const doneN = a.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0), pend = a.items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0);
    if (!doneN) {
      if (a.retro) { toast(a.items.length ? 'Coche ✓ les séries faites (ou « Tout cocher »)' : 'Ajoute au moins un exercice'); return; }
      ask(a.editing ? 'Aucune série' : 'Aucune série validée', a.editing ? 'Une séance sans série sera supprimée.' : 'Valide tes séries avec ✓, ou abandonne la séance.', a.editing ? 'Supprimer la séance' : 'Abandonner', true)
        .then(ok => { if (!ok) return; if (a.editing) { db.sessions = db.sessions.filter(s => s.id !== a.editing); rev++; db.active = null; save(true); go('hist'); } else discardNow(); });
      return;
    }
    const s = buildSession(a), r = !a.editing && a.routine && db.routines.find(x => x.id === a.routine), ch = r ? rtDiff(r, a) : [];
    const prs = []; a.items.forEach(it => { const e = exById(it.ex), i = itemFlags(e, it.sets, prBase(it.ex), x => x.done).indexOf(true); if (i >= 0) prs.push(`${e.name} · ${isCar(e) ? CAR.recTxt(it.sets[i]) : setTxt(it.sets[i], e)}`); });
    updR = ch.length > 0;   /* la prochaine fois, la routine reprend cette séance (on peut décocher) */
    openSheet(`<div class="sh"><b class="h2">${a.retro ? 'Ajouter la séance' : a.editing ? 'Enregistrer les modifications' : 'Terminer la séance'}</b></div>
      ${a.editing ? `<p class="tx" style="margin:0 0 10px">${esc(DF.long.format(s.start))}, ${DF.time.format(s.start)}–${DF.time.format(s.end)}</p>` : ''}
      ${sumKpis(s)}
      ${burnLine(s)}
      ${prs.length ? `<ul class="prl">${prs.map(p => `<li><span class="pr" style="margin:0 8px 0 0">Record</span>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${pend ? `<p class="tx">${pend} série${pend > 1 ? 's' : ''} non validée${pend > 1 ? 's' : ''} : ${pend > 1 ? 'elles ne seront pas enregistrées' : 'elle ne sera pas enregistrée'}.</p>` : ''}
      ${ch.length ? `<button class="chk" data-act="tgUpd"><span class="sw on" id="updsw"></span><span>Garder ces changements pour la prochaine fois<small>« ${esc(r.name)} » : ${esc(ch.slice(0, 4).join(' · '))}${ch.length > 4 ? ' …' : ''}</small></span></button>` : ''}
      <div class="btns2"><button class="ghost" data-act="sheetClose">Continuer</button><button class="btn plain" data-act="commit">${a.retro ? 'Ajouter' : 'Enregistrer'}</button></div>`);
  },
  tgUpd: () => { updR = !updR; $('#updsw').classList.toggle('on', updR); },
  pastNew: el => pastSheet({ day: el && el.dataset ? el.dataset.d : '' }),
  psR: el => { if (!ps) return; ps.rid = el.dataset.id || null; if (!ps.t1Set) { ps.min = usualMin(ps.rid); ps.t1 = hhmm(atHM(ps.day, ps.t0) + ps.min * 6e4); } psSync(); },
  psDay: el => { if (!ps) return; ps.day = el.dataset.d; psSync(); },
  psGo: () => {
    if (!ps) return; const w = psWhen(), err = psErr(w); if (err) { toast(err); return; }
    const r = ps.rid && db.routines.find(x => x.id === ps.rid), id = uid();
    db.active = { id, editing: id, retro: 1, name: r ? r.name : autoName(w.s), routine: r ? r.id : null, start: w.s, end: w.e, items: [] };
    if (r) r.items.forEach(x => { const it = newItem(x.ex, x.sets, x.reps); if (x.rest > 0) it.rest = x.rest; db.active.items.push(it); });
    ps = null; closeSheet(); save(true); go('wk');
  },
  wkWhen: () => {
    const a = db.active; if (!a || !a.editing) { A.rename(); return; }
    ps = { rid: a.routine, day: dkeyL(a.start), t0: hhmm(a.start), t1: hhmm(a.end), min: Math.round((a.end - a.start) / 6e4), edit: true, t1Set: false };
    psRender();
  },
  psOk: () => {
    const a = db.active; if (!ps || !a) return; const w = psWhen(), err = psErr(w); if (err) { toast(err); return; }
    a.start = w.s; a.end = w.e; ps = null; closeSheet(); save(true); update();
  },
  /* séance modifiée / ajoutée après coup : coche toutes les séries avec les valeurs grises (comme ✓ une par une) */
  pastAll: () => {
    const a = db.active; if (!a) return; let n = 0, left = 0;
    a.items.forEach(it => { const e = exById(it.ex), L = lastFor(it.ex), F = fieldsOf(e);
      const P = it.sets.map((st, si) => st.done ? null : placeholder(it, si, L, e));   /* les valeurs grises affichées, avant d'en remplir une */
      it.sets.forEach((st, si) => { if (st.done) return; const ph = P[si];
        for (const f of F) if (st[f] == null && ph && ph[f] != null) st[f] = ph[f];
        const cm = isCar(e) ? F.find(f => !(st[f] > 0) && !(st[f] === 0 && FX(e, f).lo === 0)) : null;
        if (!cm && valid(st, e)) { st.done = true; n++; } else left++; }); });
    save(true); update();
    toast(n ? `${plural(n, 'série')} cochée${n > 1 ? 's' : ''}${left ? ` · ${left} à remplir à la main` : ''}` : 'Pas encore de valeurs grises : touche une série pour noter le poids et les reps');
  },
  commit: () => {
    const a = db.active, s = buildSession(a);
    if (a.editing) { const i = db.sessions.findIndex(x => x.id === a.editing); if (i >= 0) db.sessions[i] = s; else db.sessions.push(s); } else db.sessions.push(s);
    db.sessions.sort((x, y) => x.start - y.start);
    const kept = updR && !a.editing && db.routines.find(x => x.id === a.routine);
    if (kept) kept.items = a.items.map(it => ({ ex: it.ex, sets: it.sets.filter(x => x.t !== 'w').length || 1, reps: it.target || '', ...(it.rest > 0 ? { rest: it.rest } : {}) }));
    db.active = null; db.timer = null; updR = false; rev++; save(true); closeSheet();
    go('s/' + s.id); toast(a.retro ? `Séance ajoutée · ${DF.day.format(s.start)}` : a.editing ? 'Séance modifiée' : kept ? 'Séance enregistrée · changements gardés' : 'Séance enregistrée');
    hook('sessionSaved', s);
  },
  discard: async () => {
    const ed = db.active.editing, re = db.active.retro;
    if (await ask(re ? 'Ne pas ajouter cette séance ?' : ed ? 'Annuler les modifications ?' : 'Abandonner la séance ?', re ? 'Rien ne sera enregistré.' : ed ? 'La séance reste telle qu’elle était.' : 'Les séries de cette séance seront perdues.', re ? 'Ne pas l’ajouter' : ed ? 'Annuler les modifs' : 'Abandonner', true)) discardNow();
  },

  /* pavé */
  padKey: el => padPress(el.dataset.k),
  padF: el => { pad.f = el.dataset.f; pad.fresh = true; pad.buf = ''; update(); },
  padStep: el => {
    const c = padCtx(); if (!c) return; const f = pad.f, X = FX(c.e, f);
    const cur = c.st[f] ?? (c.ph ? c.ph[f] : null) ?? 0;
    const v = X.fromP(Math.min(X.hi, Math.max(X.lo, Math.round((X.toP(cur) + X.step * +el.dataset.v) * 100) / 100)));   /* cardio : la durée bouge d'1 min */
    c.st[f] = v; pad.buf = X.raw(v); pad.fresh = true; save(); update();
  },
  /* bouton du bas : « Suivant » (question suivante) puis « Valider la série » */
  padOk: () => {
    const c = padCtx(); if (!c) return;
    const C = c.cols, k = C.indexOf(pad.f), f = pad.f;
    if (k >= 0 && k < C.length - 1) {
      if (c.st[f] == null && !(c.ph && c.ph[f] != null) && !(c.e.type === 'bw' && f === 'w')) { toast(f === 'w' ? 'Tape le poids (0 si sans charge)' : 'Tape la valeur'); return; }
      pad.f = C[k + 1]; pad.fresh = true; pad.buf = ''; update(); return;
    }
    if (c.st.done) { closePad(); update(); } else toggleSet(pad.ii, pad.si);
  },
  padNext: () => {   /* touche Tab (clavier) : question suivante, puis série suivante */
    const c = padCtx(); if (!c) return; const C = c.cols;
    if (C.indexOf(pad.f) < C.length - 1) { A.padOk(); return; }
    if (pad.si + 1 < c.it.sets.length) openPad(pad.ii, pad.si + 1); else { closePad(); update(); }
  },
  padLest: () => { const c = padCtx(); if (!c) return; c.it.lest = true; pad.f = 'w'; pad.fresh = true; pad.buf = ''; save(); update(); },
  padClose: () => { closePad(); update(); },

  /* sélecteur */
  pkm: el => { pk.m = el.dataset.m; $('#pkm').innerHTML = chips('pkm', pk.m); pkRender(); },
  pkTog: el => { const id = el.dataset.id; if (!pk.multi) { resolveSheet([id]); return; } const i = pk.sel.indexOf(id); if (i >= 0) pk.sel.splice(i, 1); else pk.sel.push(id); pkRender(); },
  pkOk: () => resolveSheet(pk.sel.slice()),
  pkQuick: el => { const x = pk.quick[+el.dataset.i]; resolveSheet([...pk.sel, { id: x.ex.id, sets: x.sets, reps: x.reps, w: x.w }]); },
  pkQuickAll: () => resolveSheet([...pk.sel, ...pk.quick.filter(x => x.ex).map(x => ({ id: x.ex.id, sets: x.sets, reps: x.reps, w: x.w }))]),
  newExQ: async el => {
    const x = pk.quick[+el.dataset.i], res = sheetRes, sel = pk.sel.slice(); sheetRes = null;
    const name = x.q ? x.q.charAt(0).toUpperCase() + x.q.slice(1) : x.seg;
    const id = await exForm(name);
    if (res) res(id ? [...sel, { id, sets: x.sets, reps: x.reps, w: x.w }] : (sel.length ? sel : null));
  },
  navr: el => { closeSheet(); closePad(); history.replaceState(null, '', '#/' + el.dataset.to); render(); scrollTo(0, 0); },
  setTheme: el => {
    db.settings.theme = el.dataset.k; applyTheme(); save();
    const sh = $('#sheets .sheet.ths'); if (sh) sh.querySelectorAll('.thg').forEach((g, i) => { g.outerHTML = themeCards(i === 1); });
    const y = scrollY; render(); scrollTo(0, y);
  },
  themeSheet: () => themeSheet(),
  toastAct: () => { const f = toastFn; toastFn = null; clearTimeout(toastT); $('#toast').className = ''; if (f) f(); },
  newEx: async () => {
    const res = sheetRes, sel = pk.sel.slice(); sheetRes = null;
    const id = await exForm(pk.q);
    if (res) res(id ? [...sel, id] : (sel.length ? sel : null));
  },
  xfOk: () => {
    const n = $('#xf-n').value.trim(); if (!n) { toast('Donne un nom à l’exercice'); return; }
    const m = $('#xf-m').value, q = $('#xf-e').value, t = $('#xf-t').value; let id;
    if (xfEdit) { Object.assign(xfEdit, { name: n, muscle: m, equip: q }); if (!$('#xf-t').disabled) xfEdit.type = t; id = xfEdit.id; }
    else { id = 'c-' + uid(); db.exercises.push({ id, name: n, muscle: m, equip: q, type: t, rest: null, custom: true }); }
    rev++; save(true); resolveSheet(id);
  },

  /* historique */
  redo: el => {
    if (db.active) { toast('Une séance est déjà en cours'); go('wk'); return; }
    const s = db.sessions.find(x => x.id === el.dataset.id);
    db.active = { id: uid(), name: s.name, routine: s.routine || null, start: Date.now(), items: s.items.map(it => ({ ex: it.ex, target: '', sets: it.sets.map(x => blankSet(x.t || 'n')) })) };
    unlockAudio(); save(true); go('wk');
  },
  editS: el => {
    if (db.active) { toast('Termine d’abord la séance en cours'); return; }
    const s = db.sessions.find(x => x.id === el.dataset.id);
    db.active = { id: s.id, editing: s.id, name: s.name, routine: s.routine || null, start: s.start, end: s.end,
      items: s.items.map(it => ({ ex: it.ex, target: '', sets: it.sets.map(x => ({ ...x, t: x.t || 'n', w: x.w ?? null, r: x.r ?? null, d: x.d ?? null, done: true })) })) };
    save(true); go('wk');
  },
  toRoutine: async el => {
    const s = db.sessions.find(x => x.id === el.dataset.id);
    const v = await promptText('Nom de la routine', s.name, { ok: 'Créer' }); if (v == null || !v.trim()) return;
    const r = { id: uid(), name: v.trim(), items: s.items.map(it => ({ ex: it.ex, sets: it.sets.filter(x => x.t !== 'w').length || 1, reps: '' })) };
    db.routines.push(r); save(true); toast('Routine créée'); go('r/' + r.id);
  },
  histMore: () => { const y = scrollY; histN += 60; render(); scrollTo(0, y); },
  delS: async el => { if (!await ask('Supprimer la séance ?', 'Elle disparaîtra de l’historique et des records.', 'Supprimer', true)) return; db.sessions = db.sessions.filter(s => s.id !== el.dataset.id); rev++; save(true); go('hist'); },

  /* exercices */
  exm: el => { exm = el.dataset.m; render(); },
  chartM: el => { chartM = el.dataset.m; render(); },
  newEx2: async () => { const id = await exForm(exq); if (id) go('e/' + id); },
  mxAdd: el => mxStart(el.dataset.id),
  mxNew: el => mxNew((el && el.dataset && el.dataset.k) || ''),
  mxPickGo: el => { const k = pk && pk.mx && pk.mx !== 'all' ? pk.mx : ''; closeSheet(); mxStart(el.dataset.id, true, k); },   /* dans le geste : le clavier s'ouvre */
  mxPickEx: () => mxNew(mx ? mx.k : ''),
  mxEdit: el => { const m = db.maxes.find(x => x.id === el.dataset.mid); if (!m) return; mx = { ...m, day: keyOf(m.t), pick: false, k: '' }; mxSheet(); },
  mxSave: () => {
    mxRead();
    const e = exById(mx.ex);
    if (e.type === 'wr' && !(mx.w > 0 && mx.w <= 600)) { toast('Indique la charge (kg)'); return; }
    if (e.type === 'wr' && !(mx.r >= 1 && mx.r <= 100)) { toast('Indique le nombre de reps'); return; }
    if (e.type === 'bw' && !(mx.r >= 1 && mx.r <= 500)) { toast('Indique tes reps'); return; }
    if (e.type === 'dur' && !(mx.d > 0 && mx.d <= 10800)) { toast('Indique le temps (ex. 1:30)'); return; }
    const dv = mx.day || todayKey(), note = String(mx.note || '').trim().slice(0, 60);
    const [y, mo, d] = dv.split('-').map(Number), now = new Date();
    let t = dv === todayKey() ? Date.now() : new Date(y, mo - 1, d, 12).getTime();
    if (!(t > 0) || t > Date.now()) t = Date.now();
    const rec = { id: mx.id || uid(), ex: mx.ex, t };
    if (e.type === 'dur') rec.d = mx.d; else { rec.r = mx.r; if (mx.w) rec.w = mx.w; }
    if (note) rec.note = note;
    const i = db.maxes.findIndex(x => x.id === rec.id);
    if (i >= 0) db.maxes[i] = rec; else db.maxes.push(rec);
    db.maxes.sort((a, b) => a.t - b.t);
    const edit = !!mx.id; mx = null; rev++; save(true); closeSheet(); render();
    toast(edit ? 'Max modifié' : 'Max noté 💪', '', edit || route[0] === 'e' ? null : { label: 'Voir', fn: () => go('e/' + rec.ex) });
    hook('maxSaved', rec);
  },
  mxDel: async () => {
    const id = mx.id; if (!await ask('Supprimer ce max ?', '', 'Supprimer', true)) { mxSheet(); return; }
    db.maxes = db.maxes.filter(x => x.id !== id); mx = null; rev++; save(true); render();
  },
  addToWk: el => { db.active.items.push(newItem(el.dataset.id)); save(true); toast('Ajouté à la séance'); go('wk'); },
  exRest: async el => {
    const e = exById(el.dataset.id);
    const v = await pickRest(e.rest ?? defRest(e), 'Repos · ' + e.name, '', `<button class="ghost wide" data-act="restVal" data-v="-1">Repos par défaut (${restLabel(defRest(e))})</button>`);
    if (v == null) return; e.rest = v === 'default' ? null : v; save(); render();
  },
  exNote: async el => { const e = exById(el.dataset.id); const v = await promptText('Note · ' + e.name, e.note || '', { multi: true, ph: 'Siège cran 4, prise large, tempo 3-1-1…' }); if (v != null) { e.note = v.trim(); save(); render(); } },
  exEdit: async el => { const e = db.exercises.find(x => x.id === el.dataset.id); if (await exForm('', e)) render(); },
  exDelete: async el => { if (!await ask('Supprimer l’exercice ?', '', 'Supprimer', true)) return; const id = el.dataset.id; db.exercises = db.exercises.filter(x => x.id !== id); db.routines.forEach(r => { r.items = r.items.filter(x => x.ex !== id); }); save(true); go('ex'); },

  /* routines */
  rSets: el => { const x = draft.items[+el.dataset.i]; x.sets = Math.min(12, Math.max(1, x.sets + +el.dataset.v)); render(); },
  rMove: el => { const i = +el.dataset.i, j = i + +el.dataset.v, L = draft.items; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; render(); },
  rDel: el => { draft.items.splice(+el.dataset.i, 1); render(); },
  rAdd: async () => { const ids = await pickExercises(true); if (ids && ids.length) { ids.map(spec).forEach(x => draft.items.push({ ex: x.id, sets: x.sets || (isCar(exById(x.id)) ? 1 : 3), reps: x.reps ? String(x.reps) : '' })); render(); } },
  rSave: () => { const r = saveDraft(); if (r) { draft = null; toast('Routine enregistrée'); const pg = db.programs.find(p => p.rids.includes(r.id)); go(pg ? 'prog/' + pg.id : 'home'); } },
  rStart: () => { const r = saveDraft(); if (!r) return; draft = null; if (db.active) { toast('Une séance est déjà en cours'); go('wk'); return; } startWorkout(r.id); },
  rRemove: async () => { if (!await ask('Supprimer la routine ?', 'Les séances déjà faites restent dans l’historique.', 'Supprimer', true)) return; const pg = db.programs.find(p => p.rids.includes(draft.id)); if (pg) pg.rids = pg.rids.filter(x => x !== draft.id); db.routines = db.routines.filter(r => r.id !== draft.id); draft = null; save(true); go(pg ? 'prog/' + pg.id : 'home'); },

  /* réglages */
  setRest: async el => { const k = el.dataset.k === 'restBw' ? 'restBw' : 'rest'; const v = await pickRest(db.settings[k], k === 'rest' ? 'Repos avec charge' : 'Repos au poids du corps'); if (typeof v === 'number') { db.settings[k] = v; save(); render(); } },
  setTg: el => { const k = el.dataset.k; db.settings[k] = !db.settings[k]; if (k === 'sound' && db.settings.sound) { unlockAudio(); beep('demo'); } save(); render(); },
  setStep: el => { db.settings.step = +el.dataset.v; save(); render(); },
  setBar: el => { db.settings.bar = +el.dataset.v; save(); render(); },
  setPlate: el => { const v = +el.dataset.v, P = db.settings.plates, i = P.indexOf(v); if (i >= 0) P.splice(i, 1); else P.push(v); P.sort((x, y) => y - x); save(); render(); },
  export: async () => {
    write();
    const data = JSON.stringify({ ...db, active: null, timer: null, ai: { key: '', model: db.ai ? db.ai.model : '' }, exportedAt: new Date().toISOString() });
    const name = `j2shape-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Sauvegarde J2shape' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Sauvegarde exportée');
  },
  import: async () => {
    const [f] = await pickFiles({ accept: '.json,application/json' }); if (!f) return;
    let d; try { d = JSON.parse(await f.text()); if (d.v !== 1 || !Array.isArray(d.sessions)) throw new Error('format'); } catch (e) { toast('Fichier de sauvegarde invalide'); return; }
    if (!await ask('Remplacer les données ?', `La sauvegarde contient ${plural(d.sessions.length, 'séance')}. Les données actuelles de ce téléphone seront remplacées.`, 'Importer', true)) return;
    const key = db.ai; d.active = null; d.timer = null; delete d.exportedAt; db = normalize(d); if (!db.ai.key && key && key.key) db.ai = key; rev++; save(true); applyTheme(); toast('Sauvegarde importée'); go('home');
  },
  wipe: async () => { if (!await ask('Tout effacer ?', 'Séances, routines et réglages seront supprimés de ce téléphone. Exporte une sauvegarde avant si besoin.', 'Tout effacer', true)) return; localStorage.removeItem(KEY); load(); closePad(); go('home'); toast('Données effacées'); }
};

/* ---------- choisir un fichier, prendre une photo ----------
   v40 (bug : « quand on ajoute des photos, ça s'ajoute pas avec Prendre une photo ») : sur iPhone, Safari peut effacer
   (ramasse-miettes) une <input type=file> créée à la volée mais jamais mise dans la page pendant que l'appareil photo
   est ouvert, et prendre une photo dure souvent plus de 10 s. Il n'arrive alors ni « change » ni « cancel » : la photo
   est perdue sans message (WebKit ; même bug corrigé dans immich #29660, basecamp/lexxy #1333). La photothèque, plus
   rapide, marchait. Donc l'input est rattachée au document et gardée en mémoire jusqu'au retour (addEventListener). */
let picker = null;
function pickFiles({ accept = 'image/*', multiple = false, capture = '' } = {}) {
  if (picker) picker.end([]);
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = !!multiple;
    if (capture) i.setAttribute('capture', capture);
    i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
    i.style.cssText = 'position:fixed;top:-9999px;left:-9999px';
    const me = { i, t: Date.now(), over: false, end: files => { if (me.over) return; me.over = true; if (picker === me) picker = null; i.remove(); res(files); } };
    i.addEventListener('change', () => me.end([...(i.files || [])]));
    i.addEventListener('cancel', () => me.end([]));
    picker = me;
    document.body.appendChild(i);
    i.click();
  });
}
/* nouvelle version publiée : on recharge tout seul, mais jamais en pleine séance, ni pendant qu'on prend ou choisit une
   photo (l'appareil photo met l'app en arrière-plan), ni avec une feuille ouverte (photos pas encore enregistrées) :
   dans ces cas, au prochain changement de page. Un sélecteur resté ouvert sans réponse ne bloque que 10 min. */
let updWait = false;
function tryReload() {
  if (!updWait || db.active || $('#sheets').innerHTML || (picker && Date.now() - picker.t < 600e3) || parseRoute()[0] === 'compte') return;   /* v43 : jamais pendant le compteur de pompes */
  location.reload();
}

/* ---------- toast ---------- */
let toastT = 0, toastFn = null;
function toast(msg, cls = '', act = null) {
  const t = $('#toast'); toastFn = act ? act.fn : null;
  t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button" data-act="toastAct">${esc(act.label)}</button>` : ''}`;
  t.className = 'on ' + cls + (act ? ' act' : ''); clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = cls; toastFn = null; }, act ? 5000 : 2600);
}

/* ---------- événements ---------- */
document.addEventListener('click', ev => {
  unlockAudio();
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  ev.preventDefault(); fn(el, ev);
});
document.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.in; if (!k) return;
  if (k === 'exq') { exq = t.value; $('#exl').innerHTML = exList(); }
  else if (k === 'pkq') { pk.q = t.value; pkRender(); }
  else if (k === 'rname' && draft) draft.name = t.value;
  else if (k === 'reps' && draft) draft.items[+t.dataset.i].reps = t.value;
  else if (k === 'mx' && mx) { mxRead(); const p = $('#mxp'); if (p) p.innerHTML = mxPrev(); }
  else if (k === 'psd' || k === 'pst') psIn(t);
  else hook('input', k, t);
});
/* champs date / heure : certains navigateurs n'envoient que « change » */
document.addEventListener('change', ev => { const t = ev.target, k = t && t.dataset && t.dataset.in; if (k === 'psd' || k === 'pst') psIn(t); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && $('#sheets').innerHTML) { closeSheet(); return; }
  if (!pad || ev.target.matches('input,textarea,select') || $('#sheets').innerHTML) return;
  const k = ev.key;
  if (/^[0-9]$/.test(k)) padPress(k); else if (k === ',' || k === '.') padPress(','); else if (k === 'Backspace') padPress('del');
  else if (k === 'Enter') A.padOk(); else if (k === 'Tab') A.padNext(); else if (k === 'Escape') A.padClose(); else return;
  ev.preventDefault();
});
window.addEventListener('hashchange', () => { closeSheet(); closePad(); tryReload(); if (parseRoute()[0] !== 'r') draft = null; render(); scrollTo(0, 0); });
window.addEventListener('scroll', onScroll, { passive: true });
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (route[0] === 'e') render(); }, 150); });
document.addEventListener('visibilitychange', () => { if (document.hidden) write(); else { tick(); renderRest(); } wake(); });
window.addEventListener('pagehide', write);

/* ---------- démarrage ---------- */
load();
if (db.timer && Date.now() - db.timer.end > GO_KEEP * 1000) db.timer = null;
applyTheme();
window.J2 = {
  get db() { return db; }, set db(v) { db = normalize(v); rev++; },
  M, EQ, TYPES, A, VIEWS, P,
  on: (name, f) => { (HOOKS[name] = HOOKS[name] || []).push(f); }, hook,
  $, esc, ic, fk, nf, nf1, clock, dur, vol, plural, uid, clone, norm, DF, dayStart, weekStart, ago, isoWeek, pad2,
  save, write, render, update, go, toast, openSheet, closeSheet, resolveSheet, ask, promptText, pickRest, pickFiles,
  sheet: (html, cls) => new Promise(res => { openSheet(html, cls); sheetRes = res; }),
  get sheetRes() { return sheetRes; }, set sheetRes(v) { sheetRes = v; }, set sheetCleanup(f) { sheetCleanup = f; },
  after: f => after.push(f), get route() { return route; }, head, suiviHead, chips, cap, THEMES,
  exById, searchEx, newItem, itemFromSpec, blankSet, pickExercises, exForm, startWorkout, lastWeight, burnKcal,
  sessVol, workSets, prPass, e1rm, setTxt, bumpRev: () => { rev++; }, unlockAudio, beep, buzz,
  CAR, isCar, sessBurn, carSteps, carOf, defRest, restOf, keyOf, cardioActs: s => CAR.acts(s, exById, keyOf),
  /* série ouverte dans le pavé : lire, écrire des valeurs, ajouter des échauffements (calculateur de exinfo.js) */
  pad: {
    ctx: () => { const c = padCtx(); return c ? { ...c, ii: pad.ii, si: pad.si, f: pad.f } : null; },
    set: o => { const c = padCtx(); if (!c) return; for (const k of ['w', 'r', 'd']) if (o[k] !== undefined) c.st[k] = o[k]; pad.fresh = true; pad.buf = ''; save(true); update(); },
    warm: L => { const c = padCtx(); if (!c || !L.length) return 0; c.it.sets.unshift(...L.map(([w, r]) => ({ ...blankSet('w'), w, r }))); closePad(); save(true); update(); return L.length; }
  }
};
window.J2GYM = { get db() { return db; }, render, go };
function boot() {
  if (!location.hash || location.hash === '#') history.replaceState(null, '', '#/' + (db.active ? 'wk' : 'home'));
  hook('start');
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    /* nouvelle version publiée : on recharge tout seul (voir tryReload) */
    const hadCtl = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl) { updWait = true; tryReload(); } });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
