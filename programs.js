/* J2shape — programmes d'entraînement.
   - 7 programmes poids du corps prêts (débutant → avancé : maison, street workout, muscle-up, figures, sèche, force) ;
   - « Créer mon programme » : 6 choix (objectif, niveau, séances par semaine, durée, matériel, priorité) → programme généré ;
   - « Page blanche » : un nom, puis les séances ajoutées une à une (éditeur de routine) ;
   - IA (18 ans et plus, clé Gemini perso) : demande libre → programme complet, puis « Changer quelque chose » autant de fois qu'on veut.
   Un programme = des routines (une par séance type) + jours conseillés + conseils. Un seul programme « en cours » : l'accueil montre
   sa prochaine séance et « Mettre dans mon planning » remplit la semaine type.
   - partagés par un ami (lien ou ligue, share.js) : même page, « Commencer ce programme » le copie (src 'ami', sh = code du partage, by = pseudo).
   db.programs = [{ id, name, e, src: 'pdc'|'gen'|'ia'|'vide'|'ami', tpl, sh, by, lvl, desc, prog, tips, weeks, wd: [jours, 0 = lundi], dur, mat, rids, start, on }]
   Les routines restent des routines normales (modifiables, partageables) ; un exercice peut y avoir son repos : { ex, sets, reps, rest }. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural, uid } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], WS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const LV = { deb: 'Débutant', inter: 'Intermédiaire', avance: 'Avancé' };
const DAYS = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
const LET = 'ABCDEFGHIJ';
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const pl = (n, one, many) => n + ' ' + (n > 1 ? many : one);
const rl = s => (s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + String(s % 60).padStart(2, '0') : '') : s + ' s');
const rr = it => it.rest > 0 ? it.rest : it.ex && J.restOf ? J.restOf({ ex: it.ex }) : it.nw && J.defRest ? J.defRest({ equip: it.nw.equip, type: it.nw.type }) : 0;   /* exercice « nouveau » : repos par défaut de son type */   /* repos montré : celui de la séance, sinon celui de l'exercice ou des Réglages */
const emoji1 = s => { const m = String(s || '').match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*/u); return m ? m[0] : ''; };
const aiOk = () => !!(J.ai && J.ai.offer());
const shareOk = () => { const a = J.nutr && J.nutr.ageNow ? J.nutr.ageNow() : null; return a == null || a >= 15; };   /* partage en ligne : 15 ans et plus */

/* ---------- programmes prêts : [exercice, séries, reps, repos en s]
   Sans repos : celui des Réglages (3 min, 2 min au poids du corps). Seuls les circuits de la sèche gardent un repos court. ---------- */
const T = (id, e, name, lvl, wd, dur, weeks, mat, desc, prog, S) => ({ id, e, name, lvl, wd, dur, weeks, mat, desc, prog,
  S: S.map(([n, L]) => ({ n, items: L.map(([ex, sets, reps, rest]) => ({ ex, sets, reps, ...(rest ? { rest } : {}) })) })) });
const TPL = [
  T('deb', '🌱', 'Débuter au poids du corps', 'deb', [0, 2, 4], 35, 8, 'Aucun · une table solide',
    'Trois séances full body par semaine pour apprendre les mouvements de base et poser une vraie base de force.',
    'À chaque séance, essaie de faire 1 ou 2 reps de plus. Quand tu atteins le haut de la fourchette sur toutes les séries, passe à la variante plus dure : pompes inclinées → sur les genoux → classiques.',
    [['Full body A', [['air-squat', 3, '12–20'], ['incline-pushup', 3, '8–15'], ['inverted-row', 3, '6–12'], ['glute-bridge', 3, '12–20'], ['plank', 3, '20–40 s']]],
     ['Full body B', [['bw-lunge', 3, '8–12'], ['knee-pushup', 3, '8–15'], ['superman', 3, '10–15'], ['bench-dips', 3, '6–12'], ['hollow', 3, '15–30 s']]],
     ['Full body C', [['wall-sit', 3, '30–60 s'], ['pike-pushup', 3, '5–10'], ['inverted-row', 3, '6–12'], ['bw-calf', 3, '15–25'], ['mountain', 3, '20–30 s']]]]),
  T('maison', '🏠', 'Maison sans matériel', 'inter', [0, 2, 4], 40, 8, 'Aucun · une chaise, une table solide',
    'Tout le corps à la maison, sans barre ni haltères : haut du corps, jambes, et une séance complète plus intense.',
    'Ajoute des reps chaque semaine. Trop facile ? Ralentis la descente (3 secondes), puis passe aux pompes déclinées et au pistol assisté avec un banc plus bas.',
    [['Haut du corps', [['pushup', 4, '10–20'], ['inverted-row', 4, '8–15'], ['pike-pushup', 3, '6–12'], ['bench-dips', 3, '10–15'], ['diamond-pushup', 3, '6–12'], ['hollow', 3, '20–40 s']]],
     ['Jambes et abdos', [['bw-lunge', 4, '10–15'], ['box-pistol', 3, '5–10'], ['glute-bridge', 3, '15–25'], ['bw-calf', 3, '15–25'], ['plank', 3, '40–60 s'], ['side-plank', 2, '20–40 s']]],
     ['Full body intense', [['decline-pushup', 3, '8–15'], ['jump-squat', 3, '8–15'], ['inverted-row', 3, '8–15'], ['superman', 3, '12–15'], ['burpee', 3, '8–12'], ['mountain', 3, '30 s']]]]),
  T('street', '💪', 'Street workout Haut / Bas', 'inter', [0, 1, 3, 4], 50, 10, 'Barre de traction · barres à dips',
    'Quatre séances : deux pour le haut du corps (tirage, poussée), deux pour les jambes. Le classique du street workout.',
    'Quand tu dépasses 12 tractions ou 15 dips propres, ajoute du lest (sac à dos) ou passe à des variantes plus dures (archer, muscle-up).',
    [['Haut A · tirage', [['pullup', 4, '5–10'], ['inverted-row', 3, '8–15'], ['chinup', 3, '5–10'], ['dead-hang', 2, '30–60 s'], ['hollow', 3, '20–40 s']]],
     ['Bas A', [['box-pistol', 3, '5–10'], ['bw-lunge', 3, '10–15'], ['jump-squat', 3, '8–12'], ['glute-bridge', 3, '15–20'], ['bw-calf', 4, '15–25']]],
     ['Haut B · poussée', [['dips', 4, '6–12'], ['pushup', 3, '12–25'], ['pike-pushup', 3, '6–12'], ['diamond-pushup', 2, '8–15'], ['leg-raise', 3, '8–15']]],
     ['Bas B', [['jump-squat', 4, '8–12'], ['box-pistol', 3, '6–10'], ['wall-sit', 3, '45–90 s'], ['superman', 3, '12–15'], ['side-plank', 3, '30–45 s']]]]),
  T('mu', '🎯', 'Objectif premier muscle-up', 'inter', [0, 2, 4], 45, 8, 'Barre de traction · barres à dips · élastique',
    'Pour réussir ton premier muscle-up : traction explosive, transition avec élastique et dips solides.',
    'Le muscle-up arrive souvent vers 10 tractions propres et 15 dips. Prends un élastique plus fin chaque semaine et note tes essais dans « Muscle-up ».',
    [['Traction explosive', [['scap-pullup', 2, '8–10'], ['pullup', 5, '3–6'], ['negative-pullup', 3, '3–5'], ['hollow', 3, '20–30 s']]],
     ['Transition et dips', [['muscle-up-band', 5, '2–4'], ['dips', 4, '8–12'], ['inverted-row', 3, '8–12'], ['leg-raise', 3, '8–12']]],
     ['Force de tirage', [['pullup', 4, '6–10'], ['chinup', 3, '6–10'], ['inverted-row', 3, '10–15'], ['dips', 3, '8–12'], ['dead-hang', 3, '30–45 s']]]]),
  T('skills', '🤸', 'Figures : équilibre, L-sit, planche', 'inter', [0, 2, 4], 45, 10, 'Un mur, une table solide · parallettes en option',
    'Apprends l’équilibre sur les mains, le L-sit et la planche groupée, avec la force qui va avec.',
    'Pour chaque figure, tiens 3 × 15 secondes propres avant de passer à la variante suivante. Travaille les figures en début de séance, quand tu es frais.',
    [['Équilibre', [['wall-handstand', 5, '20–40 s'], ['frog-stand', 4, '10–20 s'], ['pike-pushup', 4, '6–10'], ['hollow', 3, '20–40 s']]],
     ['Planche et L-sit', [['frog-stand', 3, '15–30 s'], ['tuck-planche', 5, '5–15 s'], ['tuck-lsit', 4, '10–20 s'], ['pushup', 3, '10–20']]],
     ['Force de base', [['decline-pushup', 4, '8–15'], ['inverted-row', 4, '8–12'], ['pike-pushup', 3, '8–12'], ['hollow', 3, '30–45 s'], ['superman', 3, '12–15']]]]),
  T('seche', '🔥', 'Sèche : circuits express', 'deb', [0, 1, 3, 5], 25, 6, 'Aucun',
    'Quatre circuits courts et intenses, avec très peu de repos, pour brûler un maximum en peu de temps.',
    'Ce qui fait perdre le gras, c’est surtout ton alimentation : suis ton objectif de calories dans Nutrition. Chaque semaine, essaie de faire quelques reps de plus dans le même temps.',
    [['Circuit cardio', [['burpee', 4, '8–12', 30], ['jump-squat', 4, '12–15', 30], ['mountain', 4, '30 s', 30], ['pushup', 4, '8–15', 30]]],
     ['Circuit jambes', [['air-squat', 4, '20', 30], ['bw-lunge', 4, '12–16', 30], ['glute-bridge', 4, '15–20', 30], ['wall-sit', 3, '30–45 s', 30]]],
     ['Circuit haut + abdos', [['pushup', 4, '8–15', 30], ['inverted-row', 4, '8–12', 30], ['bench-dips', 3, '10–15', 30], ['mountain', 3, '30 s', 30], ['plank', 3, '30–45 s', 30]]],
     ['HIIT total', [['burpee', 5, '10', 45], ['mountain', 5, '30 s', 30], ['jump-squat', 5, '12', 30], ['hollow', 3, '20–30 s', 30]]]]),
  T('force', '🏆', 'Force avancée au poids du corps', 'avance', [0, 1, 3, 4], 60, 10, 'Barre de traction · barres à dips · lest en option',
    'Pour les confirmés : tractions et dips lourds, pistol, nordic, et les figures de force (front lever, planche, équilibre).',
    'Ajoute du lest aux tractions et aux dips dès que tu dépasses 8 reps. Pour les figures, tiens 3 × 15 s propres avant la variante suivante.',
    [['Tirage lourd', [['pullup', 5, '3–6'], ['tuck-front-lever', 4, '8–15 s'], ['muscle-up', 4, '1–3'], ['chinup', 3, '6–10'], ['leg-raise', 3, '10–15']]],
     ['Jambes', [['pistol', 4, '4–8'], ['nordic', 4, '3–6'], ['jump-squat', 4, '6–8'], ['glute-bridge', 3, '10–15'], ['bw-calf', 4, '15–20']]],
     ['Poussée lourde', [['dips', 5, '5–8'], ['hspu', 4, '3–6'], ['archer-pushup', 3, '5–10'], ['l-sit', 4, '10–20 s']]],
     ['Figures', [['handstand', 6, '15–30 s'], ['tuck-planche', 5, '8–15 s'], ['tuck-front-lever', 4, '10–15 s'], ['hollow', 3, '30–60 s']]]])
];
const tplDraft = t => ({ src: 'pdc', tpl: t.id, name: t.name, e: t.e, lvl: t.lvl, desc: t.desc, prog: t.prog, tips: [], weeks: t.weeks, wd: t.wd.slice(), dur: t.dur, mat: t.mat,
  S: t.S.map(s => ({ n: s.n, items: s.items.map(x => ({ ...x })) })) });

