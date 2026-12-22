/* J2shape — partager son planning, une routine, une séance ou un programme, et importer ceux des autres.
   Partage = copie figée envoyée au serveur du classement (s_<CODE>, 8 Ko max, supprimée après 180 jours),
   ouverte par le lien #/partage/<CODE> ou en tapant le code. db.shares garde mes liens (+ jeton pour les supprimer).
   Contenu : planning {v, w:[7 listes {k:'r',i}|{k:'f'}|{k:'a',a}], r:[routines], x:[exos perso], tm}
             routine {v, n, it:[{ex, s, rp, re?}], x}   séance {v, n, t0, du, it:[{ex, st:[[w, r, d, type]]}], x}
             programme {v, n, e, lv, de, pg, tp:[conseils], wk, wd, du, mt, r:[routines], x}
   Exercices de base par id ; exercices perso décrits dans x (nom, muscle, matériel, type) et recréés chez l'autre.
   Programmes partagés dans une ligue (serveur lpost / lunpost) : listés sur la page de la ligue (accroche lgPosts). */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural, DF } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.ranks.net;
const KIND = { plan: 'Planning', rt: 'Routine', sess: 'Séance', prog: 'Programme' };
const FEM = { plan: '', rt: 'e', sess: 'e', prog: '' };
const WS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MAXJ = 7800;
const ageNow = () => (J.nutr && J.nutr.ageNow ? J.nutr.ageNow() : null);
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const str = (v, m) => Array.from(String(v == null ? '' : v)).slice(0, m).join('').trim();
const arr = (v, m) => (Array.isArray(v) ? v.slice(0, m) : []);
const urlOf = sh => N().SITE + '#/partage/' + sh;

/* ---------- encodage ---------- */
function exRef(id, X) {
  const e = J.exById(id);
  if (e && e.custom && !X[id]) X[id] = { n: e.name, m: e.muscle, q: e.equip, ty: e.type };
  return id;
}
const xList = X => Object.entries(X).map(([id, d]) => ({ id, ...d }));
const encRt = (r, X) => ({ n: r.name, it: r.items.slice(0, 40).map(x => ({ ex: exRef(x.ex, X), s: x.sets, rp: str(x.reps, 20), ...(x.rest > 0 ? { re: x.rest } : {}) })) });
function encProg(p) {
  const X = {}, R = p.rids.map(id => D().routines.find(r => r.id === id)).filter(Boolean).slice(0, 7);
  return { v: 1, n: str(p.name, 40), e: str(p.e, 4), lv: p.lvl, de: str(p.desc, 400), pg: str(p.prog, 500), tp: (p.tips || []).slice(0, 5).map(t => str(t, 200)),
    wk: p.weeks, wd: (p.wd || []).slice(0, 7), du: p.dur || 0, mt: str(p.mat, 60), r: R.map(r => encRt(r, X)), x: xList(X) };
}
const progSig = d => 'prog:' + hash(JSON.stringify(d));
function encPlan() {
  const P = D().plan, X = {}, R = [], idx = {};
  const w = P.week.map(L => L.filter(it => J.plan.lab(it)).slice(0, 6).map(it => {
    if (it.k === 'r') { if (!(it.id in idx)) { idx[it.id] = R.length; R.push(encRt(D().routines.find(r => r.id === it.id), X)); } return { k: 'r', i: idx[it.id] }; }
    return it.k === 'a' ? { k: 'a', a: it.a } : { k: 'f' };
  }));
  return { v: 1, w, r: R, x: xList(X), tm: P.time };
}
/* réglages d'un bloc de cardio (vitesse, inclinaison, niveau…) : seulement des nombres connus */
const carF = x => { const o = {}; if (x && typeof x === 'object') for (const k of J.CAR.K) { const v = +x[k]; if (x[k] != null && isFinite(v) && v >= 0 && v < 1e6) o[k] = v; } return Object.keys(o).length ? o : null; };
function encSess(s) {
  const X = {};
  const it = s.items.slice(0, 30).map(i => ({ ex: exRef(i.ex, X), st: i.sets.filter(x => x.done !== false).slice(0, 25).map(x => { const q = [x.w ?? null, x.r ?? null, x.d ?? null, x.t || 'n'], c = carF(x); if (c) q.push(c); return q; }) }));   /* 5e case : réglages du cardio */
  return { v: 1, n: s.name, t0: s.start, du: Math.max(1, Math.round((s.end - s.start) / 60000)), it, x: xList(X) };
}
const planTitle = () => { const n = D().plan.week.reduce((a, L) => a + L.filter(it => J.plan.lab(it)).length, 0); return `Semaine type · ${plural(n, 'séance')}`; };

