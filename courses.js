/* J2shape — Courses saines (v41, user : « dans nutrition ajoute un endroit où on peut voir quoi acheter de sain, pas trop
   calorique, protéiné etc. chez les commerçants, avec une bonne interface où on voit bien le produit »).
   - Données : courses-data.js (window.J2_COURSES), généré par _test/courses/build.py : Open Food Facts (valeurs, photo de
     face, Nutri-Score, NOVA) + Open Prices (prix relevés en magasin, France, depuis 2025). Photos : img/c/<code>.webp.
   - #/courses : magasin (chips), un carrousel par rayon (le meilleur d'abord), « Tout voir » → #/courses/r/<rayon>.
   - #/courses/r/<rayon> : grille 2 colonnes, filtre par type, tri (les plus populaires, protéines pour 100 kcal, protéines,
     calories, prix au kilo).
   - Fiche produit (feuille) : grande photo, pour 100 g + une portion (part de ton objectif de protéines), points forts
     (règlement CE 1924/2006), points d'attention (sel > 1,5 g/100 g = « élevé » des étiquettes britanniques, charcuterie
     150 g/semaine PNNS, édulcorants, NOVA 4), prix vus par magasin, astuce, « Ajouter à ma liste », « Noter dans mon journal ».
   - #/courses/liste : liste de courses (produits + articles libres), à cocher en magasin, à partager.
   - Moins de 18 ans : pas de tri « le moins calorique », textes sans « pas trop calorique ».
   db.courses = { shop: '' | id magasin, list: [{ id, c (code) | t (texte), done }] }  (normalize dans app.js) */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, plural } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const N = () => J.nutr;
J.P.cart = '<path d="M3 4.5h2.4l2.1 10.3h10.3l2.1-7.3H6.7"/><circle cx="9.6" cy="19" r="1.5"/><circle cx="16.6" cy="19" r="1.5"/>';

const DATA = () => window.J2_COURSES || { v: '', shops: [], rayons: [], types: {}, items: [] };
let IDX = null;
const item = c => { if (!IDX) { IDX = new Map(); for (const it of DATA().items) IDX.set(it.c, it); } return IDX.get(String(c)); };
const TY = t => DATA().types[t] || { r: '', l: '', tip: '', po: null };
const shopName = s => (DATA().shops.find(x => x[0] === s) || [s, s])[1];
const CS = () => D().courses;
const minor = () => { const a = N().ageNow(); return a != null && a < 18; };
const has = (it, f) => !!(it.fl && it.fl.includes(f));
const src = it => 'img/c/' + it.c + '.webp';

/* magasins : un produit « vu » chez X (prix relevé, marque du magasin ou rayon signalé) ; les grandes marques vues dans
   au moins 3 des 5 grands supermarchés sont montrées partout sauf chez Lidl, Aldi et Picard (surtout leurs marques) */
const BIG = ['carrefour', 'leclerc', 'auchan', 'intermarche', 'u'], DISC = new Set(['lidl', 'aldi', 'picard']);
const partout = it => BIG.filter(s => it.sh.includes(s)).length >= 3;
const seen = (it, s) => !s || it.sh.includes(s);
const shows = (it, s) => seen(it, s) || (!DISC.has(s) && partout(it));
const SHOPS = () => DATA().shops.filter(([s]) => DATA().items.filter(it => it.sh.includes(s)).length >= 8);
const curShop = () => { const s = CS().shop; return s && SHOPS().some(x => x[0] === s) ? s : ''; };

/* chiffres */
const ratio = it => (it.k > 0 ? it.p / it.k * 100 : 0);              /* g de protéines pour 100 kcal */
const unit = it => it.u || 'g';
const EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const eur = cents => EUR.format(cents / 100);
const MON = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' });
const monTxt = d => MON.format(new Date(d + 'T12:00:00'));
function bestPx(it, s) {                                              /* → [magasin, centimes, date, promo] */
  const px = it.px || {};
  if (s) return px[s] ? [s, ...px[s]] : null;
  let b = null;
  for (const [k, v] of Object.entries(px)) if (!b || v[0] < b[1]) b = [k, ...v];
  return b;
}
const perKg = (it, cents) => (it.pq > 0 ? cents * 10 / it.pq : null);   /* € le kilo (ou le litre) */
const kgTxt = (it, cents) => { const v = perKg(it, cents); return v == null ? '' : `${EUR.format(v)}/${unit(it) === 'ml' ? 'L' : 'kg'}`; };