/* ---------- création guidée : schémas de mouvement × niveau × matériel ---------- */
const NEED = { pullup: ['barre'], chinup: ['barre'], 'negative-pullup': ['barre'], 'scap-pullup': ['barre'], 'band-pullup': ['barre', 'elas'], 'muscle-up': ['barre'],
  'muscle-up-band': ['barre', 'elas'], 'tuck-front-lever': ['barre'], 'leg-raise': ['barre'], 'dead-hang': ['barre'], dips: ['para'] };
const okMat = (id, m) => (NEED[id] || []).every(x => m.includes(x));
const LAD = {   /* [débutant, intermédiaire, avancé], du plus important au moins important */
  pushH: [['incline-pushup', 'knee-pushup'], ['pushup', 'diamond-pushup', 'decline-pushup'], ['archer-pushup', 'decline-pushup', 'diamond-pushup']],
  pushV: [['pike-pushup'], ['pike-pushup', 'wall-handstand'], ['hspu', 'pike-pushup']],
  dips: [['bench-dips'], ['dips'], ['dips']],   /* sans barres à dips : dips sur banc */
  pullV: [['band-pullup', 'negative-pullup', 'scap-pullup'], ['pullup', 'chinup'], ['pullup', 'chinup', 'muscle-up']],
  pullH: [['inverted-row'], ['inverted-row'], ['inverted-row']],
  knee: [['air-squat', 'bw-lunge', 'wall-sit'], ['bw-lunge', 'box-pistol', 'jump-squat'], ['pistol', 'jump-squat', 'box-pistol']],
  hip: [['glute-bridge', 'superman'], ['glute-bridge', 'superman'], ['nordic', 'glute-bridge']],
  calf: [['bw-calf'], ['bw-calf'], ['bw-calf']],
  core: [['plank', 'hollow', 'side-plank'], ['hollow', 'leg-raise', 'side-plank'], ['l-sit', 'leg-raise', 'hollow']],
  cardio: [['mountain', 'jump-squat'], ['burpee', 'mountain'], ['burpee', 'mountain']],
  skill: [['frog-stand', 'wall-handstand'], ['frog-stand', 'wall-handstand', 'tuck-lsit', 'tuck-front-lever'], ['tuck-planche', 'handstand', 'tuck-front-lever', 'l-sit']]
};
const FALL = { pullV: 'pullH', dips: 'pushH', skill: 'core' };   /* sans barre : rowing sous une table, pompes… */
const FB = [['knee', 'pushH', 'pullV', 'hip', 'pushV', 'core', 'pullH', 'calf'], ['knee', 'pullV', 'pushH', 'hip', 'dips', 'core', 'pullH', 'calf'], ['knee', 'pushH', 'pullH', 'hip', 'pushV', 'core', 'pullV', 'cardio']];
const UP = ['pullV', 'pushH', 'pullH', 'pushV', 'dips', 'core', 'pushH', 'pullV'], LOW = ['knee', 'hip', 'knee', 'calf', 'core', 'cardio', 'hip', 'core'];
const PUSH = ['pushH', 'dips', 'pushV', 'pushH', 'core', 'pushV', 'core'], PULL = ['pullV', 'pullH', 'pullV', 'core', 'hip', 'pullH', 'core'], LEGS = ['knee', 'hip', 'knee', 'calf', 'core', 'hip', 'cardio'];
const SPLIT = {
  2: [['Full body A', FB[0]], ['Full body B', FB[1]]],
  3: [['Full body A', FB[0]], ['Full body B', FB[1]], ['Full body C', FB[2]]],
  4: [['Haut A', UP], ['Bas A', LOW], ['Haut B', UP], ['Bas B', LOW]],
  5: [['Poussée', PUSH], ['Tirage', PULL], ['Jambes', LEGS], ['Haut', UP], ['Bas', LOW]],
  6: [['Poussée A', PUSH], ['Tirage A', PULL], ['Jambes A', LEGS], ['Poussée B', PUSH], ['Tirage B', PULL], ['Jambes B', LEGS]]
};
const UPPER = new Set(['pushH', 'pushV', 'dips', 'pullV', 'pullH']), LOWER = new Set(['knee', 'hip', 'calf']);
const FOCUS = { haut: ['pushH', 'pullV'], bas: ['knee', 'hip'], abdos: ['core', 'core'] };
const GOAL = {
  muscle: { e: '💪', l: '💪 Muscle', n: 'Muscle au poids du corps', s: [4, 3], c: 1, w: 8,
    p: 'Vise le haut de la fourchette sur toutes les séries, puis passe à la variante plus dure ou ralentis la descente (3 secondes). Garde 1 ou 2 reps en réserve.' },
  force: { e: '🏋️', l: '🏋️ Force', n: 'Force au poids du corps', s: [5, 3], c: 0, w: 8,
    p: 'Peu de reps, beaucoup de repos. Quand tu fais le haut de la fourchette, passe à la variante plus dure ou ajoute du lest (sac à dos).' },
  seche: { e: '🔥', l: '🔥 Sèche', n: 'Sèche au poids du corps', s: [4, 3], r: 30, c: 2, w: 6,
    p: 'Enchaîne avec très peu de repos. Chaque semaine, quelques reps de plus. Pour perdre du gras, suis ton objectif de calories dans Nutrition.' },
  skills: { e: '🤸', l: '🤸 Figures', n: 'Figures et force', s: [4, 3], c: 1, w: 10,
    p: 'Travaille les figures en début de séance, quand tu es frais. Tiens 3 × 15 s propres avant de passer à la variante suivante.' }
};
const REP = {   /* [force, muscle, sèche] ; sinon selon le type */
  pushup: ['6–12', '10–20', '12–25'], 'diamond-pushup': ['5–8', '8–15', '10–20'], 'decline-pushup': ['5–8', '8–15', '10–20'], 'inverted-row': ['6–10', '8–15', '10–20'],
  pullup: ['3–6', '5–10', '6–12'], chinup: ['3–6', '5–10', '6–12'], dips: ['4–8', '6–12', '8–15'], 'muscle-up': ['1–3', '2–4', '2–4'], 'muscle-up-band': ['2–4', '3–6', '3–6'],
  'negative-pullup': ['3–5', '3–6', '4–6'], 'scap-pullup': ['6–10', '8–12', '10–15'], 'band-pullup': ['4–8', '6–12', '8–12'], hspu: ['2–5', '3–8', '4–8'],
  pistol: ['3–6', '5–8', '5–10'], nordic: ['2–5', '3–6', '3–6'], 'archer-pushup': ['4–6', '5–10', '6–10'], 'box-pistol': ['4–8', '6–10', '8–12'],
  'air-squat': ['15–20', '15–25', '20–30'], 'bw-calf': ['15–20', '15–25', '20–30'], 'glute-bridge': ['10–15', '12–20', '15–25'], superman: ['10–12', '12–15', '15–20'],
  'bw-lunge': ['8–10', '10–15', '12–16'], burpee: ['6–10', '8–12', '10–15'], 'jump-squat': ['6–8', '8–12', '12–15'], 'leg-raise': ['6–10', '8–15', '10–15'],
  'incline-pushup': ['8–12', '10–20', '12–20'], 'knee-pushup': ['8–12', '10–20', '12–20'], 'bench-dips': ['8–12', '10–15', '12–20'], 'pike-pushup': ['5–8', '6–12', '8–12'],
  'frog-stand': ['10–20 s', '15–30 s', '15–30 s'], 'wall-handstand': ['20–40 s', '30–45 s', '30 s'], handstand: ['10–20 s', '15–30 s', '15–30 s'],
  'tuck-planche': ['5–10 s', '8–15 s', '8–15 s'], 'tuck-front-lever': ['5–10 s', '8–15 s', '8–15 s'], 'l-sit': ['5–10 s', '10–20 s', '10–20 s'], 'tuck-lsit': ['10–15 s', '10–20 s', '15–20 s'],
  plank: ['30–45 s', '30–60 s', '30–45 s'], 'side-plank': ['20–30 s', '20–40 s', '30 s'], 'wall-sit': ['45–60 s', '45–90 s', '45 s'], mountain: ['30 s', '30–45 s', '30–45 s'],
  'dead-hang': ['20–40 s', '30–60 s', '30–45 s'], hollow: ['15–30 s', '20–40 s', '20–30 s']
};
const SKILL = new Set(['frog-stand', 'wall-handstand', 'handstand', 'tuck-planche', 'tuck-front-lever', 'l-sit', 'tuck-lsit']);
/* exercices principaux possibles (le reste : accessoires, jamais en tête de séance avec 5 séries) */
const MAINP = new Set(['pushH', 'pullV', 'pullH', 'dips', 'pushV', 'knee']);
const ACC = new Set(['superman', 'bw-calf', 'mountain', 'side-plank', 'plank', 'hollow', 'dead-hang', 'scap-pullup', 'burpee', 'crunch', 'wall-sit']);
const MAT = { barre: 'barre de traction', para: 'barres à dips', elas: 'élastique' };
function pick(pat, L, m, used, rot) {
  for (let p = pat, k = 0; p && k < 3; p = FALL[p], k++)
    for (const lv of [L, L - 1, L + 1, L - 2, L + 2]) {
      const C = ((LAD[p] || [])[lv] || []).filter(id => okMat(id, m) && !used.has(id));
      if (C.length) return C[rot % C.length];
    }
  return null;
}
function gen(c) {
  const G = GOAL[c.g], L = { deb: 0, inter: 1, avance: 2 }[c.l], n = c.n, N = { 20: 4, 30: 5, 45: 6, 60: 7 }[c.t] + (c.g === 'seche' ? 1 : 0);
  const S = SPLIT[n].map(([name, pats], si) => {
    let P = pats.slice();
    if (c.f !== 'eq') {
      const top = P.slice(0, 3), up = top.every(x => UPPER.has(x) || x === 'core'), low = top.every(x => LOWER.has(x) || x === 'core');
      if (!(c.f === 'haut' && low) && !(c.f === 'bas' && up)) P.splice(1, 0, FOCUS[c.f][si % 2]);
    }
    if (c.g === 'seche') P = ['cardio', ...P.slice(0, 2), 'cardio', ...P.slice(2)];
    if (c.g === 'skills') P = ['skill', 'skill', ...P];
    /* variété : en full body, chaque séance prend une autre variante ; sinon la 2e « Haut » prend la variante suivante */
    const rot = n <= 3 ? si : SPLIT[n].slice(0, si).filter(x => x[1] === pats).length;
    const used = new Set(), items = [];
    let mains = 0;
    for (const pat of P) {
      if (items.length >= N) break;
      const id = pick(pat, pat === 'pushH' && c.g === 'force' ? Math.min(2, L + 1) : L, c.m, used, rot); if (!id) continue;   /* force : pompes plus dures */
      used.add(id);
      const e = J.exById(id), sk = SKILL.has(id) && (c.g === 'skills' || pat === 'skill'), acc = ACC.has(id) || !MAINP.has(pat) || e.type === 'dur', main = !sk && !acc && mains < 2;
      if (main) mains++;
      const reps = (REP[id] || (e.type === 'dur' ? ['15–30 s', '20–40 s', '30 s'] : ['4–8', '8–15', '12–20']))[c.g === 'skills' ? 1 : G.c];
      const sets = sk ? (L ? 5 : 4) : main ? G.s[0] - (L ? 0 : 1) : G.s[1];
      items.push({ ex: id, sets: Math.max(2, sets), reps, ...(G.r ? { rest: G.r } : {}) });   /* repos des Réglages, sauf circuits de la sèche */
    }
    /* peu d'exercices possibles avec ce matériel : une série de plus sur les premiers pour garder la durée */
    for (let i = 0, miss = N - items.length; i < miss && i < items.length; i++) items[i].sets = Math.min(6, items[i].sets + 1);
    return { n: name, items };
  });
  const mt = c.m.length ? c.m.map(x => MAT[x]).join(', ') : 'sans matériel';
  return { src: 'gen', name: G.n, e: G.e, lvl: c.l, weeks: G.w, wd: DAYS[n].slice(), dur: c.t, prog: G.p, tips: [], S, gc: { ...c, m: c.m.slice() },
    desc: `${n} séances par semaine de ${c.t} min, niveau ${LV[c.l].toLowerCase()}, ${mt}${c.f !== 'eq' ? ', priorité ' + { haut: 'haut du corps', bas: 'jambes', abdos: 'abdos' }[c.f] : ''}.`,
    mat: c.m.length ? J.cap(mt) : 'Aucun · une table solide' };
}
/* niveau d'après les records : pompes, tractions, dips */
function guessLvl() {
  const B = J.prPass().best, mx = id => Math.max((B[id] && B[id].r) || 0, ...D().maxes.filter(m => m.ex === id).map(m => m.r || 0));
  const pu = Math.max(mx('pushup'), mx('decline-pushup')), pl = Math.max(mx('pullup'), mx('chinup')), dp = mx('dips');
  if (pu >= 30 || pl >= 10 || dp >= 20) return 'avance';
  if (pu >= 10 || pl >= 3 || dp >= 8) return 'inter';
  return pu || pl || dp || D().sessions.length ? 'deb' : null;
}

