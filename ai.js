/* J2shape — IA (Google Gemini) : coach, calories d'un repas (photo / texte), reconnaissance de machine, lecture d'étiquette.
   Chacun utilise sa propre clé gratuite (stockée sur le téléphone, jamais dans les sauvegardes), obtenue avec le guide pas à pas.
   Règle de Google : 18 ans et plus, d'où l'activation seulement si le profil indique 18 ans ou plus. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;
const API = 'https://generativelanguage.googleapis.com/v1beta/';
const MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];

class AIErr extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const MSG = {
  nokey: 'Active d’abord l’IA : Réglages → IA (gratuit, 2 minutes).',
  badkey: 'Google refuse ta clé : vérifie-la dans Réglages → IA.',
  quota: 'Limite gratuite de ta clé atteinte pour le moment : réessaie dans une minute.',
  net: 'Pas de connexion internet.',
  timeout: 'L’IA met trop de temps à répondre : réessaie.',
  empty: 'L’IA n’a rien répondu : reformule ta demande.'
};
const errText = e => e instanceof AIErr && MSG[e.code] ? MSG[e.code] : 'Erreur de l’IA : ' + (e && e.message || e);
/* Google réserve Gemini aux 18 ans et plus : l'IA ne s'active que si le profil indique 18 ans ou plus */
const ageKnown = () => N().ageNow() != null;
const adult = () => { const a = N().ageNow(); return a != null && a >= 18; };
const ownKey = () => !!(D().ai && D().ai.key) && adult();
const ready = ownKey;
const offer = () => ownKey() || adult() || !ageKnown();   /* afficher les boutons IA (sinon : moins de 18 ans) */

/* ---------- client Gemini ---------- */
async function call(model, body, key, timeout) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(API + 'models/' + model + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: ctl.signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = (d.error && d.error.message) || 'HTTP ' + r.status, st = (d.error && d.error.status) || '';
      if (r.status === 404 || /not found|is not supported|no longer available/i.test(m)) throw new AIErr('model', m);
      if (r.status === 429 || st === 'RESOURCE_EXHAUSTED') throw new AIErr('quota', m);
      if (r.status === 401 || r.status === 403 || /API key/i.test(m)) throw new AIErr('badkey', m);
      throw new AIErr('http', m);
    }
    const c = d.candidates && d.candidates[0];
    const text = ((c && c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
    if (!text) throw new AIErr('empty', (d.promptFeedback && d.promptFeedback.blockReason) || (c && c.finishReason) || '');
    return text;
  } catch (e) {
    if (e.name === 'AbortError') throw new AIErr('timeout');
    if (e instanceof AIErr) throw e;
    throw new AIErr('net', e.message);
  } finally { clearTimeout(to); }
}
function parseJSON(t) {
  const s = t.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch (e) { const m = s.match(/[{[][\s\S]*[}\]]/); if (m) { try { return JSON.parse(m[0]); } catch (e2) { /* plus bas */ } } }
  throw new AIErr('http', 'réponse illisible, réessaie');
}
async function gemini({ system, parts, history = [], schema = null, timeout = 60000 }) {
  const ai = D().ai; if (!ai || !ai.key) throw new AIErr('nokey');
  const body = { contents: [...history, { role: 'user', parts }] };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (schema) body.generationConfig = { responseMimeType: 'application/json', responseSchema: schema };
  const order = [ai.model, ...MODELS].filter((m, i, a) => m && a.indexOf(m) === i);
  let last = null;
  for (const m of order) {
    try {
      const t = await call(m, body, ai.key, timeout);
      if (ai.model !== m) { ai.model = m; J.save(); }
      return schema ? parseJSON(t) : t;
    } catch (e) { last = e; if (e.code === 'model' || e.code === 'quota') continue; throw e; }
  }
  throw last && last.code === 'model' ? new AIErr('http', 'aucun modèle Gemini disponible avec cette clé') : last;
}
async function testKey(key) {
  let r;
  try { r = await fetch(API + 'models?pageSize=200', { headers: { 'x-goog-api-key': key } }); } catch (e) { throw new AIErr('net', e.message); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new AIErr([400, 401, 403].includes(r.status) ? 'badkey' : 'http', (d.error && d.error.message) || 'HTTP ' + r.status); e.status = r.status; throw e; }
  const names = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
  return MODELS.find(m => names.includes(m)) || names.find(n => /flash/.test(n) && !/(image|tts|live|audio|embed|exp|preview)/.test(n)) || names.find(n => /flash/.test(n)) || names[0] || MODELS[0];
}
/* photo → JPEG ≤ 1024 px pour l'envoi */
function imagePart(file, max = 1024) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const du = c.toDataURL('image/jpeg', .82);
      res({ part: { inline_data: { mime_type: 'image/jpeg', data: du.split(',')[1] } }, preview: du });
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('photo illisible')); };
    img.src = url;
  });
}
const loadingSheet = txt => J.openSheet(`<div class="loading"><i></i><p>${esc(txt)}</p></div>`);
const stillLoading = () => !!$('#sheets .loading');
function errorSheet(e, retry) {
  J.openSheet(`<div class="sh"><b class="h2">Oups</b></div><p class="tx">${esc(errText(e))}</p>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Fermer</button>${e.code === 'badkey' || e.code === 'nokey' ? '<button class="btn plain" data-act="aiSetup">Réglages IA</button>' : retry ? `<button class="btn plain" data-act="${retry}">Réessayer</button>` : '<span></span>'}</div>`);
}
const AGE_TXT = 'L’IA de l’app utilise Google Gemini, que Google réserve aux 18 ans et plus.';
/* IA pas encore active : âge manquant, moins de 18 ans, ou clé à créer (guide) */
function needAI() {
  if (!ageKnown()) return J.openSheet(`<div class="sh"><b class="h2">Ton âge d’abord</b></div><p class="tx">${AGE_TXT} Indique ton âge dans ton profil pour l’activer.</p>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Plus tard</button><button class="btn plain" data-act="nav" data-to="profil">Mon profil</button></div>`);
  if (!adult()) return J.openSheet(`<div class="sh"><b class="h2">IA réservée aux 18 ans et +</b></div><p class="tx">${AGE_TXT} Tout le reste de l’app marche sans elle : séances, scan, calories, suivi.</p>
    <button class="btn plain wide" data-act="sheetClose">OK</button>`);
  openGuide(0);
}

