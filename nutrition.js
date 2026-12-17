/* J2gym_ — profil, besoins caloriques, suivi sèche / prise de masse, pesées, journal alimentaire,
   aliments Ciqual (Anses 2025, hors ligne) + produits Open Food Facts, scan de code-barres. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural, uid, norm, DF, dayStart, pad2 } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;

/* ---------- constantes ---------- */
const ACT = [
  [1.2, 'Sédentaire', 'Travail assis, peu de marche, pas de sport'],
  [1.375, 'Peu actif', '1 à 3 séances par semaine'],
  [1.55, 'Actif', '3 à 5 séances par semaine'],
  [1.725, 'Très actif', '6 à 7 séances, ou métier physique'],
  [1.9, 'Extrême', 'Deux entraînements par jour']
];
const PH = {
  seche: { l: 'Sèche', prot: 2.2, rates: { douce: [-0.10, 'Douce', '−10 %'], normale: [-0.20, 'Normale', '−20 %'], forte: [-0.25, 'Forte', '−25 %'] } },
  maintien: { l: 'Maintien', prot: 1.8, rates: { normale: [0, 'Maintien', '±0'] } },
  masse: { l: 'Prise de masse', prot: 1.8, rates: { legere: [0.05, 'Propre', '+5 %'], normale: [0.10, 'Normale', '+10 %'], forte: [0.15, 'Rapide', '+15 %'] } }
};
const MEALS = [['pdj', 'Petit-déjeuner'], ['dej', 'Déjeuner'], ['col', 'Collation'], ['din', 'Dîner']];
const MEALN = Object.fromEntries(MEALS);
const SRC = { ciqual: 'Ciqual (Anses)', off: 'Open Food Facts', ia: 'Estimation IA', manuel: 'Saisie manuelle' };
const mealNow = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return h < 10.5 ? 'pdj' : h < 15 ? 'dej' : h < 18.5 ? 'col' : 'din'; };
const r1 = v => Math.round((+v || 0) * 10) / 10;
const un = f => (f && f.unit) || 'g';
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };

/* ---------- profil & calculs (Mifflin-St Jeor) ---------- */
const prof = () => D().profile;
function ageNow() { const p = prof(); return p ? p.age + Math.floor((Date.now() - p.ageT) / (365.2425 * 864e5)) : null; }
const kgNow = () => J.lastWeight();
function bmr(kg = kgNow()) { const p = prof(); if (!p || !kg) return null; return 10 * kg + 6.25 * p.cm - 5 * ageNow() + (p.sex === 'f' ? -161 : 5); }
function tdee(kg) { const b = bmr(kg); return b ? b * (prof().act || 1.55) : null; }
function rateOf(type, rate) { const P = PH[type] || PH.maintien; return (P.rates[rate] || P.rates.normale || Object.values(P.rates)[0])[0]; }
/* objectif du jour : dépense × (1 + rythme), protéines par kg, lipides ≥ 0,9 g/kg ou 25 %, glucides = le reste */
function calc(p, kg, type, rate) {
  if (!p || !p.sex || !p.cm || !kg) return null;
  const age = p.age != null ? p.age + Math.floor((Date.now() - (p.ageT || Date.now())) / (365.2425 * 864e5)) : 30;
  const b = 10 * kg + 6.25 * p.cm - 5 * age + (p.sex === 'f' ? -161 : 5), t = b * (p.act || 1.55);
  let kcal = Math.round(t * (1 + rateOf(type, rate)) / 10) * 10;
  const floor = p.sex === 'f' ? 1200 : 1500; if (kcal < floor) kcal = floor;
  const pr = Math.round(kg * (PH[type] || PH.maintien).prot), f = Math.round(Math.max(kg * 0.9, kcal * 0.25 / 9));
  return { kcal, p: pr, c: Math.max(0, Math.round((kcal - pr * 4 - f * 9) / 4)), f, tdee: Math.round(t), bmr: Math.round(b), weekly: (kcal - t) * 7 / 7700 };
}
function targets() { const ph = D().phase; return calc(prof(), kgNow(), ph ? ph.type : 'maintien', ph ? ph.rate : 'normale'); }

/* ---------- pesées & phases ---------- */
function addWeight(kg, t = Date.now()) {
  const W = D().weights, day = dayStart(t), i = W.findIndex(w => dayStart(w.t) === day);
  if (i >= 0) W[i] = { t, kg }; else W.push({ t, kg });
  W.sort((a, b) => a.t - b.t); J.save(true);
}
/* tendance en kg/semaine (régression linéaire), au moins 5 jours de recul */
function trend(from) {
  const pts = D().weights.filter(w => w.t >= dayStart(from));
  if (pts.length < 2 || pts[pts.length - 1].t - pts[0].t < 5 * 864e5) return null;
  const xs = pts.map(p => (p.t - pts[0].t) / (7 * 864e5)), ys = pts.map(p => p.kg), n = pts.length;
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let nu = 0, de = 0; xs.forEach((x, i) => { nu += (x - mx) * (ys[i] - my); de += (x - mx) ** 2; });
  return de ? nu / de : null;
}
const phaseDay = ph => Math.round((dayStart(Date.now()) - dayStart(ph.start)) / 864e5) + 1;
const sign = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + fk(Math.abs(Math.round(v * 10 ** d) / 10 ** d));