/* ---------- données ---------- */
const PR = () => D().programs;
const rt = id => D().routines.find(r => r.id === id);
const clean = p => { p.rids = p.rids.filter(id => rt(id)); return p; };
const active = () => { const p = PR().find(x => x.on); return p ? clean(p) : null; };
const progOf = rid => PR().find(p => p.rids.includes(rid)) || null;
function stats(p) {
  const set = new Set(p.rids), S = D().sessions.filter(s => set.has(s.routine) && s.start >= p.start), last = S[S.length - 1];
  let next = p.rids[0];
  if (last) next = p.rids[(p.rids.indexOf(last.routine) + 1) % p.rids.length];
  if (J.plan) {   /* séance du programme prévue aujourd'hui et pas encore faite : c'est elle */
    const k = J.nutr.dkey(Date.now()), info = J.plan.doneInfo(k), it = J.plan.dayItems(k).find(x => x.k === 'r' && set.has(x.id) && !J.plan.isDone(x, info));
    if (it) next = it.id;
  }
  const wk = Math.floor((Date.now() - p.start) / 6048e5) + 1;
  return { done: S.length, next, wk, over: wk > p.weeks, today: !!last && J.dayStart(last.start) === J.dayStart(Date.now()) };
}
const asDraft = p => ({ ...p, S: p.rids.map(rt).filter(Boolean).map(r => ({ n: r.name, rid: r.id, items: r.items.map(x => ({ ex: x.ex, sets: x.sets, reps: x.reps || '', rest: x.rest || 0 })) })) });
const normWd = (wd, n) => { const d = [...new Set((wd || []).filter(i => Number.isInteger(i) && i >= 0 && i < 7))].sort(); return d.length ? d : (DAYS[Math.min(7, Math.max(1, n))] || DAYS[3]).slice(); };
const meta = d => ({ name: clip(d.name, 40) || 'Mon programme', e: emoji1(d.e) || '📋', src: d.src || 'vide', tpl: d.tpl || null, sh: d.sh || null, by: clip(d.by, 20), lvl: d.lvl in LV ? d.lvl : 'inter',
  desc: clip(d.desc, 400), prog: clip(d.prog, 500), tips: (d.tips || []).map(t => clip(t, 200)).filter(Boolean).slice(0, 5),
  weeks: Math.min(16, Math.max(1, Math.round(d.weeks) || 8)), wd: normWd(d.wd, d.S.length), dur: d.dur || 0, mat: clip(d.mat, 80) });
