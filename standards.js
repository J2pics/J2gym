/* J2shape — barèmes des rangs pour chaque exercice.
   Rangs : 1 Silver · 2 Gold · 3 Diamant · 4 Émeraude · 5 Monstre · 6 Triple Monstre · 7 French Monster.
   Repères « salle de sport » donnés par l'utilisateur : 100 kg au développé couché = Monstre (homme de 75 kg),
   muscle-up assisté = Diamant. Les autres exercices sont calés sur les rapports de force habituels entre mouvements
   (ex. 1RM au développé haltères ≈ 38 % du couché, par haltère) ; machines et isolation
   un peu plus exigeantes, pour qu'un exercice « facile » ne gonfle pas le rang Force.
   - k:'w' : 1RM estimé en kg (Epley, reps comptées jusqu'à 12) ; t = seuils Gold → French Monster pour un homme de 75 kg ;
     f = facteur femme (référence 60 kg). Seuils ajustés au poids de corps : × √(poids / référence), borné 0,85–1,2.
     « par haltère » / « par poulie » : la charge notée est celle d'un côté.
   - k:'r' : répétitions d'affilée au poids du corps ; pts = [reps, score] (femme : reps × f) ;
     lest = [1RM ajouté ÷ poids de corps, score] pour tractions et dips lestés.
   - k:'d' : secondes tenues ; pts = [secondes, score].
   Exercices créés par l'utilisateur : barème estimé d'après le muscle et le matériel (J2_STD_FALLBACK). */