/* tris */
const SORTS = [['top', 'Les plus populaires'], ['ratio', 'Le plus de protéines pour les calories'], ['p', 'Le plus de protéines'], ['k', 'Le moins calorique'], ['px', 'Le moins cher au kilo']];
const SORT_S = { top: 'popularité', ratio: 'protéines / calories', p: 'protéines', k: 'calories', px: 'prix au kilo' };
const sortsFor = () => SORTS.filter(([k]) => !(k === 'k' && minor()));
const defSort = r => (r === 'feculents' || r === 'legumes' ? 'top' : 'ratio');
function sorter(k) {
  const s = curShop(), kg = it => { const b = bestPx(it, s); return b ? perKg(it, b[1]) : null; };
  return {
    top: (a, b) => a.rk - b.rk, ratio: (a, b) => ratio(b) - ratio(a) || a.rk - b.rk, p: (a, b) => b.p - a.p || a.rk - b.rk,
    k: (a, b) => a.k - b.k || a.rk - b.rk, px: (a, b) => (kg(a) ?? 1e9) - (kg(b) ?? 1e9) || a.rk - b.rk
  }[k] || ((a, b) => a.rk - b.rk);
}

/* carrousels de l'accueil des courses : le meilleur de chaque type, puis le 2e de chaque type… (skyr, fromage blanc,
   cottage… se mélangent au lieu de 9 skyrs d'affilée) */
function mix(L, k) {
  const by = new Map();
  for (const it of [...L].sort(sorter(k))) { if (!by.has(it.t)) by.set(it.t, []); by.get(it.t).push(it); }
  const G = [...by.values()], out = [];
  for (let i = 0; out.length < L.length; i++) for (const g of G) if (g[i]) out.push(g[i]);
  return out;
}

/* points forts (règlement CE 1924/2006, annexe) et points d'attention */
const OMEGA = new Set(['sardine', 'maquereau', 'saumon']);
function goods(it) {
  const L = [], liq = unit(it) === 'ml', pe = it.k > 0 ? 4 * it.p / it.k : 0;
  if (pe >= 0.2) L.push('Riche en protéines'); else if (pe >= 0.12) L.push('Source de protéines');
  if (it.fi != null && (it.fi >= 6 || (it.k > 0 && it.fi / it.k * 100 >= 3))) L.push('Riche en fibres');
  if (it.s != null && it.s <= (liq ? 2.5 : 5)) L.push('Peu de sucres');
  if (it.l != null && it.l <= (liq ? 1.5 : 3)) L.push('Peu de gras');
  if (OMEGA.has(it.t)) L.push('Oméga-3');
  if (has(it, 'bio')) L.push('Bio');
  return L;
}
function warns(it) {
  const L = [];
  if (has(it, 'char')) L.push(['Charcuterie', 'Santé publique France conseille 150 g par semaine au maximum (en privilégiant jambon blanc et blanc de volaille).']);
  if (it.sel != null && it.sel > 1.5) L.push(['Plutôt salé', `${fk(it.sel)} g de sel pour 100 g : au-dessus de 1,5 g, c’est « élevé ».`]);
  if (has(it, 'sw')) L.push(['Édulcorants', 'Le goût sucré vient d’édulcorants, pas de sucre.']);
  if (it.nv === 4) L.push(['Ultra-transformé', 'NOVA 4 : recette industrielle (additifs, ingrédients qu’on n’a pas en cuisine). Pratique, mais pas à chaque repas.']);
  return L;
}
const NOVA = { 1: 'Brut ou peu transformé', 2: 'Ingrédient de cuisine', 3: 'Transformé', 4: 'Ultra-transformé' };