/* un seul programme en cours : les séances des autres quittent le planning */
function solo(p) { for (const x of PR()) if (x !== p) { x.on = false; } p.on = true; unplan(PR().filter(x => x !== p).flatMap(x => x.rids)); }
function unplan(ids) {
  const P = D().plan, S = new Set(ids);
  P.week = P.week.map(L => L.filter(it => !(it.k === 'r' && S.has(it.id))));
  P.one = P.one.filter(it => !(it.k === 'r' && S.has(it.id)));
}
/* enregistre un brouillon : nouveaux exercices (IA), routines, programme (ou remplace les séances d'un programme existant) */
function commit(d) {
  const db = D();
  const mk = it => {
    if (it.ex && db.exercises.some(e => e.id === it.ex)) return it.ex;
    const nw = it.nw; if (!nw) return null;
    const same = db.exercises.find(e => J.norm(e.name) === J.norm(nw.name)); if (same) return same.id;
    const id = 'c-' + uid();
    db.exercises.push({ id, name: nw.name, muscle: nw.muscle, equip: nw.equip, type: nw.type, rest: null, custom: true, note: '' }); J.bumpRev();
    return id;
  };
  const mkR = s => ({ id: uid(), name: clip(s.n, 40) || 'Séance', items: s.items.map(it => { const ex = mk(it); return ex ? { ex, sets: it.sets, reps: it.reps || '', ...(it.rest > 0 ? { rest: it.rest } : {}) } : null; }).filter(Boolean) });
  let p = d.replace && PR().find(x => x.id === d.replace);
  if (p) {   /* mêmes routines (historique et planning gardés), contenu remplacé */
    const old = p.rids.slice(), rids = [];
    d.S.forEach((s, i) => {
      const r = mkR(s);
      if (old[i]) { r.id = old[i]; const k = db.routines.findIndex(x => x.id === r.id); if (k >= 0) db.routines[k] = r; else db.routines.push(r); } else db.routines.push(r);
      rids.push(r.id);
    });
    const gone = old.slice(d.S.length);
    db.routines = db.routines.filter(r => !gone.includes(r.id)); unplan(gone);
    Object.assign(p, meta(d), { rids });
  } else {
    const rs = d.S.map(mkR); db.routines.push(...rs);
    p = { id: uid(), ...meta(d), rids: rs.map(r => r.id), start: Date.now(), on: true };
    PR().push(p); solo(p);
  }
  J.save(true);
  return p;
}
/* semaine type : les jours choisis reçoivent les séances dans l'ordre (le sport noté ces jours-là est gardé) */
function toPlan(p, days) {
  const W = D().plan.week, all = new Set(PR().flatMap(x => x.rids));
  for (let i = 0; i < 7; i++) W[i] = W[i].filter(it => !(it.k === 'r' && all.has(it.id)));
  days.forEach((d, i) => { W[d] = W[d].filter(it => it.k === 'a'); W[d].push({ k: 'r', id: p.rids[i % p.rids.length] }); });
  if (!D().plan.since) D().plan.since = J.nutr.dkey(Date.now());
  p.wd = days.slice();
  J.save(true);
}

/* ---------- affichage ---------- */
let draft = null, shown = null, planNext = null, gc = null;
/* « Créer mon programme » reprend les choix de la dernière fois (db.settings.pgc) : rien à recocher */
function gcLoad() {
  const s = D().settings.pgc || {}, ok = (v, L, d) => L.includes(v) ? v : d;
  return { g: ok(s.g, Object.keys(GOAL), 'muscle'), l: ok(s.l, Object.keys(LV), guessLvl() || 'deb'), n: ok(s.n, [2, 3, 4, 5, 6], 3), t: ok(s.t, [20, 30, 45, 60], 45),
    m: Array.isArray(s.m) ? s.m.filter(x => x in MAT) : [], f: ok(s.f, ['eq', 'haut', 'bas', 'abdos'], 'eq') };
}
const lvB = l => `<i class="lv ${l}">${LV[l] || ''}</i>`;
const tplCard = t => `<button class="card pg-t" data-act="nav" data-to="prog/tpl/${t.id}"><span class="e" aria-hidden="true">${t.e}</span><span class="t"><b>${esc(t.name)}</b>
  <span class="m">${lvB(t.lvl)}${t.wd.length} séances/sem · ${t.dur} min</span><span>${esc(t.mat)}</span></span>${ic('right')}</button>`;
