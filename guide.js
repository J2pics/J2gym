/* J2shape — prise en main : raccourcis et « Premiers pas » sur l'accueil, page « Comment ça marche » (#/aide),
   astuces affichées une seule fois par écran (db.settings.tips), entrée dans les Réglages. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, plural } = J;
const D = () => J.db;
const ageNow = () => (J.nutr && J.nutr.ageNow ? J.nutr.ageNow() : null);
const okAge = n => { const a = ageNow(); return a != null && a >= n; };
const seen = () => { const s = D().settings; if (!s.tips || typeof s.tips !== 'object') s.tips = {}; return s.tips; };

/* ---------- astuces (une fois par écran) ---------- */
const TIPS = {
  /* v33-34 : nouveaux onglets (Suivi → Muscu + Progrès, le coach n'est plus un onglet) ; dit une fois où sont passées les choses */
  nav33: () => `Nouveaux onglets : Muscu = historique, exercices, routines, programme. Progrès = bilan, poids, photos, rangs.${J.ai && J.ai.offer() ? ' Coach = la bulle 💬 en haut.' : ''}`,
  bilan: 'Fais le check-in chaque matin (20 s) et note tes repas : le bilan te dit si ta sèche avance, ce qui coince (fibres, protéines, sommeil…) et quoi changer.',
  sommeil: 'Glisse la lune (coucher) et le soleil (réveil) sur la roue, ou touche les heures pour être précis. Touche une nuit de la frise pour la noter ou la corriger.',
  defis: 'Touche ▶ pour compter. Les pompes : pose ton téléphone par terre sous ton visage et touche l’écran avec le nez à chaque pompe. Un jour oublié ? Touche-le dans le calendrier du défi.',
  courses: 'Choisis ton magasin en haut. Touche un produit pour voir ses valeurs, où l’acheter et son prix, et + pour le mettre dans ta liste de courses.',
  semaine: 'Chaque dimanche soir, ton compte rendu est prêt : ce qui va, les 3 choses à améliorer en priorité, et des objectifs chiffrés pour la semaine d’après.',
  wk3: 'Les chiffres gris, c’est ta dernière fois (ou l’objectif). Tu as fait pareil ? Touche juste ✓. Sinon touche les chiffres : l’app te demande le poids, puis les reps. Touche le nom d’un exercice pour voir comment le faire.',
  ex: 'Le bonhomme montre les muscles travaillés (rouge = principal). En dessous : comment bien faire le mouvement, ta courbe et tes records.',
  nut: 'Touche « Ajouter » pour chercher un aliment, ou scanne le code-barres. Tes aliments récents s’ajoutent en un geste.',
  rang: 'Chaque exercice a son rang, de Silver à French Monster. Crée ta ligue avec un pseudo pour te comparer à tes potes.',
  plan: 'Ta semaine type se répète toutes les semaines : touche + pour ajouter une routine ou un sport. L’accueil te dira quoi faire chaque jour.',
  jeune: 'Programme ton rythme une fois : le minuteur se lance tout seul chaque jour. Tu peux aussi démarrer un jeûne à la main.',
  prog: 'Choisis un programme tout prêt, crée le tien en 6 choix, ou décris-le à l’IA. Il se range dans ton planning et l’accueil te dit quelle séance faire.',
  mob: 'Touche ▶ et laisse-toi guider : le bonhomme montre chaque mouvement, le minuteur compte et bipe à 3, 2, 1. Avant la séance, échauffe-toi ; après, étire-toi.'
};
const tipTxt = k => typeof TIPS[k] === 'function' ? TIPS[k]() : TIPS[k];
J.on('tip', k => (TIPS[k] && !seen()[k] ? `<div class="hint" data-tip="${k}"><span aria-hidden="true">💡</span><p>${esc(tipTxt(k))}</p><button class="icb" data-act="tipOk" data-k="${k}" aria-label="J’ai compris">${ic('x')}</button></div>` : ''));