/* liste */
const inList = c => CS().list.some(x => x.c === c);
const listN = () => CS().list.length;
function toggle(c) {
  const L = CS().list, i = L.findIndex(x => x.c === c), it = item(c);
  if (!it) return;
  if (i >= 0) { L.splice(i, 1); J.toast('Retiré de ta liste'); }
  else { L.push({ id: J.uid(), c, done: false }); J.toast(`${it.n} · dans ta liste`, '', { label: 'Voir', fn: () => J.go('courses/liste') }); }
  J.save(true); refresh(c);
}
/* met à jour sans tout redessiner (les carrousels gardent leur position) */
function refresh(c) {
  const on = inList(c);
  document.querySelectorAll(`.cs-card[data-c="${c}"]`).forEach(el => {
    el.classList.toggle('in', on);
    const b = el.querySelector('.cs-add');
    if (b) { b.innerHTML = ic(on ? 'check' : 'plus'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Retirer de ma liste' : 'Ajouter à ma liste'); }
  });
  const sb = $('#csaddb');
  if (sb && sb.dataset.c === c) { sb.classList.toggle('on', on); sb.innerHTML = addLbl(on); }
  const n = listN(), cb = $('#cscount');
  if (cb) { cb.textContent = n || ''; cb.hidden = !n; }
  const cart = $('.cs-cart'); if (cart) cart.setAttribute('aria-label', `Ma liste${n ? ` (${n})` : ''}`);
  if (J.route[0] === 'courses' && J.route[1] === 'liste') J.render();
}
const addLbl = on => (on ? `${ic('check')}Dans ta liste` : `${ic('plus')}Ajouter à ma liste`);

/* ---------- morceaux d'interface ---------- */
const cartBtn = () => { const n = listN(); return `<button class="icb f cs-cart" data-act="nav" data-to="courses/liste" aria-label="Ma liste${n ? ` (${n})` : ''}">${ic('cart')}<i id="cscount"${n ? '' : ' hidden'}>${n || ''}</i></button>`; };
function card(it, s, kg) {
  const on = inList(it.c), b = bestPx(it, s);
  return `<div class="cs-card${on ? ' in' : ''}" data-c="${it.c}">
    <button class="cs-o" data-act="csOpen" data-c="${it.c}" aria-label="${esc(it.n)}, ${esc(it.b)}">
      <span class="cs-im"><img src="${src(it)}" width="${it.w}" height="${it.h}" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'"></span>
      <b class="cs-n">${esc(it.n)}</b><span class="cs-b">${esc([it.b, it.q].filter(Boolean).join(' · '))}</span>
      <span class="cs-k"><span><b>${fk(it.p)}<small>\u00a0g</small></b>prot.</span><span><b>${fk(it.k)}</b>kcal</span></span>
      ${b ? `<span class="cs-px">${kg && it.pq ? kgTxt(it, b[1]) : `${s ? '' : 'dès '}${eur(b[1])}`}</span>` : ''}</button>
    ${it.ns ? `<span class="nutri n-${it.ns}" aria-hidden="true">${it.ns.toUpperCase()}</span>` : ''}
    <button class="cs-add" data-act="csAdd" data-c="${it.c}" aria-pressed="${on}" aria-label="${on ? 'Retirer de ma liste' : 'Ajouter à ma liste'}">${ic(on ? 'check' : 'plus')}</button>
  </div>`;
}
function shopChips(s) {
  return `<div class="chips cs-shops" role="group" aria-label="Magasin"><button class="chip${s ? '' : ' on'}" data-act="csShop" data-s="" aria-pressed="${!s}">Tous les magasins</button>${SHOPS().map(([k, l]) => `<button class="chip${s === k ? ' on' : ''}" data-act="csShop" data-s="${k}" aria-pressed="${s === k}">${esc(l)}</button>`).join('')}</div>`;
}
function shopNote(s) {
  const all = DATA().items, own = all.filter(it => it.sh.includes(s)).length, more = DISC.has(s) ? 0 : all.filter(it => !it.sh.includes(s) && partout(it)).length;
  return `<p class="cs-note">${plural(own, 'produit')} vu${own > 1 ? 's' : ''} chez ${esc(shopName(s))}${more ? `, + ${more} grandes marques présentes dans la plupart des supermarchés` : ''}.</p>`;
}
const srcLine = () => `<p class="src">Photos et valeurs : Open Food Facts (photos CC BY-SA, données ODbL). Prix : Open Prices, relevés en magasin par des clients depuis 2025 (ils varient d’un magasin à l’autre). Sélection du ${esc(MON.format(new Date(DATA().v + 'T12:00:00')))} : les recettes changent, vérifie l’étiquette.</p>`;
function listStrip() {
  const L = CS().list; if (!L.length) return '';
  const d = L.filter(x => x.done).length;
  return `<button class="card cs-ls" data-act="nav" data-to="courses/liste">${ic('cart')}<span><b>Ma liste</b><small>${plural(L.length, 'article')}${d ? ` · ${d} pris` : ''}</small></span>${ic('right')}</button>`;
}
function howCard() {
  const mi = minor();
  return `<details class="card cs-how"><summary><b>Comment on a choisi</b>${ic('down')}</summary><ul>
    <li>Des produits vendus en France, parmi les plus scannés sur Open Food Facts : vus en magasin depuis 2025 (prix relevé) ou de la marque du magasin.</li>
    <li>Nutri-Score A ou B presque partout. C pour quelques charcuteries, des crevettes et un cottage cheese (à cause du sel), et pour des sardines et des maquereaux (leurs graisses sont de bonnes graisses).</li>
    <li>Viande, poisson, laitiers : beaucoup de protéines${mi ? '' : ' pour peu de calories'}, peu de sucres. Féculents : complets. Légumes et fruits : nature, sans sauce.</li>
    <li>« Riche en protéines » : au moins 20 % des calories viennent des protéines. « Riche en fibres » : au moins 6 g pour 100 g. « Peu de sucres » : 5 g maximum pour 100 g (règlement européen 1924/2006).</li>
    <li>« Plutôt salé » : plus de 1,5 g de sel pour 100 g (seuil « élevé » des étiquettes britanniques). Charcuterie : 150 g par semaine au maximum (Santé publique France).</li>
    ${mi ? '<li>À ton âge, mange à ta faim : ces produits complètent tes repas, avec des féculents à chaque repas.</li>' : ''}
  </ul></details>`;
}

/* ---------- pages ---------- */
let RS = { r: '', t: '', sort: '' };
function vCourses(a, b) {
  if (a === 'liste') return vListe();
  if (a === 'r' && DATA().rayons.some(x => x[0] === b)) return vRayon(b);
  const s = curShop(), mi = minor(), all = DATA().items.filter(it => shows(it, s));
  let h = J.head('Courses saines', cartBtn(), { back: true, small: 'Courses', sub: mi ? 'Sain et protéiné : quoi acheter, rayon par rayon' : 'Protéiné, pas trop calorique : quoi acheter, rayon par rayon' });
  h += J.hook('tip', 'courses') + shopChips(s) + (s ? shopNote(s) : '') + listStrip();
  for (const [r, e, l] of DATA().rayons) {
    const L = mix(all.filter(it => TY(it.t).r === r), 'top');
    if (!L.length) continue;
    h += `<div class="sec"><span class="lb ink">${e}\u00a0${esc(l)}</span><button class="lk" data-act="nav" data-to="courses/r/${r}">Tout voir (${L.length})</button></div>
      <div class="cs-row">${L.slice(0, 10).map(it => card(it, s)).join('')}${L.length > 10 ? `<button class="cs-more" data-act="nav" data-to="courses/r/${r}"><b>+${L.length - 10}</b>Tout voir</button>` : ''}</div>`;
  }
  if (!all.length) h += '<div class="card empty"><b>Rien pour ce magasin</b>Choisis « Tous les magasins ».</div>';
  return h + howCard() + srcLine();
}
function vRayon(r) {
  const R = DATA().rayons.find(x => x[0] === r), s = curShop();
  if (RS.r !== r) RS = { r, t: '', sort: defSort(r) };
  if (!sortsFor().some(([k]) => k === RS.sort)) RS.sort = defSort(r);
  const all = DATA().items.filter(it => TY(it.t).r === r && shows(it, s)), types = [...new Set(all.map(it => it.t))];
  if (RS.t && !types.includes(RS.t)) RS.t = '';
  const L = all.filter(it => !RS.t || it.t === RS.t).sort(sorter(RS.sort)), ty = RS.t ? TY(RS.t) : null;
  let h = J.head(esc(R[2]), cartBtn(), { back: true, sub: `${plural(L.length, 'produit')} · valeurs pour 100\u00a0g${r === 'laitiers' ? ' (ou 100 ml)' : ''}` });
  h += shopChips(s);
  if (types.length > 1) h += `<div class="chips cs-types" role="group" aria-label="Type de produit"><button class="chip${RS.t ? '' : ' on'}" data-act="csType" data-t="">Tout</button>${types.map(t => `<button class="chip${RS.t === t ? ' on' : ''}" data-act="csType" data-t="${t}">${esc(TY(t).l)}</button>`).join('')}</div>`;
  h += `<button class="cs-sortb" data-act="csSorts">${ic('swap')}<span>Trier par <b>${esc(SORT_S[RS.sort] || SORT_S.top)}</b></span>${ic('down')}</button>`;
  if (ty && ty.tip) h += `<p class="cs-tip"><span aria-hidden="true">💡</span>${esc(ty.tip)}</p>`;
  h += L.length ? `<div class="cs-grid">${L.map(it => card(it, s, RS.sort === 'px')).join('')}</div>` : '<div class="card empty"><b>Rien ici</b>Choisis « Tous les magasins » pour voir toute la sélection.</div>';
  return h + srcLine();
}
function vListe() {
  const L = CS().list, d = L.filter(x => x.done).length, s = curShop();
  let h = J.head('Ma liste', L.length ? `<button class="icb f" data-act="csShare" aria-label="Partager la liste">${ic('share')}</button>` : '', { back: true, sub: L.length ? `${plural(L.length, 'article')}${d ? ` · ${d} pris` : ''}${s ? ` · prix chez ${esc(shopName(s))}` : ''}` : 'Tes courses, à cocher en magasin' });
  h += `<div class="cs-addr"><input class="inp" id="csadd" type="text" placeholder="Ajouter : bananes, riz…" autocomplete="off" enterkeyhint="done" maxlength="60" aria-label="Article à ajouter"><button class="btn plain" data-act="csAddT">Ajouter</button></div>`;
  if (!L.length) return h + `<div class="card empty"><b>Liste vide</b>Touche + sur un produit des Courses saines, ou écris un article ci-dessus.</div><button class="btn wide" data-act="nav" data-to="courses">Voir les produits</button>`;
  const G = new Map();
  for (const x of L) { const it = x.c ? item(x.c) : null, r = it ? TY(it.t).r : ''; if (!G.has(r)) G.set(r, []); G.get(r).push([x, it]); }
  const order = [...DATA().rayons.map(x => x[0]), ''];
  for (const r of order) {
    const rows = G.get(r); if (!rows) continue;
    const R = DATA().rayons.find(x => x[0] === r);
    rows.sort((a, b) => a[0].done - b[0].done);
    h += `<p class="lb grp cs-gl">${R ? `${R[1]}\u00a0${esc(R[2])}` : 'Autres'}</p><div class="cs-list">${rows.map(([x, it]) => {
      const p = it ? bestPx(it, s) : null;
      return `<div class="cs-li${x.done ? ' done' : ''}"><button class="cs-ck" data-act="csTick" data-id="${x.id}" aria-pressed="${x.done}" aria-label="${x.done ? 'Pas encore pris' : 'Pris'}">${ic('check')}</button>
        ${it ? `<img src="${src(it)}" alt="" loading="lazy" width="44" height="44">` : ''}
        <button class="cs-lt" data-act="${it ? 'csOpen' : 'csTick'}" data-c="${it ? it.c : ''}" data-id="${x.id}"><b>${esc(it ? it.n : x.t)}</b>${it ? `<small>${esc([it.b, it.q].filter(Boolean).join(' · '))}${p ? ` · ${s ? '' : 'dès '}${eur(p[1])}` : ''}</small>` : ''}</button>
        <button class="icb cs-rm" data-act="csRm" data-id="${x.id}" aria-label="Retirer de la liste">${ic('x')}</button></div>`;
    }).join('')}</div>`;
  }
  if (d) h += `<button class="ghost wide" data-act="csClear" style="margin-top:14px">${ic('trash')}${d > 1 ? `Retirer les ${d} articles pris` : 'Retirer l’article pris'}</button>`;
  return h;
}

/* ---------- fiche produit ---------- */
function openItem(c) {
  const it = item(c); if (!it) return;
  const s = curShop(), ty = TY(it.t), G = goods(it), W = warns(it), u = unit(it), dry = has(it, 'sec');
  const po = it.po || ty.po, tg = N().targets ? N().targets(N().dkey(Date.now())) : null;
  const pv = po ? { k: Math.round(it.k * po[0] / 100), p: Math.round(it.p * po[0] / 10) / 10 } : null;
  const pct = pv && tg && tg.p > 0 ? Math.round(pv.p / tg.p * 100) : null;
  const on = inList(c);
  const shops = [...it.sh].sort((a, b) => (b === s) - (a === s));
  const row = (l, k, un, st) => { const v = it[k]; if (v == null && !st) return ''; const f = x => x == null ? '–' : k === 'k' ? fk(Math.round(x)) : fk(Math.round(x * 10) / 10); return `<tr class="${st ? 'st' : ''}"><th>${l}</th><td>${f(v)}<small>${un}</small></td>${po ? `<td>${f(v == null ? null : v * po[0] / 100)}<small>${un}</small></td>` : ''}</tr>`; };
  J.openSheet(`<div class="cs-hero"><img src="${src(it)}" alt="Photo : ${esc(it.n)}, ${esc(it.b)}"><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <b class="h2 cs-ht">${esc(it.n)}</b>
    <p class="fsub">${esc([it.b, it.q].filter(Boolean).join(' · '))}</p>
    <div class="cs-tags">${it.ns ? `<span class="cs-tag"><span class="nutri n-${it.ns}">${it.ns.toUpperCase()}</span>Nutri-Score</span>` : ''}${it.nv ? `<span class="cs-tag${it.nv === 4 ? ' wn' : ''}">NOVA ${it.nv} · ${NOVA[it.nv].toLowerCase()}</span>` : ''}${G.map(g => `<span class="cs-tag ok">${ic('check')}${esc(g)}</span>`).join('')}</div>
    <div class="cs-kp"><div><b>${fk(it.p)}\u00a0g</b><span>protéines</span></div><div><b>${fk(it.k)}</b><span>kcal</span></div><div><b>${fk(Math.round(ratio(it)))}\u00a0g</b><span>prot. pour 100\u00a0kcal</span></div></div>
    <p class="cs-unit">Pour 100\u00a0${u}${dry ? ' (poids sec)' : ''}</p>
    ${pv ? `<p class="cs-po"><b>${esc(po[1])}</b>${/\d\s?(g|ml)\b/.test(po[1]) ? '' : ` (${fk(po[0])}\u00a0${u})`} : ${fk(pv.k)}\u00a0kcal · ${fk(pv.p)}\u00a0g de protéines${pct != null ? ` · <span class="acc">${pct}\u00a0% de ton objectif du jour</span>` : ''}</p>` : ''}
    ${W.length ? `<div class="cs-wn">${W.map(([t, d]) => `<p><b>${esc(t)}</b>${esc(d)}</p>`).join('')}</div>` : ''}
    ${ty.tip ? `<p class="cs-tip"><span aria-hidden="true">💡</span>${esc(ty.tip)}</p>` : ''}
    <p class="lb ink cs-wl">Où l’acheter</p>
    <div class="cs-where">${shops.map(sh => { const p = it.px && it.px[sh]; return `<div class="cs-w${sh === s ? ' cur' : ''}"><b>${esc(shopName(sh))}</b><span>${p ? `${eur(p[0])}${it.pq ? ` · ${kgTxt(it, p[0])}` : ''}<small>${p[2] ? 'promo · ' : ''}vu en ${esc(monTxt(p[1]))}</small>` : it.o === sh ? 'Marque du magasin' : 'Vu en rayon'}</span></div>`; }).join('')}
      ${partout(it) ? '<p class="cs-pt">Grande marque : dans la plupart des supermarchés.</p>' : ''}</div>
    <button class="btn wide plain cs-addb${on ? ' on' : ''}" id="csaddb" data-act="csAdd" data-c="${c}">${addLbl(on)}</button>
    <button class="ghost wide" data-act="csLog" data-c="${c}" style="margin-top:8px">${ic('food')}Noter dans mon journal</button>
    <details class="nutd"><summary>Valeurs nutritionnelles</summary>
      <table class="ntab"><thead><tr><th></th><th>100\u00a0${u}</th>${po ? `<th>Portion<small>${esc(po[1])}</small></th>` : ''}</tr></thead><tbody>
      ${row('Calories', 'k', '\u00a0kcal', true)}${row('Protéines', 'p', '\u00a0g', true)}${row('Glucides', 'g', '\u00a0g', true)}${row('dont sucres', 's', '\u00a0g')}${row('Lipides', 'l', '\u00a0g', true)}${row('dont saturés', 'ls', '\u00a0g')}${row('Fibres', 'fi', '\u00a0g')}${row('Sel', 'sel', '\u00a0g')}
      </tbody></table></details>
    <p class="src">Photo et valeurs : Open Food Facts · code ${esc(c)}. Prix : Open Prices. Vérifie l’étiquette, les recettes changent.</p>`, 'cs-sh');
}
/* pour le journal : même forme qu'un produit Open Food Facts scanné (nutrition.js offFood) */
function foodOf(it) {
  /* « 2 tranches » (80 g) → l'unité « tranche » de 40 g ; « 1 bol (150 g) » → « bol » (nutrition.js portionUnit) */
  let po = it.po || TY(it.t).po, m = po && /^(\d+)\s+([^\s(]+)/.exec(po[1]);
  if (po && m && +m[1] > 1) po = [Math.round(po[0] / +m[1]), '1 ' + m[2].replace(/s$/, '')];
  return { unit: unit(it), name: it.n + (has(it, 'sec') ? ' (poids sec)' : ''), brand: it.b, src: 'off', code: it.c,
    per: { kcal: it.k, p: it.p, c: it.g, f: it.l, su: it.s ?? null, fi: it.fi ?? null, sel: it.sel ?? null },
    portion: po ? { g: po[0], label: po[1] } : null, img: src(it), nutri: it.ns || '', qty: it.q || '' };
}
function sortSheet() {
  J.openSheet(`<div class="sh"><b class="h2">Trier</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="opts">${sortsFor().map(([k, l]) => `<button class="opt" data-act="csSort" data-k="${k}"><span style="flex:1">${esc(l)}</span>${RS.sort === k ? ic('check') : ''}</button>`).join('')}</div>
    <p class="src">« Les plus populaires » : les plus scannés sur Open Food Facts et les plus relevés en magasin. « Protéines pour les calories » : les grammes de protéines pour 100 kcal. Plus c’est haut, plus le produit nourrit tes muscles sans beaucoup de calories. Prix au kilo : dernier prix relevé${curShop() ? ` chez ${esc(shopName(curShop()))}` : ' (le moins cher des magasins)'}.</p>`);
}
function addText() {
  const i = $('#csadd'); if (!i) return;
  const t = i.value.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!t) { i.focus(); return; }
  CS().list.push({ id: J.uid(), t, done: false }); J.save(true); J.render();
  const j = $('#csadd'); if (j) j.focus();
}
async function share() {
  const L = CS().list; if (!L.length) return;
  const lines = ['Ma liste de courses (J2shape)'];
  const G = new Map();
  for (const x of L) { const it = x.c ? item(x.c) : null, r = it ? TY(it.t).r : ''; if (!G.has(r)) G.set(r, []); G.get(r).push(it ? `${it.n} (${[it.b, it.q].filter(Boolean).join(', ')})` : x.t); }
  for (const r of [...DATA().rayons.map(x => x[0]), '']) {
    const rows = G.get(r); if (!rows) continue;
    const R = DATA().rayons.find(x => x[0] === r);
    lines.push('', R ? `${R[1]} ${R[2]}` : 'Autres', ...rows.map(t => '- ' + t));
  }
  const text = lines.join('\n');
  if (navigator.share) { try { await navigator.share({ title: 'Ma liste de courses', text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); J.toast('Liste copiée : colle-la où tu veux'); } catch (e) { J.toast('Impossible de partager la liste ici'); }
}
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target && ev.target.id === 'csadd') { ev.preventDefault(); addText(); } });

Object.assign(J.A, {
  csShop: el => { CS().shop = el.dataset.s || ''; J.save(); J.render(); },
  csType: el => { RS.t = el.dataset.t || ''; J.render(); },
  csSorts: () => sortSheet(),
  csSort: el => { RS.sort = el.dataset.k; J.closeSheet(); J.render(); },
  csOpen: el => { if (el.dataset.c) openItem(el.dataset.c); },
  csAdd: el => toggle(el.dataset.c),
  csLog: el => { const it = item(el.dataset.c); if (it) N().foodSheet(foodOf(it), { k: N().dkey(Date.now()) }); },
  csAddT: () => addText(),
  csTick: el => { const x = CS().list.find(y => y.id === el.dataset.id); if (!x) return; x.done = !x.done; J.save(true); J.render(); },
  csRm: el => {
    const L = CS().list, i = L.findIndex(y => y.id === el.dataset.id); if (i < 0) return;
    const [x] = L.splice(i, 1); J.save(true); J.render();
    J.toast('Retiré de ta liste', '', { label: 'Annuler', fn: () => { CS().list.splice(Math.min(i, CS().list.length), 0, x); J.save(true); J.render(); } });
  },
  csClear: async () => {
    const n = CS().list.filter(x => x.done).length;
    if (!n || !(await J.ask(`Retirer ${plural(n, 'article')} pris ?`, n > 1 ? 'Ils sortent de ta liste.' : 'Il sort de ta liste.', 'Retirer'))) return;
    CS().list = CS().list.filter(x => !x.done); J.save(true); J.render();
  },
  csShare: () => share()
});

/* onglet Nutrition : une carte vers les courses (sous l'eau) */
const TEASE = ['3329770077003', '3019081239626', '3095757697105'];
function nutCard() {
  const n = listN(), P = TEASE.map(item).filter(Boolean);
  return `<button class="card cs-nut" data-act="nav" data-to="courses"><span class="cs-th" aria-hidden="true">${P.map(it => `<img src="${src(it)}" alt="" loading="lazy" width="46" height="46">`).join('')}</span>
    <span class="cs-nt"><b>Courses saines</b><small>${n ? `Ma liste : ${plural(n, 'article')}` : minor() ? 'Sain et protéiné : quoi acheter, par magasin' : 'Protéiné, pas trop calorique : quoi acheter, par magasin'}</small></span>${ic('right')}</button>`;
}
/* coach : ce qu'il y a dans la liste */
function ctx() {
  const L = CS().list; if (!L.length) return {};
  return { liste_de_courses: L.map(x => { const it = x.c ? item(x.c) : null; return (it ? `${it.n} (${it.b})` : x.t) + (x.done ? ' [pris]' : ''); }), ...(curShop() ? { magasin_choisi: shopName(curShop()) } : {}) };
}
J.VIEWS.courses = vCourses;
J.courses = { nutCard, ctx, item, foodOf, goods, warns, ratio, shows, SHOPS };
})();