/* ---------- guide pas à pas : obtenir sa clé Gemini ---------- */
const GKEY = 'j2gym.guide', AISTUDIO = 'https://aistudio.google.com/app/apikey';
/* clés Gemini : « AQ. » + 50 caractères (clés d'authentification, AI Studio depuis mai 2026) ou « AIza » + 35 (anciennes clés) */
const KEY_RE = /AQ\.[A-Za-z0-9_-]{30,90}|AIza[A-Za-z0-9_-]{30,45}/;
const cleanKey = v => { const s = String(v || '').replace(/[\s"'`<>\u200b-\u200d\ufeff]/g, ''), m = s.match(KEY_RE); return m ? m[0] : s; };
const keyOk = k => /^(AQ\.[A-Za-z0-9_-]{40,90}|AIza[A-Za-z0-9_-]{35,40})$/.test(k);
const keyShort = k => /…|\.\.\.|•|\*\*\*/.test(k) || (/^(AQ\.|AIza)/.test(k) && !keyOk(k));
const SHORT_TXT = 'C’est la version raccourcie affichée dans la liste : elle ne marche pas. Ouvre ta clé dans AI Studio et appuie sur « Copy key » pour copier la clé complète.';
const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
let gd = null, gdT = 0;
function gdStore() { try { if (gd && gd.step >= 1 && gd.step <= 5) localStorage.setItem(GKEY, String(gd.step)); else localStorage.removeItem(GKEY); } catch (e) { /* rien */ } }
function openGuide(step = 0) { gd = { step, key: gd ? gd.key : '', msg: '', cls: '', busy: false, model: '' }; gdStore(); gdRender(); }
function gdClosed() { gd = null; clearTimeout(gdT); try { localStorage.removeItem(GKEY); } catch (e) { /* rien */ } J.render(); }
function gdMsg(t, cls = '') { if (!gd) return; gd.msg = t; gd.cls = cls; const el = $('#gdm'); if (el) { el.textContent = t; el.className = 'gd-msg ' + cls; } }
function gdRender() {
  const s = gd.step, inSteps = s >= 1 && s <= 5;
  const top = `<div class="sh"><span class="lb">${inSteps ? `Étape ${s} sur 5` : 'IA · Google Gemini'}</span><button class="icb f" data-act="gdClose" aria-label="Fermer le guide">${ic('x')}</button></div>
    ${inSteps ? `<div class="gd-dots">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  const nav = `<div class="btns2"><button class="ghost" data-act="gdPrev">Retour</button><button class="btn plain" data-act="gdNext">Suivant</button></div>`;
  const skip = s >= 1 && s <= 4 ? '<button class="gd-skip" data-act="gdGo" data-s="5">J’ai déjà copié ma clé →</button>' : '';
  let b = '';
  if (s === 0) b = `<b class="h2">Active ton IA</b>
    <p class="tx">Gratuit, 2 minutes : je te guide étape par étape.</p>
    <ul class="gd-list"><li>${ic('spark')}Un coach qui connaît tes séances, tes repas et ta sèche</li><li>${ic('camera')}Les calories d’un repas en photo</li><li>${ic('scan')}Une machine reconnue, une étiquette lue</li></ul>
    <p class="tx">Chacun utilise sa propre clé Google Gemini, gratuite : il te faut un compte Google (Gmail) et avoir 18 ans, c’est la règle de Google.</p>
    <button class="btn wide" data-act="gdNext">C’est parti</button>`;
  else if (s === 1) b = `<b class="h2">Ouvre Google AI Studio</b>
    <p class="tx">C’est le site de Google pour les clés Gemini. Appuie sur le bouton, puis connecte-toi avec ton compte Google (Gmail) si on te le demande.</p>
    <a class="btn wide" href="${AISTUDIO}" target="_blank" rel="noopener">Ouvrir Google AI Studio</a>
    <p class="gd-tip">Garde J2shape ouvert : tu reviendras ici pour coller ta clé. Sur iPhone, la page s’ouvre dans Safari ; ensuite, rouvre J2shape depuis ton écran d’accueil.</p>
    ${nav}${skip}`;
  else if (s === 2) b = `<b class="h2">Accepte les conditions</b>
    <p class="tx">La première fois, Google affiche ses conditions d’utilisation : coche la case si elle est là, puis appuie sur « Continuer » (ou « I accept »). Pour un nouveau compte, Google crée alors tout seul un projet et une première clé.</p>
    <div class="gd-mock" aria-hidden="true"><div class="gm-l"></div><div class="gm-l s"></div><div class="gm-chk"><i>${ic('check')}</i><span>J’accepte les conditions d’utilisation</span></div><div class="gm-row" style="justify-content:flex-end;margin:0"><span class="gm-btn">Continuer</span></div></div>
    <p class="gd-tip">Si Google dit que ce n’est pas disponible pour ton compte, c’est souvent un compte de mineur : il faut un compte Google d’adulte.</p>
    ${nav}${skip}`;
  else if (s === 3) b = `<b class="h2">Ouvre ta clé</b>
    <p class="tx">Tu es sur la page « API keys » (Clés API) :</p>
    <ul class="gd-steps"><li><b>Une clé est déjà dans la liste ?</b> Appuie sur son nom pour ouvrir son détail.</li>
      <li><b>Sinon</b>, appuie sur le bouton bleu « Create API key » (« Créer une clé API »), choisis un projet si Google le demande (n’importe lequel), puis « Create key ».</li></ul>
    <div class="gd-mock" aria-hidden="true"><div class="gm-row"><span class="gm-t">API keys</span><span class="gm-btn">+ Create API key</span></div><div class="gm-li"><span>Gemini API Key</span><code>AQ.Ab…7xQe</code></div></div>
    ${nav}${skip}`;
  else if (s === 4) b = `<b class="h2">Copie la clé complète</b>
    <p class="tx">Dans le détail de la clé, appuie sur <b>« Copy key »</b> (« Copier la clé »). Ta clé commence par <b>AQ.</b> et fait 53 caractères (les anciennes clés commencent par AIza : elles marchent aussi).</p>
    <div class="gd-mock" aria-hidden="true"><div class="gm-t" style="margin-bottom:10px">Gemini API Key</div><div class="gm-key"><code>AQ.Ab8R••••••••••••••••••••</code><span class="gm-btn">${COPY_SVG}Copy key</span></div></div>
    <p class="gd-tip"><b>Attention :</b> la liste n’affiche qu’une version raccourcie (AQ.Ab…7xQe). Copiée depuis la liste, la clé ne marche pas : passe toujours par « Copy key ». Et garde ta clé pour toi.</p>
    ${nav}${skip}`;
  else if (s === 5) b = `<b class="h2">Colle-la ici</b>
    <p class="tx">De retour dans J2shape, colle ta clé : je la teste tout de suite. Une clé toute neuve peut mettre jusqu’à 1 minute à marcher : dans ce cas, je réessaie tout seul.</p>
    <div class="gd-paste"><input class="inp" id="gdk" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="AQ.…" value="${esc(gd.key)}" data-in="gdk" aria-label="Ta clé Gemini"><button class="ghost" data-act="gdPaste">Coller</button></div>
    <p class="gd-msg ${gd.cls}" id="gdm" role="status">${esc(gd.msg)}</p>
    <div class="btns2"><button class="ghost" data-act="gdPrev">Retour</button><button class="btn plain" data-act="gdTest">Activer</button></div>`;
  else b = `<div class="gd-done"><span class="gd-ok">${ic('check')}</span><b class="h2">C’est activé !</b>
    <p class="tx">Ton IA marche avec ta clé (${esc(gd.model || 'Gemini')}). Essaie :</p>
    <div class="stack"><button class="btn wide" data-act="gdTry" data-to="coach">Parler au coach</button><button class="ghost wide" data-act="gdTry" data-to="meal">Calories d’un repas en photo</button></div></div>`;
  J.sheetCleanup = null;               /* changer d'étape ne ferme pas le guide */
  J.openSheet(top + b, 'top gd');
  J.sheetCleanup = gdClosed;
}
async function gdTest(auto) {
  if (!gd || gd.busy) return;
  clearTimeout(gdT); if (!auto) gd.tries = 0;
  const i = $('#gdk'), k = cleanKey(i ? i.value : gd.key); gd.key = k; if (i) i.value = k;
  if (!keyOk(k)) { gdMsg(!k ? 'Colle d’abord ta clé.' : keyShort(k) ? SHORT_TXT : 'Ce n’est pas une clé Gemini : elle commence par AQ. et fait 53 caractères (ou AIza… pour les anciennes clés).', 'err'); return; }
  gd.busy = true; gdMsg(gd.tries ? `Nouvel essai (${gd.tries + 1}/5)…` : 'Test de la clé auprès de Google…');
  try {
    const model = await testKey(k);
    if (!gd) return;
    D().ai = { key: k, model }; J.save(true);
    gd.busy = false; gd.model = model; gd.step = 6; gdStore(); gdRender();
  } catch (e) {
    if (!gd) return;
    gd.busy = false;
    /* clé toute neuve : Google renvoie 401 pendant ~1 minute → on réessaie seul (4 × 20 s) */
    if (e.code === 'badkey' && e.status === 401 && k.startsWith('AQ.') && (gd.tries || 0) < 4) {
      gd.tries = (gd.tries || 0) + 1;
      gdMsg('Google n’accepte pas encore la clé : une clé toute neuve met jusqu’à 1 minute à s’activer. Je réessaie dans 20 s…');
      gdT = setTimeout(() => gdTest(true), 20000);
      return;
    }
    gdMsg(e.code === 'badkey' ? 'Google refuse cette clé. Vérifie que tu as copié la clé complète avec « Copy key » (pas la version raccourcie de la liste), puis réessaie.' : errText(e), 'err');
  }
}

/* ---------- réglages IA ---------- */
J.on('settings', () => `<div class="sec"><span class="lb ink">IA</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="aiSetup"><div class="t"><b>Coach, repas &amp; machines (IA)</b><span>${ownKey() ? 'Activée · ' + esc(D().ai.model || 'Gemini') : adult() ? 'À activer : gratuit, 2 minutes' : ageKnown() ? 'Réservée aux 18 ans et plus' : 'Indique ton âge dans ton profil'}</span></div>${ic('right')}</button></div>`);
function setupSheet() {
  if (!ownKey()) return needAI();
  const k = D().ai.key;
  J.openSheet(`<div class="sh"><b class="h2">IA activée</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="tip"><b>Ta clé Google Gemini marche.</b> Modèle : ${esc(D().ai.model || 'auto')} · clé ${esc(k.slice(0, 6))}…${esc(k.slice(-4))}</div>
    <p class="tx" style="font-size:12.5px">La clé reste sur ce téléphone et ne part jamais dans les sauvegardes. Ce que tu demandes à l’IA (questions, photos, résumé de ton profil et de tes séances) passe par Google. L’IA peut se tromper : vérifie les chiffres importants.</p>
    <p class="tx" id="aist" style="font-size:13px"></p>
    <div class="btns2"><button class="ghost" data-act="aiRetest">Tester</button><button class="ghost" data-act="aiChange">Changer de clé</button></div>
    <button class="ghost wide red" style="margin-top:8px" data-act="aiDel">Supprimer ma clé</button>`, 'top');
}

/* ---------- coach ---------- */
const COACH = `Tu es le coach intégré à l'application J2shape (musculation + nutrition).
Réponds en français, en tutoyant, avec un ton direct et motivant. Sois concret et chiffré quand c'est utile (séries, reps, charges, grammes, kcal).
Fais court : 120 mots maximum, sauf si on te demande un programme ou un plan. Utilise des listes courtes à tirets, et **gras** pour l'essentiel.
Appuie-toi sur les données de l'utilisateur fournies ci-dessous (profil, phase de sèche / prise de masse, objectifs, repas, séances). Si une donnée manque, dis ce qu'il faudrait renseigner dans l'app.
Tu n'es ni médecin ni diététicien : en cas de douleur, blessure, malaise, trouble alimentaire ou problème de santé, conseille de consulter un professionnel.
Ne recommande jamais de régime en dessous de 1 500 kcal (homme) / 1 200 kcal (femme), ni de produits dopants. Les compléments : seulement les classiques (whey, créatine, vitamine D) et sans insister.`;
function context() {
  const db = D(), n = N(), p = db.profile, ph = db.phase;
  const sess = db.sessions.slice(-12).map(s => ({
    date: new Date(s.start).toISOString().slice(0, 10), nom: s.name, duree_min: Math.round((s.end - s.start) / 6e4),
    exercices: s.items.map(it => { const e = J.exById(it.ex); return e.name + ' : ' + it.sets.map(x => (x.t === 'w' ? 'échauf ' : '') + J.setTxt(x, e, true)).join(', '); })
  }));
  return {
    date: new Date().toISOString().slice(0, 10),
    profil: p ? { sexe: p.sex === 'f' ? 'femme' : 'homme', age: n.ageNow(), taille_cm: p.cm, poids_kg: n.kgNow(), activite: p.act } : 'non renseigné',
    phase: ph ? { type: n.PH[ph.type].l, jour: n.phaseDay(ph), rythme: ph.rate, poids_depart_kg: ph.startKg, poids_vise_kg: ph.targetKg || null, tendance_kg_par_semaine: n.trend(ph.start) } : 'aucune',
    objectifs_par_jour: n.targets(), mange_aujourdhui: n.todayTotals(), moyenne_7_jours: n.weekAvg(),
    pesees: db.weights.slice(-10).map(w => new Date(w.t).toISOString().slice(0, 10) + ' : ' + w.kg + ' kg'),
    seances_recentes: sess, routines: db.routines.map(r => r.name + ' : ' + r.items.map(x => J.exById(x.ex).name).join(', '))
  };
}
let busy = false;
function md(t) {
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(?!\s)([^*]+?)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
  let out = '', list = false;
  for (const ln of esc(t).split('\n')) {
    const m = ln.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (m) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + inline(m[1]) + '</li>'; continue; }
    if (list) { out += '</ul>'; list = false; }
    const hd = ln.match(/^\s*#{1,4}\s+(.*)/);
    if (hd) out += '<p><b>' + inline(hd[1]) + '</b></p>'; else if (ln.trim()) out += '<p>' + inline(ln) + '</p>';
  }
  return out + (list ? '</ul>' : '');
}
const SUGG = ['Analyse ma semaine d’entraînement', 'Combien de protéines je dois manger ?', 'Que manger ce soir pour finir mes macros ?', 'Je stagne au développé couché, que faire ?', 'Propose-moi une séance jambes de 45 min', 'Ma sèche avance bien ?'];
function vCoach() {
  const msgs = D().coach;
  let h = J.head('Coach', '<span class="pill"><i></i>IA · Gemini</span>');
  if (!ready()) {
    return h + `<div class="card coach-off"><b class="h2">Ton coach IA</b>
      <p>Il connaît ton profil, ta sèche ou ta prise de masse, tes repas et tes séances, et répond à tes questions d’entraînement et de nutrition.</p>
      ${adult() ? `<p class="dim">Gratuit avec ta propre clé Google Gemini : 2 minutes, je te guide.</p><button class="btn wide" data-act="aiGuide">Me guider</button>`
        : ageKnown() ? `<p class="dim">${AGE_TXT} Tout le reste de l’app marche sans elle.</p>`
        : `<p class="dim">${AGE_TXT} Indique ton âge dans ton profil pour l’activer.</p><button class="btn wide" data-act="nav" data-to="profil">Mon profil</button>`}</div>`;
  }
  h += `<div class="chat" id="chat">${msgs.length ? msgs.map(m => `<div class="msg ${m.role === 'user' ? 'u' : 'a'}${m.err ? ' err' : ''}">${m.role === 'user' ? esc(m.text).replace(/\n/g, '<br>') : md(m.text)}</div>`).join('')
    : `<div class="msg a"><p>Salut ! Je vois ton profil, ta phase, tes repas et tes dernières séances. Qu’est-ce que je peux faire pour toi ?</p></div>`}
    ${busy ? '<div class="msg a typing" aria-label="Le coach écrit"><i></i><i></i><i></i></div>' : ''}</div>`;
  if (!msgs.length && !busy) h += `<div class="sugg">${SUGG.map(s => `<button class="chip" data-act="cSugg">${esc(s)}</button>`).join('')}</div>`;
  if (msgs.length && !busy) h += '<button class="ghost wide red" style="margin-top:6px" data-act="cClear">Effacer la conversation</button>';
  h += `<div class="cbar"><textarea id="cin" rows="1" placeholder="Pose ta question…" aria-label="Message au coach" data-in="cin"></textarea><button class="send" data-act="cSend" aria-label="Envoyer" ${busy ? 'disabled' : ''}>${ic('send')}</button></div>`;
  J.after(() => { scrollTo(0, document.documentElement.scrollHeight); });
  return h;
}
function chatHistory() {
  const L = D().coach.filter(m => !m.err).slice(-16), out = [];
  for (const m of L) { const role = m.role === 'user' ? 'user' : 'model'; if (out.length && out[out.length - 1].role === role) out[out.length - 1].parts[0].text += '\n' + m.text; else out.push({ role, parts: [{ text: m.text }] }); }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}
async function send(text) {
  text = String(text || '').trim(); if (!text || busy) return;
  const hist = chatHistory(), db = D();
  if (hist.length && hist[hist.length - 1].role === 'user') hist.pop();
  db.coach.push({ role: 'user', text, t: Date.now() }); busy = true; J.save(); J.render();
  try {
    const ans = await gemini({ system: COACH + '\n\nDonnées de l’utilisateur (JSON) :\n' + JSON.stringify(context()), history: hist, parts: [{ text }] });
    db.coach.push({ role: 'model', text: ans, t: Date.now() });
  } catch (e) { db.coach.push({ role: 'model', text: errText(e), t: Date.now(), err: true }); }
  busy = false;
  if (db.coach.length > 80) db.coach.splice(0, db.coach.length - 80);
  J.save(); if (J.route[0] === 'coach') J.render();
}

/* ---------- repas par IA ---------- */
const MEAL_SCHEMA = { type: 'OBJECT', properties: {
  aliments: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    nom: { type: 'STRING' }, grammes: { type: 'NUMBER' }, kcal: { type: 'NUMBER' }, proteines: { type: 'NUMBER' }, glucides: { type: 'NUMBER' }, lipides: { type: 'NUMBER' } },
    required: ['nom', 'grammes', 'kcal', 'proteines', 'glucides', 'lipides'] } },
  remarque: { type: 'STRING' } }, required: ['aliments'] };
