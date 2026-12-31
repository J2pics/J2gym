/* J2shape — photos de progression (v31, demande : « pouvoir y stocker ses photos avec une date précise pour voir l'évolution »).
   Rangées par date (lue dans la photo si possible, modifiable), avec le poids de ce jour-là, et comparaison avant / après.
   Stockage : IndexedDB du téléphone (base « j2shape-photos » : m = infos + vignette, i = image), jamais envoyé nulle part.
   La sauvegarde de l'app (.json) ne contient pas les photos : « Sauvegarder mes photos » fait un fichier à part. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, DF, uid, plural } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;
const DAY = 864e5;
const POSES = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos'], ['autre', 'Autre']];
const PN = Object.fromEntries(POSES);

/* ---------- IndexedDB ---------- */
let dbp = null;
function idb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('IndexedDB indisponible')); return; }
    const r = indexedDB.open('j2shape-photos', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('m')) d.createObjectStore('m', { keyPath: 'id' }); if (!d.objectStoreNames.contains('i')) d.createObjectStore('i'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
async function run(stores, mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => { const t = d.transaction(stores, mode); let out; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort')); out = fn(t); });
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

/* ---------- cache en mémoire : infos + URL des vignettes ---------- */
let M = [], ready = false, URLS = new Map();
const thumb = m => { if (!URLS.has(m.id) && m.th) URLS.set(m.id, URL.createObjectURL(m.th)); return URLS.get(m.id) || ''; };
async function load() {
  try { const d = await idb(); M = await reqP(d.transaction('m').objectStore('m').getAll()); }
  catch (e) { M = []; }
  M.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (a.o || 0) - (b.o || 0));
  ready = true;
}
const dates = () => [...new Set(M.map(m => m.d))];   /* du plus récent au plus ancien */
const lastT = () => M.length ? N().fromKey(M[0].d) : null;
/* poids le plus proche de la date (±3 jours) */
function kgAt(k) {
  const t = N().fromKey(k) + 12 * 3600e3; let best = null;
  for (const w of D().weights) { const dd = Math.abs(w.t - t); if (dd <= 3.5 * DAY && (!best || dd < best.dd)) best = { kg: w.kg, dd }; }
  return best ? best.kg : null;
}

/* ---------- images ----------
   v40 : la photo n'est décodée qu'une fois (avant : deux fois en même temps, 1440 px + vignette, soit le double de
   mémoire juste au retour de l'appareil photo), via <img> qui redresse la photo selon son orientation (EXIF) dans les
   navigateurs récents ; createImageBitmap seulement si <img> ne sait pas la lire. */
function viaImg(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image(), bye = () => { URL.revokeObjectURL(u); im.removeAttribute('src'); };
    im.onload = () => { if (im.naturalWidth && im.naturalHeight) res({ src: im, w: im.naturalWidth, h: im.naturalHeight, bye }); else { bye(); rej(new Error('vide')); } };
    im.onerror = () => { bye(); rej(new Error('illisible')); };
    im.src = u;
  });
}
async function decode(file) {
  try { return await viaImg(file); } catch (e) { /* essai suivant */ }
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(file); }
  return { src: bmp, w: bmp.width, h: bmp.height, bye: () => { if (bmp.close) bmp.close(); } };
}
function scaled(src, sw, sh, max) {
  const s = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const jpeg = (c, q) => new Promise((res, rej) => c.toBlob(b => b ? res({ blob: b, w: c.width, h: c.height }) : rej(new Error('image illisible')), 'image/jpeg', q));
/* → { img: 1440 px, th: vignette 360 px } (JPEG) */
async function prep(file) {
  const d = await decode(file); let big = null, sm = null;
  try {
    big = scaled(d.src, d.w, d.h, 1440); d.bye();
    sm = scaled(big, big.width, big.height, 360);
    return { img: await jpeg(big, 0.82), th: await jpeg(sm, 0.72) };
  } finally { d.bye(); for (const c of [big, sm]) if (c) c.width = c.height = 0; /* iPhone : mémoire des canvas rendue tout de suite */ }
}
/* date de prise de vue (EXIF DateTimeOriginal) d'un JPEG, sinon null */
async function exifDate(file) {
  try {
    const b = new DataView(await file.slice(0, 196608).arrayBuffer());
    if (b.byteLength < 12 || b.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o + 10 < b.byteLength) {
      const mk = b.getUint16(o), len = b.getUint16(o + 2);
      if (mk === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949, u16 = x => b.getUint16(x, le), u32 = x => b.getUint32(x, le);
        const ifd = off => { const out = {}; if (t + off + 2 > b.byteLength) return out; const n = u16(t + off); for (let i = 0; i < n && t + off + 14 + i * 12 <= b.byteLength; i++) { const e = t + off + 2 + i * 12; out[u16(e)] = { ty: u16(e + 2), n: u32(e + 4), v: u32(e + 8) }; } return out; };
        const str = en => { if (!en || en.ty !== 2 || en.n < 11) return null; let s = ''; for (let i = 0; i < Math.min(en.n, 24) - 1 && t + en.v + i < b.byteLength; i++) s += String.fromCharCode(b.getUint8(t + en.v + i)); return s; };
        const I0 = ifd(u32(t + 4)); let d = null;
        if (I0[0x8769]) { const E = ifd(I0[0x8769].v); d = str(E[0x9003]) || str(E[0x9004]); }
        d = d || str(I0[0x0132]);
        const m = d && d.match(/^(\d{4}):(\d\d):(\d\d)/);
        return m && +m[1] > 1990 ? `${m[1]}-${m[2]}-${m[3]}` : null;
      }
      if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
      o += 2 + len;
    }
  } catch (e) { /* pas d'EXIF */ }
  return null;
}
const MAXN = 8;
const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name);
/* photothèque OU appareil photo (menu du téléphone) ; J.pickFiles garde l'input dans la page (bug iPhone v40) */
async function choose(left) {
  const L = await J.pickFiles({ accept: 'image/*', multiple: true }), files = L.filter(isImg).slice(0, left);
  if (L.length && !files.length) J.toast('Ce fichier n’est pas une photo');
  return files;
}
/* une par une (mémoire) ; pose proposée selon la place : face, profil, puis dos */
async function prepAll(files, from) {
  const out = [];
  for (const f of files) {
    try { const [p, d] = await Promise.all([prep(f), exifDate(f)]); out.push({ ...p, d, pose: POSES[Math.min(from + out.length, 2)][0], url: URL.createObjectURL(p.th.blob) }); }
    catch (e) { /* photo illisible : ignorée */ }
  }
  return out;
}