function myCard(p) {
  clean(p); const st = stats(p);
  return `<button class="card pg-t ${p.on ? 'on' : ''}" data-act="nav" data-to="prog/${p.id}"><span class="e" aria-hidden="true">${esc(p.e)}</span><span class="t"><b>${esc(p.name)}</b>
    <span class="m">${p.on ? `<i class="lv on">En cours</i>${st.over ? 'Terminé 🎉' : `Semaine ${st.wk}/${p.weeks}`}` : '<i class="lv">En pause</i>'} · ${plural(p.rids.length, 'séance')}</span>
    <span>${pl(st.done, 'séance faite', 'séances faites')}${p.src === 'ia' ? ' · créé avec l’IA' : p.src === 'gen' ? ' · créé par toi' : p.src === 'ami' && p.by ? ' · de ' + esc(p.by) : ''}</span></span>${ic('right')}</button>`;
}
function vList() {
  const mine = PR().slice().sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0) || b.start - a.start);
  return J.head('Programmes', '', { back: true, sub: 'Prêts à l’emploi, créés par toi ou par l’IA' }) + J.hook('tip', 'prog')
    + `<div class="pg-new"><button class="card pg-c" data-act="pgNew"><span class="e" aria-hidden="true">✏️</span><span class="t"><b>Créer mon programme</b><span>6 choix et il est prêt</span></span>${ic('right')}</button>
      ${aiOk() ? `<button class="card pg-c ai" data-act="pgAI"><span class="e" aria-hidden="true">✨</span><span class="t"><b>Créer avec l’IA</b><span>Dis ce que tu veux, elle le construit</span></span>${ic('right')}</button>` : ''}
      <button class="lk pg-blank" data-act="pgBlank">ou partir d’une page blanche</button></div>`
    + (mine.length ? `<div class="sec"><span class="lb ink">Mes programmes</span></div><div class="stack">${mine.map(myCard).join('')}</div>` : '')
    + lgList()
    + `<div class="sec"><span class="lb ink">Programmes poids du corps</span><span class="dim" style="font-size:12.5px">${TPL.length} programmes</span></div><div class="stack">${TPL.map(tplCard).join('')}</div>`;
}
/* programmes partagés dans mes ligues (liste gardée par la page de la ligue / le classement) */
function lgList() {
  const me = J.ranks && J.ranks.lg ? J.ranks.lg.me() : '', seen = new Set(), L = [];
  for (const l of D().leagues || []) if (!l.gone && !l.out) for (const q of l.sh || []) if (q.k === 'prog' && q.by !== me && !seen.has(q.sh)) { seen.add(q.sh); L.push({ ...q, lg: l.n }); }
  if (!L.length) return '';
  L.sort((a, b) => b.t - a.t);
  return `<div class="sec"><span class="lb ink">Partagés dans tes ligues</span></div><div class="stack">${L.slice(0, 12).map(q => { const got = PR().some(p => p.sh === q.sh);
    return `<button class="card pg-t" data-act="nav" data-to="partage/${q.sh}"><span class="e" aria-hidden="true">${esc(q.e || '📋')}</span><span class="t"><b>${esc(q.ti)}</b>
      <span>par ${esc(q.n || 'un membre')} · ${esc(q.lg)}${got ? ' · déjà chez toi ✓' : ''}</span></span>${ic('right')}</button>`; }).join('')}</div>`;
}
function sessCard(s, i, p) {
  const nw = s.items.some(it => !it.ex);
  return `<div class="card pg-s"><div class="pg-sh"><span class="n" aria-hidden="true">${LET[i] || i + 1}</span><b class="h2">${esc(s.n)}</b>${p ? `<button class="icb" data-act="nav" data-to="r/${s.rid}" aria-label="Modifier ${esc(s.n)}">${ic('edit')}</button>` : ''}</div>
    <ol class="pg-ex">${s.items.map(it => { const e = it.ex ? J.exById(it.ex) : null; return `<li>${e ? `<button class="x" data-act="exHow" data-id="${e.id}">${esc(e.name)}</button>` : `<span class="x">${esc(it.nw.name)} <i class="nw">nouveau</i></span>`}
      <span class="r">${it.sets} × ${esc(it.reps || '?')}</span>${rr(it) ? `<small>repos ${rl(rr(it))}</small>` : '<small></small>'}</li>`; }).join('') || '<li class="emp">Aucun exercice pour l’instant</li>'}</ol>
    ${p ? `<button class="ghost wide" data-act="start" data-id="${s.rid}">Démarrer cette séance</button>` : nw ? '<p class="src" style="margin-top:6px">« nouveau » : exercice ajouté à ta liste quand tu enregistres.</p>' : ''}</div>`;
}
function page(d, p, o = {}) {
  shown = d;
  const src = p ? asDraft(clean(p)) : d, n = src.S.length;
  const sub = n ? `${src.src === 'vide' ? '' : lvB(src.lvl)}${plural(n, 'séance')} différente${n > 1 ? 's' : ''}${src.dur ? ' · ' + src.dur + ' min' : ''} · ${plural(src.weeks, 'semaine')}` : 'Aucune séance pour l’instant : ajoute la première.';
  let h = J.head(`${esc(src.e)} ${esc(src.name)}`, '', { back: true, small: esc(src.name), sub }) + (o.pre || '');
  if (p) {
    const st = stats(p), nx = rt(st.next);
    if (p.on && nx) h += `<div class="card pg-run"><div class="lrow"><span class="lb">${st.over ? 'Programme terminé 🎉' : `Semaine ${st.wk} sur ${p.weeks}`}</span><span class="dim" style="font-size:12.5px">${pl(st.done, 'séance faite', 'séances faites')}</span></div>
      <div class="gs-bar"><i style="width:${Math.min(100, Math.round((Date.now() - p.start) / (p.weeks * 6048e5) * 100))}%"></i></div>
      ${st.over ? '<p class="tx">Bravo ! Recommence avec des variantes plus dures, ou crée un nouveau programme.</p>' : ''}
      <p class="pg-nx">${st.today ? 'Séance faite aujourd’hui 💪 · ' : ''}Prochaine séance : <b>${esc(nx.name)}</b></p>
      <button class="btn wide" data-act="start" data-id="${nx.id}">Démarrer « ${esc(nx.name)} »</button></div>`;
    else if (!p.on) h += `<button class="btn wide pg-on" data-act="pgOn" data-id="${p.id}">Reprendre ce programme</button>`;
  } else {
    const had = (src.tpl && PR().find(x => x.tpl === src.tpl)) || (src.sh && PR().find(x => x.sh === src.sh));
    if (o.own) h += `<button class="btn wide pg-use" data-act="nav" data-to="prog/${o.own.id}">Voir mon programme</button>`;
    /* déjà dans tes programmes : on y va (avant : « Commencer » créait un 2e programme et des routines en double) */
    else if (had && !src.replace) h += `<button class="btn wide pg-use" ${had.on ? `data-act="nav" data-to="prog/${had.id}">Voir mon programme` : `data-act="pgOn" data-id="${had.id}">Reprendre ce programme`}</button><p class="src pg-had">Tu l’as déjà dans tes programmes.</p>`;
    else {
      h += `<button class="btn wide pg-use" data-act="pgUse">${src.replace ? 'Enregistrer les changements' : 'Commencer ce programme'}</button>`;
      if (had) h += `<button class="lk pg-had" data-act="nav" data-to="prog/${had.id}">Tu l’as déjà dans tes programmes : le voir</button>`;
      else if (src.src === 'ami' && active()) h += `<p class="src pg-had">Ton programme « ${esc(active().name)} » sera mis en pause.</p>`;
    }
  }
  if (src.desc || src.mat || n) h += `<div class="card pg-info">${src.desc ? `<p>${esc(src.desc)}</p>` : ''}
    <dl>${src.mat ? `<div><dt>Matériel</dt><dd>${esc(src.mat)}</dd></div>` : ''}${n ? `<div><dt>Jours conseillés</dt><dd>${normWd(src.wd, n).map(i => WD[i]).join(', ')}</dd></div>` : ''}</dl></div>`;
  if (src.prog) h += `<div class="card pg-prog"><b>📈 Comment progresser</b><p>${esc(src.prog)}</p></div>`;
  if (src.tips && src.tips.length) h += `<div class="card pg-prog"><b>💡 Conseils</b><ul>${src.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  h += `<div class="sec"><span class="lb ink">Les séances</span><span class="dim" style="font-size:12.5px">touche un exercice pour voir comment le faire</span></div>`;
  h += src.S.map((s, i) => sessCard(s, i, p)).join('') || '<div class="card empty"><b>Aucune séance</b>Ajoute ta première séance.</div>';
  if (p) {
    h += `<div class="stack pg-acts"><button class="btn wide lt" data-act="pgAddS" data-id="${p.id}">+ Ajouter une séance</button></div>
    <div class="card" style="padding:0;margin-top:12px">
      ${n ? `<button class="srow2" data-act="pgPlan" data-id="${p.id}"><div class="t"><b>Mettre dans mon planning</b><span>${normWd(p.wd, n).map(i => WD[i]).join(', ')}</span></div>${ic('cal')}</button>` : ''}
      ${aiOk() ? `<button class="srow2" data-act="pgAIAdj" data-id="${p.id}"><div class="t"><b>Ajuster avec l’IA</b><span>Moins de jours, sans barre, plus court…</span></div>${ic('spark')}</button>` : ''}
      ${n && shareOk() ? `<button class="srow2" data-act="pgShare" data-id="${p.id}"><div class="t"><b>Partager le programme</b><span>Dans une ligue ou par un lien</span></div>${ic('share')}</button>` : ''}
      <button class="srow2" data-act="pgRen" data-id="${p.id}"><div class="t"><b>Renommer</b><span>${esc(p.name)}</span></div>${ic('edit')}</button>
      ${p.on && stats(p).wk > 1 ? `<button class="srow2" data-act="pgRestart" data-id="${p.id}"><div class="t"><b>Recommencer à la semaine 1</b></div>${ic('swap')}</button>` : ''}
      ${p.on ? `<button class="srow2" data-act="pgOff" data-id="${p.id}"><div class="t"><b>Mettre en pause</b><span>Retiré du planning, gardé ici</span></div></button>` : ''}
      <button class="srow2" data-act="pgDel" data-id="${p.id}" style="color:var(--red)"><div class="t"><b>Supprimer le programme</b></div></button></div>`;
    J.after(() => { if (planNext === p.id) { planNext = null; planSheet(p, true); } });
  } else {
    h += `<div class="stack pg-acts">${src.gc ? '<button class="ghost wide" data-act="pgNewAgain">Modifier mes choix</button>' : ''}
      ${aiOk() ? `<button class="ghost wide" data-act="pgAIFix">${ic('spark')}${src.src === 'ia' ? 'Changer quelque chose' : 'Adapter avec l’IA'}</button>` : ''}</div>`;
  }
  return h + (o.post || '');
}
function vProg(a, b) {
  if (a === 'tpl') { const t = TPL.find(x => x.id === b); if (t) return page(tplDraft(t), null); }
  else if (a === 'draft') { if (draft) return page(draft, null); }
  else if (a) { const p = PR().find(x => x.id === a); if (p) return page(null, p); }
  if (a) history.replaceState(null, '', '#/prog');
  shown = null;
  return vList();
}

/* ---------- feuilles ---------- */
function planSheet(p, fresh) {
  let sel = normWd(p.wd, p.rids.length);
  const L = () => sel.map((d, i) => { const r = rt(p.rids[i % p.rids.length]); return `<li><b>${J.cap(WD[d])}</b><span>${r ? esc(r.name) : ''}</span></li>`; }).join('');
  J.openSheet(`<div class="sh"><b class="h2">${fresh ? 'C’est parti ! Quels jours ?' : 'Mettre dans mon planning'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">Touche les jours où tu t’entraînes. Les séances se placent dans l’ordre et se répètent chaque semaine.</p>
    <div class="fs-days pg-days">${WS.map((l, i) => `<button class="${sel.includes(i) ? 'on' : ''}" data-act="pgDay" data-i="${i}" aria-label="${WD[i]}" aria-pressed="${sel.includes(i)}">${l}</button>`).join('')}</div>
    <ul class="pg-asg" id="pgasg">${L()}</ul><p class="src" id="pgw"></p>
    <button class="btn wide" data-act="pgPlanOk" data-id="${p.id}">Mettre dans mon planning</button>
    ${fresh ? '<button class="ghost wide" data-act="sheetClose" style="margin-top:8px">Plus tard</button>' : ''}`, 'top');
  const warn = () => { const w = $('#pgw'); if (w) w.textContent = sel.length && sel.length < p.rids.length ? `Avec ${plural(sel.length, 'jour')}, ${plural(p.rids.length - sel.length, 'séance')} ne ${p.rids.length - sel.length > 1 ? 'seront' : 'sera'} pas planifiée${p.rids.length - sel.length > 1 ? 's' : ''}.` : ''; };
  warn();
  J.A.pgDay = el => {
    const i = +el.dataset.i; sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i].sort();
    el.classList.toggle('on', sel.includes(i)); el.setAttribute('aria-pressed', sel.includes(i));
    const u = $('#pgasg'); if (u) u.innerHTML = L(); warn();
  };
  J.A.pgPlanOk = async () => {
    if (!sel.length) { J.toast('Choisis au moins un jour'); return; }
    const own = sel.filter(d => D().plan.week[d].some(it => (it.k === 'r' && !PR().some(x => x.rids.includes(it.id))) || it.k === 'f'));
    if (own.length && !await J.ask('Remplacer tes séances ?', `Ta semaine type a déjà des séances le ${own.map(d => WD[d]).join(', ')} : elles seront remplacées par celles du programme (ton sport est gardé).`, 'Remplacer')) return;
    toPlan(p, sel); J.closeSheet(); J.render(); J.toast('Programme ajouté à ton planning 📅');
  };
}
function genSheet() {
  const c = gc, g = guessLvl();
  const row = (k, L) => `<div class="pg-ch">${L.map(([v, l, s]) => `<button class="${c[k] === v ? 'on' : ''}" data-act="pgC" data-k="${k}" data-v="${v}">${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
  J.openSheet(`<div class="sh"><b class="h2">Créer mon programme</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="lb grp">Ton objectif</p>${row('g', Object.entries(GOAL).map(([k, G]) => [k, G.l]))}
    <p class="lb grp">Ton niveau${g ? ` <small>(d’après tes records : ${LV[g].toLowerCase()})</small>` : ''}</p>${row('l', [['deb', 'Débutant', 'moins de 10 pompes'], ['inter', 'Intermédiaire', '10 à 30 pompes'], ['avance', 'Avancé', '30 pompes et +, 10 tractions']])}
    <p class="lb grp">Séances par semaine</p>${row('n', [2, 3, 4, 5, 6].map(v => [v, String(v)]))}
    <p class="lb grp">Durée d’une séance</p>${row('t', [20, 30, 45, 60].map(v => [v, v + ' min']))}
    <p class="lb grp">Ton matériel <small>(coche ce que tu as)</small></p><div class="pg-ch">${Object.entries(MAT).map(([v, l]) => `<button class="${c.m.includes(v) ? 'on' : ''}" data-act="pgM" data-v="${v}" aria-pressed="${c.m.includes(v)}">${J.cap(l)}</button>`).join('')}</div>
    <p class="lb grp">Priorité</p>${row('f', [['eq', 'Équilibré'], ['haut', 'Haut du corps'], ['bas', 'Jambes'], ['abdos', 'Abdos']])}
    <button class="btn wide" data-act="pgGen" style="margin-top:16px">Voir mon programme</button>`, 'top');
}

/* ---------- IA ---------- */
const SYS = `Tu es le coach de l'application J2shape (musculation, street workout, poids du corps). Tu crées un programme d'entraînement complet à partir de la demande de l'utilisateur.
Règles :
- Respecte la demande : objectif, niveau, nombre de jours, durée, matériel disponible, exercices aimés ou à éviter, douleurs ou blessures (dans ce cas : prudence, exercices sans douleur, et conseille de voir un médecin si ça dure).
- S'il manque une info, choisis le plus raisonnable (par défaut : 3 séances full body de 40 minutes).
- 1 à 6 séances DIFFÉRENTES (une par séance type de la semaine), 3 à 8 exercices chacune, qui tiennent dans la durée demandée (environ 6 à 8 minutes par exercice avec le repos, moins pour les circuits).
- Utilise EN PRIORITÉ les exercices de la liste fournie, avec leur id exact. Seulement si un exercice indispensable n'existe pas : id vide "", nom court, muscle, matériel et mesure (wr = charge et reps, bw = poids du corps en reps, dur = durée, car = cardio sur machine).
- series : 1 à 6. reps : texte court, une fourchette comme "8–12" ou "3–5", ou une durée comme "20–30 s" pour les exercices en durée, ou en minutes comme "10 min" pour le cardio (1 série, repos 0). repos : 0 = le repos par défaut de l'appli (3 min, 2 min au poids du corps), à garder presque toujours ; un nombre de secondes (30 à 240) seulement si le programme l'exige (circuits, sèche).
- Adapte la difficulté au niveau et aux records : un débutant fait des variantes faciles (pompes inclinées, tractions australiennes ou négatives…).
- jours : les jours conseillés, un par séance de la semaine, bien répartis (pas deux séances dures des mêmes muscles deux jours de suite).
- semaines : durée du cycle, de 4 à 12.
- nom : court (moins de 30 caractères). emoji : un seul. description : 1 ou 2 phrases. progression : comment progresser d'une semaine à l'autre (1 à 3 phrases simples). conseils : 2 à 4 conseils courts (échauffement, sommeil, protéines…).
- Tutoie, français simple, sans jargon.
- Si la demande n'a rien à voir avec le sport ou est dangereuse, crée quand même un programme sûr et général pour débuter.`;
const schema = () => ({ type: 'OBJECT', properties: {
  nom: { type: 'STRING' }, emoji: { type: 'STRING' }, description: { type: 'STRING' }, niveau: { type: 'STRING', enum: ['deb', 'inter', 'avance'] },
  semaines: { type: 'INTEGER' }, jours: { type: 'ARRAY', items: { type: 'STRING', enum: WD } }, progression: { type: 'STRING' }, conseils: { type: 'ARRAY', items: { type: 'STRING' } },
  seances: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    nom: { type: 'STRING' },
    exercices: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, nom: { type: 'STRING' }, muscle: { type: 'STRING', enum: Object.keys(J.M) }, materiel: { type: 'STRING', enum: Object.keys(J.EQ) },
      mesure: { type: 'STRING', enum: ['wr', 'bw', 'dur', 'car'] }, series: { type: 'INTEGER' }, reps: { type: 'STRING' }, repos: { type: 'INTEGER' } },
      required: ['id', 'nom', 'series', 'reps', 'repos'] } } },
    required: ['nom', 'exercices'] } } },
  required: ['nom', 'emoji', 'description', 'niveau', 'semaines', 'jours', 'progression', 'conseils', 'seances'] });
