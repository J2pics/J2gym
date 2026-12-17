/* J2gym_ — bibliothèque d'exercices de base.
   [id, nom, muscle, matériel, type, repos (s) | null = repos par défaut]
   type : wr = charge × reps · bw = poids du corps (+ lest) · dur = durée
   Ne jamais changer un id : l'historique y est rattaché. */
window.J2_MUSCLES = {
  pecs: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps',
  quadri: 'Quadriceps', ischios: 'Ischios', fessiers: 'Fessiers', mollets: 'Mollets',
  abdos: 'Abdos', avbras: 'Avant-bras'
};
window.J2_EQUIP = {
  barre: 'Barre', halteres: 'Haltères', machine: 'Machine', poulie: 'Poulie',
  pdc: 'Poids du corps', kb: 'Kettlebell', smith: 'Barre guidée', ez: 'Barre EZ'
};
window.J2_BASE = [
  // Pectoraux
  ['bench', 'Développé couché', 'pecs', 'barre', 'wr', 150],
  ['db-bench', 'Développé couché haltères', 'pecs', 'halteres', 'wr', 120],
  ['incline', 'Développé incliné', 'pecs', 'barre', 'wr', 150],
  ['db-incline', 'Développé incliné haltères', 'pecs', 'halteres', 'wr', 120],
  ['decline', 'Développé décliné', 'pecs', 'barre', 'wr', 120],
  ['smith-bench', 'Développé couché guidé', 'pecs', 'smith', 'wr', 120],
  ['chest-press', 'Développé assis machine', 'pecs', 'machine', 'wr', null],
  ['db-fly', 'Écarté couché haltères', 'pecs', 'halteres', 'wr', null],
  ['cable-fly', 'Écarté poulie vis-à-vis', 'pecs', 'poulie', 'wr', null],
  ['pec-deck', 'Pec deck', 'pecs', 'machine', 'wr', null],
  ['pushup', 'Pompes', 'pecs', 'pdc', 'bw', null],
  ['dips-chest', 'Dips buste penché', 'pecs', 'pdc', 'bw', 120],
  // Dos
  ['deadlift', 'Soulevé de terre', 'dos', 'barre', 'wr', 180],
  ['pullup', 'Tractions', 'dos', 'pdc', 'bw', 120],
  ['chinup', 'Tractions supination', 'dos', 'pdc', 'bw', 120],
  ['lat-pull', 'Tirage vertical', 'dos', 'poulie', 'wr', null],
  ['lat-pull-close', 'Tirage vertical prise serrée', 'dos', 'poulie', 'wr', null],
  ['row', 'Rowing barre', 'dos', 'barre', 'wr', 120],
  ['db-row', 'Rowing haltère un bras', 'dos', 'halteres', 'wr', null],
  ['cable-row', 'Tirage horizontal poulie', 'dos', 'poulie', 'wr', null],
  ['tbar-row', 'Rowing T-bar', 'dos', 'barre', 'wr', 120],
  ['machine-row', 'Rowing machine', 'dos', 'machine', 'wr', null],
  ['pullover', 'Pull-over poulie', 'dos', 'poulie', 'wr', null],
  ['shrug', 'Shrugs haltères', 'dos', 'halteres', 'wr', null],
  ['hyperext', 'Extensions lombaires', 'dos', 'pdc', 'bw', null],
  // Épaules
  ['ohp', 'Développé militaire', 'epaules', 'barre', 'wr', 150],
  ['db-ohp', 'Développé épaules haltères', 'epaules', 'halteres', 'wr', 120],
  ['arnold', 'Développé Arnold', 'epaules', 'halteres', 'wr', null],
  ['shoulder-press', 'Développé épaules machine', 'epaules', 'machine', 'wr', null],
  ['lateral', 'Élévations latérales', 'epaules', 'halteres', 'wr', 60],
  ['cable-lateral', 'Élévations latérales poulie', 'epaules', 'poulie', 'wr', 60],
  ['rear-delt', 'Oiseau haltères', 'epaules', 'halteres', 'wr', 60],
  ['face-pull', 'Face pull', 'epaules', 'poulie', 'wr', 60],
  ['reverse-deck', 'Pec deck inversé', 'epaules', 'machine', 'wr', 60],
  ['upright-row', 'Rowing menton', 'epaules', 'barre', 'wr', null],
  // Biceps
  ['curl', 'Curl barre', 'biceps', 'barre', 'wr', 60],
  ['ez-curl', 'Curl barre EZ', 'biceps', 'ez', 'wr', 60],
  ['db-curl', 'Curl haltères', 'biceps', 'halteres', 'wr', 60],
  ['hammer', 'Curl marteau', 'biceps', 'halteres', 'wr', 60],
  ['incline-curl', 'Curl incliné haltères', 'biceps', 'halteres', 'wr', 60],
  ['preacher', 'Curl pupitre', 'biceps', 'ez', 'wr', 60],
  ['cable-curl', 'Curl poulie', 'biceps', 'poulie', 'wr', 60],
  // Triceps
  ['dips', 'Dips', 'triceps', 'pdc', 'bw', 120],
  ['skull', 'Barre au front', 'triceps', 'ez', 'wr', 60],
  ['pushdown-rope', 'Extension poulie corde', 'triceps', 'poulie', 'wr', 60],
  ['pushdown', 'Extension poulie barre', 'triceps', 'poulie', 'wr', 60],
  ['oh-ext', 'Extension nuque haltère', 'triceps', 'halteres', 'wr', 60],
  ['cgbp', 'Développé couché prise serrée', 'triceps', 'barre', 'wr', 120],
  ['kickback', 'Kickback haltère', 'triceps', 'halteres', 'wr', 60],
  // Quadriceps
  ['squat', 'Squat', 'quadri', 'barre', 'wr', 180],
  ['front-squat', 'Front squat', 'quadri', 'barre', 'wr', 180],
  ['leg-press', 'Presse à cuisses', 'quadri', 'machine', 'wr', 120],
  ['hack', 'Hack squat', 'quadri', 'machine', 'wr', 120],
  ['leg-ext', 'Leg extension', 'quadri', 'machine', 'wr', 60],
  ['lunge', 'Fentes haltères', 'quadri', 'halteres', 'wr', null],
  ['bulgarian', 'Fentes bulgares', 'quadri', 'halteres', 'wr', null],
  ['goblet', 'Goblet squat', 'quadri', 'halteres', 'wr', null],
  ['smith-squat', 'Squat guidé', 'quadri', 'smith', 'wr', 120],
  // Ischios
  ['rdl', 'Soulevé de terre roumain', 'ischios', 'barre', 'wr', 150],
  ['db-rdl', 'Soulevé de terre roumain haltères', 'ischios', 'halteres', 'wr', 120],
  ['lying-curl', 'Leg curl allongé', 'ischios', 'machine', 'wr', 60],
  ['seated-curl', 'Leg curl assis', 'ischios', 'machine', 'wr', 60],
  ['good-morning', 'Good morning', 'ischios', 'barre', 'wr', 120],
  ['nordic', 'Nordic curl', 'ischios', 'pdc', 'bw', null],
  // Fessiers
  ['hip-thrust', 'Hip thrust', 'fessiers', 'barre', 'wr', 120],
  ['hip-thrust-m', 'Hip thrust machine', 'fessiers', 'machine', 'wr', null],
  ['abductor', 'Abducteurs machine', 'fessiers', 'machine', 'wr', 60],
  ['adductor', 'Adducteurs machine', 'fessiers', 'machine', 'wr', 60],
  ['glute-kick', 'Kickback fessier poulie', 'fessiers', 'poulie', 'wr', 60],
  ['kb-swing', 'Kettlebell swing', 'fessiers', 'kb', 'wr', null],
  // Mollets
  ['calf-stand', 'Mollets debout', 'mollets', 'machine', 'wr', 60],
  ['calf-seat', 'Mollets assis', 'mollets', 'machine', 'wr', 60],
  ['calf-press', 'Mollets à la presse', 'mollets', 'machine', 'wr', 60],
  // Abdos
  ['crunch', 'Crunch', 'abdos', 'pdc', 'bw', 45],
  ['cable-crunch', 'Crunch poulie', 'abdos', 'poulie', 'wr', 45],
  ['leg-raise', 'Relevés de jambes suspendu', 'abdos', 'pdc', 'bw', 60],
  ['plank', 'Gainage', 'abdos', 'pdc', 'dur', 45],
  ['side-plank', 'Gainage latéral', 'abdos', 'pdc', 'dur', 45],
  ['ab-wheel', 'Roulette abdos', 'abdos', 'pdc', 'bw', 60],
  ['russian', 'Russian twist', 'abdos', 'pdc', 'bw', 45],
  // Avant-bras
  ['wrist-curl', 'Curl poignets', 'avbras', 'barre', 'wr', 45],
  ['farmer', 'Marche du fermier', 'avbras', 'halteres', 'dur', 90],
  // Street workout : figures (comptent pour la maîtrise « Poids du corps »)
  ['muscle-up', 'Muscle-up', 'dos', 'pdc', 'bw', 150],
  ['muscle-up-band', 'Muscle-up assisté (élastique)', 'dos', 'pdc', 'bw', 120],
  ['hspu', 'Pompes en équilibre (HSPU)', 'epaules', 'pdc', 'bw', 120],
  ['handstand', 'Équilibre sur les mains', 'epaules', 'pdc', 'dur', 90],
  ['front-lever', 'Front lever (complet)', 'dos', 'pdc', 'dur', 120],
  ['planche', 'Planche complète (street workout)', 'epaules', 'pdc', 'dur', 120],
  ['l-sit', 'L-sit', 'abdos', 'pdc', 'dur', 60],
  ['pistol', 'Pistol squat', 'quadri', 'pdc', 'bw', 90]
].map(([id, name, muscle, equip, type, rest]) => ({ id, name, muscle, equip, type, rest }));