/* ---------- journal alimentaire ---------- */
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const dayFood = k => D().food[k] || [];
const totals = list => list.reduce((a, x) => ({ kcal: a.kcal + (x.kcal || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
const scaled = (per, g) => ({ kcal: Math.round((per.kcal || 0) * g / 100), p: r1(per.p * g / 100), c: r1(per.c * g / 100), f: r1(per.f * g / 100) });
function remember(food, g) {
  const R = D().foodRecent, key = food.src + ':' + (food.code || food.name), i = R.findIndex(x => x.key === key);
  if (i >= 0) R.splice(i, 1);
  R.unshift({ key, unit: un(food), name: food.name, brand: food.brand || '', src: food.src, code: food.code || '', per: food.per, portion: food.portion || null, lastG: g });
  if (R.length > 40) R.length = 40;
}
function addFood(k, food, g, meal) {
  const e = { id: uid(), unit: un(food), name: food.name, brand: food.brand || '', g, meal, src: food.src, code: food.code || '', per: food.per, portion: food.portion || null, ...scaled(food.per, g) };
  (D().food[k] = D().food[k] || []).push(e); remember(food, g); J.save(true); return e;
}
function weekAvg() {
  const out = []; for (let i = 1; i <= 7; i++) { const l = dayFood(dkey(Date.now() - i * 864e5)); if (l.length) out.push(totals(l)); }
  if (!out.length) return null;
  const s = out.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p }), { kcal: 0, p: 0 });
  return { jours: out.length, kcal: Math.round(s.kcal / out.length), p: Math.round(s.p / out.length) };
}

/* ---------- aliments : Ciqual (local) + Open Food Facts ---------- */
let ciq = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('chargement ' + src)); document.head.appendChild(s); }); }
async function loadCiqual() { if (!ciq) { if (!window.J2_CIQUAL) await loadScript('ciqual.js'); ciq = window.J2_CIQUAL.map(r => ({ n: norm(r[0]), r })); } return ciq; }
const ciqFood = r => ({ name: r[0], brand: '', src: 'ciqual', code: '', grp: (window.J2_CIQUAL_GROUPS || [])[r[8]] || '', portion: null,
  per: { kcal: r[1], p: r[2] ?? 0, c: r[3] ?? 0, f: r[4] ?? 0, su: r[5], fi: r[6], sel: r[7] } });
function searchCiq(q) {
  const toks = norm(q).split(/\s+/).filter(Boolean); if (!toks.length || !ciq) return [];
  const out = [];
  for (const x of ciq) {
    let sc = 0, ok = true;
    for (const t of toks) { const i = x.n.indexOf(t); if (i < 0) { ok = false; break; } sc += i === 0 ? 6 : /[^a-z0-9]/.test(x.n[i - 1]) ? 3 : 1; }
    if (ok) out.push([x, sc - x.n.length / 30 + (/\bcru|cuit/.test(x.n) ? .3 : 0)]);
  }
  return out.sort((a, b) => b[1] - a[1]).slice(0, 40).map(a => ciqFood(a[0].r));
}
const OFF_FIELDS = 'code,product_name,product_name_fr,generic_name_fr,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,image_front_small_url,nutriscore_grade,quantity';
function offFood(p) {
  const n = p.nutriments || {};
  const kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null);
  if (kcal == null) return null;
  const brand = (Array.isArray(p.brands) ? p.brands.join(', ') : String(p.brands || '')).replace(/\bxx:/g, '').split(',')[0].trim();
  const unit = /^(ml|cl|l)$/i.test(p.serving_quantity_unit || '') || /\d\s*(ml|cl|l)\b/i.test(String(p.quantity || '')) ? 'ml' : 'g';
  let sq = parseFloat(p.serving_quantity);
  if (!(sq > 0)) { const m = String(p.serving_size || '').match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i); if (m) sq = parseFloat(m[1].replace(',', '.')); }
  return { unit, name: p.product_name_fr || p.product_name || p.generic_name_fr || 'Produit sans nom', brand, src: 'off', code: String(p.code || ''),
    per: { kcal: Math.round(kcal), p: r1(n.proteins_100g), c: r1(n.carbohydrates_100g), f: r1(n.fat_100g), su: n.sugars_100g != null ? r1(n.sugars_100g) : null, fi: n.fiber_100g != null ? r1(n.fiber_100g) : null, sel: n.salt_100g != null ? r1(n.salt_100g) : null },
    portion: sq > 0 && sq < 2000 ? { g: sq, label: p.serving_size || fk(sq) + ' ' + unit } : null,
    img: p.image_front_small_url || '', nutri: /^[a-e]$/.test(p.nutriscore_grade || '') ? p.nutriscore_grade : '', qty: p.quantity || '' };
}
async function offProduct(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${OFF_FIELDS}&lc=fr`);
  if (!r.ok && r.status !== 404) throw new Error('Open Food Facts : erreur ' + r.status);
  const d = await r.json().catch(() => ({}));
  return d.status === 1 && d.product ? offFood({ ...d.product, code: d.product.code || code }) : null;
}
async function offSearch(q) {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=fr&page_size=24&fields=${OFF_FIELDS}`);
  if (!r.ok) throw new Error('Open Food Facts : erreur ' + r.status);
  const d = await r.json();
  return (d.hits || []).map(offFood).filter(Boolean);
}

/* ---------- scan de code-barres (natif sur Android, ZXing WebAssembly sur iPhone) ---------- */
let det = null, stream = null, loopOn = false;
async function detector() {
  if (det) return det;
  const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window) {
    try { const sup = await window.BarcodeDetector.getSupportedFormats(); if (sup.includes('ean_13')) return (det = new window.BarcodeDetector({ formats: F.filter(f => sup.includes(f)) })); } catch (e) { /* polyfill */ }
  }
  if (!window.BarcodeDetectionAPI) await loadScript('vendor/barcode-detector.js');
  const api = window.BarcodeDetectionAPI;
  api.prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? new URL('vendor/' + path, location.href).href : prefix + path } });
  return (det = new api.BarcodeDetector({ formats: F }));
}
function stopCam() { loopOn = false; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
function pickImage(capture = true) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (capture) i.setAttribute('capture', 'environment'); i.onchange = () => res(i.files[0] || null); i.click(); });
}
function openScan() {
  J.openSheet(`<div class="sh"><b class="h2">Scanner un produit</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="scanbox"><video id="scv" playsinline muted autoplay></video><i class="scf"></i><p class="scs" id="scs">Ouverture de la caméra…</p></div>
    <div class="btns2"><button class="ghost" data-act="scanCode">Taper le code</button><button class="ghost" data-act="scanPhoto">${ic('camera')}Photo du code</button></div>
    <p class="tx" style="margin-top:12px">Les valeurs viennent d’Open Food Facts, la base collaborative des produits.</p>`, 'full scan');
  J.sheetCleanup = stopCam;
  startCam();
}
async function startCam() {
  const st = $('#scs');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotFoundError' });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const v = $('#scv'); if (!v) { stopCam(); return; }
    v.srcObject = stream; await v.play().catch(() => {});
    if (st) st.textContent = 'Vise le code-barres';
    let d;
    try { d = await detector(); } catch (e) { stopCam(); if (st) st.textContent = 'Lecteur de code-barres non chargé (connexion ?) : tape le code.'; return; }
    loopOn = true; let busy = false;
    const step = async () => {
      if (!loopOn) return;
      if (!busy && v.readyState >= 2) {
        busy = true;
        try { const r = await d.detect(v); if (r && r[0] && r[0].rawValue && loopOn) { found(r[0].rawValue); return; } } catch (e) { /* image suivante */ }
        busy = false;
      }
      setTimeout(step, 160);
    };
    step();
  } catch (e) {
    stopCam();
    if (st) st.textContent = e.name === 'NotAllowedError' ? 'Caméra refusée : autorise-la dans les réglages du téléphone, ou prends une photo du code.' : 'Caméra indisponible : prends une photo du code ou tape-le.';
  }
}
function found(code) { stopCam(); if (navigator.vibrate) navigator.vibrate(60); J.closeSheet(); lookup(code); }
async function lookup(code) {
  code = String(code).replace(/\D/g, '');
  if (code.length < 8) { J.toast('Code-barres invalide'); return; }
  J.openSheet(`<div class="loading"><i></i><p>Recherche du produit ${esc(code)}…</p></div>`);
  try {
    const f = await offProduct(code);
    if (!$('#sheets .loading')) return;
    if (f) { const R = D().foodRecent.find(x => x.src === 'off' && x.code === f.code); foodSheet(f, R ? { g: R.lastG } : {}); } else unknownProduct(code);
  } catch (e) {
    J.openSheet(`<div class="sh"><b class="h2">Pas de réponse</b></div><p class="tx">${esc(navigator.onLine ? e.message : 'Pas de connexion internet : le scan a besoin du réseau pour trouver le produit.')}</p><button class="btn plain wide" data-act="sheetClose">OK</button>`);
  }
}
function unknownProduct(code) {
  J.openSheet(`<div class="sh"><b class="h2">Produit inconnu</b></div><p class="tx">Le code ${esc(code)} n’est pas dans Open Food Facts. Entre les valeurs de l’étiquette (pour 100 g)${J.ai && J.ai.offer() ? ' ou laisse l’IA les lire sur une photo' : ''}.</p>
    <div class="stack">${J.ai && J.ai.offer() ? `<button class="btn wide" data-act="aiLabel" data-code="${esc(code)}">Photo de l’étiquette (IA)</button>` : ''}<button class="ghost wide" data-act="fManual" data-code="${esc(code)}">Saisir à la main</button></div>`);
}