/* ---------- ajout ---------- */
let add = null;
async function addFlow() {
  const files = await choose(MAXN);
  if (!files.length) return;
  J.openSheet(`<div class="sh"><b class="h2">Nouvelles photos</b></div><p class="tx" id="phprep">Préparation de ${plural(files.length, 'photo')}…</p>`);
  const items = await prepAll(files, 0);
  if (!items.length) { J.closeSheet(); J.toast('Photo illisible : essaie en JPEG ou PNG'); return; }
  const today = N().dkey(Date.now()), d0 = items.map(x => x.d).filter(Boolean).sort().pop();
  add = { items, d: d0 && d0 <= today ? d0 : today, fromExif: !!d0 };
  addRender();
}
/* v40 : l'appareil photo ne donne qu'une photo à la fois → « Ajouter une photo » complète la même série (même date),
   × enlève une photo ratée avant d'enregistrer */
const phnHtml = () => add.items.map((x, i) => `<div class="phi"><img src="${x.url}" alt="Photo ${i + 1}"><div class="phpo">${POSES.map(([k, l]) => `<button class="${x.pose === k ? 'on' : ''}" data-act="phPose" data-i="${i}" data-v="${k}">${l}</button>`).join('')}</div><button class="icb phrm" data-act="phRm" data-i="${i}" aria-label="Enlever la photo ${i + 1}">${ic('x')}</button></div>`).join('');
const moreHtml = () => add.items.length >= MAXN ? '' : `<button class="ghost wide" data-act="phMore">${ic('camera')}Ajouter une photo</button>${add.items.length < 3 ? '<p class="mtip">Face, profil et dos : ajoute-les une par une, elles auront la même date.</p>' : ''}`;
function phnUpdate() { const a = $('#phn'), b = $('#phmore'); if (a) a.innerHTML = phnHtml(); if (b) b.innerHTML = moreHtml(); }
async function addMore() {
  if (!add || add.busy || add.saving || add.items.length >= MAXN) return;
  const a = add, files = await choose(MAXN - a.items.length);
  if (!files.length || add !== a) return;
  a.busy = true; const st = $('#phmore'); if (st) st.innerHTML = `<p class="tx">Préparation de ${plural(files.length, 'photo')}…</p>`;
  const got = await prepAll(files, a.items.length);
  a.busy = false;
  if (add !== a) { got.forEach(x => URL.revokeObjectURL(x.url)); return; }
  a.items.push(...got);
  if (!got.length) J.toast('Photo illisible : essaie en JPEG ou PNG');
  phnUpdate();
}
function addRender() {
  const kg = kgAt(add.d), today = N().dkey(Date.now());
  J.openSheet(`<div class="sh"><b class="h2">Nouvelles photos</b><button class="icb f" data-act="phCancel" aria-label="Annuler">${ic('x')}</button></div>
    <label class="field-l" for="phd">Date des photos</label>
    <input class="inp" id="phd" type="date" max="${today}" value="${add.d}" data-in="phd">
    <p class="tx" id="phdk" style="margin:8px 2px 4px">${add.fromExif ? 'Date lue dans la photo. ' : ''}${kg ? `Poids ce jour-là : <b>${fk(kg)} kg</b>` : 'Pas de pesée à cette date.'}</p>
    <div class="phn" id="phn">${phnHtml()}</div>
    <div class="phmore" id="phmore">${moreHtml()}</div>
    <p class="src" style="margin:12px 2px 0">Les photos restent sur ce téléphone, elles ne sont envoyées nulle part.</p>
    <button class="btn wide" style="margin-top:14px" data-act="phSave">Enregistrer</button>`, 'ph-sh');
  J.sheetCleanup = () => { if (add && !add.saving) { add.items.forEach(x => URL.revokeObjectURL(x.url)); add = null; } };
}
async function addSave() {
  if (!add || add.saving || add.busy) return;
  const di = $('#phd'), d = di && /^\d{4}-\d\d-\d\d$/.test(di.value) ? di.value : add.d;
  add.saving = true;
  const recs = add.items.map((x, i) => ({ id: uid(), d, pose: x.pose, o: i, w: x.img.w, h: x.img.h, sz: x.img.blob.size + x.th.blob.size, th: x.th.blob, t: Date.now(), _img: x.img.blob }));
  try {
    await run(['m', 'i'], 'readwrite', t => { for (const r of recs) { const { _img, ...m } = r; t.objectStore('m').put(m); t.objectStore('i').put(_img, r.id); } });
  } catch (e) { add.saving = false; J.toast('Impossible d’enregistrer : stockage plein ?'); return; }
  add.items.forEach(x => URL.revokeObjectURL(x.url)); add = null;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* rien */ }
  await load(); J.closeSheet(); J.toast(`${plural(recs.length, 'photo')} enregistrée${recs.length > 1 ? 's' : ''}`);
  if (J.route[0] !== 'photos') J.go('photos'); else J.render();
}