/* ---------- créer un lien ---------- */
let cur = null;
function shareStart(k, d, ti, extra) {
  const a = ageNow();
  if (a != null && a < 15) { J.toast('Le partage en ligne est réservé aux 15 ans et plus'); return; }
  const js = JSON.stringify(d);
  if (js.length > MAXJ) { J.toast('Trop gros pour être partagé : retire quelques exercices'); return; }
  const sig = k + ':' + hash(js);
  const old = D().shares.find(s => s.sig === sig && Date.now() - s.t < 150 * 864e5);
  if (old) { linkSheet(old); return; }
  cur = { k, d, ti: str(ti, 40), sig, pid: extra && extra.pid };
  const L = D().league, n = (L && !L.lost && L.n) || D().shareName || '';
  const what = k === 'plan' ? 'ton planning' : k === 'rt' ? 'la routine' : k === 'prog' ? 'le programme' : 'la séance';
  J.openSheet(`<div class="sh"><b class="h2">Partager ${what}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx"><b>${esc(cur.ti)}</b></p>
    <label class="field-l" for="shn">Ton pseudo <small>(visible par ceux qui ouvrent le lien)</small></label>
    <input class="inp" id="shn" type="text" maxlength="20" value="${esc(n)}" placeholder="ex. Kai_J2" autocomplete="off" enterkeyhint="done">
    <p class="tx" style="margin-top:12px">Ça crée un lien. Ceux qui l’ont peuvent voir ${k === 'sess' ? 'la séance (exercices, charges, reps) et la refaire' : 'les exercices, séries et reps, et les copier dans leur app'}. Rien d’autre n’est partagé. Tu peux supprimer le lien quand tu veux (Réglages › Mes partages).</p>
    <button class="btn wide" id="shgo" data-act="shCreate">Créer le lien</button>`, 'top');
}
function linkSheet(s) {
  J.openSheet(`<div class="sh"><b class="h2">Lien prêt</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="card sh-link"><span class="lb">${KIND[s.k]} · ${esc(s.ti)}</span><b class="big">${N().codeTxt(s.sh)}</b><span class="dim">${esc(urlOf(s.sh))}</span></div>
    <div class="btns2"><button class="ghost" data-act="shCopy" data-sh="${s.sh}">${ic('copy')}Copier</button><button class="btn plain" data-act="shSend" data-sh="${s.sh}">${ic('share')}Envoyer</button></div>
    <p class="src">Ton pote ouvre le lien, ou tape le code dans J2shape : Planning › Importer un code.</p>
    <button class="ghost wide red" data-act="shDel" data-sh="${s.sh}" style="margin-top:12px">Supprimer ce lien</button>`);
}