/* Synonymes pour la recherche et l'ajout rapide (« dc 4x8 80 », « bench », « tirage poitrine »…) */
window.J2_ALIASES = {
  'bench': 'dc bench press developpe couche barre', 'db-bench': 'dc halteres dumbbell press', 'incline': 'di dev incline bench incline',
  'db-incline': 'di halteres incline dumbbell', 'decline': 'dd decline', 'smith-bench': 'smith dc guide multipower', 'chest-press': 'chest press presse pecs',
  'db-fly': 'ecarte fly halteres', 'cable-fly': 'vis a vis crossover poulie ecarte', 'pec-deck': 'butterfly peck deck', 'pushup': 'pompe push up',
  'dips-chest': 'dips pecs', 'deadlift': 'sdt souleve deadlift terre', 'pullup': 'traction pull up pronation', 'chinup': 'traction supination chin up',
  'lat-pull': 'tirage poitrine lat pulldown tirage haut', 'lat-pull-close': 'tirage triangle serre', 'row': 'rowing barre bent over row', 'db-row': 'rowing haltere unilateral',
  'cable-row': 'rowing assis poulie basse seated row tirage horizontal', 'tbar-row': 't bar tbar', 'machine-row': 'rowing machine', 'pullover': 'pull over',
  'shrug': 'shrug trapeze haussement', 'hyperext': 'lombaire banc lombaires extension dos', 'ohp': 'dm militaire overhead press developpe militaire', 'db-ohp': 'developpe epaules halteres shoulder press',
  'arnold': 'arnold press', 'shoulder-press': 'shoulder press machine epaules', 'lateral': 'elevation laterale lateral raise', 'cable-lateral': 'elevation laterale poulie',
  'rear-delt': 'oiseau arriere epaule rear delt', 'face-pull': 'facepull face pull corde', 'reverse-deck': 'oiseau machine reverse fly', 'upright-row': 'tirage menton upright',
  'curl': 'curl biceps barre droite', 'ez-curl': 'curl ez', 'db-curl': 'curl halteres biceps', 'hammer': 'marteau hammer curl', 'incline-curl': 'curl incline',
  'preacher': 'pupitre larry scott preacher', 'cable-curl': 'curl poulie', 'dips': 'dips triceps', 'skull': 'barre front skull crusher', 'pushdown-rope': 'triceps corde poulie extension',
  'pushdown': 'triceps barre poulie pushdown', 'oh-ext': 'extension nuque triceps haltere', 'cgbp': 'prise serree close grip', 'kickback': 'kickback triceps',
  'squat': 'squat barre back squat', 'front-squat': 'squat avant front', 'leg-press': 'presse cuisse leg press', 'hack': 'hack squat', 'leg-ext': 'leg extension quadriceps',
  'lunge': 'fente fentes lunge', 'bulgarian': 'fente bulgare split squat', 'goblet': 'goblet', 'smith-squat': 'squat smith guide', 'rdl': 'sdt roumain rdl jambes tendues',
  'db-rdl': 'roumain halteres rdl', 'lying-curl': 'leg curl allonge ischio', 'seated-curl': 'leg curl assis ischio', 'good-morning': 'good morning', 'nordic': 'nordic ischio',
  'hip-thrust': 'hip thrust fessier', 'hip-thrust-m': 'hip thrust machine', 'abductor': 'abducteur abduction', 'adductor': 'adducteur adduction', 'glute-kick': 'kickback fessier',
  'kb-swing': 'swing kettlebell', 'calf-stand': 'mollet debout', 'calf-seat': 'mollet assis', 'calf-press': 'mollet presse', 'crunch': 'crunch abdo', 'cable-crunch': 'crunch poulie',
  'leg-raise': 'releve jambes abdos suspendu', 'plank': 'planche gainage plank', 'side-plank': 'gainage lateral planche laterale', 'ab-wheel': 'roue roulette abdo',
  'russian': 'russian twist rotation', 'wrist-curl': 'avant bras poignet', 'farmer': 'farmer walk marche fermier',
  'muscle-up': 'muscle up mu muscleup', 'muscle-up-band': 'muscle up assiste elastique band mu', 'hspu': 'handstand push up pompes poirier hspu',
  'handstand': 'poirier handstand equilibre mains appui tendu renverse', 'front-lever': 'front lever planche dorsale', 'planche': 'planche street workout full planche',
  'l-sit': 'l sit lsit equerre', 'pistol': 'pistol squat unijambiste'
};

/* Routines proposées au premier lancement (modifiables / supprimables). */
window.J2_SEED_ROUTINES = [
  { name: 'Push', items: [['bench', 4, '6–8'], ['db-incline', 3, '8–10'], ['ohp', 3, '6–8'], ['lateral', 3, '12–15'], ['pushdown-rope', 3, '10–12']] },
  { name: 'Pull', items: [['pullup', 4, '6–10'], ['row', 3, '8–10'], ['lat-pull', 3, '10–12'], ['face-pull', 3, '12–15'], ['ez-curl', 3, '10–12']] },
  { name: 'Jambes', items: [['squat', 4, '5–8'], ['rdl', 3, '8–10'], ['leg-press', 3, '10–12'], ['seated-curl', 3, '10–12'], ['calf-stand', 4, '12–15']] }
];
