/* J2shape — compte rendu de la semaine (v39, user : « fais en sorte que l'appli, en fin de semaine, fasse un bilan, un compte
   rendu de toute la semaine, et dise quoi améliorer : par exemple dire de dormir plus car la perte de gras sera réduite »).
   - Semaine du lundi au dimanche. Prêt le dimanche dès 18 h : carte en haut de l'accueil jusqu'au mercredi, tant qu'il n'a pas
     été ouvert. Aussi dans Progrès › Bilan, et chaque semaine passée (flèches).
   - #/semaine[/AAAA-MM-JJ du lundi] : en bref (séances, sommeil, bilan calories, poids) ; à améliorer en priorité (3 au plus :
     les chiffres, le pourquoi tiré des études, un objectif chiffré) ; objectifs pour la semaine suivante ; points forts ;
     objectifs de la semaine d'avant (tenus ou pas) ; le détail ; le coach (18 ans et plus, avec l'IA).
   - Règles fixes, sans IA : marche pour tout le monde. Moins de 18 ans : jamais « mange moins » ni « baisse tes calories ».
   - Rien n'est stocké à part db.settings.wkSeen (dernier compte rendu ouvert) : tout est recalculé à partir des données. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk, DF } = J;
const D = () => J.db, N = () => J.nutr, SV = () => J.suivi, L = () => J.sleep;
const DAY = 864e5;
const dk = t => N().dkey(t), today = () => dk(Date.now()), fromKey = k => N().fromKey(k);
const addD = (k, n) => dk(fromKey(k) + n * DAY + 3 * 3600e3);
const monOf = t => dk(J.weekStart(t));
const avg = A => (A.length ? A.reduce((a, b) => a + b, 0) / A.length : null);
const r1 = v => Math.round(v * 10) / 10, r10 = v => Math.round(v / 10) * 10, r100 = v => Math.round(v / 100) * 100;
const minor = () => { const a = N().ageNow(); return a != null && a < 18; };
const sN = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const wdTxt = k => DF.wd.format(fromKey(k)).replace('.', '');
const BIG = ['pecs', 'dos', 'epaules', 'quadri', 'ischios', 'fessiers'];
const wNum = mon => J.isoWeek(fromKey(mon) + 3 * 3600e3);
function rangeTxt(mon) {
  const a = new Date(fromKey(mon)), b = new Date(fromKey(addD(mon, 6)));
  return a.getMonth() === b.getMonth() ? `du ${a.getDate()} au ${DF.short.format(b)}` : `du ${DF.short.format(a)} au ${DF.short.format(b)}`;
}
/* phase (sèche, masse…) pendant la semaine */
function phaseAt(t) {
  const ph = D().phase; if (ph && ph.start <= t) return ph.type;
  const P = (D().phases || []).filter(p => p && p.start <= t && (p.end || 0) >= t - 7 * DAY);
  return P.length ? P[P.length - 1].type : null;
}
/* compte rendu prêt : le dimanche dès 18 h (cette semaine), puis du lundi au mercredi (la semaine d'avant) */
function readyMon(now = new Date()) {
  const wd = (now.getDay() + 6) % 7, cm = monOf(now.getTime());
  if (wd === 6 && now.getHours() >= 18) return cm;
  return wd <= 2 ? addD(cm, -7) : null;
}