function records() {
  const B = J.prPass().best, out = [];
  for (const e of D().exercises) {
    const b = B[e.id]; if (!b) continue;
    if (e.type === 'dur' && b.d) out.push(`${e.name} : ${b.d} s`);
    else if (e.type === 'bw' && b.r) out.push(`${e.name} : ${b.r} reps${b.w ? ' (lest max +' + b.w + ' kg)' : ''}`);
    else if (e.type === 'wr' && b.e1) out.push(`${e.name} : 1RM estimé ${Math.round(b.e1)} kg`);
  }
  return out.slice(0, 40);
}
function baseMsg(req) {
  let ctx = {};
  try { const c = J.ai.context(); ctx = { profil: c.profil, seances_recentes: (c.seances_recentes || []).slice(-5), maxes_notes: c.maxes_notes, rangs_maitrise: c.rangs_maitrise }; } catch (e) { /* profil vide */ }
  ctx.records = records();
  const list = D().exercises.map(e => `${e.id} : ${e.name} · ${J.M[e.muscle] || ''} · ${J.EQ[e.equip] || ''} · ${e.type}`).join('\n');
  return `Demande : « ${req} »\n\nInfos sur moi (JSON) : ${JSON.stringify(ctx)}\n\nExercices disponibles (id : nom · muscle · matériel · mesure) :\n${list}`;
}
function fromAI(r) {
  const ex = D().exercises;
  const S = (Array.isArray(r.seances) ? r.seances : []).slice(0, 7).map((s, i) => ({
    n: clip(s && s.nom, 40) || 'Séance ' + LET[i],
    items: (s && Array.isArray(s.exercices) ? s.exercices : []).slice(0, 12).map(x => {
      if (!x) return null;
      let id = x.id && ex.some(e => e.id === x.id) ? x.id : null, nw = null;
      if (!id && x.nom) {
        const f = ex.find(e => J.norm(e.name) === J.norm(x.nom));
        if (f) id = f.id;
        else nw = { name: clip(x.nom, 40), muscle: x.muscle in J.M ? x.muscle : 'pecs', equip: x.materiel in J.EQ ? x.materiel : 'pdc', type: ['wr', 'bw', 'dur', 'car'].includes(x.mesure) ? x.mesure : 'bw' };
      }
      if (!id && !(nw && nw.name)) return null;
      const rest = Math.round(+x.repos || 0);
      return { ex: id, nw: id ? null : nw, sets: Math.min(8, Math.max(1, Math.round(+x.series) || 3)), reps: clip(x.reps, 20), rest: rest >= 10 ? Math.min(600, rest) : 0 };
    }).filter(Boolean)
  })).filter(s => s.items.length);
  const days = (Array.isArray(r.jours) ? r.jours : []).map(j => WD.indexOf(String(j).toLowerCase())).filter(i => i >= 0);
  return { src: 'ia', name: clip(r.nom, 40) || 'Programme IA', e: emoji1(r.emoji) || '✨', lvl: r.niveau in LV ? r.niveau : 'inter', desc: clip(r.description, 400),
    prog: clip(r.progression, 500), tips: (Array.isArray(r.conseils) ? r.conseils : []).map(t => clip(t, 200)).filter(Boolean).slice(0, 4),
    weeks: Math.min(16, Math.max(1, Math.round(+r.semaines) || 8)), wd: [...new Set(days)].sort(), dur: 0, mat: '', S };
}
/* brouillon → format de réponse de l'IA (pour « Changer quelque chose » sur n'importe quel programme) */
const toAI = d => ({ nom: d.name, emoji: d.e, description: d.desc, niveau: d.lvl, semaines: d.weeks, jours: normWd(d.wd, d.S.length).map(i => WD[i]), progression: d.prog, conseils: d.tips || [],
  seances: d.S.map(s => ({ nom: s.n, exercices: s.items.map(it => { const e = it.ex ? J.exById(it.ex) : null, x = e ? { name: e.name, muscle: e.muscle, equip: e.equip, type: e.type } : it.nw;
    return { id: it.ex || '', nom: x.name, muscle: x.muscle, materiel: x.equip, mesure: x.type, series: it.sets, reps: it.reps, repos: it.rest || 0 }; }) })) });