const MEAL_SYS = `Tu es diététicien. À partir d'une photo de repas et/ou d'une description, liste chaque aliment avec sa quantité en grammes (cuit si cuit) et ses valeurs nutritionnelles POUR CETTE QUANTITÉ : kcal, protéines, glucides, lipides en grammes.
Appuie-toi sur des valeurs de référence type table Ciqual. Si une quantité est donnée, utilise-la ; sinon estime une portion réaliste d'après la photo (taille de l'assiette, des couverts). Compte l'huile et les sauces visibles.
Noms en français, courts. Mets dans « remarque » une phrase sur la fiabilité de l'estimation si besoin. Réponds uniquement en JSON.`;
let ml = null;
function openMealAI() {
  if (!ready()) return needAI();
  ml = { part: null, preview: '', text: '', items: [], meal: N().mealNow(), note: '' };
  mealInputSheet();
}
function mealInputSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Repas par IA</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Prends ton assiette en photo et/ou décris-la. L’IA estime les quantités et les calories, tu corriges avant d’ajouter.</p>
    ${ml.preview ? `<img class="aiprev" src="${ml.preview}" alt="Photo du repas">` : ''}
    <button class="ghost wide" data-act="mPhoto">${ic('camera')}${ml.preview ? 'Changer la photo' : 'Prendre une photo'}</button>
    <label class="field-l" for="mtxt">Description <small>(facultatif avec une photo)</small></label>
    <textarea class="inp" id="mtxt" placeholder="ex. 200 g de riz, une escalope de poulet, une cuillère d’huile d’olive" data-in="mtxt">${esc(ml.text)}</textarea>
    <button class="btn wide" style="margin-top:12px" data-act="mGo">Estimer les calories</button>`, 'top');
}
function mealResultSheet() {
  const kept = ml.items.filter(x => x.on), T = kept.reduce((a, x) => ({ kcal: a.kcal + x.kcal * x.g / x.g0, p: a.p + x.p * x.g / x.g0, c: a.c + x.c * x.g / x.g0, f: a.f + x.f * x.g / x.g0 }), { kcal: 0, p: 0, c: 0, f: 0 });
  J.openSheet(`<div class="sh"><b class="h2">Estimation</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${ml.preview ? `<img class="aiprev sm" src="${ml.preview}" alt="">` : ''}
    <div class="airs">${ml.items.map((x, i) => `<div class="air ${x.on ? '' : 'off'}"><button class="ck2b" data-act="mTog" data-i="${i}" aria-label="Garder ${esc(x.nom)}">${x.on ? ic('check') : ''}</button>
      <div class="t"><b>${esc(x.nom)}</b><span id="mk${i}">${fk(Math.round(x.kcal * x.g / x.g0))} kcal · P ${fk(Math.round(x.p * x.g / x.g0))} · G ${fk(Math.round(x.c * x.g / x.g0))} · L ${fk(Math.round(x.f * x.g / x.g0))}</span></div>
      <label class="gq"><input class="inp" type="text" inputmode="decimal" value="${fk(x.g)}" data-in="mg" data-i="${i}" aria-label="Grammes de ${esc(x.nom)}"><small>g</small></label></div>`).join('')}</div>
    <p class="aitot" id="mtot">Total : <b>${fk(Math.round(T.kcal))} kcal</b> · P ${fk(Math.round(T.p))} g · G ${fk(Math.round(T.c))} g · L ${fk(Math.round(T.f))} g</p>
    ${ml.note ? `<p class="tx" style="font-size:12.5px">${esc(ml.note)}</p>` : ''}
    <label class="field-l">Repas</label>
    <div class="chips wrap">${N().MEALS.map(([k, l]) => `<button class="chip ${k === ml.meal ? 'on' : ''}" data-act="mMeal" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="btns2"><button class="ghost" data-act="mBack">Corriger</button><button class="btn plain" data-act="mAdd">Ajouter au journal</button></div>`, 'top');
}
function mealTotals() {
  const kept = ml.items.filter(x => x.on), T = kept.reduce((a, x) => ({ kcal: a.kcal + x.kcal * x.g / x.g0, p: a.p + x.p * x.g / x.g0, c: a.c + x.c * x.g / x.g0, f: a.f + x.f * x.g / x.g0 }), { kcal: 0, p: 0, c: 0, f: 0 });
  const el = $('#mtot'); if (el) el.innerHTML = `Total : <b>${fk(Math.round(T.kcal))} kcal</b> · P ${fk(Math.round(T.p))} g · G ${fk(Math.round(T.c))} g · L ${fk(Math.round(T.f))} g`;
}