/* ---------- ouvrir un partage : #/partage/CODE ---------- */
const sv = { c: '', x: null, err: '' };
function exInfo(id, X) {
  const b = D().exercises.find(e => e.id === id && !e.custom);
  if (b) return b;
  const d = X[id]; if (!d || !str(d.n, 40)) return null;
  const mine = D().exercises.find(e => e.custom && J.norm(e.name) === J.norm(str(d.n, 40)));
  return mine || { id, name: str(d.n, 40), muscle: J.M[d.m] ? d.m : '', equip: J.EQ[d.q] ? d.q : '', type: ['wr', 'bw', 'dur', 'car'].includes(d.ty) ? d.ty : 'wr', custom: true, isNew: true };
}
const xMap = d => Object.fromEntries(arr(d.x, 80).filter(e => e && typeof e === 'object').map(e => [str(e.id, 40), e]));
function rtCard(r, X) {
  const its = arr(r.it, 40).map(i => ({ e: exInfo(str(i.ex, 40), X), s: Math.min(10, Math.max(1, Math.round(+i.s || 3))), rp: str(i.rp, 20) })).filter(i => i.e);
  return `<div class="card sh-rt"><b class="h2">${esc(str(r.n, 40) || 'Routine')}</b><ul>${its.map(i => `<li><span class="n">${i.s} ×</span><b>${esc(i.e.name)}</b>${i.rp ? `<i>${esc(i.rp)} reps</i>` : ''}${i.e.isNew ? '<small>exercice perso</small>' : ''}</li>`).join('') || '<li class="dim">Aucun exercice</li>'}</ul></div>`;
}
function itemLab(it, R) {
  if (!it || typeof it !== 'object') return null;
  if (it.k === 'r') { const r = R[+it.i]; return r ? { e: '🏋️', n: str(r.n, 40) || 'Routine' } : null; }
  if (it.k === 'f') return { e: '🏋️', n: 'Séance libre' };
  const A = it.k === 'a' && J.moves && J.moves.A_BY[it.a]; return A ? { e: A[2], n: A[1] } : null;
}
function vShare(code) {
  const c = N().normCode(code);
  let h = J.head('Partage', '', { back: true });
  if (!N().CODE_RE.test(c)) return h + '<div class="card empty"><b>Lien invalide</b>Un code de partage fait 8 lettres et chiffres.</div>';
  if (sv.c !== c) { sv.c = c; sv.x = null; sv.err = '';
    N().call(N().API + '?a=sget&sh=' + c).then(j => { sv.x = j && j.ok && j.d && typeof j.d === 'object' ? j : false; }).catch(() => { sv.err = 'net'; }).finally(() => { if (J.route[0] === 'partage') J.render(); }); }
  if (sv.err) return h + `<div class="card empty"><b>Pas de connexion</b>Partage ${N().codeTxt(c)}. Réessaie une fois en ligne.</div>`;
  if (sv.x === null) return h + `<div class="card empty"><b>Chargement…</b>Partage ${N().codeTxt(c)}</div>`;
  if (!sv.x) return h + `<div class="card empty"><b>Partage introuvable</b>Le lien ${N().codeTxt(c)} a été supprimé ou n’existe pas.</div>`;
  const x = sv.x, d = x.d, X = xMap(d), who = str(x.n, 20) || 'un ami', mine = D().shares.some(s => s.sh === c);
  const e2 = FEM[x.k] || '';
  if (x.k === 'prog' && J.prog) {
    const where = D().leagues.filter(l => !l.gone && (l.sh || []).some(p => p.sh === c)).map(l => '« ' + esc(l.n) + ' »');
    const ms = mine && D().shares.find(s => s.sh === c), own = ms && ms.pid && D().programs.find(p => p.id === ms.pid);
    const pre = `<div class="card sh-hd sh-pg"><span class="lb">${mine ? 'Programme que tu as partagé' : `Programme partagé par ${esc(who)}`}${where.length ? ' · ligue ' + where.join(', ') : ''}</span><span class="dim">${x.t ? `le ${esc(DF.day.format(x.t))}` : ''}</span></div>`;
    return J.prog.preview(progDraft(x), { pre, own, post: mine ? `<p class="src">C’est ton partage. <button class="lk" data-act="shOpenMine" data-sh="${c}">Envoyer le lien</button></p>` : '' });
  }
  const top = `<div class="card sh-hd"><span class="lb">${KIND[x.k] || 'Partage'} ${mine ? `que tu as partagé${e2}` : `partagé${e2} par ${esc(who)}`}</span><b class="big">${esc(str(x.ti, 40) || KIND[x.k] || '')}</b><span class="dim">${x.t ? `partagé${e2} le ${esc(DF.day.format(x.t))}` : ''}</span></div>`;
  if (x.k === 'plan') {
    const R = arr(d.r, 20), W = arr(d.w, 7);
    const n = W.reduce((a, L) => a + arr(L, 6).filter(it => itemLab(it, R)).length, 0);
    h += top + `<div class="sec"><span class="lb ink">Semaine type</span><span class="dim" style="font-size:12.5px">${plural(n, 'séance')} / sem${d.tm && /^\d\d:\d\d$/.test(d.tm) ? ' · ' + esc(d.tm) : ''}</span></div>
      <div class="card pl-wk">${WS.map((l, i) => { const L = arr(W[i], 6).map(it => itemLab(it, R)).filter(Boolean);
        return `<div class="pl-w"><b>${l}</b><div class="its">${L.map(q => `<span class="pl-i"><span>${q.e}</span>${esc(q.n)}</span>`).join('') || '<span class="pl-r">Repos</span>'}</div></div>`; }).join('')}</div>
      ${R.length ? `<div class="sec"><span class="lb ink">${plural(R.length, 'routine')}</span></div><div class="stack">${R.map(r => rtCard(r, X)).join('')}</div>` : ''}
      <button class="btn wide" data-act="shImpPlan" style="margin-top:16px">Importer ce planning</button>`;
  } else if (x.k === 'rt') {
    h += top + rtCard(d, X) + `<button class="btn wide" data-act="shImpRt" style="margin-top:16px">Ajouter à mes routines</button>`;
  } else if (x.k === 'sess') {
    const its = arr(d.it, 30).map(i => ({ e: exInfo(str(i.ex, 40), X), st: arr(i.st, 25).filter(Array.isArray) })).filter(i => i.e);
    h += top + `<div class="sumg"><div><b>${its.length}</b><span>Exercices</span></div><div><b>${its.reduce((a, i) => a + i.st.filter(q => q[3] !== 'w').length, 0)}</b><span>Séries</span></div><div><b>${+d.du > 0 ? J.dur(+d.du * 60) : '—'}</b><span>Durée</span></div></div>
      ${its.map(i => `<div class="card dx"><div class="hd2"><b>${esc(i.e.name)}</b><span class="lb">${J.M[i.e.muscle] || ''}</span></div><table>${i.st.map((q, k) => `<tr><td>${q[3] === 'w' ? 'é' : i.st.slice(0, k + 1).filter(z => z[3] !== 'w').length}</td><td>${esc(J.setTxt({ w: +q[0] || 0, r: +q[1] || 0, d: +q[2] || 0, ...(carF(q[4]) || {}) }, i.e))}</td><td class="r"></td></tr>`).join('')}</table></div>`).join('')}
      <div class="wk-end"><button class="btn wide" data-act="shDo">Faire cette séance</button><button class="ghost wide" data-act="shImpRt">Enregistrer comme routine</button></div>`;
  } else h += '<div class="card empty"><b>Partage inconnu</b>Mets l’app à jour.</div>';
  if (mine) h += `<p class="src">C’est ton partage. <button class="lk" data-act="shOpenMine" data-sh="${c}">Envoyer le lien</button></p>`;
  return h;
}