let aiQ = '', fix = null;
const EXQ = ['Programme poids du corps 3 jours pour débutant, sans matériel, 30 min', 'Je veux réussir mon premier muscle-up : j’ai une barre et des barres à dips',
  '4 séances à la salle pour prendre du muscle, surtout pecs et bras', '20 minutes par jour chez moi pour perdre du ventre'];
function aiSheet() {
  const f = !!fix;
  J.openSheet(`<div class="sh"><b class="h2">${f ? (fix.title || 'Changer quelque chose') : 'Créer avec l’IA'}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${f ? 'Dis ce que tu veux changer : moins de jours, sans barre, plus de jambes, séances plus courtes, plus facile…' : 'Dis ce que tu veux : objectif, niveau, jours par semaine, durée, matériel, exercices que tu aimes ou pas, douleurs…'}</p>
    <textarea class="inp" id="pgq" placeholder="${f ? 'ex. 3 jours au lieu de 4, sans tractions' : 'ex. 3 jours, débutant, 30 min, sans matériel'}" maxlength="600">${f ? '' : esc(aiQ || D().settings.pgq || '')}</textarea>
    ${f ? '' : `<p class="lb grp">Exemples</p><div class="pg-q">${EXQ.map((x, i) => `<button data-act="pgExQ" data-i="${i}">${esc(x)}</button>`).join('')}</div>`}
    <button class="btn wide" data-act="pgAIGo" style="margin-top:14px">${ic('spark')}${f ? 'Modifier le programme' : 'Créer le programme'}</button>
    <p class="src">L’IA voit ton profil et tes records pour régler la difficulté. Tu pourras tout modifier ensuite.</p>`, 'top');
}
async function aiRun(q) {
  const ai = J.ai;
  if (!ai || !ai.ready()) { if (ai) ai.needAI(); return; }
  const f = fix, sig = ai.loadingSheet(f ? 'Je modifie ton programme…' : 'Je crée ton programme…');
  try {
    const base = f ? f.base : baseMsg(q);
    const r = await ai.gemini({ system: SYS, schema: schema(), signal: sig, wait: 90000,
      history: f ? [{ role: 'user', parts: [{ text: base }] }, { role: 'model', parts: [{ text: JSON.stringify(f.prev) }] }] : [],
      parts: [{ text: f ? `Modifie ce programme : « ${q} ». Renvoie le programme complet modifié, au même format.` : base }] });
    if (!ai.stillLoading()) return;
    const d = fromAI(r || {});
    if (!d.S.length) throw new Error('le programme reçu est vide, réessaie en reformulant');
    d.ai = { base, prev: r };
    if (f && f.replace) d.replace = f.replace;
    fix = null; draft = d;
    J.sheetCleanup = null; J.closeSheet();
    if (J.route[0] === 'prog' && J.route[1] === 'draft') J.render(); else J.go('prog/draft');
    scrollTo(0, 0);
  } catch (e) { if (e.code !== 'cancel') ai.errorSheet(e, 'pgAIRetry'); }
}