/* ---------- machine en photo ---------- */
const MACH_SYS = `Tu es coach en salle de sport. On te montre la photo d'une machine ou d'un équipement de musculation.
Identifie-le (nom français courant en salle), décris en une phrase à quoi il sert, donne en une ou deux phrases les réglages clés (siège, dossier, amplitude, prise).
Puis liste 1 à 4 exercices qu'on fait avec. Pour chacun : si l'exercice correspond à un exercice de la liste fournie, mets son id exact ; sinon id vide "" et un nom français court. Indique le muscle principal, le matériel et la mesure (wr = charge × reps, bw = poids du corps, dur = durée).
Si la photo ne montre pas d'équipement de sport, mets machine = "Non reconnu" et une liste vide. Réponds uniquement en JSON.`;
function machSchema() {
  return { type: 'OBJECT', properties: {
    machine: { type: 'STRING' }, description: { type: 'STRING' }, reglages: { type: 'STRING' },
    exercices: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, nom: { type: 'STRING' },
      muscle: { type: 'STRING', enum: Object.keys(J.M) }, materiel: { type: 'STRING', enum: Object.keys(J.EQ) }, mesure: { type: 'STRING', enum: ['wr', 'bw', 'dur'] } },
      required: ['id', 'nom', 'muscle', 'materiel', 'mesure'] } } },
    required: ['machine', 'exercices'] };
}
let mc = null;
async function machineFlow(resolve, file) {
  loadingSheet('Je regarde la machine…');
  try {
    const img = await imagePart(file);
    const list = D().exercises.map(e => `${e.id} : ${e.name}`).join('\n');
    const r = await gemini({ system: MACH_SYS, schema: machSchema(), parts: [{ text: 'Exercices déjà dans l’application (id : nom) :\n' + list }, img.part] });
    if (!stillLoading()) { if (resolve) resolve(null); return; }
    const ex = (r.exercices || []).map((x, i) => ({ ...x, on: i === 0, known: !!(x.id && D().exercises.some(e => e.id === x.id)) }));
    mc = { r, ex, preview: img.preview, resolve };
    machineSheet();
  } catch (e) { if (resolve) resolve(null); errorSheet(e); }
}
function machineSheet() {
  const { r, ex, preview } = mc;
  J.sheetCleanup = null;
  J.openSheet(`<div class="sh"><b class="h2">${esc(r.machine || 'Machine')}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <img class="aiprev sm" src="${preview}" alt="">
    ${r.description ? `<p class="tx">${esc(r.description)}</p>` : ''}
    ${r.reglages ? `<p class="tip"><b>Réglages :</b> ${esc(r.reglages)}</p>` : ''}
    ${ex.length ? `<p class="lb grp">Exercices</p><div class="airs">${ex.map((x, i) => `<button class="air pick ${x.on ? '' : 'off'}" data-act="mcTog" data-i="${i}"><span class="ck2b">${x.on ? ic('check') : ''}</span>
      <span class="t"><b>${esc(x.known ? J.exById(x.id).name : x.nom)}</b><span>${esc((J.M[x.muscle] || '') + ' · ' + (J.EQ[x.materiel] || ''))} · ${x.known ? 'déjà dans ta liste' : 'nouveau'}</span></span></button>`).join('')}</div>
      <button class="btn wide" style="margin-top:14px" data-act="mcAdd">${mc.resolve ? 'Ajouter à la séance' : 'Ajouter à mes exercices'}</button>`
    : '<div class="empty">Pas d’équipement reconnu sur la photo. Reprends-la de plus loin, en entier.</div>'}`, 'top');
  J.sheetCleanup = () => { if (mc && mc.resolve) { const f = mc.resolve; mc.resolve = null; f(null); } };
}