/* ---------- import ---------- */
function exResolve(id, X, miss) {
  const e = exInfo(id, X);
  if (!e) { miss.n++; return null; }
  if (!e.isNew) return e.id;
  const ex = { id: 'c-' + J.uid(), name: e.name, muscle: e.muscle || Object.keys(J.M)[0], equip: e.equip || 'machine', type: e.type, rest: null, custom: true };
  D().exercises.push(ex); miss.add++;
  X[id] = { n: ex.name, m: ex.muscle, q: ex.equip, ty: ex.type };   /* même exo réutilisé dans les routines suivantes */
  return ex.id;
}
function freeName(n, who) {
  const used = new Set(D().routines.map(r => J.norm(r.name)));
  if (!used.has(J.norm(n))) return n;
  let v = str(`${n} (${who})`, 40);
  for (let i = 2; used.has(J.norm(v)); i++) v = str(`${n} ${i}`, 40);
  return v;
}
function addRoutine(r, X, miss, who) {
  if (!r || typeof r !== 'object') return null;
  const items = arr(r.it, 40).map(i => { const ex = i && exResolve(str(i.ex, 40), X, miss); return ex ? { ex, sets: Math.min(10, Math.max(1, Math.round(+i.s || 3))), reps: str(i.rp, 20), ...(+i.re > 0 ? { rest: Math.min(600, Math.round(+i.re)) } : {}) } : null; }).filter(Boolean);
  const nr = { id: J.uid(), name: freeName(str(r.n, 40) || 'Routine', who), items };
  D().routines.push(nr);
  return nr.id;
}
/* programme partagé → brouillon de programs.js (exercices perso inconnus : créés à l'enregistrement) */
function progDraft(x) {
  const d = x.d, X = xMap(d);
  const S = arr(d.r, 7).map(r => ({ n: str(r && r.n, 40) || 'Séance', items: arr(r && r.it, 40).map(i => {
    const e = i && exInfo(str(i.ex, 40), X); if (!e) return null;
    const sets = Math.min(10, Math.max(1, Math.round(+i.s || 3))), reps = str(i.rp, 20), rest = +i.re > 0 ? Math.min(600, Math.round(+i.re)) : 0;
    return e.isNew ? { ex: null, nw: { name: e.name, muscle: e.muscle || 'pecs', equip: e.equip || 'pdc', type: e.type }, sets, reps, rest } : { ex: e.id, sets, reps, rest };
  }).filter(Boolean) })).filter(s => s.items.length);
  return { src: 'ami', sh: x.sh, by: str(x.n, 20), name: str(d.n, 40) || str(x.ti, 40) || 'Programme', e: str(d.e, 4) || '📋', lvl: ['deb', 'inter', 'avance'].includes(d.lv) ? d.lv : 'inter',
    desc: str(d.de, 400), prog: str(d.pg, 500), tips: arr(d.tp, 5).map(t => str(t, 200)).filter(Boolean), weeks: Math.min(16, Math.max(1, Math.round(+d.wk) || 8)),
    wd: arr(d.wd, 7).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < 7), dur: Math.max(0, Math.round(+d.du) || 0), mat: str(d.mt, 60), S };
}