/* ---------- le calcul ---------- */
function report(mon, o = {}) {
  const keys = Array.from({ length: 7 }, (_, i) => addD(mon, i)), sun = keys[6], td = today();
  const t0 = fromKey(mon), t1 = fromKey(addD(mon, 7)), cur = mon === monOf(Date.now()), upTo = keys.filter(k => k <= td);
  const done = !cur || new Date().getDay() === 0;   /* semaine finie (ou dimanche) : on peut parler des séances et des jours manqués */
  const ph = phaseAt(Math.min(t1 - 1, Date.now())), mi = minor(), p = D().profile;
  const imp = [], good = [];
  /* entraînement */
  const S = D().sessions.filter(s => s.start >= t0 && s.start < t1);
  const sec = S.reduce((n, s) => n + (s.end - s.start) / 1000, 0), sets = S.reduce((n, s) => n + J.workSets(s), 0);
  const mc = {};
  for (const s of S) for (const it of s.items) { const e = J.exById(it.ex); if (!e || !e.muscle || J.isCar(e)) continue; const n = it.sets.filter(x => x.t !== 'w').length; if (n) mc[e.muscle] = (mc[e.muscle] || 0) + n; }
  const by = J.prPass().by, prs = S.reduce((n, s) => n + ((by[s.id] || {}).count || 0), 0), car = J.carOf(S);
  let pN = 0, pD = 0; const miss = [];
  if (J.plan) for (const k of upTo) { const info = J.plan.doneInfo(k); for (const it of J.plan.dayItems(k)) { const ok = J.plan.isDone(it, info); if (k === td && !ok) continue; pN++; if (ok) pD++; else { const x = J.plan.lab(it); if (x) miss.push({ k, n: x.n }); } } }
  const before = D().sessions.some(s => s.start >= t0 - 28 * DAY && s.start < t0);
  const train = { n: S.length, sec, sets, mc, prs, car, pN, pD };
  if (pN) {
    if (pD >= pN) good.push(`Toutes tes séances prévues faites (${pD}/${pN})`);
    else imp.push({ id: 'plan', pr: pD / pN < 0.75 ? 65 : 40, t: pN - pD > 1 ? `${pN - pD} séances manquées` : '1 séance manquée',
      d: `${pD} sur ${pN} prévues dans ton planning. Manqué : ${miss.slice(0, 3).map(x => `${x.n} (${wdTxt(x.k)})`).join(', ')}${miss.length > 3 ? '…' : ''}.`,
      why: 'C’est la régularité qui fait les résultats : décale une séance manquée au lendemain plutôt que de la sauter, ou prévois moins de séances, mais tiens-les.',
      goal: { k: 'ses', v: pN, t: `Faire tes ${pN} séances prévues` }, act: ['nav', 'plan', 'Mon planning'] });
  } else if (done && before && S.length < 2) {
    imp.push({ id: 'ses', pr: S.length ? 35 : 60, t: S.length ? 'Une seule séance' : 'Aucune séance cette semaine', d: S.length ? '1 séance du lundi au dimanche.' : 'Pas de séance notée du lundi au dimanche.',
      why: 'Même une semaine chargée, 2 séances courtes valent mieux que rien. Remplis ton planning : l’accueil te dira quoi faire chaque jour.', goal: { k: 'ses', v: 2, t: '2 séances au moins' }, act: ['nav', 'plan', 'Mon planning'] });
  }
  if (!pN && S.length >= 2) good.push(`${S.length} séances (${J.dur(sec)} d’entraînement)`);
  if (prs) good.push(prs > 1 ? `${prs} records battus 🏆` : '1 record battu 🏆');
  if (done && sets >= 15) {
    const low = BIG.filter(m => (mc[m] || 0) < 5).sort((a, b) => (mc[a] || 0) - (mc[b] || 0)).slice(0, 3);
    if (low.length) imp.push({ id: 'mus', pr: 25, t: 'Muscles peu travaillés', d: `${low.map(m => `${J.M[m]} : ${sN(mc[m] || 0, 'série', 'séries')}`).join(', ')} cette semaine.`,
      why: 'Les gains montent avec le nombre de séries par muscle et par semaine : moins de 5, c’est le palier qui fait le moins progresser (Schoenfeld 2017).', src: ['schoen17'] });
  }
  /* nutrition (seulement si tu notes tes repas) */
  let food = null;
  const uses = L().lastN(35, sun).some(k => N().dayFood(k).length);
  if (p && uses) {
    const st = SV().stats(7, sun), n = st.ok.length, B = st.ok.map(r => N().balance(r.k)).filter(Boolean);
    food = { n, days: upTo.length, kcal: st.kcal, p: st.p, tgK: st.tgK, tgP: st.tgP, fi: st.fi, fiN: st.fiN, pOk: st.pOk, bal: B.length ? avg(B.map(b => b.now)) : null, plan: B.length ? avg(B.map(b => b.plan)) : null };
    if (n < Math.min(done ? 5 : upTo.length - 1, upTo.length)) imp.push({ id: 'log', pr: 45, t: 'Note tes repas', d: `${sN(n, 'jour bien noté', 'jours bien notés')} sur ${upTo.length}${n < 3 ? ' : pas assez pour juger tes calories et tes protéines' : ''}.`,
      why: 'Les jours oubliés sont souvent ceux où l’on mange le plus : c’est la première cause d’un faux plateau.', goal: { k: 'log', v: 5, t: 'Noter tes repas 5 jours sur 7' } });
    if (n >= 3) {
      if (st.tgP && st.p < st.tgP * 0.85) {
        const gap = Math.round(st.tgP - st.p);
        imp.push({ id: 'prot', pr: 75, t: 'Plus de protéines', d: `${fk(Math.round(st.p))} g par jour en moyenne pour ${fk(Math.round(st.tgP))} g visés (${st.pOk} jour${st.pOk > 1 ? 's' : ''} sur ${n} à l’objectif).`,
          why: `C’est la brique de ton muscle : chez les gens qui font de la muscu, plus de protéines = plus de muscle, jusqu’à environ 1,6 g par kg et par jour (Morton 2018).${ph === 'seche' ? ' En sèche, ce sont elles qui protègent ton muscle.' : ''}`,
          tip: `Il te manque ≈ ${fk(gap)} g par jour : ${gap <= 20 ? 'un skyr ou 2 œufs de plus' : gap <= 40 ? 'un skyr et une portion de poulet, de thon ou de lentilles en plus' : 'des protéines à chaque repas (viande, poisson, œufs, skyr, fromage blanc, lentilles) et une collation protéinée'}.`,
          goal: { k: 'prot', v: Math.round(st.tgP), t: `${fk(Math.round(st.tgP))} g de protéines par jour` }, src: ['morton'], art: 'proteines' });
      } else if (st.tgP) good.push(`Protéines : ${fk(Math.round(st.p))} g par jour`);
      const gapK = st.kcal - st.tgK, tol = Math.max(150, st.tgK * 0.08), bmr = N().bmr(), floorK = p.sex === 'f' ? 1200 : 1500;
      const kMin = (t, pr, d, why, art) => ({ id: 'kcal', pr, t, d, why, goal: { k: 'kcal', v: Math.round(st.tgK), dir: 'min', t: `Manger vers ${fk(r10(st.tgK))} kcal par jour` }, art });
      const eat = `${fk(Math.round(st.kcal))} kcal par jour en moyenne`;
      if (mi && bmr && st.kcal < bmr) imp.push(kMin('Tu ne manges pas assez pour grandir', 100, `${eat}, moins que ce que ton corps brûle au repos (≈ ${fk(Math.round(bmr))}).`, 'Si tu as bien tout noté : remonte tes calories et parles-en à un adulte ou à ton médecin.', 'ados'));
      else if (!mi && st.kcal < floorK) imp.push(kMin(`Moins de ${fk(floorK)} kcal par jour`, 100, `${eat}.`, 'Si tu as bien tout noté : c’est trop bas pour tenir sans perdre de muscle ni dérégler tes hormones.', 'hormones'));
      else if (gapK < -Math.max(250, st.tgK * 0.12)) imp.push(kMin(mi ? 'Mange un peu plus' : 'Tu manges bien moins que ton objectif', 70, `${eat} pour ${fk(Math.round(st.tgK))} visées.`,
        mi ? 'À ton âge, ton corps a besoin d’énergie pour grandir et progresser au sport.' : ph === 'masse' ? 'Pour prendre du muscle, il faut un petit surplus : sans lui, tu progresses moins vite.' : 'Si tu as bien tout noté : ton déficit est plus gros que prévu, donc plus de faim, de fatigue et de muscle perdu.', mi ? 'ados' : 'deficit'));
      else if (!mi && ph === 'seche' && gapK > tol) {
        const share = food.plan != null && food.plan < -50 ? Math.min(100, Math.round(gapK / -food.plan * 100)) : null;
        imp.push({ id: 'kcal', pr: 70, t: 'Au-dessus de ton objectif', d: `${eat} pour ${fk(Math.round(st.tgK))} visées (+${fk(Math.round(gapK))}).`,
          why: share ? `Ça efface ≈ ${share} % de ton déficit prévu (${N().kSign(food.plan)} kcal par jour) : ta sèche avance d’autant moins vite.` : 'Ton déficit fond d’autant.',
          tip: 'Pense à l’huile de cuisson, aux sauces, aux boissons et aux grignotages : note-les aussi.', goal: { k: 'kcal', v: Math.round(st.tgK), dir: 'max', t: `Rester vers ${fk(r10(st.tgK))} kcal par jour` }, art: 'plateau' });
      } else if (!mi && ph === 'masse' && gapK > Math.max(300, st.tgK * 0.12)) {
        imp.push({ id: 'kcal', pr: 50, t: 'Bien au-dessus de ton objectif', d: `${eat} pour ${fk(Math.round(st.tgK))} visées (+${fk(Math.round(gapK))}).`, why: 'Un trop gros surplus fait surtout prendre du gras.', goal: { k: 'kcal', v: Math.round(st.tgK), dir: 'max', t: `Rester vers ${fk(r10(st.tgK))} kcal par jour` } });
      } else if (Math.abs(gapK) <= tol) good.push(`Calories dans l’objectif : ${fk(Math.round(st.kcal))} kcal par jour`);
      const fg = N().fiberGoal();
      if (st.fiN >= 3 && st.fi < fg * 0.7) imp.push({ id: 'fib', pr: 35, t: 'Plus de fibres', d: `${fk(Math.round(st.fi))} g par jour pour ${fg} g conseillés.`, why: 'Elles calent et aident à digérer : légumes, fruits, légumes secs, pain complet.', goal: { k: 'fib', v: fg, t: `${fg} g de fibres par jour` }, src: ['ameli'], art: 'fibres' });
    }
  }
  /* pas et activités */
  const M = D().moves || {}, SP = upTo.map(k => M[k] && M[k].steps).filter(v => v > 0), sg = J.moves ? J.moves.stepGoal() : 10000, acts = upTo.flatMap(k => (M[k] && M[k].acts) || []);
  const steps = { n: SP.length, avg: SP.length ? avg(SP) : null, goal: sg, acts: acts.length, actMin: acts.reduce((s, a) => s + (a.min || 0), 0) };
  if (steps.n >= 3) {
    if (steps.avg < sg * 0.75) {
      const v = Math.min(sg, Math.ceil((steps.avg + 2000) / 500) * 500), add = v - Math.round(steps.avg), kc = J.moves ? J.moves.stepKcal(add) : 0;
      imp.push({ id: 'steps', pr: 50, t: 'Marche plus', d: `${fk(r100(steps.avg))} pas par jour en moyenne pour ${fk(sg)} visés.`,
        why: (ph === 'seche' && kc && !mi ? `En sèche, c’est la dépense la plus facile à ajouter : ${fk(r100(add))} pas de plus ≈ ${fk(kc)} kcal par jour. ` : '') + (mi ? 'Entre 5 et 17 ans, l’OMS conseille en moyenne 60 min d’activité par jour (OMS 2020).' : 'Chez les moins de 60 ans, le risque de mortalité baisse jusqu’à environ 8 000 à 10 000 pas par jour (Paluch 2022).'),
        tip: '2 000 pas, c’est environ 20 min de marche : descendre un arrêt plus tôt, les escaliers, un tour après manger.', goal: { k: 'steps', v, t: `${fk(v)} pas par jour` }, src: [mi ? 'who2020' : 'paluch'] });
    } else if (steps.avg >= sg) good.push(`${fk(r100(steps.avg))} pas par jour en moyenne`);
  }
  /* sommeil (sommeil.js) */
  const sleep = L().range(upTo), sa = L().advice(sleep, { phase: ph });
  for (const x of sa.imp) if (x.id !== 'slLog' || done) imp.push(x);
  good.push(...sa.good);
  /* ressenti (check-in) */
  const FE = SV().FE(), FL = upTo.map(k => FE[k]).filter(Boolean), fa = x => { const V = FL.map(f => f[x]).filter(v => v > 0); return V.length >= 3 ? avg(V) : null; };
  const feel = { n: FL.length, en: fa('en'), fa: fa('fa'), hu: fa('hu'), st: fa('st') };
  if (feel.en != null && feel.en <= 2.2) imp.push({ id: 'energy', pr: 55, t: 'Énergie basse', d: `${fk(r1(feel.en))}/5 en moyenne sur la semaine.`,
    why: ph === 'seche' ? 'En sèche, une énergie à plat qui dure veut souvent dire un déficit trop gros ou trop long : une pause diète d’une semaine aide.' : 'Regarde d’abord ton sommeil et si tu manges assez.', ...(ph === 'seche' && !mi ? { act: ['breakAdd', '', 'Pause diète'] } : {}), art: 'hormones' });
  else if (feel.en != null && feel.en >= 3.8) good.push('Bonne énergie');
  if (ph === 'seche' && feel.fa != null && feel.fa >= 4) imp.push({ id: 'hunger', pr: 45, t: 'Faim forte', d: `${fk(r1(feel.fa))}/5 en moyenne sur la semaine.`, why: 'Mise sur le volume (légumes, fruits, soupes), les protéines et les fibres. Si ça ne passe pas, une pause diète d’une semaine aide.', art: 'pause' });
  if (feel.st != null && feel.st >= 4) imp.push({ id: 'stress', pr: 40, t: 'Stress élevé', d: `${fk(r1(feel.st))}/5 en moyenne sur la semaine.`, why: 'Le stress perturbe le sommeil et la faim, et la balance peut retenir de l’eau. Marche, respire, et garde un déficit modéré cette semaine.' });
  /* poids */
  const W = D().weights.filter(w => w.t >= t0 && w.t < t1), Wp = D().weights.filter(w => w.t >= t0 - 7 * DAY && w.t < t0);
  const weight = { n: W.length, avg: W.length ? avg(W.map(w => w.kg)) : null, chg: null };
  if (W.length >= 2 && Wp.length >= 2) { const a = avg(Wp.map(w => w.kg)); weight.chg = weight.avg - a; }
  const latest = mon === monOf(Date.now()) || mon === monOf(Date.now() - 7 * DAY);
  if (latest && p && !o.lite) {
    const v = SV().verdict(); weight.v = v;
    if (v.lvl === 'red' || v.lvl === 'warn') {
      let x = { id: 'weight', pr: v.lvl === 'red' ? 100 : 80, t: v.t, d: v.d, acts: v.acts, art: v.art };
      if (mi && v.stall) x = { ...x, d: `${v.d.split('.')[0]}. À ton âge, on ne baisse pas les calories : vérifie que tu notes tout, bouge un peu plus et dors bien.`, acts: [['whyOpen', '', 'Pourquoi je ne perds pas ?']] };
      imp.push(x);
    } else if (v.lvl === 'ok') good.push(`Poids : ${v.t.charAt(0).toLowerCase() + v.t.slice(1)}`);
  }
  if ((ph === 'seche' || ph === 'masse') && done && W.length < 3) imp.push({ id: 'weigh', pr: 30, t: 'Pèse-toi plus souvent', d: `${sN(W.length, 'pesée', 'pesées')} cette semaine : avec 3 pesées le matin, l’app voit ta vraie tendance.`, goal: { k: 'weigh', v: 3, t: '3 pesées le matin' }, art: 'pesee', act: ['wAdd', '', 'Noter mon poids'] });
  /* tri : le plus important d'abord, un seul point par sujet */
  const ids = new Set(), I = imp.sort((a, b) => b.pr - a.pr).filter(x => !ids.has(x.id) && ids.add(x.id));
  const top = I.slice(0, 3), goals = top.map(x => x.goal).filter(Boolean);
  const empty = !S.length && !(food && food.n) && !sleep.n && !steps.n && !steps.acts && !W.length && !feel.n;
  const R = { mon, sun, keys, cur, done, ph, train, food, sleep, steps, feel, weight, imp: I, good, top, goals, empty };
  if (!o.lite) { const P = report(addD(mon, -7), { lite: true }); R.prev = P.empty ? [] : P.goals.map(g => ({ ...g, ...evalGoal(g, R) })); }
  return R;
}
/* objectif de la semaine d'avant : tenu cette semaine ? (ok : true, false, ou null si on ne peut pas savoir) */
function evalGoal(g, R) {
  const sl = R.sleep, f = R.food, s = R.steps, t = R.train, na = now => ({ ok: null, now }), S = L();
  switch (g.k) {
    case 'sleep': return sl.n >= 3 ? { ok: sl.h * 60 >= g.v - 10, now: `${S.mTxt(sl.h * 60)} par nuit` } : na('nuits pas assez notées');
    case 'slLog': return { ok: sl.n >= g.v, now: sN(sl.n, 'nuit notée', 'nuits notées') };
    case 'reg': return sl.mad != null && sl.nT >= 4 ? { ok: sl.mad <= 40, now: `à ${S.minTxt(sl.mad)} près en moyenne` } : na('heures pas assez notées');
    case 'prot': return f && f.n >= 3 ? { ok: f.p >= g.v * 0.95, now: `${fk(Math.round(f.p))} g par jour` } : na('repas pas assez notés');
    case 'kcal': return f && f.n >= 3 ? { ok: g.dir === 'max' ? f.kcal <= g.v * 1.04 : f.kcal >= g.v * 0.96, now: `${fk(Math.round(f.kcal))} kcal par jour` } : na('repas pas assez notés');
    case 'fib': return f && f.fiN >= 3 ? { ok: f.fi >= g.v * 0.9, now: `${fk(Math.round(f.fi))} g par jour` } : na('fibres pas assez notées');
    case 'log': return f ? { ok: f.n >= g.v, now: sN(f.n, 'jour noté', 'jours notés') } : na('pas de repas notés');
    case 'ses': return t.pN ? { ok: t.pD >= t.pN, now: `${t.pD}/${t.pN} prévues` } : { ok: t.n >= g.v, now: sN(t.n, 'séance', 'séances') };
    case 'steps': return s.n >= 3 ? { ok: s.avg >= g.v * 0.95, now: `${fk(r100(s.avg))} pas par jour` } : na('pas non notés');
    case 'weigh': return { ok: R.weight.n >= g.v, now: sN(R.weight.n, 'pesée', 'pesées') };
    default: return na('');
  }
}

