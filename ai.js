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
/* modèles du niveau gratuit (fin déc. 2026), du plus adapté au plus léger : Gemini Helium (la nouvelle génération, gratuite),
   puis 3.8 Flash (génération précédente). Les 2.5 en dernier recours : Google ne les ouvre plus aux nouveaux comptes
   (une clé neuve y reste bloquée ou très lente). Neon et Carbon sont payants. */
const MODELS = ['gemini-helium', 'gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.6-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
/* réflexion courte = réponse rapide (les « lite » réfléchissent déjà au minimum) */
const noThink = new Set();
const thinkCfg = m => noThink.has(m) ? null : /^gemini-2\.5-flash$/.test(m) ? { thinkingBudget: 0 } : /lite|^gemini-[12]\./.test(m) ? null : { thinkingLevel: 'low' };
const mLabel = m => {
  if (!m) return 'Gemini';
  const w = m.replace(/^gemini-/, '').replace(/-latest$/, '').split('-').map(x => /^[\d.]+$/.test(x) ? x : x.charAt(0).toUpperCase() + x.slice(1));
  return ('Gemini ' + w.join(' ')).replace(' Flash Lite', ' Flash-Lite');
};

class AIErr extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const MSG = {
  nokey: 'Active d’abord l’IA : Réglages → IA (gratuit, 2 minutes).',
  badkey: 'Google refuse ta clé. Vérifie-la dans Réglages → IA, ou crée une nouvelle clé dans AI Studio.',
  blocked: 'Google a bloqué ou restreint cette clé : crée une nouvelle clé dans AI Studio, puis mets-la dans Réglages → IA.',
  quota: 'Limite gratuite de Google atteinte pour le moment : réessaie dans une minute (la limite du jour repart à 9 h).',
  nomodel: 'Aucun modèle Gemini gratuit ne répond avec cette clé. Réglages → IA → « Tester » montre le détail.',
  busy: 'Les serveurs de Google sont surchargés : réessaie dans un instant.',
  region: 'Gemini n’est pas disponible depuis ce pays ou ce réseau.',
  net: 'Pas de connexion internet.',
  netg: 'La connexion avec Google a échoué : vérifie ton réseau et réessaie.',
  timeout: 'Google ne répond pas : réessaie dans un instant.',
  empty: 'L’IA n’a rien répondu : reformule ta demande.',
  bad: 'L’IA a envoyé une réponse incomplète : réessaie.',
  bg: 'La réponse a été coupée quand l’app est passée en arrière-plan : réessaie en restant sur l’app.',
  nomeal: 'Je ne vois pas de repas : reprends la photo de plus près, ou décris ce que tu manges.',
  cancel: 'Arrêté.'
};
const errText = e => e instanceof AIErr && e.code === 'net' && navigator.onLine !== false ? MSG.netg   /* en ligne : c'est la connexion à Google qui a lâché */
  : e instanceof AIErr && MSG[e.code] ? MSG[e.code] : 'Erreur de l’IA : ' + (e && e.message || e);
/* Google réserve Gemini aux 18 ans et plus : l'IA ne s'active que si le profil indique 18 ans ou plus */
const ageKnown = () => N().ageNow() != null;
const adult = () => { const a = N().ageNow(); return a != null && a >= 18; };
const ownKey = () => !!(D().ai && D().ai.key) && adult();
const ready = ownKey;
const offer = () => ownKey() || adult() || !ageKnown();   /* afficher les boutons IA (sinon : moins de 18 ans) */

/* ---------- client Gemini ---------- */
/* erreur Google → code compris par l'app */
function aiError(st, d) {
  const er = (d && d.error) || {}, m = er.message || 'HTTP ' + st, gs = er.status || '';
  const why = (Array.isArray(er.details) ? er.details : []).map(x => x && x.reason).filter(Boolean).join(' ');
  const all = m + ' ' + why;
  let code = 'http';
  if (st === 401 || gs === 'UNAUTHENTICATED' || /API_KEY_INVALID|API key not valid|API key expired|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(all)) code = 'badkey';
  else if (/SERVICE_BLOCKED|SERVICE_DISABLED|CONSUMER_SUSPENDED|REFERRER_BLOCKED|IP_ADDRESS_BLOCKED|leaked|has not been used in project|is disabled/i.test(all)) code = 'blocked';
  else if (st === 400 && /thinking/i.test(m)) code = 'think';
  else if (st === 400 && /location is not supported/i.test(m)) code = 'region';
  else if (st === 404 || /not found|is not supported|no longer available|not available|deprecated|does not have access|limiting access/i.test(m)) code = 'model';
  else if (st === 429 || gs === 'RESOURCE_EXHAUSTED') code = /limit: ?0\b/.test(m) ? 'model' : 'quota';
  else if (st === 403 || gs === 'PERMISSION_DENIED') code = 'model';
  else if (st >= 500 || gs === 'UNAVAILABLE' || /overloaded/i.test(m)) code = 'busy';
  const e = new AIErr(code, m); e.status = st; e.why = why; return e;
}
const pickText = d => { const c = d.candidates && d.candidates[0]; return ((c && c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join(''); };
/* un appel. Avec onText : réponse en direct (streaming). Minuterie « horloge murale » vérifiée chaque seconde :
   sur iPhone, une app passée en arrière-plan gèle ses minuteries, et une requête peut ne jamais revenir. */
async function call(model, body, key, o = {}) {
  const ctl = new AbortController(), stream = !!o.onText, ext = o.signal;
  let why = '', last = Date.now(), limit = o.wait || 40000, text = '';
  const stop = w => { if (!why) { why = w; ctl.abort(); } };
  const onExt = () => stop('cancel');
  if (ext) { if (ext.aborted) stop('cancel'); else ext.addEventListener('abort', onExt); }
  const tick = setInterval(() => { if (Date.now() - last > limit) stop('timeout'); }, 1000);
  try {
    const r = await fetch(API + 'models/' + model + (stream ? ':streamGenerateContent?alt=sse' : ':generateContent'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: ctl.signal });
    if (!r.ok) { const t = await r.text().catch(() => ''); let d = {}; try { d = JSON.parse(t.replace(/^\s*data:\s*/, '')); } catch (e) { /* page d'erreur */ } throw aiError(r.status, d); }
    if (!stream) {
      const d = await r.json(); text = pickText(d).trim();
      if (!text) { const c = d.candidates && d.candidates[0]; throw new AIErr('empty', (d.promptFeedback && d.promptFeedback.blockReason) || (c && c.finishReason) || ''); }
      return text;
    }
    last = Date.now(); limit = o.idle || 35000;
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', fin = '';
    const eat = ln => {
      if (!ln.startsWith('data:')) return;
      let d; try { d = JSON.parse(ln.slice(5)); } catch (e) { return; }
      if (d.error) throw aiError(d.error.code || 500, d);
      const t = pickText(d); if (t) { text += t; o.onText(text); }
      const c = d.candidates && d.candidates[0]; if (c && c.finishReason) fin = c.finishReason;
      if (d.promptFeedback && d.promptFeedback.blockReason) fin = d.promptFeedback.blockReason;
    };
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      last = Date.now(); buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { eat(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
    }
    eat(buf.trim());
    if (!text.trim()) throw new AIErr('empty', fin);
    return text.trim();
  } catch (e) {
    let err = why ? new AIErr(why) : e instanceof AIErr ? e : e && e.name === 'AbortError' ? new AIErr('cancel') : new AIErr('net', e && e.message);
    if (text.trim() && err.code !== 'empty') err.partial = text.trim();
    throw err;
  } finally { clearInterval(tick); if (ext) ext.removeEventListener('abort', onExt); }
}
function parseJSON(t) {
  const s = t.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch (e) { const m = s.match(/[{[][\s\S]*[}\]]/); if (m) { try { return JSON.parse(m[0]); } catch (e2) { /* plus bas */ } } }
  throw new AIErr('bad', 'réponse illisible');
}
/* ordre d'essai : le dernier modèle qui a marché, puis la liste (sans ceux que la clé n'a pas) */
function modelOrder(ai) {
  const av = Array.isArray(ai.avail) && ai.avail.length ? ai.avail : null;
  const first = ai.model && !/^gemini-[12]\./.test(ai.model) ? [ai.model] : [];
  const L = [...first, ...MODELS].filter((m, i, a) => m && a.indexOf(m) === i && (!av || av.includes(m) || /latest$/.test(m)));
  return L.length ? L : MODELS.slice();
}
async function gemini({ system, parts, history = [], schema = null, onText = null, onStatus = null, signal = null, wait = 30000 }) {
  const ai = D().ai; if (!ai || !ai.key) throw new AIErr('nokey');
  const base = { contents: [...history, { role: 'user', parts }] };
  if (system) base.systemInstruction = { parts: [{ text: system }] };
  const order = modelOrder(ai), t0 = Date.now();
  let last = null, slow = 0, odd = 0;
  for (let i = 0; i < order.length; i++) {
    const m = order[i], gc = {};
    if (schema) { gc.responseMimeType = 'application/json'; gc.responseSchema = schema; }
    const th = thinkCfg(m); if (th) gc.thinkingConfig = th;
    const body = Object.keys(gc).length ? { ...base, generationConfig: gc } : base;
    try {
      const t = await call(m, body, ai.key, { onText: schema ? null : onText, signal, wait: slow ? 25000 : wait });
      const out = schema ? parseJSON(t) : t;   /* JSON coupé ou illisible : on essaie un autre modèle (plus bas) */
      if (ai.model !== m) { ai.model = m; J.save(); }
      return out;
    } catch (e) {
      last = e;
      if (e.partial || e.code === 'cancel') throw e;
      if (e.code === 'think' && !noThink.has(m)) { noThink.add(m); i--; continue; }
      if (e.code === 'timeout') {
        if (++slow > 1 || Date.now() - t0 > 70000) throw e;
        const j = order.findIndex((x, k) => k > i && /lite/.test(x));   /* modèle trop lent → un « lite », plus rapide */
        if (j > 0) i = j - 1;
        if (onStatus) onStatus('Google met du temps : j’essaie un modèle plus rapide…');
        continue;
      }
      if ((e.code === 'bad' || e.code === 'empty') && ++odd <= 1 && Date.now() - t0 < 70000) { if (onStatus) onStatus('Réponse incomplète : je réessaie…'); continue; }   /* une fois, avec le modèle suivant */
      if (['model', 'quota', 'busy', 'think'].includes(e.code)) { if (onStatus && e.code !== 'model') onStatus(e.code === 'quota' ? 'Limite atteinte sur ce modèle : j’en essaie un autre…' : 'Google est surchargé : j’essaie un autre modèle…'); continue; }
      throw e;
    }
  }
  if (!last || last.code === 'model' || last.code === 'think') throw new AIErr('nomodel', last && last.message);
  throw last;
}
/* liste des modèles de la clé (teste aussi la clé elle-même) */
async function listModels(key) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(API + 'models?pageSize=1000', { headers: { 'x-goog-api-key': key }, signal: ctl.signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw aiError(r.status, d);
    return (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
  } catch (e) { if (e instanceof AIErr) throw e; throw new AIErr(e && e.name === 'AbortError' ? 'timeout' : 'net', e && e.message); }
  finally { clearTimeout(to); }
}
function candidates(names) {
  const c = MODELS.filter(m => names.includes(m));
  names.filter(n => /^gemini-[\d.]+-flash(-lite)?$/.test(n) && !c.includes(n)).forEach(n => c.push(n));   /* modèles sortis après cette version */
  return c.length ? c : MODELS.slice();
}
/* vraie petite génération : prouve que la clé ET le modèle marchent */
async function tinyTest(m, key, wait = 25000) {
  for (let k = 0; k < 2; k++) {
    const th = thinkCfg(m), body = { contents: [{ role: 'user', parts: [{ text: 'Réponds seulement : OK' }] }] };
    if (th) body.generationConfig = { thinkingConfig: th };
    try { return await call(m, body, key, { wait }); } catch (e) { if (e.code === 'think' && !noThink.has(m)) { noThink.add(m); continue; } throw e; }
  }
  throw new AIErr('model');
}
async function testKey(key, onStatus) {
  const names = await listModels(key), c = candidates(names).slice(0, 5);
  let last = null, slow = 0;
  for (let i = 0; i < c.length; i++) {
    const m = c[i];
    if (onStatus) onStatus('Clé reconnue. Test de ' + mLabel(m) + '…');
    try { await tinyTest(m, key, 20000); return { model: m, avail: names }; }
    catch (e) {
      last = e; if (['badkey', 'blocked', 'net', 'region'].includes(e.code)) throw e;
      if (e.code === 'timeout') { if (++slow > 1) throw e; const j = c.findIndex((x, k) => k > i && /lite/.test(x)); if (j > 0) i = j - 1; }
    }
  }
  throw last && !['model', 'think'].includes(last.code) ? last : new AIErr('nomodel', last && last.message);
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
/* attente d'une réponse IA : temps écoulé + Annuler (fermer la feuille annule la requête) */
function loadingSheet(txt) {
  const ctl = new AbortController(), t0 = Date.now();
  J.openSheet(`<div class="loading"><i></i><p>${esc(txt)}</p><small class="ld-t" id="ldt"></small><button class="ghost sm" data-act="sheetClose">Annuler</button></div>`);
  J.sheetCleanup = () => ctl.abort();
  const tk = setInterval(() => {
    const el = $('#ldt'); if (!el) { clearInterval(tk); return; }
    const n = Math.round((Date.now() - t0) / 1000); el.textContent = n < 3 ? '' : n < 20 ? n + ' s' : n + ' s · Google est lent, patiente encore un peu';
  }, 1000);
  return ctl.signal;
}
const stillLoading = () => !!$('#sheets .loading');
function errorSheet(e, retry) {
  J.openSheet(`<div class="sh"><b class="h2">Oups</b></div><p class="tx">${esc(errText(e))}</p>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Fermer</button>${['badkey', 'nokey', 'blocked', 'nomodel'].includes(e.code) ? '<button class="btn plain" data-act="aiSetup">Réglages IA</button>' : retry ? `<button class="btn plain" data-act="${retry}">Réessayer</button>` : '<span></span>'}</div>`);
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
    <p class="tx">Ton IA marche avec ta clé (${esc(mLabel(gd.model))}). Essaie :</p>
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
    const { model, avail } = await testKey(k, t => gdMsg(t));
    if (!gd) return;
    D().ai = { key: k, model, avail }; J.save(true);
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
  <div class="card" style="padding:0"><button class="srow2" data-act="aiSetup"><div class="t"><b>Coach, repas &amp; machines (IA)</b><span>${ownKey() ? 'Activée · ' + esc(mLabel(D().ai.model)) : adult() ? 'À activer : gratuit, 2 minutes' : ageKnown() ? 'Réservée aux 18 ans et plus' : 'Indique ton âge dans ton profil'}</span></div>${ic('right')}</button></div>`);
function setupSheet() {
  if (!ownKey()) return needAI();
  const k = D().ai.key;
  J.openSheet(`<div class="sh"><b class="h2">IA activée</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="tip"><b>Clé Google Gemini enregistrée.</b> Modèle : <span id="aimod">${esc(mLabel(D().ai.model))}</span> · clé ${esc(k.slice(0, 6))}…${esc(k.slice(-4))}</div>
    <p class="tx" style="font-size:12.5px">La clé reste sur ce téléphone et ne part jamais dans les sauvegardes. Ce que tu demandes à l’IA (questions, photos, résumé de ton profil et de tes séances) passe par Google. L’IA peut se tromper : vérifie les chiffres importants.</p>
    <div id="aist" class="dg" role="status"></div>
    <div class="btns2"><button class="ghost" data-act="aiRetest">Tester l’IA</button><button class="ghost" data-act="aiChange">Changer de clé</button></div>
    <button class="ghost wide red" style="margin-top:8px" data-act="aiDel">Supprimer ma clé</button>`, 'top');
}

/* test complet depuis les réglages : la clé, puis chaque modèle (temps de réponse ou erreur exacte de Google) */
const SHORT = { badkey: 'clé refusée', blocked: 'clé bloquée', model: 'pas disponible', quota: 'limite atteinte', busy: 'surchargé', timeout: 'trop lent (20 s)', net: 'pas de réseau', region: 'pays non couvert', empty: 'réponse vide', think: 'pas disponible' };
let dgRun = false;
async function diagnose() {
  const st = $('#aist'); if (!st || dgRun) return;
  dgRun = true;
  const key = D().ai.key, rows = [];
  const show = (foot = '') => { const el = $('#aist'); if (el) el.innerHTML = rows.map(r => `<div class="dgr ${r.c}"><span>${esc(r.n)}</span><b>${esc(r.t)}</b></div>`).join('') + foot; };
  rows.push({ n: 'Clé', c: 'wait', t: 'test…' }); show();
  let names;
  try { names = await listModels(key); rows[0].c = 'ok'; rows[0].t = 'reconnue'; }
  catch (e) { rows[0].c = 'ko'; rows[0].t = SHORT[e.code] || 'erreur'; show(`<p class="dgs ko">${esc(errText(e))}</p><p class="dgd">${esc(e.message || '')}</p>`); dgRun = false; return; }
  let best = null, lastErr = null;
  for (const m of candidates(names).slice(0, 6)) {
    const r = { n: mLabel(m), c: 'wait', t: '…' }; rows.push(r); show();
    const t0 = Date.now();
    try { await tinyTest(m, key, 20000); r.c = 'ok'; r.t = '✓ ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s'; if (!best) best = m; }
    catch (e) { r.c = 'ko'; r.t = SHORT[e.code] || 'erreur'; lastErr = e; if (['badkey', 'blocked', 'net', 'region'].includes(e.code)) break; }
    show();
  }
  if (best) { D().ai.model = best; D().ai.avail = names; J.save(true); show(`<p class="dgs">L’IA utilise <b>${esc(mLabel(best))}</b>.</p>`); const am = $('#aimod'); if (am) am.textContent = mLabel(best); }
  else show(`<p class="dgs ko">${esc(lastErr ? errText(lastErr) : MSG.nomodel)}</p>${lastErr && lastErr.message ? `<p class="dgd">${esc(lastErr.message)}</p>` : ''}`);
  dgRun = false;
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
    seances_recentes: sess, routines: db.routines.map(r => r.name + ' : ' + r.items.map(x => J.exById(x.ex).name).join(', ')),
    ...(db.mob && Array.isArray(db.mob.log) && db.mob.log.length && J.mob ? { echauffements_etirements_recents: db.mob.log.slice(-6).map(x => { const r = J.mob.RT.find(y => y.id === x.id); return new Date(x.t).toISOString().slice(0, 10) + ' : ' + (r ? (r.g === 'w' ? 'échauffement ' : 'étirements ') + r.n : x.id) + ' (' + Math.max(1, Math.round(x.s / 60)) + ' min)'; }) } : {}),
    ...movesCtx(), ...ranksCtx(), ...planCtx()
  };
}
/* maxes notés à la main + planning de la semaine */
function planCtx() {
  const db = D(), out = {};
  if (db.maxes && db.maxes.length) out.maxes_notes = db.maxes.slice(-15).map(m => { const e = J.exById(m.ex); return new Date(m.t).toISOString().slice(0, 10) + ' · ' + e.name + ' : ' + (m.d ? m.d + ' s' : (m.w ? (e.type === 'bw' ? '+' : '') + m.w + ' kg × ' : '') + (m.r || 0) + ' reps'); });
  const P = J.plan;
  if (P && db.plan) { const W = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const w = db.plan.week.map((L, i) => L.map(P.lab).filter(Boolean).length ? W[i] + ' : ' + L.map(P.lab).filter(Boolean).map(x => x.n).join(' + ') : '').filter(Boolean);
    if (w.length) out.semaine_type = w; }
  const pg = J.prog && J.prog.active();
  if (pg) { const st = J.prog.stats(pg); out.programme_en_cours = { nom: pg.name, niveau: pg.lvl, semaine: st.wk + ' sur ' + pg.weeks, seances_faites: st.done,
    seances: pg.rids.map(id => db.routines.find(r => r.id === id)).filter(Boolean).map(r => r.name + ' : ' + r.items.map(x => J.exById(x.ex).name + ' ' + x.sets + '×' + (x.reps || '?')).join(', ')) }; }
  return out;
}
/* dépenses (pas, sport) des 7 derniers jours, eau du jour, rangs de maîtrise */
function movesCtx() {
  const M = J.moves; if (!M) return {};
  const n = N(), out = [];
  for (let i = 6; i >= 0; i--) {
    const k = n.dkey(Date.now() - i * 864e5), b = M.dayBurn(k);
    if (b.steps || b.acts.length || b.sess.length) out.push(`${k} : ${b.steps ? `${b.steps} pas (≈${b.ownKcal} kcal)` : 'pas non notés'}${b.acts.length ? ' · ' + b.acts.map(a => `${M.A_BY[a.k] ? M.A_BY[a.k][1] : a.k} ${M.actLine(a)} (≈${a.kcal} kcal)`).join(', ') : ''}${b.sess.length ? ` · ${b.sess.length} séance(s) de muscu (≈${b.sess.reduce((s, x) => s + x.kcal, 0)} kcal)` : ''}${b.total ? ` · dépense totale (TDEE) ≈${b.total} kcal` : ''}`);
  }
  const g = D().goal || {};
  return { depenses_7_jours: out.length ? out : 'rien noté', calcul_depense: 'TDEE du jour = métabolisme de base (Mifflin-St Jeor) + pas (NEAT, 0,8 kcal/kg/km, au moins 4 000 pas) + sport (MET × kg × h) + digestion 10 %',
    objectif_calories: g.mode === 'perso' ? `choisi : ${g.kcal} kcal` + (g.daily ? ' + pas au-delà de 4 000 et sport du jour' : '') : g.daily ? 'calculé : dépense du jour (TDEE) × phase' : 'calculé : dépense moyenne (métabolisme × niveau d’activité) × phase', eau_aujourdhui_ml: D().water[n.dkey(Date.now())] || 0 };
}
function ranksCtx() {
  const R = J.ranks; if (!R) return {};
  const r = R.ranks(), T = R.TN, t = v => T[R.tierOf(v)];
  return { rangs_maitrise: { general: t(r.sc.g), force: t(r.sc.f) + (r.best.f ? ' (' + r.best.f.hl + ')' : ''), poids_du_corps: t(r.sc.p) + (r.best.p ? ' (' + r.best.p.hl + ')' : ''), cardio: t(r.sc.c) + (r.best.c ? ' (' + r.best.c.hl + ')' : ''), regularite: t(r.sc.r) + (r.best.r ? ' (' + r.best.r.hl + ')' : ''), echelle: T.slice(1).join(' < ') } };
}
let busy = false, live = null, liveRaf = 0;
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
const SUGG = ['Analyse ma semaine d’entraînement', 'Combien de protéines je dois manger\u00a0?', 'Que manger ce soir pour finir mes macros\u00a0?', 'Je stagne au développé couché, que faire\u00a0?', 'Propose-moi une séance jambes de 45\u00a0min', 'Ma sèche avance bien\u00a0?'];
const STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>';
function waitTxt() {
  if (!live) return '';
  if (live.status) return live.status;
  const n = Math.round((Date.now() - live.t0) / 1000);
  return n < 4 ? 'Le coach réfléchit…' : n < 15 ? `Le coach réfléchit… ${n} s` : `Google est lent… ${n} s`;
}
const liveHTML = () => live && live.text ? `<div class="msg a live" id="clive">${md(live.text)}<i class="caret"></i></div>`
  : `<div class="msg a typing" id="clive" aria-label="Le coach écrit"><span class="dots"><i></i><i></i><i></i></span><span class="tw" id="ctw">${esc(waitTxt())}</span></div>`;
/* mise à jour de la bulle en cours sans tout redessiner ; suit le bas de la conversation si on y est */
function liveUpd() {
  if (liveRaf) return;
  liveRaf = requestAnimationFrame(() => {
    liveRaf = 0;
    if (!live || J.route[0] !== 'coach') return;
    const el = $('#clive'); if (!el) return;
    const de = document.documentElement, near = innerHeight + scrollY >= de.scrollHeight - 180;
    if (live.text) { if (!el.classList.contains('live')) { el.className = 'msg a live'; el.removeAttribute('aria-label'); } el.innerHTML = md(live.text) + '<i class="caret"></i>'; }
    else { const tw = $('#ctw'); if (tw) tw.textContent = waitTxt(); }
    if (near) scrollTo(0, de.scrollHeight);
  });
}
function vCoach() {
  const msgs = D().coach, on = ready();
  let h = J.head('Coach', on ? '<span class="pill"><i></i>Gemini</span>' : '');
  if (!on) {
    return h + `<div class="card coach-off"><b class="h2">Ton coach IA</b>
      <p>Il connaît ton profil, ta sèche ou ta prise de masse, tes repas et tes séances, et répond à tes questions d’entraînement et de nutrition.</p>
      ${adult() ? `<p class="dim">Gratuit avec ta propre clé Google Gemini : 2 minutes, je te guide.</p><button class="btn wide" data-act="aiGuide">Me guider</button>`
        : ageKnown() ? `<p class="dim">${AGE_TXT} Tout le reste de l’app marche sans elle.</p>`
        : `<p class="dim">${AGE_TXT} Indique ton âge dans ton profil pour l’activer.</p><button class="btn wide" data-act="nav" data-to="profil">Mon profil</button>`}</div>`;
  }
  const lastErr = !busy && msgs.length && (msgs[msgs.length - 1].err || msgs[msgs.length - 1].cut) ? msgs[msgs.length - 1] : null;
  h += `<div class="chat" id="chat">${msgs.length ? msgs.map(m => `<div class="msg ${m.role === 'user' ? 'u' : 'a'}${m.err ? ' err' : ''}">${m.role === 'user' ? esc(m.text).replace(/\n/g, '<br>') : md(m.text)}${m === lastErr ? `<div class="mact"><button class="chip" data-act="cRetry">Réessayer</button>${['badkey', 'blocked', 'nomodel'].includes(m.code) ? '<button class="chip" data-act="aiSetup">Réglages IA</button>' : ''}</div>` : ''}</div>`).join('')
    : `<div class="msg a"><p>Salut ! Je vois ton profil, ta phase, tes repas et tes dernières séances. Qu’est-ce que je peux faire pour toi ?</p></div>`}
    ${busy ? liveHTML() : ''}</div>`;
  if (!msgs.length && !busy) h += `<div class="sugg">${SUGG.map(x => `<button class="chip" data-act="cSugg">${esc(x)}</button>`).join('')}</div>`;
  if (msgs.length && !busy) h += '<button class="ghost wide red" style="margin-top:6px" data-act="cClear">Effacer la conversation</button>';
  h += `<div class="cdock"><div class="cbar"><textarea id="cin" rows="1" placeholder="Pose ta question…" aria-label="Message au coach" data-in="cin"></textarea>${busy
    ? `<button class="send stop" data-act="cStop" aria-label="Arrêter la réponse">${STOP_SVG}</button>`
    : `<button class="send" data-act="cSend" aria-label="Envoyer">${ic('send')}</button>`}</div></div>`;
  /* après le rendu ET après le retour en haut de page fait par la navigation : on montre le dernier message */
  J.after(() => requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight)));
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
  db.coach.push({ role: 'user', text, t: Date.now() });
  busy = true; live = { text: '', t0: Date.now(), status: '', ctl: new AbortController() };
  J.save(); J.render();
  const tk = setInterval(liveUpd, 1000);
  let hid = false; const onVis = () => { if (document.hidden) hid = true; };   /* iPhone : l'app en arrière-plan coupe la connexion */
  document.addEventListener('visibilitychange', onVis);
  let ans = null, err = null;
  try {
    ans = await gemini({ system: COACH + '\n\nDonnées de l’utilisateur (JSON) :\n' + JSON.stringify(context()), history: hist, parts: [{ text }], signal: live.ctl.signal,
      onText: t => { if (live) { live.text = t; live.status = ''; liveUpd(); } }, onStatus: t => { if (live) { live.status = t; liveUpd(); } } });
  } catch (e) { err = e; }
  clearInterval(tk); document.removeEventListener('visibilitychange', onVis);
  if (err && hid && ['net', 'timeout'].includes(err.code)) err.code = 'bg';
  const part = (err && err.partial) || (live && live.text) || '';
  busy = false; live = null;
  if (ans) db.coach.push({ role: 'model', text: ans, t: Date.now() });
  else if (err && err.code === 'cancel') { if (part) db.coach.push({ role: 'model', text: part + '\n\n*(réponse arrêtée)*', t: Date.now() }); }
  else if (part) db.coach.push({ role: 'model', text: part + '\n\n*(réponse coupée' + ' : ' + ({ bg: 'l’app est passée en arrière-plan', net: 'connexion coupée', timeout: 'Google ne répondait plus' }[err && err.code] || errText(err)) + ')*', t: Date.now(), cut: true });
  else db.coach.push({ role: 'model', text: errText(err), t: Date.now(), err: true, code: err && err.code });
  if (db.coach.length > 80) db.coach.splice(0, db.coach.length - 80);
  J.save(); if (J.route[0] === 'coach') J.render();
}

/* ---------- repas en photo (IA) ----------
   v26 (« compter mieux les calories avec les photos, ajouter les matières grasses automatiquement ») : quantités mieux estimées
   (repères de taille, cuisson, partie mangée), calories cachées ajoutées d'office sur des lignes à part (huile / beurre de cuisson,
   vinaigrette, sauces, boissons) avec le réglage « Huile, beurre de cuisson » (Sans → Beaucoup), jusqu'à 3 photos, « C'est préparé :
   à la maison / resto », valeurs pour 100 g (l'app fait les calculs), et « Préciser » : l'IA corrige son estimation (elle garde les
   photos et sa réponse). */
const NUM = { type: 'NUMBER' }, STR = { type: 'STRING' };
const MEAL_SCHEMA = { type: 'OBJECT', properties: {
  analyse: STR,
  aliments: { type: 'ARRAY', items: { type: 'OBJECT', properties: { nom: STR, portion: STR, grammes: NUM, cache: { type: 'BOOLEAN' }, raison: STR, kcal_100g: NUM, proteines_100g: NUM, glucides_100g: NUM, lipides_100g: NUM },
    required: ['nom', 'grammes', 'cache', 'kcal_100g', 'proteines_100g', 'glucides_100g', 'lipides_100g'] } },
  remarque: STR }, required: ['analyse', 'aliments'] };   /* l'API garde l'ordre des clés : « analyse » (le raisonnement) vient avant la liste */
const MEAL_SYS = `Tu es diététicien. On te montre la photo d'un repas (parfois plusieurs photos du même repas) et/ou sa description. Estime ce que la personne mange, aliment par aliment, le plus justement possible : on sous-estime presque toujours, surtout le gras.
1. Repère chaque aliment, sa cuisson (cru, vapeur, à l'eau, grillé, poêlé, sauté, frit, rôti, gratiné, en sauce) et le contexte (fait maison, restaurant, fast-food, plat préparé, emballage).
2. Quantités en grammes telles que mangées (poids cuit si c'est cuit), pour une seule personne. Repères : assiette plate ≈ 26 cm, assiette creuse ≈ 22 cm, bol ≈ 15 cm, fourchette ≈ 19 cm, verre ≈ 20 à 25 cl, canette 33 cl. Compte les pièces (tranches, nuggets, boulettes…) et tiens compte de l'épaisseur, pas seulement de la surface. Seulement la partie mangée (sans os, peau des fruits, noyaux). Un poids écrit sur un emballage prime.
3. Calories cachées : ajoute-les sur des lignes à part, avec cache = true et une raison courte (ex. « cuisson du poulet à la poêle ») :
- huile ou beurre de cuisson pour tout ce qui est poêlé, sauté, au wok, à la plancha, rôti, doré ou brillant : environ 5 g par portion de viande, de poisson ou d'œufs, 8 à 10 g pour des légumes, pommes de terre, riz ou pâtes sautés ; à peu près le double au restaurant ;
- beurre, huile ou crème ajoutés : pâtes, riz, purée, légumes au beurre, tartines, sandwichs (5 à 10 g de beurre, 15 à 20 g de mayonnaise) ;
- assaisonnements et sauces : salade assaisonnée (15 à 20 g de vinaigrette), sauce du plat, ketchup, mayonnaise, fromage râpé, croûtons ;
- boissons et sucre ajouté, si on les voit ou si on te les dit.
Rien à ajouter pour ce qui est cru, cuit à la vapeur, à l'eau ou au micro-ondes, ni pour les aliments frits ou panés, plats préparés, pizzas, burgers, viennoiseries : prends la valeur de l'aliment tel quel, qui contient déjà son gras.
4. Valeurs pour 100 g de l'aliment tel que mangé, d'après la table Ciqual de l'Anses : kcal, protéines, glucides, lipides. Pour un aliment qui a sa ligne de matière grasse à part, prends ses valeurs sans matière grasse ajoutée (pas de double compte).
La description prime sur la photo (quantités, cuisson, « sans huile »). Grand plat ou plat partagé : une seule portion, et dis-le dans la remarque.
analyse : 1 à 3 phrases sur ce que tu vois et comment tu estimes, avant la liste. nom : en français, court. portion : une mesure parlante (« 1 filet », « 1 c. à soupe », « 1 assiette creuse »). remarque : une phrase pour la personne sur ce qui reste incertain et ce qu'elle peut préciser, sinon vide.
Réponds uniquement en JSON.`;
/* matière grasse de cuisson (réglée par « Huile, beurre de cuisson ») : huile, beurre, margarine… ajoutés par l'IA */
const FATRE = /^(huile|beurre(?! de cacahu)|margarine|graisse|saindoux|ghee|matiere grasse)/;
const LVL = [[0, 'Sans'], [.5, 'Un peu'], [1, 'Normal'], [1.8, 'Beaucoup']];
const FIXS = ['Cuit sans matière grasse', 'Portion plus petite', 'Portion plus grosse', 'Il y avait de la sauce', 'Je n’ai pas tout mangé'];
const r1 = v => Math.round(v * 10) / 10;
const clampN = (v, lo, hi) => { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0; };
let ml = null;
function openMealAI() {
  if (!ready()) return needAI();
  ml = { ph: [], text: '', where: '', items: [], meal: N().mealNow(), note: '', lvl: 1, hist: [], fix: '' };
  mealInputSheet();
}
function phHtml() {
  const P = ml.ph, n = P.length;
  return `${n ? `<div class="mphs${n === 1 ? ' one' : ''}">${P.map((p, i) => `<div class="mph"><img src="${p.preview}" alt="Photo ${i + 1} du repas"><button class="icb" data-act="mPhDel" data-i="${i}" aria-label="Enlever la photo ${i + 1}">${ic('x')}</button></div>`).join('')}</div>` : ''}
    ${n < 3 ? `<button class="ghost wide" data-act="mPhoto">${ic('camera')}${n ? 'Ajouter une autre photo' : 'Prendre une photo'}</button>` : ''}
    <p class="mtip">${!n ? 'Astuce : de dessus, toute l’assiette, la fourchette à côté.' : n < 3 ? 'Une photo de côté ou de l’emballage aide l’IA à voir les quantités.' : 'C’est le maximum : 3 photos.'}</p>`;
}
function mealInputSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Repas en photo</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Prends ton assiette en photo et/ou décris-la. L’IA estime les quantités et ajoute d’office l’huile, le beurre et les sauces qu’on ne voit pas. Tu corriges avant d’ajouter.</p>
    <div id="mphw">${phHtml()}</div>
    <label class="field-l">C’est préparé <small>(facultatif)</small></label>
    <div class="seg segw" style="margin-top:0" role="group" aria-label="C’est préparé">${[['maison', 'À la maison'], ['resto', 'Resto, fast-food']].map(([k, l]) => `<button class="${ml.where === k ? 'on' : ''}" data-act="mWhere" data-v="${k}" aria-pressed="${ml.where === k}">${l}</button>`).join('')}</div>
    <label class="field-l" for="mtxt">Précisions <small>(facultatif avec une photo)</small></label>
    <textarea class="inp" id="mtxt" placeholder="ex. 200 g de riz, poulet à la poêle, sauce à part" data-in="mtxt">${esc(ml.text)}</textarea>
    <button class="btn wide" style="margin-top:12px" data-act="mGo">Estimer les calories</button>`, 'top');
}
/* réponse de l'IA → lignes { nom, portion, raison, g, g0, cache, fat, per (pour 100 g), on } (valeurs bornées, ancien format accepté) */
function mealItems(r) {
  const L = Array.isArray(r && r.aliments) ? r.aliments : [];
  return L.filter(x => x && String(x.nom || '').trim() && +x.grammes > 0).slice(0, 30).map(x => {
    const old = x.kcal_100g == null && x.kcal != null, k = old ? 100 / +x.grammes : 1;   /* ancien format : valeurs pour la quantité */
    let p = clampN((old ? x.proteines : x.proteines_100g) * k, 0, 100), c = clampN((old ? x.glucides : x.glucides_100g) * k, 0, 100), f = clampN((old ? x.lipides : x.lipides_100g) * k, 0, 100);
    const s = p + c + f; if (s > 100) { p *= 100 / s; c *= 100 / s; f *= 100 / s; }
    let kcal = clampN((old ? x.kcal : x.kcal_100g) * k, 0, 900); if (!kcal && s > 0) kcal = Math.min(900, 4 * p + 4 * c + 9 * f);
    const nom = String(x.nom).trim().slice(0, 60), cache = x.cache === true || x.cache === 'true', fat = cache && (FATRE.test(J.norm(nom)) || f >= 70);
    const g = Math.round(clampN(x.grammes, 1, fat ? 50 : 1500));   /* garde-fou : une réponse absurde ne fait pas 27 000 kcal */
    return { nom, portion: String(x.portion || '').trim().slice(0, 40), raison: String(x.raison || '').trim().slice(0, 70), g, g0: g, cache, fat,
      per: { kcal: Math.round(kcal), p: r1(p), c: r1(c), f: r1(f) }, on: true };
  });
}
async function estimate(parts, fix) {
  const sig = loadingSheet(fix ? 'Je corrige l’estimation…' : ml.ph.length ? 'Je regarde ton assiette…' : 'Estimation des calories…');
  try {
    const r = await gemini({ system: MEAL_SYS, schema: MEAL_SCHEMA, history: fix ? ml.hist : [], parts, signal: sig, wait: ml.ph.length ? 60000 : 40000 });
    if (!stillLoading() || !ml) return;
    const items = mealItems(r);
    if (!items.length) { errorSheet(new AIErr('nomeal'), fix ? 'mFixAgain' : 'mBack'); return; }
    ml.hist = [...(fix ? ml.hist : []), { role: 'user', parts }, { role: 'model', parts: [{ text: JSON.stringify(r) }] }];
    ml.items = items; ml.note = String(r.remarque || '').trim().slice(0, 300); ml.lvl = 1; ml.fix = '';
    mealResultSheet();
  } catch (e) { if (e.code !== 'cancel') errorSheet(e, fix ? 'mFixAgain' : 'mGo2'); }
}
const mKcal = x => x.per.kcal * x.g / 100;
const mSub = x => { const k = `<span class="nw">${fk(Math.round(mKcal(x)))} kcal</span>`, t = x.cache ? x.raison : x.portion; return t ? esc(t) + ' · ' + k : k; };
const mRow = (x, i) => `<div class="air ${x.on ? '' : 'off'}" id="mr${i}"><button class="ck2b" data-act="mTog" data-i="${i}" aria-label="Garder ${esc(x.nom)}" aria-pressed="${x.on}">${x.on ? ic('check') : ''}</button>
  <div class="t"><b>${esc(x.nom)}</b><span id="mk${i}">${mSub(x)}</span></div>
  <label class="gq"><input class="inp" id="mq${i}" type="text" inputmode="decimal" value="${fk(x.g)}" data-in="mg" data-i="${i}" autocomplete="off" aria-label="Grammes de ${esc(x.nom)}"><small>g</small></label></div>`;
function mTot() {
  const T = ml.items.filter(x => x.on && x.g > 0).reduce((a, x) => { const k = x.g / 100; return { kcal: a.kcal + x.per.kcal * k, p: a.p + x.per.p * k, c: a.c + x.per.c * k, f: a.f + x.per.f * k, h: a.h + (x.cache ? x.per.kcal * k : 0) }; }, { kcal: 0, p: 0, c: 0, f: 0, h: 0 });
  return `Total : <b>${fk(Math.round(T.kcal))} kcal</b> · P ${fk(Math.round(T.p))} g · G ${fk(Math.round(T.c))} g · L ${fk(Math.round(T.f))} g${Math.round(T.h) >= 1 ? `<small>dont ${fk(Math.round(T.h))} kcal ajoutées automatiquement</small>` : ''}`;
}
function mealResultSheet() {
  const I = ml.items.map((x, i) => [x, i]), vis = I.filter(([x]) => !x.cache), hid = I.filter(([x]) => x.cache), ph = ml.ph.length;
  J.openSheet(`<div class="sh"><b class="h2">Estimation</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    ${ph ? `<img class="aiprev sm" src="${ml.ph[0].preview}" alt="">` : ''}
    ${vis.length ? `<p class="lb grp">${ph ? 'Sur la photo' : 'Ton repas'}</p><div class="airs">${vis.map(([x, i]) => mRow(x, i)).join('')}</div>` : ''}
    ${hid.length ? `<p class="lb grp mgh">Ajouté automatiquement<small>${ph ? 'ça ne se voit pas sur la photo' : 'souvent oublié'}</small></p><div class="airs">${hid.map(([x, i]) => mRow(x, i)).join('')}</div>` : ''}
    ${hid.some(([x]) => x.fat) ? `<div class="mlv"><p class="lb grp">Huile, beurre de cuisson</p><div class="seg segw" role="group" aria-label="Huile, beurre de cuisson">${LVL.map(([v, l]) => `<button class="${v === ml.lvl ? 'on' : ''}" data-act="mLvl" data-v="${v}">${l}</button>`).join('')}</div></div>` : ''}
    <p class="aitot" id="mtot">${mTot()}</p>
    ${ml.note ? `<p class="tx" style="font-size:12.5px">${esc(ml.note)}</p>` : ''}
    <label class="field-l">Repas</label>
    <div class="chips wrap">${N().MEALS.map(([k, l]) => `<button class="chip ${k === ml.meal ? 'on' : ''}" data-act="mMeal" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="btns2"><button class="ghost" data-act="mFix">${ic('edit')}Préciser</button><button class="btn plain" data-act="mAdd">Ajouter au journal</button></div>`, 'top');
}
/* une ligne mise à jour sur place (la feuille ne se reconstruit pas : le clavier reste ouvert) */
function mUpd(i, full) {
  const x = ml && ml.items[i], row = $('#mr' + i); if (!x || !row) return;
  row.classList.toggle('off', !x.on);
  const b = row.querySelector('.ck2b'); b.innerHTML = x.on ? ic('check') : ''; b.setAttribute('aria-pressed', String(x.on));
  $('#mk' + i).innerHTML = mSub(x);
  if (full) $('#mq' + i).value = fk(x.g);
  const t = $('#mtot'); if (t) t.innerHTML = mTot();
}
/* « Préciser » : les suggestions s'ajoutent au texte (et s'enlèvent si on les touche à nouveau) */
const fixParts = () => String(ml.fix || '').split(',').map(x => x.trim()).filter(Boolean);
const fixHas = s => fixParts().some(x => J.norm(x) === J.norm(s));
function fixSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Préciser</b><button class="icb f" data-act="mFixBack" aria-label="Retour à l’estimation">${ic('x')}</button></div>
    <p class="tx">Dis ce qui ne va pas : l’IA garde ${ml.ph.length ? 'ta photo' : 'ta description'} et corrige son estimation.</p>
    <div class="chips wrap">${FIXS.map(s => `<button class="chip ${fixHas(s) ? 'on' : ''}" data-act="mFixS">${esc(s)}</button>`).join('')}</div>
    <textarea class="inp" id="mfix" style="margin-top:12px" placeholder="ex. 2 œufs, pas 3 · le riz faisait 250 g" data-in="mfix">${esc(ml.fix)}</textarea>
    <div class="btns2"><button class="ghost" data-act="mBack">${ml.ph.length ? 'Changer la photo' : 'Changer le texte'}</button><button class="btn plain" data-act="mFixGo">Corriger</button></div>`, 'top');
}

/* ---------- machine en photo ---------- */
const MACH_SYS = `Tu es coach en salle de sport. On te montre la photo d'une machine ou d'un équipement de musculation.
Identifie-le (nom français courant en salle), décris en une phrase à quoi il sert, donne en une ou deux phrases les réglages clés (siège, dossier, amplitude, prise).
Puis liste 1 à 4 exercices qu'on fait avec. Pour chacun : si l'exercice correspond à un exercice de la liste fournie, mets son id exact ; sinon id vide "" et un nom français court. Indique le muscle principal, le matériel et la mesure (wr = charge × reps, bw = poids du corps, dur = durée, car = cardio sur machine : tapis, vélo, rameur…).
Si la photo ne montre pas d'équipement de sport, mets machine = "Non reconnu" et une liste vide. Réponds uniquement en JSON.`;
function machSchema() {
  return { type: 'OBJECT', properties: {
    machine: { type: 'STRING' }, description: { type: 'STRING' }, reglages: { type: 'STRING' },
    exercices: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, nom: { type: 'STRING' },
      muscle: { type: 'STRING', enum: Object.keys(J.M) }, materiel: { type: 'STRING', enum: Object.keys(J.EQ) }, mesure: { type: 'STRING', enum: ['wr', 'bw', 'dur', 'car'] } },
      required: ['id', 'nom', 'muscle', 'materiel', 'mesure'] } } },
    required: ['machine', 'exercices'] };
}
let mc = null;
async function machineFlow(resolve, file) {
  const sig = loadingSheet('Je regarde la machine…');
  try {
    const img = await imagePart(file);
    const list = D().exercises.map(e => `${e.id} : ${e.name}`).join('\n');
    const r = await gemini({ system: MACH_SYS, schema: machSchema(), parts: [{ text: 'Exercices déjà dans l’application (id : nom) :\n' + list }, img.part], signal: sig, wait: 60000 });
    if (!stillLoading()) { if (resolve) resolve(null); return; }
    const ex = (r.exercices || []).map((x, i) => ({ ...x, on: i === 0, known: !!(x.id && D().exercises.some(e => e.id === x.id)) }));
    mc = { r, ex, preview: img.preview, resolve };
    machineSheet();
  } catch (e) { if (resolve) resolve(null); if (e.code !== 'cancel') errorSheet(e); }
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
  const sig = loadingSheet('Lecture de l’étiquette…');
  try {
    const img = await imagePart(file, 1280);
    const r = await gemini({ system: 'Lis le tableau des valeurs nutritionnelles sur la photo d’emballage. Donne les valeurs POUR 100 g (ou 100 ml), le nom du produit et la portion indiquée en grammes si elle existe (sinon 0). Réponds uniquement en JSON.', schema: LABEL_SCHEMA, parts: [{ text: 'Photo de l’étiquette :' }, img.part], signal: sig, wait: 60000 });
    if (!stillLoading()) return;
    N().foodSheet({ name: r.nom || 'Produit ' + code, brand: r.marque || '', src: 'ia', code: code || '', per: { kcal: Math.round(r.kcal_100g || 0), p: r.proteines_100g || 0, c: r.glucides_100g || 0, f: r.lipides_100g || 0 }, portion: r.portion_g > 0 ? { g: r.portion_g, label: fk(r.portion_g) + ' g' } : null });
  } catch (e) { if (e.code !== 'cancel') errorSheet(e); }
}

/* ---------- branchements ---------- */
J.on('pickerTools', multi => multi && offer() ? `<button class="ghost wide sm" style="margin-top:8px" data-act="mach">${ic('camera')}Photo d’une machine (IA)</button>` : '');
J.on('exTools', () => offer() ? `<button class="ghost" data-act="machEx">${ic('camera')}Machine (photo IA)</button>` : '');
J.on('input', (k, t) => {
  if (k === 'mtxt' && ml) ml.text = t.value;
  else if (k === 'mfix' && ml) ml.fix = t.value;
  else if (k === 'mg' && ml) { const i = +t.dataset.i, x = ml.items[i], v = parseFloat(String(t.value).replace(',', '.')); if (x) { x.g = v > 0 ? Math.min(3000, Math.round(v * 10) / 10) : 0; mUpd(i); } }
  else if (k === 'cin') { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }
  else if (k === 'gdk' && gd) { gd.key = t.value; clearTimeout(gdT); if (keyOk(cleanKey(t.value))) gdT = setTimeout(gdTest, 350); else if (gd.cls === 'err') gdMsg(''); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'cin' && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); J.A.cSend(); } });

Object.assign(J.A, {
  aiSetup: () => setupSheet(),
  aiDel: async () => { if (!await J.ask('Supprimer ta clé Gemini ?', 'Le coach et les fonctions photo IA seront désactivés sur ce téléphone.', 'Supprimer', true)) return; D().ai = { key: '', model: '' }; J.save(true); J.render(); },
  aiGuide: () => needAI(),
  aiChange: () => openGuide(5),
  aiRetest: () => diagnose(),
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
  cSend: () => { const i = $('#cin'); if (!i || busy) return; const v = i.value; i.value = ''; i.style.height = ''; send(v); },
  cStop: () => { if (live) live.ctl.abort(); },
  cRetry: () => { const c = D().coach; if (busy || !c.length) return; if (c[c.length - 1].err || c[c.length - 1].cut) c.pop(); const u = c.length && c[c.length - 1].role === 'user' ? c.pop() : null; if (u) send(u.text); else J.render(); },
  cSugg: el => send(el.textContent),
  cClear: async () => { if (!await J.ask('Effacer la conversation ?', '', 'Effacer', true)) return; D().coach = []; J.save(true); J.render(); },
  fAI: () => openMealAI(),
  mPhoto: async () => {
    if (!ml || ml.ph.length >= 3) return;
    const f = await N().pickImage(false); if (!f || !ml) return;
    try { const im = await imagePart(f); if (ml.ph.length >= 3) return; ml.ph.push(im); const w = $('#mphw'); if (w) w.innerHTML = phHtml(); else mealInputSheet(); }
    catch (e) { J.toast('Photo illisible'); }
  },
  mPhDel: el => { ml.ph.splice(+el.dataset.i, 1); const w = $('#mphw'); if (w) w.innerHTML = phHtml(); },
  mWhere: el => { const v = el.dataset.v; ml.where = ml.where === v ? '' : v; document.querySelectorAll('[data-act="mWhere"]').forEach(b => { const on = b.dataset.v === ml.where; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); },
  mGo: () => {
    const t = $('#mtxt'); if (t) ml.text = t.value.trim();
    if (!ml.ph.length && !ml.text) { J.toast('Prends une photo ou décris le repas'); return; }
    const n = ml.ph.length, L = [n > 1 ? `Estime ce repas (${n} photos du même repas).` : n ? 'Estime ce repas.' : 'Estime ce repas d’après sa description.'];
    if (ml.where) L.push(ml.where === 'resto' ? 'Préparé au restaurant ou en fast-food.' : 'Préparé à la maison.');
    if (ml.text) L.push('Description : ' + ml.text);
    estimate([{ text: L.join('\n') }, ...ml.ph.map(p => p.part)], false);
  },
  mGo2: () => { mealInputSheet(); J.A.mGo(); },
  mBack: () => mealInputSheet(),
  mTog: el => { const i = +el.dataset.i, x = ml.items[i]; if (!x) return; x.on = !x.on; if (x.on && !(x.g > 0)) x.g = x.g0; mUpd(i, true); },
  mLvl: el => {
    const v = +el.dataset.v; ml.lvl = v;
    ml.items.forEach((x, i) => { if (!x.fat) return; x.on = v > 0; if (v > 0) x.g = Math.max(1, Math.round(x.g0 * v)); mUpd(i, true); });
    document.querySelectorAll('[data-act="mLvl"]').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
  },
  mMeal: el => { ml.meal = el.dataset.m; document.querySelectorAll('[data-act="mMeal"]').forEach(b => b.classList.toggle('on', b === el)); },
  mFix: () => fixSheet(),
  mFixAgain: () => fixSheet(),
  mFixBack: () => mealResultSheet(),
  mFixS: el => {
    const t = $('#mfix'); if (!t) return;
    ml.fix = t.value; const s = el.textContent, has = fixHas(s), P = fixParts();
    t.value = ml.fix = has ? P.filter(x => J.norm(x) !== J.norm(s)).join(', ') : [...P, P.length ? s.charAt(0).toLowerCase() + s.slice(1) : s].join(', ');
    el.classList.toggle('on', !has);
  },
  mFixGo: () => {
    const t = $('#mfix'), v = ((t && t.value) || '').trim();
    if (!v) { J.toast('Dis ce qui ne va pas'); if (t) t.focus(); return; }
    ml.fix = v; estimate([{ text: 'Correction : ' + v + '\nRedonne la liste complète, corrigée.' }], true);
  },
  mAdd: () => {
    const kept = ml.items.filter(x => x.on && x.g > 0); if (!kept.length) { J.toast('Rien à ajouter'); return; }
    const k = N().curDay(), meal = ml.meal;
    /* les calories cachées (huile, sauces…) vont au journal mais pas dans « Ajout rapide » */
    const ids = kept.map(x => N().addFood(k, { name: x.nom, brand: x.cache ? 'ajouté par l’IA' : '', src: 'ia', per: x.per }, x.g, meal, null, { noRecent: x.cache }).id);
    const tot = Math.round(kept.reduce((a, x) => a + mKcal(x), 0));
    ml = null; J.closeSheet();
    if (J.route[0] === 'nut') J.render(); else J.go('nut/' + k);
    J.toast(`${plural(kept.length, 'aliment')} · ${fk(tot)} kcal ajoutées`, '', { label: 'Annuler', fn: () => { const L = (D().food[k] || []).filter(x => !ids.includes(x.id)); if (L.length) D().food[k] = L; else delete D().food[k]; J.save(true); J.render(); } });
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
      const id = 'c-' + uid(); D().exercises.push({ id, name: x.nom, muscle: x.muscle in J.M ? x.muscle : 'pecs', equip: x.materiel in J.EQ ? x.materiel : 'machine', type: ['wr', 'bw', 'dur', 'car'].includes(x.mesure) ? x.mesure : 'wr', rest: null, custom: true, note: mc.r.reglages ? 'Réglages : ' + mc.r.reglages : '' });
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
/* clavier ouvert (iPhone, Android) : la barre de message se pose juste au-dessus, la barre d'onglets se cache,
   et la conversation garde son dernier message visible */
(() => {
  const vv = window.visualViewport, B = document.body;
  const fix = () => {
    const kb = vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
    const a = document.activeElement, typing = !!a && a.id === 'cin' && matchMedia('(pointer:coarse)').matches;
    const was = B.classList.contains('kb'), on = kb > 80 || typing;
    B.classList.toggle('kb', on); B.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px');
    const d = document.querySelector('.cdock'); if (d) d.style.bottom = kb > 80 ? kb + 'px' : '';
    if (on && !was && J.route[0] === 'coach') requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight));
  };
  if (vv) { vv.addEventListener('resize', fix); vv.addEventListener('scroll', fix); }
  document.addEventListener('focusin', fix); document.addEventListener('focusout', () => setTimeout(fix, 80));
})();
J.ai = { gemini, ready, hasKey: ready, offer, ownKey, adult, testKey, openGuide, diagnose, mLabel, MODELS, context, loadingSheet, errorSheet, stillLoading, needAI };
/* l'app a été rechargée pendant le guide (iPhone qui revient de Safari) : on reprend à la même étape */
setTimeout(() => {
  let st = 0; try { st = +localStorage.getItem(GKEY) || 0; } catch (e) { /* rien */ }
  if (st && !ownKey() && adult() && !$('#sheets .sheet')) openGuide(st); else if (st) { try { localStorage.removeItem(GKEY); } catch (e) { /* rien */ } }
}, 500);
})();