/* ---------- programmes : partager dans une ligue ou par un lien ---------- */
const LGA = () => J.ranks && J.ranks.lg;
const myLeagues = () => { const L = D().league; return L && !L.lost ? D().leagues.filter(l => !l.gone && !l.out) : []; };
const oldShare = sig => D().shares.find(s => s.sig === sig && Date.now() - s.t < 150 * 864e5);
function progSheet(p) {
  if (!p.rids.some(id => D().routines.some(r => r.id === id))) { J.toast('Ajoute d’abord une séance au programme'); return; }
  const a = ageNow(); if (a != null && a < 15) { J.toast('Le partage en ligne est réservé aux 15 ans et plus'); return; }
  const LG = myLeagues(), s = oldShare(progSig(encProg(p)));
  J.openSheet(`<div class="sh"><b class="h2">Partager le programme</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx"><b>${esc(p.e)} ${esc(p.name)}</b> · tes potes voient les séances, séries, reps et repos, et le lancent chez eux en un geste.</p>
    <p class="lb grp">Dans une ligue</p>
    ${LG.length ? `<div class="stack">${LG.map(l => { const on = s && (l.sh || []).some(q => q.sh === s.sh);
      return `<button class="card lg-pp ${on ? 'on' : ''}" data-act="lgPostGo" data-lg="${l.lg}" data-id="${p.id}" ${on ? 'disabled' : ''}>${LGA().icon(l)}<span class="t"><b>${esc(l.n)}</b><span>${on ? 'Déjà partagé ✓' : plural(l.m.length, 'membre')}</span></span>${on ? '' : ic('share')}</button>`; }).join('')}</div>`
      : '<p class="src" style="margin-top:0">Crée ou rejoins une ligue (Progrès › Rangs) : tes programmes s’y partagent en un geste.</p>'}
    <p class="lb grp">Par un lien</p>
    <button class="ghost wide" data-act="pgShLink" data-id="${p.id}">${ic('share')}Créer un lien</button>`, 'top');
}
const today = () => J.nutr.dkey(Date.now());
function importPlan(replace) {
  const x = sv.x, d = x.d, X = xMap(d), miss = { n: 0, add: 0 }, who = str(x.n, 20) || 'ami';
  const ids = arr(d.r, 20).map(r => addRoutine(r, X, miss, who));
  if (replace) {
    const W = arr(d.w, 7).map(L => arr(L, 6).map(it => !it || typeof it !== 'object' ? null
      : it.k === 'r' && ids[+it.i] ? { k: 'r', id: ids[+it.i] } : it.k === 'a' && J.moves && J.moves.A_BY[it.a] ? { k: 'a', a: it.a } : it.k === 'f' ? { k: 'f' } : null).filter(Boolean));
    while (W.length < 7) W.push([]);
    const P = D().plan;
    P.week = W; P.since = today(); P.skip = []; P.one = P.one.filter(o => o.d >= today());
  }
  J.bumpRev(); J.save(true); J.closeSheet();
  J.go('plan');
  J.toast(`${replace ? 'Planning importé' : plural(ids.filter(Boolean).length, 'routine') + ' copiée' + (ids.length > 1 ? 's' : '')}${miss.add ? ` · ${plural(miss.add, 'exercice perso')} ajouté${miss.add > 1 ? 's' : ''}` : ''}${miss.n ? ` · ${miss.n} inconnu${miss.n > 1 ? 's' : ''} ignoré${miss.n > 1 ? 's' : ''}` : ''}`);
}