/* ---------- fiche aliment ---------- */
let fd = null;
function foodSheet(food, o = {}) {
  const g = o.g ?? food.lastG ?? (food.portion ? food.portion.g : 100);
  fd = { food, g, meal: o.meal || mealNow(), k: o.k || curDay(), edit: o.edit || null };
  J.openSheet(foodHtml(), 'top');
}
function nrow(label, key, unit, strong) {
  const { food, g } = fd, per = food.per, v = per[key];
  if (v == null && !strong) return '';
  const val = x => x == null ? '–' : key === 'kcal' ? fk(Math.round(x)) : fk(r1(x));
  return `<tr class="${strong ? 'st' : ''}"><th>${label}</th><td>${val(v)}<small>${unit}</small></td>${food.portion ? `<td>${val(v == null ? null : v * food.portion.g / 100)}<small>${unit}</small></td>` : ''}<td class="cur" data-n="${key}">${val(v == null ? null : v * g / 100)}<small>${unit}</small></td></tr>`;
}
function foodHtml() {
  const { food, g, meal, edit } = fd, P = food.portion;
  const u = un(food), base = u === 'ml' ? [100, 200, 250, 330, 500] : [50, 100, 150, 200, 250];
  const chips = [...(P ? [[P.g, 'Portion · ' + fk(P.g) + ' ' + u], [P.g * 2, '2 portions']] : []), ...base.map(v => [v, v + ' ' + u])];
  return `<div class="sh fhead"><div class="t"><b class="h2">${esc(food.name)}</b><p class="fsub">${esc([food.brand, food.qty, SRC[food.src]].filter(Boolean).join(' · '))}</p></div>
      ${food.img ? `<img class="fimg" src="${esc(food.img)}" alt="" width="64" height="64" onerror="this.remove()">` : ''}${food.nutri ? `<span class="nutri n-${food.nutri}">${food.nutri.toUpperCase()}</span>` : ''}</div>
    <table class="ntab"><thead><tr><th></th><th>100 ${u}</th>${P ? `<th>Portion<small>${esc(P.label)}</small></th>` : ''}<th class="cur">Ta part<small id="fdg">${fk(g)} ${u}</small></th></tr></thead><tbody>
      ${nrow('Calories', 'kcal', ' kcal', true)}${nrow('Protéines', 'p', ' g', true)}${nrow('Glucides', 'c', ' g', true)}${nrow('dont sucres', 'su', ' g')}${nrow('Lipides', 'f', ' g', true)}${nrow('Fibres', 'fi', ' g')}${nrow('Sel', 'sel', ' g')}
    </tbody></table>
    <label class="field-l" for="fdq">${u === 'ml' ? 'Quantité bue (ml)' : 'Quantité mangée (g)'}</label>
    <input class="inp big" id="fdq" type="text" inputmode="decimal" value="${fk(g)}" data-in="fdq" autocomplete="off">
    <div class="chips" style="margin-top:8px">${chips.map(([v, l]) => `<button class="chip" data-act="fdG" data-v="${v}">${l}</button>`).join('')}</div>
    <label class="field-l">Repas</label>
    <div class="chips wrap">${MEALS.map(([k, l]) => `<button class="chip ${k === meal ? 'on' : ''}" data-act="fdMeal" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="fdAdd">${edit ? 'Enregistrer' : 'Ajouter'}</button></div>
    ${edit ? '<button class="ghost wide red" style="margin-top:8px" data-act="fdDel">Retirer du journal</button>' : ''}`;
}
function fdRefresh() {
  const { food, g } = fd; const el = $('#fdg'); if (el) el.textContent = fk(g) + ' ' + un(food);
  document.querySelectorAll('.ntab td.cur').forEach(td => { const k = td.dataset.n, v = food.per[k]; td.innerHTML = (v == null ? '–' : k === 'kcal' ? fk(Math.round(v * g / 100)) : fk(r1(v * g / 100))) + '<small>' + (k === 'kcal' ? ' kcal' : ' g') + '</small>'; });
}
function manualSheet(code = '', name = '', meal = mealNow()) {
  J.openSheet(`<div class="sh"><b class="h2">Aliment manuel</b></div><p class="tx">Valeurs pour 100 g (sur l’étiquette).</p>
    <label class="field-l" for="mf-n">Nom</label><input class="inp" id="mf-n" type="text" value="${esc(name)}" autocomplete="off" placeholder="ex. Barre protéinée chocolat">
    <div class="g4">${[['kcal', 'kcal'], ['p', 'Protéines'], ['c', 'Glucides'], ['f', 'Lipides']].map(([k, l]) => `<div><label class="field-l" for="mf-${k}">${l}</label><input class="inp" id="mf-${k}" type="text" inputmode="decimal" autocomplete="off"></div>`).join('')}</div>
    <div class="g2"><div><label class="field-l" for="mf-por">Portion (g, facultatif)</label><input class="inp" id="mf-por" type="text" inputmode="decimal"></div><div><label class="field-l" for="mf-g">Quantité mangée (g)</label><input class="inp" id="mf-g" type="text" inputmode="decimal" value="100"></div></div>
    <input type="hidden" id="mf-code" value="${esc(code)}"><input type="hidden" id="mf-meal" value="${esc(meal)}">
    <div class="btns2"><button class="ghost" data-act="sheetClose">Annuler</button><button class="btn plain" data-act="mfOk">Ajouter</button></div>`, 'top');
}

/* ---------- recherche d'aliments ---------- */
let fs = null, fsT = 0;
function openFoodSearch(meal) {
  fs = { q: '', tab: 'ciq', meal: meal || mealNow(), list: [], off: null, offQ: '', loading: false, err: '' };
  J.openSheet(`<div class="pk-top"><div class="sh"><b class="h2">Ajouter · ${esc(MEALN[fs.meal])}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <div class="search">${ic('search')}<input class="inp" type="search" placeholder="Riz, poulet, skyr, banane…" data-in="fsq" autocomplete="off" enterkeyhint="search" aria-label="Rechercher un aliment"></div>
      <div class="seg segw" id="fst" style="margin-top:10px"></div></div>
    <div class="pk-list" id="fsl"></div>
    <div class="pk-foot"><div class="btns2" style="margin:0"><button class="btn plain" data-act="fScan">${ic('scan')} Scanner</button><button class="ghost" data-act="fManual">Saisie manuelle</button></div></div>`, 'full');
  J.sheetCleanup = () => { fs = null; clearTimeout(fsT); };
  fsRender();
  loadCiqual().then(() => { if (fs) fsRender(); }).catch(() => { if (fs) { fs.err = 'Table Ciqual indisponible hors ligne (ouvre l’app une fois avec internet).'; fsRender(); } });
}
function fsRow(f, i, extra = '') {
  return `<button class="xr" data-act="fsPick" data-i="${i}"><div class="t"><b>${esc(f.name)}</b><span>${esc(extra || f.brand || f.grp || SRC[f.src])}</span></div><span class="kc"><b>${fk(f.per.kcal)}</b><small>kcal/100 ${un(f)}</small></span></button>`;
}
function fsRender() {
  if (!fs) return;
  const t = $('#fst'); if (t) t.innerHTML = [['ciq', 'Aliments'], ['off', 'Produits de marque']].map(([k, l]) => `<button class="${fs.tab === k ? 'on' : ''}" data-act="fsTab" data-t="${k}">${l}</button>`).join('');
  const el = $('#fsl'); if (!el) return;
  let h = '';
  if (!fs.q.trim()) {
    const R = D().foodRecent;
    fs.list = R.map(r => ({ ...r }));
    h = R.length ? '<p class="lb grp">Récents</p>' + fs.list.map((f, i) => fsRow(f, i, [f.brand, fk(f.lastG) + ' ' + un(f) + ' la dernière fois'].filter(Boolean).join(' · '))).join('')
      : `<div class="empty"><b>Cherche un aliment</b>${fs.tab === 'ciq' ? 'Table Ciqual de l’Anses : plus de 3 300 aliments, valeurs pour 100 g, sans internet.' : 'Produits de marque d’Open Food Facts (internet). Le plus rapide : scanner le code-barres.'}</div>`;
  } else if (fs.tab === 'ciq') {
    fs.list = searchCiq(fs.q);
    h = fs.err ? `<div class="empty">${esc(fs.err)}</div>` : !ciq ? '<div class="loading"><i></i><p>Chargement de la table…</p></div>'
      : fs.list.length ? fs.list.map((f, i) => fsRow(f, i)).join('') + `<button class="ghost wide" style="margin-top:12px" data-act="fsTab" data-t="off">Chercher « ${esc(fs.q)} » dans les produits de marque</button>`
      : `<div class="empty"><b>Rien dans la table Ciqual</b>Essaie un mot plus simple, ou les produits de marque.</div><button class="ghost wide" data-act="fsTab" data-t="off">Chercher dans les produits de marque</button>`;
  } else {
    if (fs.loading) h = '<div class="loading"><i></i><p>Recherche Open Food Facts…</p></div>';
    else if (fs.err) h = `<div class="empty">${esc(fs.err)}</div>`;
    else if (fs.off && fs.offQ === fs.q.trim()) { fs.list = fs.off; h = fs.list.length ? fs.list.map((f, i) => fsRow(f, i, [f.brand, f.qty].filter(Boolean).join(' · '))).join('') : '<div class="empty"><b>Aucun produit</b>Scanne plutôt le code-barres.</div>'; }
    else h = '<div class="empty">Appuie sur Entrée pour lancer la recherche.</div>';
  }
  el.innerHTML = h;
}
async function fsOff() {
  const q = fs.q.trim(); if (q.length < 2) return;
  fs.loading = true; fs.err = ''; fsRender();
  try { const res = await offSearch(q); if (!fs || fs.q.trim() !== q) return; fs.off = res; fs.offQ = q; }
  catch (e) { if (fs) fs.err = navigator.onLine ? e.message : 'Pas de connexion internet.'; }
  if (fs) { fs.loading = false; fsRender(); }
}

/* ---------- vues ---------- */
let navDay = null;
const curDay = () => navDay || dkey(Date.now());
const bar = (v, t) => `<div class="kbar"><i style="width:${t ? Math.min(100, Math.round(v / t * 100)) : 0}%"></i></div>`;
function profileCard(txt) {
  return `<button class="card pcta" data-act="nav" data-to="profil">${ic('user')}<span class="t"><b>Complète ton profil</b><span>${txt || 'Poids, âge, taille : pour calculer tes calories et suivre ta sèche ou ta prise de masse.'}</span></span><span class="go">→</span></button>`;
}
function vNut(k) {
  navDay = k && /^\d{4}-\d\d-\d\d$/.test(k) ? k : dkey(Date.now());
  const day = navDay, isToday = day === dkey(Date.now()), list = dayFood(day), T = totals(list), tg = targets();
  const left = tg ? tg.kcal - T.kcal : null, wa = weekAvg();
  const mac = [['p', 'Protéines'], ['c', 'Glucides'], ['f', 'Lipides']], aiOk = !J.ai || J.ai.offer();
  return `${J.head('Nutrition', D().phase ? `<span class="lb">${PH[D().phase.type].l}</span>` : '')}
  <div class="dnav"><button class="icb f" data-act="nutDay" data-d="-1" aria-label="Jour précédent">${ic('left')}</button>
    <button class="dl" data-act="nutDay" data-d="0">${isToday ? 'Aujourd’hui' : esc(DF.day.format(fromKey(day)))}</button>
    <button class="icb f" data-act="nutDay" data-d="1" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>${ic('right')}</button></div>
  ${prof() ? '' : profileCard()}
  <div class="card kcal">
    <div class="kc-main"><b class="big">${fk(Math.round(T.kcal))}</b><span>${tg ? '/ ' + fk(tg.kcal) + ' kcal' : 'kcal'}</span></div>
    ${tg ? bar(T.kcal, tg.kcal) + `<p class="kc-left ${left < 0 ? 'over' : ''}">${left >= 0 ? `Reste <b>${fk(left)} kcal</b>` : `<b>${fk(-left)} kcal</b> au-dessus de l’objectif`}</p>` : ''}
    <div class="macros">${mac.map(([m, l]) => `<div><span>${l}</span><b>${fk(Math.round(T[m]))}${tg ? `<small> / ${tg[m]} g</small>` : '<small> g</small>'}</b>${tg ? bar(T[m], tg[m]) : ''}</div>`).join('')}</div>
  </div>
  <div class="qa${aiOk ? '' : ' n3'}">
    <button data-act="fScan">${ic('scan')}<span>Scanner</span></button>
    <button data-act="fSearch">${ic('search')}<span>Rechercher</span></button>
    ${aiOk ? `<button data-act="fAI">${ic('spark')}<span>Repas IA</span></button>` : ''}
    <button data-act="fManual">${ic('edit')}<span>Manuel</span></button>
  </div>
  ${MEALS.map(([m, l]) => { const L = list.filter(x => x.meal === m), t = totals(L);
    return `<div class="card meal"><div class="lrow"><b class="h2">${l}</b><span class="mk">${L.length ? fk(Math.round(t.kcal)) + ' kcal' : ''}</span></div>
      ${L.map(x => `<button class="frow" data-act="fEdit" data-id="${x.id}"><span class="t"><b>${esc(x.name)}</b><span>${esc([x.brand, fk(x.g) + ' ' + un(x)].filter(Boolean).join(' · '))}</span></span><span class="k">${fk(x.kcal)}</span></button>`).join('')}
      <button class="addm" data-act="fSearch" data-meal="${m}">+ Ajouter</button></div>`; }).join('')}
  ${wa ? `<div class="sec"><span class="lb ink">7 derniers jours</span><span class="dim" style="font-size:12.5px">${plural(wa.jours, 'jour')} notés</span></div>
  <div class="card kpis3"><div><b>${fk(wa.kcal)}</b><span>kcal / jour</span></div><div><b>${wa.p} g</b><span>protéines / jour</span></div><div><b>${tg ? sign(wa.kcal - tg.kcal, 0) : '–'}</b><span>vs objectif</span></div></div>` : ''}
  <p class="src">Valeurs : Anses, table Ciqual 2025 · Open Food Facts (ODbL).</p>`;
}
function wChart(el, from) {
  if (!el) return;
  const pts = D().weights.filter(w => w.t >= from).slice(-60);
  if (pts.length < 2) { el.innerHTML = '<p class="dim" style="font-size:13px">La courbe apparaît dès 2 pesées.</p>'; return; }
  const W = Math.max(240, Math.round(el.clientWidth)), H = 150, pl = 4, pr = 4, pt = 10, pb = 22;
  let y0 = Math.min(...pts.map(p => p.kg)), y1 = Math.max(...pts.map(p => p.kg)); if (y1 - y0 < 1) { y0 -= .5; y1 += .5; }
  const py = (y1 - y0) * .15; y0 -= py; y1 += py;
  const x0 = pts[0].t, x1 = pts[pts.length - 1].t;
  const X = t => pl + (t - x0) / (x1 - x0 || 1) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.kg).toFixed(1)).join(' ');
  const ph = D().phase, tgt = ph && ph.targetKg && ph.targetKg > y0 && ph.targetKg < y1 ? `<line class="tg" x1="0" x2="${W}" y1="${Y(ph.targetKg).toFixed(1)}" y2="${Y(ph.targetKg).toFixed(1)}"/><text class="ax" x="${W - pr}" y="${(Y(ph.targetKg) - 4).toFixed(1)}" text-anchor="end">objectif ${fk(ph.targetKg)}</text>` : '';
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids">
    <path class="ar" d="${d} L${X(x1).toFixed(1)} ${H - pb} L${X(x0).toFixed(1)} ${H - pb} Z"/><line class="base" x1="0" x2="${W}" y1="${H - pb}" y2="${H - pb}"/>${tgt}
    <path class="ln" d="${d}"/>${pts.map(p => `<circle class="pt" cx="${X(p.t).toFixed(1)}" cy="${Y(p.kg).toFixed(1)}" r="2.6"/>`).join('')}
    <text class="ax" x="${pl}" y="${H - 6}">${DF.short.format(x0)}</text><text class="ax" x="${W - pr}" y="${H - 6}" text-anchor="end">${DF.short.format(x1)}</text></svg>`;
}
function vBody() {
  const p = prof(), ph = D().phase, tg = targets(), kg = kgNow(), W = D().weights;
  let h = J.suiviHead('body');
  if (!p) h += profileCard();
  if (ph) {
    const P = PH[ph.type], day = phaseDay(ph), dk = kg != null && ph.startKg ? kg - ph.startKg : null, tr = trend(ph.start);
    const rest = ph.targetKg && kg ? ph.targetKg - kg : null;
    h += `<div class="card phase">
      <div class="lrow"><span class="lb ink">${P.l}${ph.type !== 'maintien' ? ' · ' + (P.rates[ph.rate] || Object.values(P.rates)[0])[1].toLowerCase() : ''}</span><span class="dim phs"><span class="hide-s">depuis le </span>${esc(DF.short.format(ph.start))}</span></div>
      <div class="phd"><span>Jour</span><b>${day}</b></div>
      <div class="kpis3">
        <div><b>${dk != null ? sign(dk) + ' kg' : '–'}</b><span>depuis le début</span></div>
        <div><b>${tr != null ? sign(tr, 2) : '–'}</b><span>kg / semaine${tg && ph.type !== 'maintien' ? ' (visé ' + sign(tg.weekly, 2) + ')' : ''}</span></div>
        <div><b>${rest != null ? (Math.abs(rest) < .1 ? 'Atteint' : sign(rest) + ' kg') : '–'}</b><span>${ph.targetKg ? 'objectif ' + fk(ph.targetKg) + ' kg' : 'pas d’objectif'}</span></div>
      </div>
      ${tg ? `<p class="tline">${fk(tg.kcal)} kcal · P ${tg.p} g · G ${tg.c} g · L ${tg.f} g par jour</p>` : ''}
      <div class="btns2"><button class="ghost" data-act="nav" data-to="profil">Modifier</button><button class="ghost" data-act="phEnd">Finir la phase</button></div>
    </div>`;
  } else {
    h += `<div class="card"><b class="h2">Démarre un suivi</b><p class="dim" style="margin:6px 0 14px;font-size:13.5px">Compte tes jours de sèche ou de prise de masse, avec tes calories et tes macros calculées.</p>
      <div class="stack">${Object.entries(PH).map(([k, v]) => `<button class="btn wide ${k === 'maintien' ? 'lt' : ''}" data-act="phNew" data-t="${k}">${v.l}</button>`).join('')}</div></div>`;
  }
  h += `<div class="sec"><span class="lb ink">Poids</span><button class="lk" data-act="wAdd">+ Pesée</button></div>
    <div class="card">${kg ? `<div class="lrow" style="align-items:baseline;margin-bottom:10px"><b class="big">${fk(kg)} kg</b><span class="dim" style="font-size:12.5px">${W.length ? esc(DF.day.format(W[W.length - 1].t)) : 'profil'}</span></div>` : ''}
      <div class="chart" id="wchart"></div>
      ${W.length ? `<div class="wlist">${W.slice(-6).reverse().map(w => `<div><span>${esc(DF.day.format(w.t))}</span><b>${fk(w.kg)} kg</b><button class="icb" data-act="wDel" data-t="${w.t}" aria-label="Supprimer la pesée">${ic('x')}</button></div>`).join('')}</div>` : ''}</div>`;
  J.after(() => wChart($('#wchart'), ph ? Math.min(ph.start, Date.now() - 30 * 864e5) : Date.now() - 90 * 864e5));
  if (p) {
    const A = ACT.find(a => a[0] === p.act) || ACT[2];
    h += `<div class="sec"><span class="lb ink">Profil</span><button class="lk" data-act="nav" data-to="profil">Modifier</button></div>
    <div class="card pgrid"><div><span>Sexe</span><b>${p.sex === 'f' ? 'Femme' : 'Homme'}</b></div><div><span>Âge</span><b>${ageNow()} ans</b></div><div><span>Taille</span><b>${p.cm} cm</b></div><div><span>Activité</span><b>${A[1]}</b></div>
      ${tg ? `<div><span>Métabolisme de base</span><b>${fk(tg.bmr)} kcal</b></div><div><span>Dépense totale</span><b>${fk(tg.tdee)} kcal</b></div>` : ''}</div>
    <p class="src">Calcul Mifflin-St Jeor × niveau d’activité. Ce sont des estimations : ajuste selon l’évolution de ton poids sur 2 à 3 semaines.</p>`;
  }
  if (D().phases.length) h += `<div class="sec"><span class="lb ink">Phases passées</span></div><div class="card" style="padding:6px 16px">${D().phases.slice().reverse().map(x => `<div class="pastph"><b>${PH[x.type] ? PH[x.type].l : x.type}</b><span>${esc(DF.short.format(x.start))} → ${esc(DF.short.format(x.end))} · ${plural(Math.round((dayStart(x.end) - dayStart(x.start)) / 864e5) + 1, 'jour')}${x.startKg && x.endKg ? ' · ' + sign(x.endKg - x.startKg) + ' kg' : ''}</span></div>`).join('')}</div>`;
  return h;
}
let pf = null;
function pfInit(type) {
  const p = prof() || {}, ph = D().phase;
  pf = { sex: p.sex || '', age: p.sex ? ageNow() : '', cm: p.cm || '', kg: kgNow() || '', act: p.act || 1.55, type: type || (ph ? ph.type : 'maintien'), rate: ph ? ph.rate : 'normale', target: ph && ph.targetKg ? ph.targetKg : '' };
  if (!PH[pf.type].rates[pf.rate]) { const R = Object.keys(PH[pf.type].rates); pf.rate = R.includes('normale') ? 'normale' : R[0]; }
}
function pfPreview() {
  const c = calc({ sex: pf.sex, age: num(pf.age), ageT: Date.now(), cm: num(pf.cm), act: pf.act }, num(pf.kg), pf.type, pf.rate);
  if (!c) return '<p class="dim" style="font-size:13px">Remplis sexe, âge, taille et poids pour voir tes calories.</p>';
  return `<div class="kpis3"><div><b>${fk(c.tdee)}</b><span>kcal de maintien</span></div><div><b>${fk(c.kcal)}</b><span>kcal / jour visées</span></div><div><b>${pf.type === 'maintien' ? '±0' : sign(c.weekly, 2)}</b><span>kg / semaine</span></div></div>
    <p class="tline">Protéines ${c.p} g · Glucides ${c.c} g · Lipides ${c.f} g</p>`;
}
function vProfil() {
  if (!pf) pfInit();
  const first = !prof();
  const P = PH[pf.type];
  return `${first ? `<div class="lrow"><span class="lb">J2gym_</span><span class="lb">Bienvenue</span></div><h1 class="h1" style="margin:14px 0 8px">Ton profil</h1>
      <p class="dim" style="font-size:14px;margin-bottom:6px">Ton poids, ton âge et ta taille servent à calculer tes calories, tes macros et ton suivi de sèche ou de prise de masse. Tout reste sur ton téléphone.</p>`
    : `<div class="topbar"><button class="back" data-act="back">${ic('left')}Retour</button></div><h1 class="h1" style="margin:4px 0 8px">Profil &amp; objectif</h1>`}
  <label class="field-l">Sexe</label>
  <div class="seg segw">${[['h', 'Homme'], ['f', 'Femme']].map(([k, l]) => `<button class="${pf.sex === k ? 'on' : ''}" data-act="pfSet" data-k="sex" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="g3">${[['age', 'Âge', 'ans', 'numeric'], ['cm', 'Taille', 'cm', 'numeric'], ['kg', 'Poids', 'kg', 'decimal']].map(([k, l, u, m]) => `<div><label class="field-l" for="pf-${k}">${l} <small>(${u})</small></label><input class="inp" id="pf-${k}" type="text" inputmode="${m}" value="${esc(pf[k] === '' ? '' : String(pf[k]).replace('.', ','))}" data-in="pf" data-k="${k}" autocomplete="off"></div>`).join('')}</div>
  <label class="field-l">Activité</label>
  <div class="opts">${ACT.map(([v, l, d]) => `<button class="opt two" data-act="pfSet" data-k="act" data-v="${v}"><span style="flex:1">${l}<small>${d}</small></span>${pf.act === v ? ic('check') : ''}</button>`).join('')}</div>
  <label class="field-l">Objectif</label>
  <div class="seg segw">${Object.entries(PH).map(([k, v]) => `<button class="${pf.type === k ? 'on' : ''}" data-act="pfSet" data-k="type" data-v="${k}">${v.l}</button>`).join('')}</div>
  ${pf.type !== 'maintien' ? `<div class="chips wrap">${Object.entries(P.rates).map(([k, r]) => `<button class="chip ${pf.rate === k ? 'on' : ''}" data-act="pfSet" data-k="rate" data-v="${k}">${r[1]} · ${r[2]}</button>`).join('')}</div>
  <label class="field-l" for="pf-target">Poids visé <small>(kg, facultatif)</small></label><input class="inp" id="pf-target" type="text" inputmode="decimal" value="${esc(String(pf.target || '').replace('.', ','))}" data-in="pf" data-k="target" autocomplete="off">` : ''}
  <div class="card" id="pfprev" style="margin-top:16px">${pfPreview()}</div>
  <button class="btn wide" style="margin-top:16px" data-act="pfSave">${first ? 'Commencer' : 'Enregistrer'}</button>
  ${first ? '<button class="ghost wide" style="margin-top:8px" data-act="pfLater">Plus tard</button>' : ''}`;
}

/* ---------- accueil, réglages ---------- */
J.on('homeTop', () => {
  const p = prof(), ph = D().phase, tg = targets();
  if (!p) return profileCard();
  const T = totals(dayFood(dkey(Date.now()))), kg = kgNow();
  return `<div class="hgrid">
    <button class="card hc" data-act="nav" data-to="nut"><span class="lb">Calories</span><b class="big">${fk(Math.round(T.kcal))}</b><small>${tg ? '/ ' + fk(tg.kcal) + ' kcal' : 'kcal'}</small>${tg ? bar(T.kcal, tg.kcal) : ''}</button>
    <button class="card hc" data-act="nav" data-to="body"><span class="lb">${ph ? PH[ph.type].l : 'Poids'}</span><b class="big">${ph ? 'J' + phaseDay(ph) : kg ? fk(kg) : '–'}</b><small>${ph ? (kg ? fk(kg) + ' kg' : '') + (kg && ph.startKg ? ' · ' + sign(kg - ph.startKg) + ' kg' : '') : 'kg'}</small></button>
  </div>`;
});
J.on('settings', () => `<div class="sec"><span class="lb ink">Profil</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="nav" data-to="profil"><div class="t"><b>Profil &amp; objectif</b><span>${prof() ? esc(`${prof().sex === 'f' ? 'Femme' : 'Homme'} · ${ageNow()} ans · ${prof().cm} cm · ${fk(kgNow())} kg`) : 'Poids, âge, taille, activité'}</span></div>${ic('right')}</button></div>`);
J.on('start', () => { if (!prof() && !D().settings.onbDone && !D().active && /^#?\/?(home)?$/.test(location.hash.replace(/^#\//, ''))) history.replaceState(null, '', '#/profil'); });
J.on('input', (k, t) => {
  if (k === 'fsq' && fs) {
    fs.q = t.value; clearTimeout(fsT);
    if (fs.tab === 'off') { fs.off = null; fsT = setTimeout(fsOff, 650); }
    fsRender();
  } else if (k === 'fdq' && fd) { const v = num(t.value); fd.g = v && v > 0 ? v : 0; fdRefresh(); }
  else if (k === 'pf' && pf) { pf[t.dataset.k] = t.value.trim() === '' ? '' : (num(t.value) ?? pf[t.dataset.k]); const el = $('#pfprev'); if (el) el.innerHTML = pfPreview(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !fs || !e.target.dataset || e.target.dataset.in !== 'fsq') return;
  e.preventDefault();
  if (fs.tab === 'off') { clearTimeout(fsT); fs.off = null; fsOff(); } else e.target.blur();
});

/* ---------- actions ---------- */
Object.assign(J.A, {
  nutDay: el => { const d = +el.dataset.d; const k = d === 0 ? dkey(Date.now()) : dkey(fromKey(curDay()) + d * 864e5 + 3 * 3600e3); location.replace('#/nut/' + k); },
  fScan: () => openScan(),
  fSearch: el => openFoodSearch(el.dataset.meal),
  fManual: el => manualSheet(el.dataset.code || '', fs && fs.q && !el.dataset.code ? fs.q : '', fs ? fs.meal : mealNow()),
  fEdit: el => { const e = dayFood(curDay()).find(x => x.id === el.dataset.id); if (!e) return; foodSheet({ unit: un(e), name: e.name, brand: e.brand, src: e.src, code: e.code, per: e.per, portion: e.portion }, { g: e.g, meal: e.meal, k: curDay(), edit: e }); },
  scanCode: async () => { stopCam(); const v = await J.promptText('Code-barres', '', { ph: '13 chiffres sous les barres', mode: 'numeric', ok: 'Chercher' }); if (v) lookup(v); },
  scanPhoto: async () => {
    const f = await pickImage(); if (!f) return;
    const st = $('#scs'); if (st) st.textContent = 'Lecture de la photo…';
    try { const bmp = await createImageBitmap(f); const r = await (await detector()).detect(bmp); if (r && r[0]) found(r[0].rawValue); else if (st) st.textContent = 'Aucun code lu : rapproche-toi, évite les reflets, ou tape le code.'; }
    catch (e) { if (st) st.textContent = 'Photo illisible : réessaie ou tape le code.'; }
  },
  fsTab: el => { fs.tab = el.dataset.t; if (fs.tab === 'off' && fs.q.trim().length >= 2 && fs.offQ !== fs.q.trim()) fsOff(); fsRender(); },
  fsPick: el => { const f = fs.list[+el.dataset.i]; if (!f) return; const meal = fs.meal; J.closeSheet(); foodSheet(f, { meal, g: f.lastG }); },
  fdG: el => { fd.g = +el.dataset.v; const i = $('#fdq'); if (i) i.value = fk(fd.g); fdRefresh(); },
  fdMeal: el => { fd.meal = el.dataset.m; document.querySelectorAll('[data-act="fdMeal"]').forEach(b => b.classList.toggle('on', b === el)); },
  fdAdd: () => {
    if (!(fd.g > 0)) { J.toast('Indique la quantité en grammes'); return; }
    if (fd.edit) { const e = fd.edit; Object.assign(e, { g: fd.g, meal: fd.meal }, scaled(e.per, fd.g)); remember(fd.food, fd.g); J.save(true); J.toast('Modifié'); }
    else { addFood(fd.k, fd.food, fd.g, fd.meal); J.toast(`${fd.food.name.split(',')[0]} · ${fk(scaled(fd.food.per, fd.g).kcal)} kcal ajoutées`); }
    const k = fd.k; fd = null; J.closeSheet();
    if (J.route[0] === 'nut' && curDay() === k) J.render(); else J.go('nut/' + k);
  },
  fdDel: () => { const k = fd.k, L = D().food[k] || []; D().food[k] = L.filter(x => x !== fd.edit); if (!D().food[k].length) delete D().food[k]; fd = null; J.save(true); J.closeSheet(); J.render(); },
  mfOk: () => {
    const v = id => num($('#mf-' + id).value), name = $('#mf-n').value.trim(), kcal = v('kcal'), g = v('g');
    if (!name || kcal == null) { J.toast('Nom et calories obligatoires'); return; }
    if (!(g > 0)) { J.toast('Indique la quantité mangée'); return; }
    const por = v('por'), code = $('#mf-code').value;
    const food = { name, brand: '', src: 'manuel', code, per: { kcal: Math.round(kcal), p: r1(v('p')), c: r1(v('c')), f: r1(v('f')) }, portion: por > 0 ? { g: por, label: fk(por) + ' g' } : null };
    const meal = $('#mf-meal').value || mealNow(), k = curDay(); addFood(k, food, g, meal);
    J.closeSheet(); J.toast('Ajouté au journal'); if (J.route[0] === 'nut') J.render(); else J.go('nut/' + k);
  },
  wAdd: async () => { const v = await J.promptText('Pesée du jour (kg)', kgNow() ? String(kgNow()).replace('.', ',') : '', { mode: 'decimal', ph: 'ex. 78,4', ok: 'Enregistrer' }); const kg = num(v); if (v == null) return; if (!(kg > 25 && kg < 350)) { J.toast('Poids invalide'); return; } addWeight(r1(kg)); J.toast('Pesée enregistrée'); J.render(); },
  wDel: async el => { if (!await J.ask('Supprimer cette pesée ?', '', 'Supprimer', true)) return; const t = +el.dataset.t; D().weights = D().weights.filter(w => w.t !== t); J.save(true); J.render(); },
  phNew: el => { pfInit(el.dataset.t); J.go('profil'); },
  phEnd: async () => { if (!await J.ask('Terminer la phase ?', 'Elle passe dans l’historique. Tes calories reviennent au maintien.', 'Terminer')) return; const ph = D().phase; D().phases.push({ ...ph, end: Date.now(), endKg: kgNow() }); D().phase = null; J.save(true); J.render(); },
  pfSet: el => {
    const k = el.dataset.k, v = el.dataset.v; pf[k] = k === 'act' ? +v : v;
    if (k === 'type') { const R = Object.keys(PH[v].rates); pf.rate = R.includes('normale') ? 'normale' : R[0]; if (v === 'maintien') pf.target = ''; }
    const y = scrollY; J.render(); scrollTo(0, y);
  },
  pfSave: () => {
    const age = num(pf.age), cm = num(pf.cm), kg = num(pf.kg), tg = num(pf.target);
    if (!pf.sex) return J.toast('Choisis ton sexe (pour le calcul)');
    if (!(age >= 12 && age <= 100)) return J.toast('Âge entre 12 et 100 ans');
    if (!(cm >= 120 && cm <= 230)) return J.toast('Taille en cm (120 à 230)');
    if (!(kg >= 30 && kg <= 300)) return J.toast('Poids en kg (30 à 300)');
    const db = D(), first = !db.profile;
    db.profile = { sex: pf.sex, age: Math.round(age), ageT: Date.now(), cm: Math.round(cm), act: pf.act, kg: r1(kg) };
    if (kgNow() == null || Math.abs((db.weights.length ? db.weights[db.weights.length - 1].kg : 0) - kg) > .05) addWeight(r1(kg));
    const ph = db.phase;
    if (!ph || ph.type !== pf.type) {
      if (ph) db.phases.push({ ...ph, end: Date.now(), endKg: r1(kg) });
      db.phase = { id: uid(), type: pf.type, rate: pf.rate, start: Date.now(), startKg: r1(kg), targetKg: tg || null };
    } else { ph.rate = pf.rate; ph.targetKg = tg || null; }
    db.settings.onbDone = true; pf = null; J.save(true);
    J.toast(first ? 'Profil créé · tes calories sont calculées' : 'Profil enregistré');
    J.go(first ? 'home' : 'body');
  },
  pfLater: () => { D().settings.onbDone = true; pf = null; J.save(true); J.go('home'); }
});
J.VIEWS.nut = vNut;
J.VIEWS.body = vBody;
J.VIEWS.profil = () => vProfil();
window.addEventListener('hashchange', () => { const r = location.hash.replace(/^#\//, '').split('/')[0]; if (r !== 'profil') pf = null; if (r !== 'nut') navDay = null; });
let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (J.route[0] === 'body') J.render(); }, 150); });

J.nutr = { targets, calc, kgNow, ageNow, prof, phaseDay, trend, totals, dayFood, dkey, mealNow, MEALS, PH, ACT, weekAvg, addFood, foodSheet, openFoodSearch, curDay, scaled, pickImage, todayTotals: () => totals(dayFood(dkey(Date.now()))) };
})();