/* ---------- vue d'une photo ---------- */
async function view(id) {
  const m = M.find(x => x.id === id); if (!m) return;
  let url = thumb(m), own = null;
  try { const b = await reqP((await idb()).transaction('i').objectStore('i').get(id)); if (b) { url = own = URL.createObjectURL(b); } } catch (e) { /* vignette */ }
  const kg = kgAt(m.d);
  J.openSheet(`<div class="sh"><b class="h2">${esc(DF.long.format(N().fromKey(m.d)))}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="phv"><img src="${url}" alt="Photo ${esc(PN[m.pose] || '')} du ${esc(DF.short.format(N().fromKey(m.d)))}"></div>
    <p class="tline">${esc(PN[m.pose] || 'Photo')}${kg ? ` · ${fk(kg)} kg` : ''}</p>
    <div class="btns2"><button class="ghost red" data-act="phDel" data-id="${id}">${ic('trash')}Supprimer</button><button class="ghost" data-act="phEdit" data-id="${id}">${ic('edit')}Date, pose</button></div>`, 'ph-sh');
  if (own) J.sheetCleanup = () => URL.revokeObjectURL(own);
}
let ed = null;
function editSheet(id) {
  const m = M.find(x => x.id === id); if (!m) return;
  ed = { id, d: m.d, pose: m.pose };
  J.openSheet(`<div class="sh"><b class="h2">Date et pose</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <label class="field-l" for="phed">Date</label><input class="inp" id="phed" type="date" max="${N().dkey(Date.now())}" value="${m.d}">
    <label class="field-l">Pose</label><div class="seg segw" style="margin-top:0">${POSES.map(([k, l]) => `<button class="${m.pose === k ? 'on' : ''}" data-act="phEPose" data-v="${k}">${l}</button>`).join('')}</div>
    <button class="btn wide" style="margin-top:16px" data-act="phESave">Enregistrer</button>`, 'top');
}