/* ---------- la page ---------- */
const kv = (l, b, s, cls = '') => `<div class="${cls}"><span>${l}</span><b>${b}</b>${s ? `<small>${s}</small>` : ''}</div>`;
const wy = (c, t, d) => `<div class="wy ${c}"><i aria-hidden="true">${c === 'ok' ? '✓' : c === 'ko' ? '!' : 'i'}</i><div><b>${esc(t)}</b>${d ? `<p>${esc(d)}</p>` : ''}</div></div>`;
const feelW = (x, v) => { const F = SV().FEEL.find(f => f[0] === x); return F && v ? F[2][Math.max(0, Math.min(4, Math.round(v) - 1))].toLowerCase() : ''; };
function hero(R) {
  const t = R.train, sl = R.sleep, f = R.food, wt = R.weight, S = L();
  const K = [
    [t.pN ? `${t.pD}/${t.pN}` : String(t.n), t.pN ? 'séances prévues' : t.n > 1 ? 'séances' : 'séance', t.pN && t.pD < t.pN],
    [sl.n ? S.mTxt(sl.h * 60) : '–', 'sommeil moyen', sl.n && S.lowAvg(sl.h)],
    f && f.n >= 3 && f.bal != null ? [N().kSign(f.bal), f.bal < -10 ? 'déficit / jour' : f.bal > 10 ? 'surplus / jour' : 'équilibre', false]
      : [R.steps.n ? fk(r100(R.steps.avg)) : '–', 'pas / jour', R.steps.n >= 3 && R.steps.avg < R.steps.goal * 0.75],
    [wt.chg != null ? N().sign(wt.chg, 1) : wt.avg != null ? fk(r1(wt.avg)) : '–', wt.chg != null ? 'kg sur la semaine' : 'kg', false]
  ];
  const nT = R.top.length, nR = R.imp.length - nT, nG = R.good.length;
  return `<div class="card wr-hero"><div class="wr-k">${K.map(([b, l, lo]) => `<div class="${lo ? 'lo' : ''}"><b>${esc(b)}</b><span>${esc(l)}</span></div>`).join('')}</div>
    <p class="wr-sum">${nG ? `<b>${nG}</b> point${nG > 1 ? 's' : ''} fort${nG > 1 ? 's' : ''}` : 'Pas encore de point fort'} · ${nT ? `<b>${nT}</b> chose${nT > 1 ? 's' : ''} à améliorer en priorité${nR ? ` (+ ${nR} autre${nR > 1 ? 's' : ''})` : ''}` : 'rien à améliorer 💪'}</p></div>`;
}
function details(R) {
  const t = R.train, f = R.food, sl = R.sleep, s = R.steps, fe = R.feel, wt = R.weight, S = L(), td = today();
  const ms = Object.entries(t.mc).sort((a, b) => b[1] - a[1]), mx = ms.length ? ms[0][1] : 1, k3 = (b, l) => `<div><b>${esc(String(b))}</b><span>${l}</span></div>`;
  let h = '<div class="sec"><span class="lb ink">Le détail</span></div>';
  h += `<div class="card wr-d"><span class="lb">Entraînement</span><div class="kpis3">${k3(t.n, t.n > 1 ? 'séances' : 'séance')}${k3(t.sets, 'séries')}${k3(t.sec ? J.dur(t.sec) : '0', 'au total')}</div>
    ${t.prs ? `<p class="tline">🏆 ${sN(t.prs, 'record battu', 'records battus')}</p>` : ''}${t.car && t.car.sec ? `<p class="tline">+ ${esc(J.CAR.durTxt(t.car.sec))} de cardio${t.car.km ? ' · ' + fk(r1(t.car.km)) + ' km' : ''}</p>` : ''}
    ${ms.length ? `<p class="lb mu-l">Séries par muscle</p><div class="mus">${ms.map(([m, n]) => `<span>${esc(J.M[m] || m)}</span><div class="bar"><i style="width:${Math.round(n / mx * 100)}%"></i></div><b>${n}</b>`).join('')}</div>` : ''}</div>`;
  if (f) h += `<div class="card wr-d"><span class="lb">Nutrition</span><div class="bk">${kv('Calories', f.kcal != null ? fk(Math.round(f.kcal)) : '–', f.kcal != null && f.tgK ? `par jour · objectif ${fk(Math.round(f.tgK))}` : 'par jour')}
    ${kv('Bilan', f.bal != null ? N().kSign(f.bal) : '–', f.bal != null ? `${f.bal < 0 ? 'déficit' : 'surplus'} / jour ≈ ${N().sign(f.bal * 7 / 7700, 2)} kg / sem.` : 'mangé − dépensé')}
    ${kv('Protéines', f.p != null ? fk(Math.round(f.p)) + '<small> g</small>' : '–', f.tgP ? `objectif ${fk(Math.round(f.tgP))} g` : '', f.p != null && f.tgP && f.p < f.tgP * 0.85 ? 'lo' : '')}
    ${kv('Fibres', f.fi != null ? fk(Math.round(f.fi)) + '<small> g</small>' : '–', `objectif ${N().fiberGoal()} g`, f.fi != null && f.fi < N().fiberGoal() * 0.7 ? 'lo' : '')}</div>
    <p class="tline">${sN(f.n, 'jour bien noté', 'jours bien notés')} sur ${f.days}</p></div>`;
  h += `<div class="card wr-d"><div class="lrow"><span class="lb">Sommeil</span><button class="lk" data-act="nav" data-to="sommeil">Mon sommeil ›</button></div>
    ${sl.n ? `<div class="bk">${kv('Moyenne', S.mTxt(sl.h * 60), `${S.recoTxt()} conseillées`, S.lowAvg(sl.h) ? 'lo' : '')}${kv('Dette', sl.debt >= 0.25 ? S.mTxt(sl.debt * 60) : '0', 'sur la semaine', sl.debt >= 2 ? 'lo' : '')}
    ${kv('Coucher', sl.bed != null ? S.hm(sl.bed) : '–', sl.mad != null ? `à ${S.minTxt(sl.mad)} près` : 'en général', sl.mad > 45 ? 'lo' : '')}${kv('Réveil', sl.wake != null ? S.hm(sl.wake) : '–', 'en général')}</div>` : '<p class="tline">Aucune nuit notée cette semaine.</p>'}
    <div class="wr-tl">${S.timeline(R.keys.filter(k => k <= td))}</div></div>`;
  h += `<div class="card wr-d"><span class="lb">Activité</span><div class="bk">${kv('Pas', s.n ? fk(r100(s.avg)) : '–', s.n ? `par jour · objectif ${fk(s.goal)}` : 'non notés', s.n >= 3 && s.avg < s.goal * 0.75 ? 'lo' : '')}${kv('Activités', String(s.acts), s.acts ? `${J.dur(s.actMin * 60)} en tout` : 'foot, vélo, boulot…')}</div></div>`;
  h += `<div class="card wr-d"><span class="lb">Poids et ressenti</span><div class="bk">${kv('Poids', wt.avg != null ? fk(r1(wt.avg)) + '<small> kg</small>' : '–', wt.chg != null ? `${N().sign(wt.chg, 1)} kg vs la semaine d’avant` : sN(wt.n, 'pesée', 'pesées'))}
    ${kv('Énergie', fe.en != null ? fk(r1(fe.en)) + '<small>/5</small>' : '–', fe.en != null ? feelW('en', fe.en) : 'check-in du matin', fe.en != null && fe.en <= 2.2 ? 'lo' : '')}
    ${kv('Faim', fe.fa != null ? fk(r1(fe.fa)) + '<small>/5</small>' : '–', fe.fa != null ? feelW('fa', fe.fa) : '')}${kv('Stress', fe.st != null ? fk(r1(fe.st)) + '<small>/5</small>' : '–', fe.st != null ? feelW('st', fe.st) : '', fe.st != null && fe.st >= 4 ? 'lo' : '')}</div>
    ${wt.v && wt.v.lvl !== 'info' ? `<p class="tline">${esc(wt.v.t)} : ${esc(wt.v.d)}</p>` : ''}</div>`;
  return h;
}
function vSemaine(arg) {
  const cm = monOf(Date.now()), rm = readyMon();
  let mon = /^\d{4}-\d\d-\d\d$/.test(arg || '') ? monOf(fromKey(arg) + 3 * 3600e3) : rm || addD(cm, -7);
  if (mon > cm) mon = cm;
  if (rm && mon === rm && D().settings.wkSeen !== rm) { D().settings.wkSeen = rm; J.save(); }
  const R = report(mon);
  let h = J.head('Compte rendu', '', { back: true, sub: `Semaine ${wNum(mon)} · ${rangeTxt(mon)}${R.cur ? ' · en cours' : ''}` });
  h += J.hook('tip', 'semaine');
  h += `<div class="wr-nav"><button class="ghost sm" data-act="navr" data-to="semaine/${addD(mon, -7)}">${ic('left')}Semaine ${wNum(addD(mon, -7))}</button>${mon < cm ? `<button class="ghost sm" data-act="navr" data-to="semaine/${addD(mon, 7)}">Semaine ${wNum(addD(mon, 7))}${ic('right')}</button>` : '<span></span>'}</div>`;
  if (R.empty) return h + '<div class="card empty"><b>Rien de noté cette semaine</b>Note tes séances, tes repas, tes nuits et tes pas : le compte rendu te dira ce qui va et quoi améliorer.</div>';
  h += hero(R);
  if (R.top.length) h += `<div class="sec"><span class="lb ink">${R.done ? 'À améliorer en priorité' : 'À améliorer pour l’instant'}</span></div>${R.top.map(L().itemCard).join('')}`;
  if (R.goals.length) h += `<div class="card wr-gl"><span class="lb">${R.done ? 'Tes objectifs pour la semaine prochaine' : 'D’ici dimanche'}</span><ol>${R.goals.map(g => `<li>${esc(g.t)}</li>`).join('')}</ol></div>`;
  const rest = R.imp.slice(3);
  if (rest.length) h += `<div class="sec"><span class="lb ink">Autres points</span></div><div class="card"><div class="why">${rest.map(x => wy('ko', x.t, x.d)).join('')}</div></div>`;
  if (R.good.length) h += `<div class="sec"><span class="lb ink">Points forts</span></div><div class="card"><div class="why">${R.good.map(t => wy('ok', t)).join('')}</div></div>`;
  if (R.prev && R.prev.length) {
    const ok = R.prev.filter(g => g.ok === true).length;
    h += `<div class="sec"><span class="lb ink">Objectifs de la semaine d’avant</span><span class="dim" style="font-size:12.5px">${ok}/${R.prev.length} tenu${ok > 1 ? 's' : ''}</span></div><div class="card"><div class="why">${R.prev.map(g => wy(g.ok === true ? 'ok' : g.ok === false ? 'ko' : 'na', g.t, g.now ? (g.ok === null ? g.now : `${R.done ? 'Cette semaine' : 'Pour l’instant'} : ${g.now}`) : '')).join('')}</div></div>`;
  }
  h += details(R);
  if (J.ai && J.ai.offer && J.ai.offer()) h += `<button class="ghost wide" style="margin-top:14px" data-act="wrAsk" data-m="${mon}">${ic('chat')}En parler au coach</button>`;
  h += L().srcList([...new Set(R.imp.flatMap(x => x.src || []))]);
  return h + '<p class="src">Calculé avec tes séances, tes repas, tes nuits, tes pas et tes pesées. Ce sont des repères : en cas de doute sur ta santé, demande l’avis d’un médecin.</p>';
}