/* ---------- étiquette (produit inconnu) ---------- */
const LABEL_SCHEMA = { type: 'OBJECT', properties: { nom: { type: 'STRING' }, marque: { type: 'STRING' }, kcal_100g: { type: 'NUMBER' }, proteines_100g: { type: 'NUMBER' }, glucides_100g: { type: 'NUMBER' }, lipides_100g: { type: 'NUMBER' }, portion_g: { type: 'NUMBER' } }, required: ['nom', 'kcal_100g', 'proteines_100g', 'glucides_100g', 'lipides_100g'] };
async function labelFlow(code) {
  if (!ready()) return needAI();
  const file = await N().pickImage(false); if (!file) return;
  loadingSheet('Lecture de l’étiquette…');
  try {
    const img = await imagePart(file, 1280);
    const r = await gemini({ system: 'Lis le tableau des valeurs nutritionnelles sur la photo d’emballage. Donne les valeurs POUR 100 g (ou 100 ml), le nom du produit et la portion indiquée en grammes si elle existe (sinon 0). Réponds uniquement en JSON.', schema: LABEL_SCHEMA, parts: [{ text: 'Photo de l’étiquette :' }, img.part] });
    if (!stillLoading()) return;
    N().foodSheet({ name: r.nom || 'Produit ' + code, brand: r.marque || '', src: 'ia', code: code || '', per: { kcal: Math.round(r.kcal_100g || 0), p: r.proteines_100g || 0, c: r.glucides_100g || 0, f: r.lipides_100g || 0 }, portion: r.portion_g > 0 ? { g: r.portion_g, label: fk(r.portion_g) + ' g' } : null });
  } catch (e) { errorSheet(e); }
}