(() => {
'use strict';
const B = [50, 65, 80, 100, 125, 150];     /* développé couché */
const S = [60, 80, 100, 130, 160, 200];    /* squat */
const D = [70, 100, 125, 160, 200, 240];   /* soulevé de terre */
const O = [30, 40, 50, 65, 80, 95];        /* développé militaire */
const HT = [60, 100, 135, 175, 220, 270];  /* hip thrust */
const r05 = v => (v >= 40 ? Math.round(v / 2.5) * 2.5 : Math.round(v * 2) / 2);
const W = (ref, k, f, note) => ({ k: 'w', t: ref.map(v => r05(v * k)), f, note });
const R = (pts, f = 1, lest = null, cap = '') => ({ k: 'r', pts, f, lest, cap });
const H = (pts, cap = '') => ({ k: 'd', pts, cap });
const PULL = [[1, 1], [3, 2], [8, 3], [12, 4], [17, 5], [23, 6], [30, 7]], PULL_L = [[0.1, 4], [0.2, 4.5], [0.4, 5], [0.65, 6], [0.9, 7]];
const CHIN = [[1, 1], [4, 2], [9, 3], [13, 4], [18, 5], [25, 6], [32, 7]], CHIN_L = [[0.12, 4], [0.25, 4.5], [0.45, 5], [0.7, 6], [1, 7]];
const DIPS = [[1, 1], [5, 2], [12, 3], [20, 4], [28, 5], [38, 6], [50, 7]], DIPS_L = [[0.15, 4], [0.3, 4.5], [0.55, 5], [0.85, 6], [1.15, 7]];
const PUSH = [[1, 1], [10, 2], [25, 3], [40, 4], [55, 5], [70, 6], [90, 7]];
const CRUNCH = [[1, 1], [15, 2], [30, 3], [50, 4], [75, 5], [100, 6], [150, 7]];
const BWSQ = [[1, 1], [20, 2], [35, 3], [50, 4], [70, 5], [100, 6], [150, 7]];
const CALF = [[1, 1], [25, 2], [40, 3], [60, 4], [80, 5], [110, 6], [150, 7]];
const REPS = [[1, 1], [10, 2], [20, 3], [30, 4], [45, 5], [60, 6], [80, 7]];
const HOLD = [[15, 1], [30, 2], [60, 3], [90, 4], [120, 5], [180, 6], [240, 7]];
const PH = 'par haltère', PP = 'par poulie';

window.J2_STD = {
  /* pectoraux */
  bench: W(B, 1, 0.52),
  'db-bench': W(B, 0.38, 0.5, PH),
  incline: W(B, 0.82, 0.5),
  'db-incline': W(B, 0.33, 0.5, PH),
  decline: W(B, 1.02, 0.52),
  'smith-bench': W(B, 0.95, 0.52),
  'chest-press': W(B, 1, 0.55),
  'db-fly': W(B, 0.22, 0.5, PH),
  'cable-fly': W(B, 0.22, 0.5, PP),
  'pec-deck': W(B, 0.8, 0.55),
  pushup: R(PUSH, 0.5),
  'dips-chest': R(DIPS, 0.5, DIPS_L),
  /* dos */
  deadlift: W(D, 1, 0.62),
  pullup: R(PULL, 0.45, PULL_L),
  chinup: R(CHIN, 0.45, CHIN_L),
  'lat-pull': W(B, 0.85, 0.6),
  'lat-pull-close': W(B, 0.85, 0.6),
  row: W(B, 0.78, 0.53),
  'db-row': W(B, 0.48, 0.5, PH),
  'cable-row': W(B, 0.88, 0.58),
  'tbar-row': W(B, 0.75, 0.55),
  'machine-row': W(B, 0.88, 0.58),
  pullover: W(B, 0.38, 0.55),
  shrug: W(D, 0.35, 0.55, PH),
  hyperext: R([[1, 1], [10, 2], [20, 3], [30, 4], [40, 5], [50, 6], [65, 7]]),
  'muscle-up': R([[1, 4.5], [3, 5], [8, 6], [15, 7]], 0.6),
  'muscle-up-band': R([[1, 3], [5, 3.5], [10, 3.8]], 1, null, 'Prochain palier : le muscle-up sans élastique (Émeraude).'),
  'front-lever': H([[1, 5], [5, 6], [12, 7]]),
  /* épaules */
  ohp: W(O, 1, 0.57),
  'db-ohp': W(O, 0.45, 0.5, PH),
  arnold: W(O, 0.4, 0.5, PH),
  'shoulder-press': W(O, 1.15, 0.6),
  lateral: W(O, 0.3, 0.55, PH),
  'cable-lateral': W(O, 0.2, 0.55, PP),
  'rear-delt': W(O, 0.25, 0.55, PH),
  'face-pull': W(O, 0.75, 0.6),
  'reverse-deck': W(O, 0.75, 0.6),
  'upright-row': W(O, 0.78, 0.55),
  hspu: R([[1, 4], [5, 5], [10, 6], [20, 7]], 0.6),
  handstand: H([[5, 3], [15, 4], [30, 5], [60, 6], [120, 7]]),
  planche: H([[1, 6], [3, 6.5], [8, 7]]),
  /* biceps */
  curl: W(B, 0.5, 0.5),
  'ez-curl': W(B, 0.48, 0.5),
  'db-curl': W(B, 0.22, 0.5, PH),
  hammer: W(B, 0.25, 0.5, PH),
  'incline-curl': W(B, 0.18, 0.5, PH),
  preacher: W(B, 0.42, 0.5),
  'cable-curl': W(B, 0.5, 0.5),
  /* triceps */
  dips: R(DIPS, 0.5, DIPS_L),
  skull: W(B, 0.42, 0.5),
  'pushdown-rope': W(B, 0.48, 0.55),
  pushdown: W(B, 0.55, 0.55),
  'oh-ext': W(B, 0.32, 0.5, 'un haltère'),
  cgbp: W(B, 0.88, 0.52),
  kickback: W(B, 0.14, 0.5, PH),
  /* quadriceps */
  squat: W(S, 1, 0.62),
  'front-squat': W(S, 0.82, 0.62),
  'leg-press': W(S, 1.9, 0.75),
  hack: W(S, 1.2, 0.65),
  'leg-ext': W(S, 0.7, 0.6),
  lunge: W(S, 0.27, 0.55, PH),
  bulgarian: W(S, 0.25, 0.55, PH),
  goblet: W(S, 0.4, 0.6),
  'smith-squat': W(S, 1, 0.62),
  pistol: R([[1, 3], [5, 4], [12, 5], [25, 6]], 1, null, 'Barème plafonné à Triple Monstre.'),
  /* ischios */
  rdl: W(D, 0.8, 0.62),
  'db-rdl': W(D, 0.33, 0.6, PH),
  'lying-curl': W(D, 0.38, 0.6),
  'seated-curl': W(D, 0.45, 0.6),
  'good-morning': W(S, 0.5, 0.6),
  nordic: R([[1, 4], [5, 5], [10, 6]], 1, null, 'Barème plafonné à Triple Monstre.'),
  /* fessiers */
  'hip-thrust': W(HT, 1, 0.78),
  'hip-thrust-m': W(HT, 0.9, 0.78),
  abductor: W(S, 0.75, 0.75),
  adductor: W(S, 0.75, 0.7),
  'glute-kick': W(S, 0.25, 0.7, PP),
  'kb-swing': { k: 'w', t: [22, 28, 34, 45, 56, 67], f: 0.65 },
  /* mollets */
  'calf-stand': W(S, 1, 0.65),
  'calf-seat': W(S, 0.65, 0.65),
  'calf-press': W(S, 1.5, 0.7),
  /* abdos */
  crunch: R(CRUNCH),
  'cable-crunch': W(B, 0.65, 0.6),
  'leg-raise': R([[1, 1], [5, 2], [10, 3], [15, 4], [20, 5], [28, 6], [35, 7]], 0.7),
  plank: H([[20, 1], [60, 2], [120, 3], [180, 4], [300, 5], [480, 6], [600, 7]]),
  'side-plank': H([[15, 1], [30, 2], [60, 3], [90, 4], [120, 5], [180, 6], [240, 7]]),
  'ab-wheel': R([[1, 1], [5, 2], [10, 3], [15, 4], [20, 5], [30, 6], [40, 7]], 0.7),
  russian: R([[10, 1], [20, 2], [30, 3], [45, 4], [60, 5], [80, 6], [100, 7]]),
  'l-sit': H([[5, 2], [10, 3], [20, 4], [30, 5], [45, 6], [60, 7]]),
  /* avant-bras */
  'wrist-curl': W(B, 0.4, 0.5),
  farmer: H([[20, 1], [40, 2], [60, 3], [90, 4], [120, 5], [180, 6], [240, 7]]),
  /* poids du corps : progressions (barèmes plafonnés pour les versions faciles) et figures */
  'air-squat': R(BWSQ),
  'bw-lunge': R(REPS),
  'jump-squat': R([[1, 1], [10, 2], [20, 3], [30, 4], [40, 5], [55, 6], [70, 7]]),
  'box-pistol': R([[1, 1.5], [5, 2], [10, 2.4], [15, 2.7], [20, 2.9]], 1, null, 'Prochain palier : le pistol squat sans appui (Diamant).'),
  'wall-sit': H([[30, 1], [60, 2], [90, 3], [120, 4], [180, 5], [240, 6], [300, 7]]),
  'glute-bridge': R([[1, 1], [15, 2], [30, 3], [45, 4], [60, 5], [80, 6], [100, 7]]),
  'bw-calf': R(CALF),
  'knee-pushup': R([[1, 1], [15, 1.5], [30, 2], [50, 2.5]], 0.7, null, 'Prochain palier : les pompes classiques.'),
  'incline-pushup': R([[1, 1], [20, 1.5], [40, 2], [60, 2.5]], 0.7, null, 'Prochain palier : les pompes classiques.'),
  'decline-pushup': R([[1, 1], [8, 2], [20, 3], [32, 4], [45, 5], [60, 6], [80, 7]], 0.5),
  'diamond-pushup': R([[1, 1], [6, 2], [15, 3], [25, 4], [35, 5], [45, 6], [60, 7]], 0.5),
  'archer-pushup': R([[1, 2], [3, 3], [6, 4], [10, 5], [15, 6], [20, 7]], 0.5),
  'pike-pushup': R([[1, 1], [5, 2], [12, 3], [20, 3.5], [30, 3.9]], 0.6, null, 'Prochain palier : les pompes en équilibre (HSPU, Émeraude).'),
  'wall-handstand': H([[10, 1], [20, 1.5], [40, 2], [60, 2.4], [90, 2.7]], 'Prochain palier : l’équilibre sans mur (Diamant).'),
  'bench-dips': R([[1, 1], [15, 1.5], [30, 2], [50, 2.5]], 0.7, null, 'Prochain palier : les dips aux barres parallèles.'),
  'inverted-row': R([[1, 1], [8, 2], [15, 3], [22, 4], [30, 5], [40, 6], [50, 7]], 0.6),
  'band-pullup': R([[1, 1], [8, 1.8], [15, 2.5]], 0.6, null, 'Prochain palier : la traction sans élastique.'),
  'negative-pullup': R([[1, 1], [5, 1.8], [10, 2.3]], 0.6, null, 'Prochain palier : la traction complète.'),
  'scap-pullup': R([[1, 1], [10, 1.5], [20, 2]], 0.6, null, 'Prochain palier : les tractions négatives puis complètes.'),
  'dead-hang': H([[10, 1], [30, 2], [60, 3], [90, 4], [120, 5], [150, 6], [180, 7]]),
  'superman': R([[1, 1], [15, 1.5], [30, 2], [45, 2.5]], 1, null, 'Exercice d’entretien : barème plafonné.'),
  'hollow': H([[10, 1], [20, 2], [40, 3], [60, 4], [90, 5], [120, 6], [180, 7]]),
  'mountain': H([[15, 1], [30, 1.5], [60, 2], [90, 2.5]], 'Exercice cardio : barème plafonné.'),
  'burpee': R([[1, 1], [10, 2], [20, 3], [30, 4], [40, 5], [55, 6], [70, 7]], 0.9),
  'tuck-front-lever': H([[3, 3], [8, 3.5], [15, 4], [25, 4.5]], 'Prochain palier : jambes écartées, puis le front lever complet.'),
  'tuck-planche': H([[3, 3.5], [8, 4], [15, 4.5], [25, 5]], 'Prochain palier : jambes écartées, puis la planche complète.'),
  'frog-stand': H([[5, 1.5], [15, 2], [30, 2.5], [60, 3]], 'Prochain palier : la planche groupée.'),
  'tuck-lsit': H([[5, 1], [10, 1.5], [20, 2], [30, 2.5]], 'Prochain palier : le L-sit jambes tendues.')
};

/* exercices perso : [référence, rapport pour une barre] par muscle × coefficient du matériel */
const MUS = { pecs: [B, 0.9], dos: [B, 0.78], epaules: [O, 0.9], biceps: [B, 0.48], triceps: [B, 0.45], quadri: [S, 0.9], ischios: [D, 0.7], fessiers: [HT, 0.9], mollets: [S, 0.85], abdos: [B, 0.5], avbras: [B, 0.4] };
const EQM = { barre: 1, smith: 1, ez: 0.9, machine: 0.95, poulie: 0.55, halteres: 0.42, kb: 0.4 };
const BWM = { pecs: PUSH, dos: PULL, epaules: PUSH, biceps: CHIN, triceps: DIPS, quadri: BWSQ, ischios: BWSQ, fessiers: BWSQ, mollets: CALF, abdos: CRUNCH, avbras: REPS };
window.J2_STD_FALLBACK = e => {
  if (!e) return null;
  if (e.type === 'dur') return { ...H(HOLD), est: true };
  if (e.type === 'bw') return { ...R(BWM[e.muscle] || REPS, 0.6), est: true };
  const m = MUS[e.muscle] || [B, 0.5], q = EQM[e.equip] || 0.8;
  return { ...W(m[0], m[1] * q, 0.55, e.equip === 'halteres' ? PH : ''), est: true };
};
})();