/* ---------- comparaison ---------- */
let cmp = null;
function cmpInit() {
  const ds = dates(); if (ds.length < 2) return false;
  const shared = POSES.map(([k]) => k).find(k => M.some(m => m.d === ds[ds.length - 1] && m.pose === k) && M.some(m => m.d === ds[0] && m.pose === k)) || 'face';
  cmp = { a: ds[ds.length - 1], b: ds[0], pose: shared, mode: 'cote', pos: 50 };
  return true;
}
const pick = (d, pose) => M.find(m => m.d === d && m.pose === pose) || M.find(m => m.d === d);
const fullUrls = new Map();
async function full(id) {
  if (fullUrls.has(id)) return fullUrls.get(id);
  try { const b = await reqP((await idb()).transaction('i').objectStore('i').get(id)); if (b) { const u = URL.createObjectURL(b); fullUrls.set(id, u); return u; } } catch (e) { /* vignette */ }
  return '';
}
function vCmp() {
  if (!cmp && !cmpInit()) return J.head('Comparer', '', { back: true }) + '<div class="card empty"><b>Il faut 2 dates</b>Ajoute des photos à deux dates différentes pour les comparer.</div>';
  const ds = dates(), A = pick(cmp.a, cmp.pose), B = pick(cmp.b, cmp.pose), ka = kgAt(cmp.a), kb = kgAt(cmp.b);
  const days = Math.round((N().fromKey(cmp.b) - N().fromKey(cmp.a)) / DAY);
  const opt = sel => ds.map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(DF.short.format(N().fromKey(d)))} ${N().fromKey(d) < Date.now() - 300 * DAY ? new Date(N().fromKey(d)).getFullYear() : ''}</option>`).join('');
  J.after(async () => { for (const [m, k] of [[A, 'a'], [B, 'b']]) { if (!m) continue; const u = await full(m.id), el = document.getElementById('cmp-' + k); if (u && el) el.src = u; } });
  return `${J.head('Comparer', '', { back: true, sub: days > 0 ? `${plural(days, 'jour')} d’écart${ka && kb ? ` · ${N().sign(kb - ka)} kg` : ''}` : '' })}
  <div class="g2 cmps"><label><span class="field-l">Avant</span><select class="inp" data-in="cmpa">${opt(cmp.a)}</select></label><label><span class="field-l">Après</span><select class="inp" data-in="cmpb">${opt(cmp.b)}</select></label></div>
  <div class="chips wrap" style="margin-top:10px">${POSES.filter(([k]) => M.some(m => m.pose === k)).map(([k, l]) => `<button class="chip ${cmp.pose === k ? 'on' : ''}" data-act="cmpPose" data-v="${k}">${l}</button>`).join('')}<button class="chip ${cmp.mode === 'glisse' ? 'on' : ''}" data-act="cmpMode">Superposer</button></div>
  ${cmp.mode === 'glisse' && A && B ? `<div class="cmpo noswipe"><img id="cmp-a" src="${thumb(A)}" alt="Avant"><div class="cmpt" style="clip-path:inset(0 0 0 ${cmp.pos}%)"><img id="cmp-b" src="${thumb(B)}" alt="Après"></div><i class="cmpl" style="left:${cmp.pos}%"></i>
      <input type="range" min="0" max="100" value="${cmp.pos}" aria-label="Glisser entre avant et après" data-in="cmpr"></div>
      <div class="cmpk"><span>${esc(DF.short.format(N().fromKey(cmp.a)))}${ka ? ' · ' + fk(ka) + ' kg' : ''}</span><span>${esc(DF.short.format(N().fromKey(cmp.b)))}${kb ? ' · ' + fk(kb) + ' kg' : ''}</span></div>`
    : `<div class="cmpv">${[[A, cmp.a, ka, 'a'], [B, cmp.b, kb, 'b']].map(([m, d, kg, k]) => `<figure>${m ? `<img id="cmp-${k}" src="${thumb(m)}" alt="${k === 'a' ? 'Avant' : 'Après'}">` : '<div class="phx">Pas de photo</div>'}<figcaption><b>${esc(DF.short.format(N().fromKey(d)))}</b>${kg ? `<span>${fk(kg)} kg</span>` : ''}${m && m.pose !== cmp.pose ? `<span>${esc(PN[m.pose])}</span>` : ''}</figcaption></figure>`).join('')}</div>`}
  <p class="src">Pour bien comparer : même lumière, même heure (le matin), même tenue, même distance.</p>`;
}

/* ---------- page Photos ---------- */
function vPhotos(sub) {
  if (sub === 'cmp') return vCmp();
  if (!ready) { load().then(() => { if (J.route[0] === 'photos') J.render(); }); return J.head('Photos', '', { back: true }) + '<p class="dim" style="margin:20px 4px">Chargement…</p>'; }
  const ds = dates(), blur = !!D().settings.phBlur, ph = D().phase, startKg = ph && ph.startKg;
  let h = J.head('Photos', `${M.length ? `<button class="icb f" data-act="phBlur" aria-label="${blur ? 'Afficher' : 'Flouter'} les aperçus" aria-pressed="${blur}">${ic(blur ? 'x' : 'photo')}</button>` : ''}`, { back: true, sub: 'Ton évolution date par date · uniquement sur ce téléphone' });
  h += `<div class="btns2" style="margin-top:4px"><button class="btn plain" data-act="phAdd">${ic('camera')}Ajouter</button><button class="ghost" data-act="nav" data-to="photos/cmp" ${ds.length < 2 ? 'disabled' : ''}>Comparer</button></div>`;
  if (!M.length) return h + `<div class="card empty" style="margin-top:14px"><b>Tes photos de départ</b>Face, profil, dos : le matin, même lumière et même tenue. Refais-les toutes les 2 à 4 semaines : elles montrent ce que la balance ne voit pas.</div>`;
  for (const d of ds) {
    const L = M.filter(m => m.d === d), kg = kgAt(d);
    h += `<div class="sec phsec"><span class="lb ink">${esc(DF.short.format(N().fromKey(d)))}${N().fromKey(d) < Date.now() - 300 * DAY ? ' ' + new Date(N().fromKey(d)).getFullYear() : ''}</span><span class="dim" style="font-size:12.5px">${kg ? fk(kg) + ' kg' : ''}${kg && startKg ? ' · ' + N().sign(kg - startKg) + ' kg' : ''}</span></div>
      <div class="phg${blur ? ' bl' : ''}">${L.map(m => `<button data-act="phView" data-id="${m.id}" aria-label="Photo ${esc(PN[m.pose] || '')}"><img src="${thumb(m)}" alt="" loading="lazy"><span>${esc(PN[m.pose] || '')}</span></button>`).join('')}</div>`;
  }
  const sz = M.reduce((a, m) => a + (m.sz || 0), 0);
  h += `<div class="sec"><span class="lb ink">Sauvegarde</span><span class="dim" style="font-size:12.5px">${plural(M.length, 'photo')} · ${fk(Math.round(sz / 1e5) / 10)} Mo</span></div>
    <div class="card" style="padding:0"><button class="srow2" data-act="phExport"><div class="t"><b>Sauvegarder mes photos</b><span>Fichier à garder (la sauvegarde de l’app ne les contient pas)</span></div>${ic('right')}</button>
    <button class="srow2" data-act="phImport"><div class="t"><b>Restaurer des photos</b><span>Depuis un fichier de photos J2shape</span></div>${ic('right')}</button></div>`;
  return h;
}
/* Corps : dernières photos */
J.on('bodyMid', () => {
  if (!ready) { load().then(() => { if (J.route[0] === 'body') J.render(); }); return ''; }
  const ds = dates(), last = ds[0], blur = !!D().settings.phBlur;
  const head = `<div class="sec"><span class="lb ink">Photos</span><button class="lk" data-act="nav" data-to="photos">${M.length ? 'Tout voir' : '+ Ajouter'}</button></div>`;
  if (!M.length) return head + `<button class="card empty msr0" data-act="phAdd"><b>Photos de progression</b>Prends tes photos de départ (face, profil, dos) : avec la date, tu verras ton évolution.</button>`;
  const L = M.filter(m => m.d === last).slice(0, 3);
  return head + `<button class="card phb" data-act="nav" data-to="photos"><div class="phg sm${blur ? ' bl' : ''}">${L.map(m => `<span><img src="${thumb(m)}" alt=""></span>`).join('')}</div><span class="phbt">${esc(DF.short.format(N().fromKey(last)))} · ${plural(ds.length, 'date')}${ds.length >= 2 ? ' · comparer ›' : ''}</span></button>`;
});

/* ---------- sauvegarde / restauration ---------- */
const toData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
const fromData = async u => (await fetch(u)).blob();
async function exportAll() {
  if (!M.length) return;
  J.toast('Préparation du fichier…');
  const d = await idb(), out = [];
  for (const m of M) { const img = await reqP(d.transaction('i').objectStore('i').get(m.id)); out.push({ id: m.id, d: m.d, pose: m.pose, o: m.o || 0, w: m.w, h: m.h, img: img ? await toData(img) : null, th: m.th ? await toData(m.th) : null }); }
  const name = `j2shape-photos-${N().dkey(Date.now())}.json`, file = new File([JSON.stringify({ app: 'j2shape-photos', v: 1, photos: out })], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Photos J2shape' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); J.toast('Photos sauvegardées');
}
async function importAll() {
  const [f] = await J.pickFiles({ accept: '.json,application/json' }); if (!f) return;
  let j; try { j = JSON.parse(await f.text()); if (j.app !== 'j2shape-photos' || !Array.isArray(j.photos)) throw new Error('format'); } catch (e) { J.toast('Ce n’est pas un fichier de photos J2shape'); return; }
  const have = new Set(M.map(m => m.id)); let n = 0;
  for (const p of j.photos) {
    if (!p || have.has(p.id) || !p.img || !/^\d{4}-\d\d-\d\d$/.test(p.d)) continue;
    try { const img = await fromData(p.img), th = p.th ? await fromData(p.th) : img;
      await run(['m', 'i'], 'readwrite', t => { t.objectStore('m').put({ id: p.id, d: p.d, pose: PN[p.pose] ? p.pose : 'autre', o: p.o || 0, w: p.w, h: p.h, sz: img.size + th.size, th, t: Date.now() }); t.objectStore('i').put(img, p.id); }); n++; }
    catch (e) { /* photo abîmée */ }
  }
  await load(); J.render(); J.toast(n ? `${plural(n, 'photo')} restaurée${n > 1 ? 's' : ''}` : 'Aucune nouvelle photo');
}
async function delPhoto(id) {
  await run(['m', 'i'], 'readwrite', t => { t.objectStore('m').delete(id); t.objectStore('i').delete(id); });
  if (URLS.has(id)) { URL.revokeObjectURL(URLS.get(id)); URLS.delete(id); }
  if (fullUrls.has(id)) { URL.revokeObjectURL(fullUrls.get(id)); fullUrls.delete(id); }
  await load();
}

/* ---------- actions ---------- */
J.on('input', (k, t) => {
  if (k === 'phd' && add && /^\d{4}-\d\d-\d\d$/.test(t.value)) { add.d = t.value; add.fromExif = false; const kg = kgAt(add.d), el = $('#phdk'); if (el) el.innerHTML = kg ? `Poids ce jour-là : <b>${fk(kg)} kg</b>` : 'Pas de pesée à cette date.'; }
  else if ((k === 'cmpa' || k === 'cmpb') && cmp) { cmp[k === 'cmpa' ? 'a' : 'b'] = t.value; J.render(); }
  else if (k === 'cmpr' && cmp) { cmp.pos = +t.value; const w = t.closest('.cmpo'); if (w) { w.querySelector('.cmpt').style.clipPath = `inset(0 0 0 ${cmp.pos}%)`; w.querySelector('.cmpl').style.left = cmp.pos + '%'; } }
});
Object.assign(J.A, {
  phAdd: () => addFlow(),
  phPose: el => { const x = add && add.items[+el.dataset.i]; if (!x) return; x.pose = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  phSave: () => addSave(),
  phMore: () => addMore(),
  phRm: el => { if (!add || add.busy) return; const [x] = add.items.splice(+el.dataset.i, 1); if (x) URL.revokeObjectURL(x.url); if (!add.items.length) { J.closeSheet(); return; } phnUpdate(); },
  phCancel: () => J.closeSheet(),
  phView: el => view(el.dataset.id),
  phDel: async el => { const id = el.dataset.id; if (!await J.ask('Supprimer cette photo ?', 'Elle sera effacée de ce téléphone.', 'Supprimer', true)) return; await delPhoto(id); J.render(); J.toast('Photo supprimée'); },
  phEdit: el => editSheet(el.dataset.id),
  phEPose: el => { if (!ed) return; ed.pose = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  phESave: async () => {
    if (!ed) return; const i = $('#phed'), d = i && /^\d{4}-\d\d-\d\d$/.test(i.value) ? i.value : ed.d, m = M.find(x => x.id === ed.id); if (!m) return;
    const rec = { ...m, d, pose: ed.pose }; await run(['m'], 'readwrite', t => { t.objectStore('m').put(rec); }); ed = null;
    await load(); J.closeSheet(); J.render(); J.toast('Photo modifiée');
  },
  phBlur: () => { D().settings.phBlur = !D().settings.phBlur; J.save(); J.render(); },
  phExport: () => exportAll(),
  phImport: () => importAll(),
  cmpPose: el => { cmp.pose = el.dataset.v; J.render(); },
  cmpMode: () => { cmp.mode = cmp.mode === 'glisse' ? 'cote' : 'glisse'; J.render(); }
});
/* « Tout effacer » (Réglages) efface aussi les photos */
const wipe0 = J.A.wipe;
if (wipe0) J.A.wipe = async el => { const before = J.db; await wipe0(el); if (J.db !== before) { try { await run(['m', 'i'], 'readwrite', t => { t.objectStore('m').clear(); t.objectStore('i').clear(); }); } catch (e) { /* rien */ } URLS.forEach(u => URL.revokeObjectURL(u)); URLS.clear(); M = []; } };
window.addEventListener('hashchange', () => { if (!/^#\/photos\/cmp/.test(location.hash)) { cmp = null; fullUrls.forEach(u => URL.revokeObjectURL(u)); fullUrls.clear(); } });
J.on('start', () => { load().then(() => { if (['photos', 'body', 'bilan', 'home'].includes(J.route[0])) J.render(); }); });
J.VIEWS.photos = vPhotos;
J.photos = { get ready() { return ready; }, lastT, get count() { return M.length; }, dates, load };
})();