/* ---------- branchements ---------- */
J.on('pickerTools', multi => multi && offer() ? `<button class="ghost wide sm" style="margin-top:8px" data-act="mach">${ic('camera')}Photo d’une machine (IA)</button>` : '');
J.on('exTools', () => offer() ? `<button class="ghost" data-act="machEx">${ic('camera')}Machine (photo IA)</button>` : '');
J.on('input', (k, t) => {
  if (k === 'mtxt' && ml) ml.text = t.value;
  else if (k === 'mg' && ml) { const x = ml.items[+t.dataset.i], v = parseFloat(t.value.replace(',', '.')); if (x && v > 0) { x.g = v; const el = $('#mk' + t.dataset.i); if (el) el.textContent = `${fk(Math.round(x.kcal * x.g / x.g0))} kcal · P ${fk(Math.round(x.p * x.g / x.g0))} · G ${fk(Math.round(x.c * x.g / x.g0))} · L ${fk(Math.round(x.f * x.g / x.g0))}`; mealTotals(); } }
  else if (k === 'cin') { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }
  else if (k === 'gdk' && gd) { gd.key = t.value; clearTimeout(gdT); if (keyOk(cleanKey(t.value))) gdT = setTimeout(gdTest, 350); else if (gd.cls === 'err') gdMsg(''); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'cin' && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); J.A.cSend(); } });