/* ---------- accueil, bilan, coach ---------- */
J.on('homeStart', () => {
  const m = readyMon(); if (!m || D().settings.wkSeen === m) return '';
  const R = report(m); if (R.empty) return '';
  const nI = Math.min(3, R.imp.length), nG = R.good.length;
  return `<button class="card pcta wr-h" data-act="nav" data-to="semaine/${m}"><span class="wr-e" aria-hidden="true">📋</span><span class="t"><b>Ton compte rendu de la semaine</b><span>${nG ? `${nG} point${nG > 1 ? 's' : ''} fort${nG > 1 ? 's' : ''} · ` : ''}${nI ? `${nI} chose${nI > 1 ? 's' : ''} à améliorer` : 'rien à redire 💪'}</span></span><span class="go">→</span></button>`;
});
function bilanRows() {
  const rm = readyMon(), m = rm || addD(monOf(Date.now()), -7), R = report(m), S = L(), st = S.range(S.lastN(7)), nI = Math.min(3, R.imp.length);
  const sub = R.empty ? 'Ce qui va, quoi améliorer, tes objectifs' : `${rm && D().settings.wkSeen !== rm ? 'Prêt · ' : ''}Semaine ${wNum(m)} · ${nI ? `${nI} chose${nI > 1 ? 's' : ''} à améliorer` : 'rien à redire'}`;
  return `<div class="opts" style="margin-top:12px"><button class="opt two" data-act="nav" data-to="semaine">${ic('note')}<span style="flex:1">Compte rendu de la semaine<small>${esc(sub)}</small></span>${ic('right')}</button>
    <button class="opt two" data-act="nav" data-to="sommeil">${ic('moon')}<span style="flex:1">Mon sommeil<small>${st.n ? esc(`${S.mTxt(st.h * 60)} par nuit${st.bed != null ? ` · au lit vers ${S.hm(st.bed)}` : ''}`) : 'Tes nuits sur la roue'}</small></span>${ic('right')}</button></div>`;
}
let ask = null;   /* semaine demandée au coach (bouton « En parler au coach »), gardée 15 min pour le contexte */
function ctx() {
  const m = ask && Date.now() - ask.t < 15 * 6e4 ? ask.m : readyMon() || addD(monOf(Date.now()), -7), R = report(m);
  if (R.empty) return {};
  return { compte_rendu_semaine: { semaine: rangeTxt(m), en_cours: R.cur, points_forts: R.good, a_ameliorer: R.imp.slice(0, 6).map(x => `${x.t} : ${x.d}`),
    objectifs_semaine_suivante: R.goals.map(g => g.t), objectifs_semaine_d_avant: (R.prev || []).map(g => `${g.t} → ${g.ok === true ? 'tenu' : g.ok === false ? 'pas tenu' : 'on ne sait pas'}${g.now ? ` (${g.now})` : ''}`) } };
}
Object.assign(J.A, {
  wrAsk: el => {
    const m = el.dataset.m; ask = { m, t: Date.now() };
    J.go('coach');   /* le hash change tout de suite : le message part dans la page du coach (sans clé, elle propose de la régler) */
    if (J.ai.ready()) J.A.cSugg({ textContent: `Fais-moi le compte rendu de ma semaine (${rangeTxt(m)}) : ce qui va, ce qui coince et les 3 choses à changer en priorité la semaine prochaine, avec des objectifs chiffrés.` });
  }
});
J.VIEWS.semaine = vSemaine;
J.week = { report, ctx, readyMon, bilanRows, rangeTxt, evalGoal };
})();