/* ---------- actions ---------- */
const byId = el => PR().find(x => x.id === el.dataset.id);
Object.assign(J.A, {
  pgNew: () => { gc = gc || gcLoad(); genSheet(); },
  pgNewAgain: () => { if (shown && shown.gc) gc = { ...shown.gc, m: shown.gc.m.slice() }; J.A.pgNew(); },
  pgC: el => { const k = el.dataset.k, v = el.dataset.v; gc[k] = k === 'n' || k === 't' ? +v : v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  pgM: el => { const v = el.dataset.v, on = !gc.m.includes(v); gc.m = on ? [...gc.m, v] : gc.m.filter(x => x !== v); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); },
  pgGen: () => { D().settings.pgc = { ...gc, m: gc.m.slice() }; J.save(); draft = gen(gc); J.closeSheet(); if (J.route[0] === 'prog' && J.route[1] === 'draft') { J.render(); scrollTo(0, 0); } else J.go('prog/draft'); },
  pgUse: () => {
    if (!shown) return;
    const wasReplace = !!shown.replace, p = commit(shown);
    draft = null; shown = null;
    if (!wasReplace) planNext = p.id;
    J.toast(wasReplace ? 'Programme modifié' : 'Programme créé 💪');
    J.go('prog/' + p.id);
  },
  pgBlank: async () => {
    const n = await J.promptText('Nom du programme', '', { ph: 'ex. Mon programme d’été' });
    if (n == null || !n.trim()) return;
    const p = { id: uid(), ...meta({ name: n, e: '📋', src: 'vide', lvl: guessLvl() || 'inter', S: [] }), rids: [], start: Date.now(), on: true };
    PR().push(p); solo(p); J.save(true); J.go('prog/' + p.id);
  },
  pgAddS: el => {
    const p = byId(el); if (!p) return;
    const r = { id: uid(), name: 'Séance ' + (LET[p.rids.length] || p.rids.length + 1), items: [] };
    D().routines.push(r); p.rids.push(r.id); J.save(true); J.go('r/' + r.id);
  },
  pgPlan: el => { const p = byId(el); if (p) planSheet(clean(p), false); },
  pgShare: el => { const p = byId(el); if (p && J.share) J.share.progSheet(clean(p)); },
  pgRen: async el => { const p = byId(el); if (!p) return; const v = await J.promptText('Nom du programme', p.name); if (v != null && v.trim()) { p.name = clip(v, 40); J.save(true); J.render(); } },
  pgOn: el => { const p = byId(el); if (!p) return; solo(p); if (stats(p).over) p.start = Date.now(); J.save(true); planNext = p.id; if (J.route[0] === 'prog' && J.route[1] === p.id) J.render(); else J.go('prog/' + p.id); },
  pgOff: async el => {
    const p = byId(el); if (!p) return;
    if (!await J.ask('Mettre en pause ?', 'Ses séances sont retirées de ton planning. Tu peux le reprendre quand tu veux.', 'Mettre en pause')) return;
    p.on = false; unplan(p.rids); J.save(true); J.render();
  },
  pgRestart: async el => { const p = byId(el); if (!p || !await J.ask('Recommencer à la semaine 1 ?', 'Ton historique est gardé.', 'Recommencer')) return; p.start = Date.now(); J.save(true); J.render(); },
  pgDel: async el => {
    const p = byId(el); if (!p) return;
    const n = p.rids.length, what = n > 1 ? `Ses ${n} séances (routines) seront supprimées et retirées du planning. ` : n ? 'Sa séance (routine) sera supprimée et retirée du planning. ' : '';
    if (!await J.ask('Supprimer le programme ?', what + 'Ton historique est gardé.', 'Supprimer', true)) return;
    unplan(p.rids); D().routines = D().routines.filter(r => !p.rids.includes(r.id)); D().programs = PR().filter(x => x !== p);
    J.save(true); J.go('prog');
  },
  pgAI: () => { fix = null; aiSheet(); },
  pgExQ: el => { const t = $('#pgq'); if (t) { t.value = EXQ[+el.dataset.i]; t.focus(); } },
  pgAIGo: () => {
    const t = $('#pgq'), q = clip(t ? t.value : '', 600);
    if (q.length < 3) { J.toast('Écris ce que tu veux en quelques mots'); if (t) t.focus(); return; }
    if (fix) fix.q = q; else { aiQ = q; D().settings.pgq = q; J.save(); }   /* redemandé tel quel la prochaine fois */
    aiRun(q);
  },
  pgAIRetry: () => { if (fix && fix.q) aiRun(fix.q); else if (aiQ) aiRun(aiQ); else aiSheet(); },
  pgAIFix: () => {
    const d = shown; if (!d) return;
    fix = { base: d.ai ? d.ai.base : baseMsg('Programme existant à adapter'), prev: d.ai ? d.ai.prev : toAI(d), replace: d.replace || null, title: d.src === 'ia' ? 'Changer quelque chose' : 'Adapter avec l’IA' };
    aiSheet();
  },
  pgAIAdj: el => {
    const p = byId(el); if (!p) return;
    const d = asDraft(clean(p));
    fix = { base: baseMsg('Programme existant à ajuster'), prev: toAI(d), replace: p.id, title: 'Ajuster avec l’IA' };
    aiSheet();
  }
});

/* ---------- accroches ---------- */
/* accueil, carte « Aujourd'hui » quand rien n'est prévu au planning : la prochaine séance du programme */
J.on('homeNext', () => {
  const p = active(); if (!p || !p.rids.length) return '';
  const st = stats(p), r = rt(st.next); if (!r) return '';
  if (st.today) return `<button class="td-row ok" data-act="nav" data-to="prog/${p.id}"><span class="t"><b>Séance du programme faite 💪</b><span>Prochaine : ${esc(r.name)}</span></span>${ic('right')}</button>`;
  return `<button class="td-row" data-act="nav" data-to="prog/${p.id}"><span class="t"><b>${esc(r.name)}</b><span>Prochaine séance · ${esc(p.e)} ${esc(p.name)}</span></span>${ic('right')}</button>
    <button class="btn wide" data-act="start" data-id="${r.id}">Démarrer</button>`;
});
/* onglet Muscu : le programme en cours */
J.on('muscuProg', () => {
  const p = active(); if (!p || !p.rids.length) return '';
  const st = stats(p), r = rt(st.next); if (!r) return '';
  const pct = Math.min(100, Math.round((Date.now() - p.start) / (p.weeks * 6048e5) * 100));
  return `<div class="sec"><span class="lb ink">Mon programme</span><button class="lk" data-act="nav" data-to="prog">Tout voir</button></div>
  <div class="card pg-home"><button class="t" data-act="nav" data-to="prog/${p.id}"><span class="lb">${st.over ? 'Terminé 🎉' : `Semaine ${st.wk}/${p.weeks}`} · ${pl(st.done, 'séance faite', 'séances faites')}</span>
    <b>${esc(p.e)} ${esc(p.name)}</b><span class="nx">${st.today ? 'Faite aujourd’hui 💪 · ' : ''}Prochaine : ${esc(r.name)} · ${plural(r.items.length, 'exercice')}</span><i class="bar"><i style="width:${pct}%"></i></i></button>
    <button class="go" data-act="start" data-id="${r.id}" aria-label="Démarrer ${esc(r.name)}">→</button></div>`;
});
J.on('routineEnd', id => { const p = progOf(id); return p ? `<button class="ghost wide" data-act="nav" data-to="prog/${p.id}">${esc(p.e)} Voir le programme « ${esc(p.name)} »</button>` : ''; });
J.VIEWS.prog = vProg;
J.prog = { active, progOf, stats, TPL, gen, guessLvl, preview: (d, o) => page(d, null, o) };
})();