/* ---------- actions ---------- */
Object.assign(J.A, {
  shPlan: () => {
    if (!D().plan.week.some(L => L.some(it => J.plan.lab(it)))) { J.toast('Remplis d’abord ta semaine type'); return; }
    shareStart('plan', encPlan(), planTitle());
  },
  shRt: el => { const r = D().routines.find(x => x.id === el.dataset.id); if (!r) return; if (!r.items.length) { J.toast('Routine vide'); return; } const X = {}, d = encRt(r, X); shareStart('rt', { v: 1, ...d, x: xList(X) }, r.name); },
  shSess: el => { const s = D().sessions.find(x => x.id === el.dataset.id); if (s) shareStart('sess', encSess(s), `${s.name} · ${DF.day.format(s.start)}`); },
  shCreate: async () => {
    const i = $('#shn'), b = $('#shgo'); if (!i || !cur || (b && b.disabled)) return;
    const n = i.value.replace(/\s+/g, ' ').trim();
    if (Array.from(n).length < 2) { J.toast('Pseudo : 2 caractères minimum'); i.focus(); return; }
    b.disabled = true; b.textContent = 'Création…';
    try {
      const j = await N().post({ a: 'snew', k: cur.k, n, ti: cur.ti, d: cur.d });
      if (!j || !j.ok) throw new Error((j && j.error) || '');
      const s = { sh: j.sh, tk: j.tk, k: cur.k, ti: cur.ti, sig: cur.sig, t: j.t || Date.now(), ...(cur.pid ? { pid: cur.pid } : {}) };
      D().shares.unshift(s); D().shares = D().shares.slice(0, 40); D().shareName = n; cur = null;
      J.save(true); linkSheet(s);
    } catch (e) {
      J.toast(e.message === 'gros' ? 'Trop gros pour être partagé' : N().errTxt(e.message));
      if (b.isConnected) { b.disabled = false; b.textContent = 'Créer le lien'; }
    }
  },
  shSend: async el => {
    const s = D().shares.find(x => x.sh === el.dataset.sh); if (!s) return;
    const text = `${KIND[s.k]} « ${s.ti} » sur J2shape 💪 Code : ${N().codeTxt(s.sh)}`;
    if (navigator.share) { try { await navigator.share({ title: 'J2shape', text, url: urlOf(s.sh) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    J.A.shCopy(el);
  },
  shCopy: async el => { try { await navigator.clipboard.writeText(urlOf(el.dataset.sh)); J.toast('Lien copié'); } catch (e) { J.toast('Code : ' + N().codeTxt(el.dataset.sh)); } },
  shOpenMine: el => { const s = D().shares.find(x => x.sh === el.dataset.sh); if (s) linkSheet(s); },
  shDel: async el => {
    const s = D().shares.find(x => x.sh === el.dataset.sh); if (!s) return;
    if (!await J.ask('Supprimer ce lien ?', 'Le lien et le code ne marcheront plus. Ce qui a déjà été importé chez tes potes reste chez eux.', 'Supprimer', true)) return;
    try { const j = await N().post({ a: 'sdel', sh: s.sh, tk: s.tk }); if (!j || !j.ok) throw new Error((j && j.error) || ''); }
    catch (e) { if (e.message !== 'refuse') { J.toast(N().errTxt(e.message)); return; } }
    D().shares = D().shares.filter(x => x.sh !== s.sh);
    for (const l of D().leagues) l.sh = (l.sh || []).filter(q => q.sh !== s.sh);
    J.save(true); J.closeSheet(); J.render(); J.toast(s.k === 'prog' && s.lg ? 'Lien supprimé (et retiré des ligues)' : 'Lien supprimé');
  },
  shCode: async () => {
    const v = await J.promptText('Importer avec un code', '', { ph: 'Code du partage (ex. ABCD-EFGH)', ok: 'Ouvrir' });
    if (v == null || !v.trim()) return;
    const c = N().normCode(v);
    if (!N().CODE_RE.test(c)) { J.toast('Code invalide : 8 lettres et chiffres'); return; }
    J.go('partage/' + c);
  },
  shImpPlan: () => {
    if (!sv.x) return;
    const mineEmpty = !D().plan.week.some(L => L.some(it => J.plan.lab(it)));
    if (mineEmpty) { importPlan(true); return; }
    J.openSheet(`<div class="sh"><b class="h2">Importer le planning</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <p class="tx">Tu as déjà une semaine type. Les routines du planning sont ajoutées à tes routines dans les deux cas.</p>
      <div class="stack"><button class="btn wide" data-act="shImpGo" data-v="1">Remplacer ma semaine type</button><button class="ghost wide" data-act="shImpGo" data-v="0">Copier seulement les routines</button></div>`);
  },
  shImpGo: el => importPlan(el.dataset.v === '1'),
  shImpRt: () => {
    const x = sv.x; if (!x) return;
    const d = x.d, X = xMap(d), miss = { n: 0, add: 0 };
    const r = x.k === 'sess'
      ? { n: d.n, it: arr(d.it, 30).map(i => ({ ex: i.ex, s: arr(i.st, 25).filter(q => Array.isArray(q) && q[3] !== 'w').length || 1, rp: '' })) }
      : d;
    const id = addRoutine(r, X, miss, str(x.n, 20) || 'ami');
    if (!id) return;
    J.bumpRev(); J.save(true); J.go('r/' + id);
    J.toast(`Routine ajoutée${miss.add ? ` · ${plural(miss.add, 'exercice perso')} ajouté${miss.add > 1 ? 's' : ''}` : ''}`);
  },
  pgShLink: el => { const p = D().programs.find(x => x.id === el.dataset.id); if (!p) return; const d = encProg(p); shareStart('prog', d, p.name, { pid: p.id }); },
  lgPostPick: el => {
    const l = LGA() && LGA().by(el.dataset.lg); if (!l) return;
    const P = D().programs.filter(p => p.rids.some(id => D().routines.some(r => r.id === id)));
    if (!P.length) {
      J.openSheet(`<div class="sh"><b class="h2">Pas encore de programme</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
        <p class="tx">Choisis un programme tout prêt, crée le tien ou demande-le à l’IA, puis partage-le ici.</p>
        <button class="btn wide" data-act="nav" data-to="prog">Voir les programmes</button>`);
      return;
    }
    J.openSheet(`<div class="sh"><b class="h2">Quel programme ?</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
      <p class="tx">Il apparaît dans « ${esc(l.n)} » : les membres le voient et peuvent le lancer.</p>
      <div class="stack">${P.map(p => { const s = oldShare(progSig(encProg(p))), on = s && (l.sh || []).some(q => q.sh === s.sh);
        return `<button class="card pg-t lg-pp ${on ? 'on' : ''}" data-act="lgPostGo" data-lg="${l.lg}" data-id="${p.id}" ${on ? 'disabled' : ''}><span class="e" aria-hidden="true">${esc(p.e)}</span><span class="t"><b>${esc(p.name)}</b><span>${on ? 'Déjà dans la ligue ✓' : plural(p.rids.length, 'séance') + (p.on ? ' · en cours' : '')}</span></span>${on ? '' : ic('share')}</button>`; }).join('')}</div>`, 'top');
  },
  lgPostGo: async el => {
    const G = LGA(), p = D().programs.find(x => x.id === el.dataset.id), l = G && G.by(el.dataset.lg); if (!p || !l || el.disabled) return;
    const d = encProg(p), js = JSON.stringify(d), sig = progSig(d);
    if (js.length > MAXJ) { J.toast('Trop gros pour être partagé : retire quelques exercices'); return; }
    const old = oldShare(sig);
    if (old && (l.sh || []).some(q => q.sh === old.sh)) { J.toast('Déjà partagé dans cette ligue'); return; }
    el.disabled = true; el.classList.add('busy');
    const j = await G.act('lpost', { lg: l.lg, e: str(p.e, 4), ...(old ? { sh: old.sh } : { k: 'prog', ti: str(p.name, 40), d }) });
    if (el.isConnected) { el.disabled = false; el.classList.remove('busy'); }
    if (!j) return;
    let s = old;
    if (!s && j.tk) { s = { sh: j.sh, tk: j.tk, k: 'prog', ti: str(p.name, 40), sig, t: j.t || Date.now(), pid: p.id }; D().shares.unshift(s); D().shares = D().shares.slice(0, 40); }
    if (s) s.lg = [...new Set([...(s.lg || []), l.lg])];
    G.store(j.l); J.save(true); J.closeSheet();
    if (J.route[0] === 'ligue' || J.route[0] === 'prog') J.render();
    J.toast(`Programme partagé dans « ${l.n} » 🏆`);
  },
  lgUnpost: async el => {
    const G = LGA(), l = G && G.by(el.dataset.lg); if (!l) return;
    const q = (l.sh || []).find(x => x.sh === el.dataset.sh), mine = q && q.by === G.me();
    if (!await J.ask('Retirer de la ligue ?', `${mine ? 'Ton programme' : 'Ce programme'} disparaît de « ${l.n} ». Ceux qui l’ont déjà lancé le gardent.`, 'Retirer', true)) return;
    const j = await G.act('lunpost', { lg: l.lg, sh: el.dataset.sh });
    if (!j) return;
    G.store(j.l); J.save(true); J.render(); J.toast('Retiré de la ligue');
  },
  shDo: () => {
    const x = sv.x; if (!x || x.k !== 'sess') return;
    if (D().active) { J.toast('Une séance est déjà en cours'); J.go('wk'); return; }
    const d = x.d, X = xMap(d), miss = { n: 0, add: 0 };
    const items = arr(d.it, 30).map(i => {
      const ex = exResolve(str(i.ex, 40), X, miss); if (!ex) return null;
      const st = arr(i.st, 25).filter(Array.isArray), work = st.filter(q => q[3] !== 'w');
      const reps = work.map(q => +q[1]).filter(v => v > 0), tgt = reps.length ? (Math.min(...reps) === Math.max(...reps) ? String(reps[0]) : `${Math.min(...reps)}-${Math.max(...reps)}`) : '';
      return { ex, target: tgt, sets: st.map(q => J.blankSet(['w', 'd', 'f', 'n'].includes(q[3]) ? q[3] : 'n')) };
    }).filter(Boolean);
    if (!items.length) { J.toast('Aucun exercice à faire'); return; }
    D().active = { id: J.uid(), name: str(d.n, 40) || 'Séance', routine: null, start: Date.now(), items };
    J.bumpRev(); J.unlockAudio(); J.save(true); J.go('wk');
  }
});

/* ---------- accroches ---------- */
J.on('routineEnd', id => (D().routines.some(r => r.id === id) ? `<button class="ghost wide" data-act="shRt" data-id="${id}">${ic('share')}Partager la routine</button>` : ''));
J.on('lgPosts', l => {
  const G = LGA(), me = G ? G.me() : '', adm = l.o === me, P = (l.sh || []).filter(q => KIND[q.k]);
  return `<div class="sec"><span class="lb ink">Programmes de la ligue</span>${P.length ? `<span class="dim" style="font-size:12.5px">${P.length}</span>` : ''}</div>
    ${P.length ? `<div class="stack">${P.map(q => `<div class="card lp-c"><button class="t" data-act="nav" data-to="partage/${q.sh}"><span class="e" aria-hidden="true">${esc(q.e || (q.k === 'prog' ? '📋' : '🏋️'))}</span>
      <span class="tt"><b>${esc(q.ti || KIND[q.k])}</b><span>${q.k !== 'prog' ? KIND[q.k] + ' · ' : ''}par ${q.by === me ? 'toi' : esc(q.n || 'un membre')} · ${esc(J.ago(q.t))}</span></span>${ic('right')}</button>
      ${q.by === me || adm ? `<button class="icb" data-act="lgUnpost" data-lg="${l.lg}" data-sh="${q.sh}" aria-label="Retirer « ${esc(q.ti)} » de la ligue">${ic('x')}</button>` : ''}</div>`).join('')}</div>`
      : '<p class="src lp-none">Partage ton programme : les membres le voient ici et le lancent en un geste.</p>'}
    <button class="ghost wide lp-add" data-act="lgPostPick" data-lg="${l.lg}">${ic('share')}Partager un programme</button>`;
});
J.on('sessionEnd', id => `<button class="ghost wide" data-act="shSess" data-id="${id}">${ic('share')}Partager la séance</button>`);
J.on('planShare', has => `<div class="btns2 pl-shr">${has ? `<button class="ghost" data-act="shPlan">${ic('share')}Partager</button>` : ''}<button class="ghost" data-act="shCode">Importer un code</button></div>`);
J.on('settings', () => {
  const S = D().shares;
  return `<div class="sec"><span class="lb ink">Mes partages</span><button class="lk" data-act="shCode">Importer un code</button></div>
  ${S.length ? `<div class="card" style="padding:0">${S.map(s => `<button class="srow2" data-act="shOpenMine" data-sh="${s.sh}"><div class="t"><b>${esc(s.ti)}</b><span>${KIND[s.k]} · ${N().codeTxt(s.sh)} · ${esc(DF.day.format(s.t))}</span></div>${ic('right')}</button>`).join('')}</div>`
    : '<p class="src" style="margin:0 2px">Partage ton planning (Planning › Partager), un programme, une routine ou une séance : tes potes l’importent avec le lien ou le code.</p>'}`;
});

J.VIEWS.partage = vShare;
J.share = { encPlan, encSess, encRt, encProg, progSheet };
})();