/* ---------- accueil : premiers pas ---------- */
function steps() {
  const d = D(), L = [
    ['profil', 'Remplis ton profil', 'âge, taille, poids : calories et rangs à ta mesure', !!(J.nutr && J.nutr.prof()), 'nav', 'profil'],
    ['seance', 'Fais ta première séance', 'touche « Démarrer » ou la flèche d’une routine', d.sessions.length > 0, 'start', ''],
    ['plan', 'Choisis un programme', 'tout prêt, créé par toi ou par l’IA', d.programs.length > 0 || (d.plan && d.plan.week.some(x => x.length)), 'nav', 'prog'],
    ['repas', 'Note un repas', 'recherche ou code-barres', Object.values(d.food || {}).some(x => x && Object.keys(x).length), 'nav', 'nut']
  ];
  if (okAge(15)) L.push(['ligue', 'Défie tes potes', 'crée ta ligue avec ton pseudo', !!d.league || d.leagues.length > 0, 'nav', 'rang']);
  return L;
}
J.on('homeStart', () => {
  if (D().settings.startDone) return '';
  const L = steps(), n = L.filter(x => x[3]).length;
  if (n === L.length) return '';
  return `<div class="card gs"><div class="gs-h"><span class="lb">Premiers pas · ${n}/${L.length}</span><button class="lk" data-act="gsHide">Masquer</button></div>
    <div class="gs-bar"><i style="width:${Math.round(n / L.length * 100)}%"></i></div>
    ${L.map(([k, t, sub, done, act, to]) => `<button class="gs-r ${done ? 'ok' : ''}" data-act="${done ? 'nav' : act}" data-to="${done ? (to || 'hist') : to}"><span class="ck">${done ? ic('check') : ''}</span><span class="t"><b>${t}</b><span>${sub}</span></span>${done ? '' : ic('right')}</button>`).join('')}</div>`;
});
/* ---------- accueil : raccourcis ---------- */
J.on('homeQuick', ws => {
  const d = D(), n = J.plan ? J.plan.weekMarks(ws).filter(Boolean).length : 0;
  const T = [['plan', 'cal', 'Planning', n ? `${n} j prévu${n > 1 ? 's' : ''}` : 'À remplir']];
  if (J.fast && J.fast.adult()) {
    const st = J.fast.status(), on = d.fast && (d.fast.cur || d.fast.plan.on);
    T.push(['jeune', 'timer', 'Jeûne', !on ? 'Minuteur' : st.k === 'fast' ? 'En cours' : st.k === 'eat' ? 'Repas' : 'Programmé']);
  } else T.push(['ex', 'target', 'Exercices', 'Conseils']);
  T.push(okAge(15) ? ['rang', 'trophy', 'Ligues', d.leagues.length ? plural(d.leagues.length, 'ligue') : 'Défier'] : ['body', 'scale', 'Corps', 'Mesures']);
  const pa = J.prog && J.prog.active();
  T.splice(1, 0, ['prog', 'note', 'Programme', pa ? 'En cours' : 'Choisir']);
  return `<div class="qa">${T.map(([to, i, l, s]) => `<button data-act="nav" data-to="${to}">${ic(i)}<b>${l}</b><span>${esc(s)}</span></button>`).join('')}</div>`;
});