Object.assign(J.A, {
  aiSetup: () => setupSheet(),
  aiDel: async () => { if (!await J.ask('Supprimer ta clé Gemini ?', 'Le coach et les fonctions photo IA seront désactivés sur ce téléphone.', 'Supprimer', true)) return; D().ai = { key: '', model: '' }; J.save(true); J.render(); },
  aiGuide: () => needAI(),
  aiChange: () => openGuide(5),
  aiRetest: async () => {
    const st = $('#aist'); if (st) st.textContent = 'Test de la clé…';
    try { const model = await testKey(D().ai.key); D().ai.model = model; J.save(true); if (st) st.innerHTML = 'Clé OK · <b>' + esc(model) + '</b>'; }
    catch (e) { if (st) st.innerHTML = '<b style="color:var(--red)">' + esc(errText(e)) + '</b>'; }
  },
  gdNext: () => { gd.step = Math.min(5, gd.step + 1); gdStore(); gdRender(); },
  gdPrev: () => { gd.step = Math.max(0, gd.step - 1); gdStore(); gdRender(); },
  gdGo: el => { gd.step = +el.dataset.s; gdStore(); gdRender(); },
  gdClose: () => J.closeSheet(),
  gdTest: () => gdTest(),
  gdPaste: async () => {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { gdMsg('Appuie longuement dans la case, puis sur « Coller ».'); const i = $('#gdk'); if (i) i.focus(); return; }
    const k = cleanKey(t), i = $('#gdk'); if (i) i.value = k; gd.key = k;
    if (keyOk(k)) gdTest(); else gdMsg(!k ? 'Rien à coller : copie d’abord ta clé sur la page de Google.' : keyShort(k) ? SHORT_TXT : 'Ce que tu as copié n’est pas une clé Gemini (elle commence par AQ.).', 'err');
  },
  gdTry: el => { const to = el.dataset.to; J.closeSheet(); if (to === 'meal') { J.go('nut'); setTimeout(openMealAI, 60); } else J.go('coach'); },
  cSend: () => { const i = $('#cin'); if (!i) return; const v = i.value; i.value = ''; send(v); },
  cSugg: el => send(el.textContent),
  cClear: async () => { if (!await J.ask('Effacer la conversation ?', '', 'Effacer', true)) return; D().coach = []; J.save(true); J.render(); },
  fAI: () => openMealAI(),
  mPhoto: async () => { const f = await N().pickImage(false); if (!f) return; try { const im = await imagePart(f); ml.part = im.part; ml.preview = im.preview; const t = $('#mtxt'); if (t) ml.text = t.value; mealInputSheet(); } catch (e) { J.toast('Photo illisible'); } },
  mGo: async () => {
    const t = $('#mtxt'); if (t) ml.text = t.value.trim();
    if (!ml.part && !ml.text) { J.toast('Prends une photo ou décris le repas'); return; }
    loadingSheet('Estimation des calories…');
    try {
      const parts = []; if (ml.text) parts.push({ text: 'Description : ' + ml.text }); else parts.push({ text: 'Estime ce repas.' }); if (ml.part) parts.push(ml.part);
      const r = await gemini({ system: MEAL_SYS, schema: MEAL_SCHEMA, parts });
      if (!stillLoading()) return;
      ml.items = (r.aliments || []).filter(x => x && x.grammes > 0).map(x => ({ nom: x.nom, g: Math.round(x.grammes), g0: x.grammes, kcal: x.kcal || 0, p: x.proteines || 0, c: x.glucides || 0, f: x.lipides || 0, on: true }));
      ml.note = r.remarque || '';
      if (!ml.items.length) { errorSheet(new AIErr('empty'), 'mBack'); return; }
      mealResultSheet();
    } catch (e) { errorSheet(e, 'mGo2'); }
  },
  mGo2: () => { mealInputSheet(); J.A.mGo(); },
  mBack: () => mealInputSheet(),
  mTog: el => { const x = ml.items[+el.dataset.i]; x.on = !x.on; mealResultSheet(); },
  mMeal: el => { ml.meal = el.dataset.m; document.querySelectorAll('[data-act="mMeal"]').forEach(b => b.classList.toggle('on', b === el)); },
  mAdd: () => {
    const kept = ml.items.filter(x => x.on && x.g > 0); if (!kept.length) { J.toast('Rien à ajouter'); return; }
    const k = N().curDay();
    kept.forEach(x => { const r = 100 / x.g0; N().addFood(k, { name: x.nom, brand: '', src: 'ia', per: { kcal: Math.round(x.kcal * r), p: Math.round(x.p * r * 10) / 10, c: Math.round(x.c * r * 10) / 10, f: Math.round(x.f * r * 10) / 10 } }, x.g, ml.meal); });
    const tot = Math.round(kept.reduce((a, x) => a + x.kcal * x.g / x.g0, 0));
    ml = null; J.closeSheet(); J.toast(`${plural(kept.length, 'aliment')} · ${fk(tot)} kcal ajoutées`);
    if (J.route[0] === 'nut') J.render(); else J.go('nut/' + k);
  },
  mach: async () => {
    if (!ready()) { needAI(); return; }
    const file = await N().pickImage(false); if (!file) return;
    const res = J.sheetRes; J.sheetRes = null; machineFlow(res, file);
  },
  machEx: async () => { if (!ready()) { needAI(); return; } const file = await N().pickImage(false); if (file) machineFlow(null, file); },
  mcTog: el => { const x = mc.ex[+el.dataset.i]; x.on = !x.on; machineSheet(); },
  mcAdd: () => {
    const sel = mc.ex.filter(x => x.on); if (!sel.length) { J.toast('Choisis au moins un exercice'); return; }
    const ids = sel.map(x => {
      if (x.known) return x.id;
      const same = D().exercises.find(e => J.norm(e.name) === J.norm(x.nom)); if (same) return same.id;
      const id = 'c-' + uid(); D().exercises.push({ id, name: x.nom, muscle: x.muscle in J.M ? x.muscle : 'pecs', equip: x.materiel in J.EQ ? x.materiel : 'machine', type: ['wr', 'bw', 'dur'].includes(x.mesure) ? x.mesure : 'wr', rest: null, custom: true, note: mc.r.reglages ? 'Réglages : ' + mc.r.reglages : '' });
      return id;
    });
    J.bumpRev(); J.save(true);
    const res = mc.resolve; mc.resolve = null; mc = null;
    J.closeSheet();
    if (res) res(ids); else { J.toast(plural(ids.length, 'exercice') + ' dans ta liste'); J.go('e/' + ids[0]); }
  },
  aiLabel: el => labelFlow(el.dataset.code)
});
J.VIEWS.coach = vCoach;
/* iPhone : la barre de message remonte au-dessus du clavier */
if (window.visualViewport) {
  const vv = window.visualViewport, fix = () => { const b = document.querySelector('.cbar'); if (!b) return; const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); b.style.bottom = kb > 80 ? (kb + 8) + 'px' : ''; };
  vv.addEventListener('resize', fix); vv.addEventListener('scroll', fix);
}
J.ai = { gemini, ready, hasKey: ready, offer, ownKey, adult, testKey, openGuide };
/* l'app a été rechargée pendant le guide (iPhone qui revient de Safari) : on reprend à la même étape */
setTimeout(() => {
  let st = 0; try { st = +localStorage.getItem(GKEY) || 0; } catch (e) { /* rien */ }
  if (st && !ownKey() && adult() && !$('#sheets .sheet')) openGuide(st); else if (st) { try { localStorage.removeItem(GKEY); } catch (e) { /* rien */ } }
}, 500);
})();