/* ---------- page « Comment ça marche » ---------- */
function vAide() {
  const S = [
    ['🏋️', 'Faire une séance', ['Touche « Démarrer une séance libre » sur l’accueil (ou le + en bas), ou la flèche d’une routine.', 'Les chiffres gris, c’est ta dernière fois (ou l’objectif) : si tu as fait pareil, touche juste ✓.', 'Sinon touche les chiffres : l’app te demande le poids, puis les reps (− / + ou les chiffres), puis « Valider ».', 'Après chaque ✓, le repos démarre tout seul en bas : 3 min (2 min au poids du corps). « + 15 s » si tu veux plus, « Passer » si tu es prêt, ou touche le temps pour le changer (gardé pour cet exercice ; les repos par défaut sont dans Réglages). À la fin : bip, bip, bip, biiip et « C’est reparti ! ».', 'Exercice à la barre : sous le poids, l’app te dit quels disques mettre de chaque côté (touche la ligne pour l’échauffement).', 'Touche le nom d’un exercice pour voir comment bien le faire.', 'Exercice remplacé, série en plus ? À la fin, « Garder ces changements » (coché d’office) : la routine ou le programme s’en souvient.', 'Séance oubliée, ou faite avant l’app ? Bouton + › « Séance déjà faite » (ou Muscu › Historique) : le jour, l’heure de début et de fin, la routine, puis coche les séries (« Tout cocher » reprend ta dernière fois). Elle compte dans ton historique, tes records et ta dépense du jour.'], 'start', '', 'Démarrer'],
    ['🤸', 'Échauffement et étirements', ['Avant la séance : un échauffement guidé de 4 à 8 min (tout le corps, haut, bas, gainage, complet), ou avant le sport (foot, course, combat), ou le matin à la maison. Au début d’une séance, l’app te le propose.', 'Après : des étirements guidés, 20 à 30 s par position : après la muscu, après le foot ou la course, et au quotidien (dos, cou et épaules, le soir, souplesse des hanches). L’app te les propose à la fin de la séance.', 'Un bonhomme animé montre chaque mouvement, le minuteur passe tout seul au suivant (bips à 3, 2, 1, voix en option).', 'Onglet « Mouvements » : chaque mouvement avec comment le faire et les muscles.'], 'nav', 'mob', 'S’échauffer, s’étirer'],
    ['🏃', 'Cardio', ['Tapis, marche inclinée, vélo, biking, elliptique, escalier, stepper, rameur, ski-erg, air bike, corde à sauter : ajoute-les à ta séance comme un exercice (filtre « Cardio »).', 'Une ligne = un bloc : la durée en minutes, puis les réglages de la machine (tapis : vitesse et inclinaison ; vélo : niveau ; rameur : mètres…). Fractionné ? Un bloc par allure.', 'Touche « Tu notes : … » pour choisir les réglages (distance, cadence, watts, calories affichées…) : gardé pour la prochaine fois.', 'Les calories du cardio comptent dans ta séance et ta dépense du jour ; ton cardio compte aussi pour ton rang Cardio.'], 'start', '', 'Démarrer une séance'],
    ['💪', 'Les exercices', ['Muscu › Exercices : touche un exercice pour voir les muscles visés (le bonhomme), comment le faire, ta courbe et tes records.', 'Un record que tu connais ? Bouton + › « Noter un max » (ou Progrès › Rangs) : il compte pour ta courbe et ton rang.'], 'nav', 'ex', 'Voir les exercices'],
    ['📋', 'Programmes', ['Choisis un programme poids du corps tout prêt (débutant, maison, street workout, muscle-up, figures, sèche…).', '« Créer mon programme » : objectif, niveau, jours, durée, matériel, et il est prêt (tes choix sont gardés pour la fois d’après).', okAge(18) ? '« Créer avec l’IA » : décris ce que tu veux avec tes mots, puis demande des changements.' : 'Chaque séance du programme se modifie comme une routine.', ...(okAge(15) ? ['« Partager le programme » : dans ta ligue, tes potes le voient et le lancent en un geste.'] : [])], 'nav', 'prog', 'Les programmes'],
    ['🎯', 'Défis', ['Accueil › « Défis du jour » : ta case du jour avec son objectif (ex. 0/2). Touche-la pour compter.', 'Pompes de l’année : 1 le 1er janvier, 2 le 2… 365 le 31 décembre. Pose ton téléphone par terre sous ton visage et touche l’écran avec le nez à chaque pompe.', 'Muscu › Défis : ajoute des squats, des abdos, du gainage (chrono) ou crée ton défi ; le calendrier montre les jours réussis et ta série.'], 'nav', 'defis', 'Mes défis'],
    ['📅', 'Planning', ['Remplis ta semaine type une fois : l’accueil te dit quoi faire chaque jour.', 'Décale ou annule une séance d’un geste.', 'Ajoute les rappels dans l’agenda de ton téléphone.'], 'nav', 'plan', 'Mon planning'],
    ['🥗', 'Nutrition', ['Ajoute ce que tu manges (recherche, code-barres, ou photo avec l’IA : elle ajoute d’office l’huile, le beurre et les sauces qu’on ne voit pas, et « Préciser » corrige son estimation).', '« Métabolisme de base » (Nutrition › Dépense du jour, ou ton profil) : touche-le pour voir le calcul avec tes chiffres. Adulte : tu peux mettre ton % de gras ou ton propre chiffre, tes calories suivent.', 'À côté de l’anneau, « Déficit prévu » : ce que ton objectif enlève à ta dépense (ex. −500 kcal par jour ≈ −0,45 kg par semaine ; « surplus » en prise de masse). Dessous : mangé − dépensé = ton déficit (−) ou ton surplus (+) du jour. Touche-le pour les explications.', 'Sous l’anneau, « Dépense du jour » : métabolisme + pas (NEAT) + sport + digestion = ta dépense totale (TDEE). Note tes pas pour qu’ils comptent.', okAge(18) ? 'Ton boulot (debout ou physique), le ménage, le bricolage comptent aussi : ajoute-les, ou « Raconte ta journée » et l’IA remplit pour toi.' : 'Ton boulot (debout ou physique), le ménage, le bricolage comptent aussi : ajoute-les comme une activité.', 'Note ton eau ici ; ton poids et tes mensurations dans Progrès › Corps.', 'Nutrition › « Courses saines » : quoi acheter de sain et de protéiné, magasin par magasin (Lidl, Carrefour, Leclerc…), avec la photo du produit, ses valeurs, les prix vus en magasin et ta liste de courses à cocher.'], 'nav', 'nut', 'Nutrition'],
    ['📈', 'Progrès', ['Check-in du matin sur l’accueil (20 s) : ta nuit sur la roue (glisse la lune sur ton coucher, le soleil sur ton réveil), puis énergie, faim, humeur.', 'Progrès › Bilan › Mon sommeil : ta durée, tes horaires, ta régularité et ta dette de sommeil sur 7 nuits, la frise de 14 nuits.', 'Le dimanche soir, ton compte rendu de la semaine arrive sur l’accueil : séances, repas, sommeil, pas, poids. Il dit ce qui va et les 3 choses à améliorer (ex. dormir plus : en sèche, mal dormir fait perdre moins de gras), avec des objectifs pour la semaine d’après.', 'Progrès › Bilan : chaque semaine, l’app te dit si ta sèche avance, ce qui coince (fibres, protéines, sommeil…) et quoi changer. « Pourquoi je ne perds pas ? » vérifie les causes avec tes données.', 'Plan de sèche : ton poids visé et une date, l’app calcule le déficit, tes calories, les pauses diète et la remontée (reverse diet).', 'Progrès › Corps : poids, photos datées (elles restent sur ton téléphone), mensurations.'], 'nav', 'bilan', 'Mon bilan'],
    ...(okAge(18) ? [['⏳', 'Jeûne intermittent', ['Choisis ton rythme (ex. 16:8) et tes heures : le minuteur se lance tout seul chaque jour.', 'Rappels possibles dans ton agenda.', 'Lis « Pour qui ce n’est pas adapté » avant de commencer.'], 'nav', 'jeune', 'Jeûne']] : []),
    ['🏆', 'Rangs, amis et ligues', ['Chaque exercice a un rang, de Silver à French Monster.', okAge(15) ? 'Crée ta ligue avec un pseudo, invite tes potes avec le lien ou le code.' : 'Le classement en ligne s’ouvre à 15 ans.', 'Partage ton planning ou une séance depuis Planning ou l’historique.'], 'nav', 'rang', 'Mes rangs'],
    ...(okAge(18) ? [['🤖', 'Coach IA', ['La bulle 💬 en haut à gauche des onglets.', 'Pose tes questions muscu ou nutrition, il connaît tes séances. Il peut aussi noter un repas, ta nuit, ton poids ou créer une séance : tu valides avec « Appliquer ».', 'Il faut une clé Gemini gratuite : le guide te montre comment l’obtenir.'], 'nav', 'coach', 'Coach']] : []),
    ['💾', 'Tes données', ['Tout reste sur ton téléphone, sans compte.', 'Exporte une sauvegarde de temps en temps (Réglages), surtout avant de changer de téléphone.'], 'nav', 'set', 'Réglages']
  ];
  return J.head('Comment ça marche', '', { back: true, sub: 'J2shape en 1 minute' })
    + S.map(([e, t, L, act, to, b]) => `<div class="card ga"><div class="ga-h"><span class="e" aria-hidden="true">${e}</span><b class="h2">${t}</b></div><ul>${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul><button class="ghost wide" data-act="${act}" data-to="${to}">${b}</button></div>`).join('')
    + `<button class="ghost wide" data-act="tipsReset" style="margin-top:6px">Revoir les astuces</button>`;
}

/* l'astuce « tout est rangé » est pour ceux qui ont connu l'ancienne accueil : un nouveau venu ne la voit pas */
J.on('start', () => { const d = D(); if (!d.profile && !d.sessions.length && !Object.keys(d.food || {}).length) seen().nav33 = 1; });
Object.assign(J.A, {
  tipOk: el => { seen()[el.dataset.k] = 1; J.save(); const t = el.closest('.hint'); if (t) t.remove(); },
  tipsReset: () => { D().settings.tips = {}; D().settings.startDone = false; J.save(true); J.toast('Les astuces vont réapparaître'); },
  gsHide: () => { D().settings.startDone = true; J.save(true); J.render(); }
});
J.on('settings', () => `<div class="sec"><span class="lb ink">Aide</span></div>
  <div class="card" style="padding:0"><button class="srow2" data-act="nav" data-to="aide"><div class="t"><b>Comment ça marche</b><span>Le guide de l’app en 1 minute</span></div>${ic('right')}</button>
  <button class="srow2" data-act="tipsReset"><div class="t"><b>Revoir les astuces</b><span>Et les « Premiers pas » de l’accueil</span></div>${ic('right')}</button></div>`);
J.VIEWS.aide = vAide;
})();
