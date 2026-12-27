/* J2shape — « Comprendre » (v31) : fiches courtes sur la nutrition, le sommeil, le déficit et les hormones, avec leurs sources.
   Ouvertes depuis le Bilan, les alertes (« Pourquoi ? ») et la page #/savoir. Textes simples, tutoiement, chiffres vérifiés dans les études citées. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic } = J;
const D = () => J.db;

/* sources (titre court, lien) */
const S = {
  helms: ['Helms et al., J Int Soc Sports Nutr 2014 : recommandations pour préparer une compétition de culturisme naturel', 'https://jissn.biomedcentral.com/articles/10.1186/1550-2783-11-20'],
  garthe: ['Garthe et al., Int J Sport Nutr Exerc Metab 2011 : deux vitesses de perte de poids chez des sportifs', 'https://doi.org/10.1123/ijsnem.21.2.97'],
  morton: ['Morton et al., Br J Sports Med 2018 : méta-analyse protéines et musculation', 'https://bjsm.bmj.com/content/52/6/376'],
  ameli: ['Assurance Maladie (ameli.fr) : fibres alimentaires, les repères', 'https://www.ameli.fr/assure/sante/themes/alimentation/fibres-alimentaires/fibres-alimentaires-consommation'],
  nedel: ['Nedeltcheva et al., Ann Intern Med 2010 : manque de sommeil et régime', 'https://doi.org/10.7326/0003-4819-153-7-201010050-00006'],
  spiegel: ['Spiegel et al., Ann Intern Med 2004 : sommeil court, leptine et ghréline', 'https://doi.org/10.7326/0003-4819-141-11-200412070-00008'],
  tasali: ['Tasali et al., JAMA Intern Med 2022 : dormir plus fait manger moins', 'https://doi.org/10.1001/jamainternmed.2021.8098'],
  aasmTeen: ['American Academy of Sleep Medicine : 8 à 10 h de sommeil de 13 à 18 ans', 'https://aasm.org/advocacy/position-statements/teen-sleep-duration-health-advisory/'],
  aasmAd: ['Watson et al., J Clin Sleep Med 2015 : au moins 7 h pour un adulte', 'https://doi.org/10.5664/jcsm.4758'],
  /* v39 : sommeil (roue) et compte rendu de la semaine */
  alkhatib: ['Al Khatib et al., Eur J Clin Nutr 2017 : manque de sommeil et calories mangées (méta-analyse)', 'https://doi.org/10.1038/ejcn.2016.201'],
  depner: ['Depner et al., Curr Biol 2019 : le sommeil de rattrapage du week-end ne suffit pas', 'https://doi.org/10.1016/j.cub.2019.01.069'],
  windred: ['Windred et al., Sleep 2024 : la régularité du sommeil prédit mieux la mortalité que sa durée', 'https://doi.org/10.1093/sleep/zsad253'],
  roenneberg: ['Roenneberg et al., Curr Biol 2012 : jet lag social et poids', 'https://doi.org/10.1016/j.cub.2012.03.038'],
  lamon: ['Lamon et al., Physiol Rep 2021 : une nuit blanche et la fabrication du muscle', 'https://doi.org/10.14814/phy2.14660'],
  drake: ['Drake et al., J Clin Sleep Med 2013 : café pris 0, 3 ou 6 h avant le coucher', 'https://doi.org/10.5664/jcsm.3170'],
  schoen17: ['Schoenfeld et al., J Sports Sci 2017 : séries par semaine et prise de muscle (méta-analyse)', 'https://doi.org/10.1080/02640414.2016.1210197'],
  paluch: ['Paluch et al., Lancet Public Health 2022 : nombre de pas par jour et mortalité', 'https://doi.org/10.1016/S2468-2667(21)00302-9'],
  paruthi: ['Paruthi et al., J Clin Sleep Med 2016 : heures de sommeil conseillées jusqu’à 18 ans (AASM)', 'https://doi.org/10.5664/jcsm.5866'],
  who2020: ['Bull et al., Br J Sports Med 2020 : recommandations de l’OMS sur l’activité physique', 'https://doi.org/10.1136/bjsports-2020-102955'],
  trexler: ['Trexler et al., J Int Soc Sports Nutr 2014 : adaptation du métabolisme à la perte de poids', 'https://doi.org/10.1186/1550-2783-11-7'],
  reds: ['Comité international olympique, Br J Sports Med 2023 : déficit énergétique relatif dans le sport (REDs)', 'https://bjsm.bmj.com/content/57/17/1073'],
  whitt: ['Whittaker et Wu, J Steroid Biochem Mol Biol 2021 : régimes pauvres en gras et testostérone', 'https://doi.org/10.1016/j.jsbmb.2021.105878'],
  matador: ['Byrne et al., Int J Obes 2018 : étude MATADOR (régime avec pauses)', 'https://doi.org/10.1038/ijo.2017.206'],
  icecap: ['Peos et al., Med Sci Sports Exerc 2021 : étude ICECAP (pauses chez des sportifs)', 'https://doi.org/10.1249/MSS.0000000000002636'],
  lichtman: ['Lichtman et al., N Engl J Med 1992 : calories notées et calories réelles', 'https://doi.org/10.1056/NEJM199212313272701'],
  white: ['White et al., Obstet Gynecol Int 2011 : rétention d’eau pendant le cycle', 'https://doi.org/10.1155/2011/138451'],
  steinberg: ['Steinberg et al., J Acad Nutr Diet 2015 : se peser chaque jour', 'https://doi.org/10.1016/j.jand.2014.12.011'],
  aap: ['American Academy of Pediatrics, Pediatrics 2016 : prévenir l’obésité et les troubles alimentaires chez les ados', 'https://doi.org/10.1542/peds.2016-1649'],
  ffab: ['Fédération française anorexie boulimie : ligne d’écoute', 'https://www.ffab.fr/500-ligne-tca-nouveau-numero']
};

/* fiches : t titre, s résumé (liste), b blocs (texte, ou ['li', …] pour une liste), src sources, k rubrique */
const ART = [
  { id: 'ados', k: 'base', t: 'Moins de 18 ans', s: 'Grandir d’abord : pas de régime strict', minor: true,
    b: ['Ton corps grandit encore : il a besoin d’énergie et de protéines. Les pédiatres déconseillent les régimes et le fait de sauter des repas à l’adolescence : ce qui marche, ce sont les habitudes.',
      ['li', 'Trois vrais repas par jour (plus une collation si tu as faim).', 'Des protéines à chaque repas, des fruits et des légumes, des féculents pour ton énergie.', 'Du sport que tu aimes, et 8 à 10 h de sommeil.'],
      'Si tu veux changer ton poids, parles-en à un adulte ou à ton médecin. Dans l’app, la sèche est limitée à un déficit doux.',
      'Si tu penses tout le temps à la nourriture ou à ton poids, ou si tu culpabilises après avoir mangé, parles-en. Ligne Anorexie Boulimie Info Écoute (gratuite, anonyme) : 09 69 325 900, lundi, mardi, jeudi et vendredi de 16 h à 18 h.'],
    src: ['aap', 'aasmTeen', 'ffab'] },
  { id: 'deficit', k: 'base', t: 'Gros ou petit déficit ?', s: 'La bonne vitesse pour perdre du gras, pas du muscle',
    b: ['Le repère des études : perdre 0,5 à 1 % de ton poids par semaine. Pour 80 kg, c’est 0,4 à 0,8 kg par semaine.',
      'Chez des sportifs qui faisaient de la muscu, ceux qui perdaient environ 0,7 % par semaine ont gagné du muscle pendant leur régime. Ceux qui allaient plus vite (environ 1 % par semaine) n’en ont pas gagné.',
      ['li', 'Léger (≤ 0,5 %/sem.) : le plus facile à tenir, idéal si tu es déjà assez sec ou pour garder la force.', 'Modéré (0,5 à 1 %/sem.) : le bon compromis pour la plupart des gens.', 'Gros (plus de 1 %/sem.) : plus rapide mais plus de faim, de fatigue et de muscle perdu. Seulement sur une courte période, et si tu as beaucoup à perdre.'],
      'Plus tu es sec, plus il faut aller doucement. Avec une date et un poids visé, l’app calcule le rythme nécessaire et te dit s’il est raisonnable.'],
    src: ['helms', 'garthe'], plan: true },
  { id: 'proteines', k: 'base', t: 'Combien de protéines ?', s: '1,6 à 2,2 g par kg, un peu plus en sèche',
    b: ['Pour prendre du muscle, environ 1,6 g de protéines par kg et par jour suffit à la plupart des gens ; viser 2,2 g/kg couvre presque tout le monde.',
      'En sèche, on monte un peu : ça aide à garder le muscle pendant le déficit.',
      'L’app vise 2,2 g/kg en sèche et 1,8 g/kg sinon. Si tu es en surpoids, le calcul se fait sur un poids de référence (celui d’un IMC de 27), sinon le chiffre serait trop haut.',
      ['li', 'Répartis-les sur 3 à 5 repas : environ 0,4 g/kg par repas.', 'Sources faciles : œufs, poulet, poisson, thon en boîte, skyr, fromage blanc, lentilles, pois chiches, tofu.', 'La whey n’est pas obligatoire : c’est juste pratique.']],
    src: ['morton', 'helms'] },
  { id: 'fibres', k: 'base', t: 'Les fibres', s: '25 à 40 g par jour : elles calent et aident à digérer',
    b: ['Repère pour un adulte : 25 à 40 g de fibres par jour (l’Anses vise 30 g). Avant 18 ans, l’app vise 25 g.',
      'Elles aident à être rassasié, ce qui est précieux en sèche, et à bien digérer.',
      ['li', 'Légumes secs : lentilles, pois chiches, haricots (environ 8 à 14 g de fibres pour 100 g cuits, d’après la table Ciqual).', 'Céréales complètes : flocons d’avoine, pain complet, riz ou pâtes complètes.', 'Fruits (poire, pomme, framboises), légumes, amandes et noix.'],
      'Augmente petit à petit et bois assez : trop d’un coup peut faire gonfler le ventre.',
      'L’app compte les fibres des aliments qui les indiquent (table Ciqual, la plupart des produits scannés, l’IA) et te prévient si tu en manques plusieurs jours de suite.'],
    src: ['ameli'] },
  { id: 'sommeil', k: 'corps', t: 'Sommeil et perte de gras', s: 'Mal dormir freine la sèche et donne faim',
    b: ['Dans une étude, des personnes au même régime ont dormi soit 8 h 30, soit 5 h 30 pendant deux semaines. En dormant peu, elles ont perdu 55 % de gras en moins et 60 % de muscle en plus, et elles avaient plus faim.',
      'Le manque de sommeil dérègle la faim : la leptine (l’hormone qui cale) baisse et la ghréline (celle qui donne faim) monte.',
      'À l’inverse, des adultes qui dormaient peu ont dormi environ 1 h de plus par nuit : ils ont mangé environ 270 kcal de moins par jour, sans rien faire d’autre.',
      'Dormir peu donne faim : dans les études, les personnes privées de sommeil mangent en moyenne 385 kcal de plus par jour.',
      'Les horaires comptent aussi : la régularité du sommeil est liée à la santé au moins autant que sa durée, et rattraper le week-end n’efface pas une semaine de nuits courtes.',
      ['li', 'Vise au moins 7 h par nuit (adulte), 8 à 10 h entre 13 et 18 ans.', 'Couche-toi et lève-toi à heure fixe, même le week-end.', 'Coupe les écrans 30 min avant, chambre fraîche et sombre.', 'Pas de café ni de boisson énergisante dans les 6 h avant de dormir.'],
      'Note ta nuit sur la roue (check-in du matin, ou Progrès › Bilan › Mon sommeil) : le compte rendu du dimanche te dira si elle freine ta sèche.'],
    src: ['nedel', 'spiegel', 'tasali', 'alkhatib', 'windred', 'depner', 'drake', 'aasmAd', 'aasmTeen'] },
  { id: 'hormones', k: 'corps', t: 'Déficit et hormones', s: 'Les signes que ton corps encaisse mal',
    b: ['Un déficit trop gros ou trop long fait réagir le corps : il dépense moins (tu bouges moins sans t’en rendre compte), la faim monte, et plusieurs hormones baissent (leptine, hormones de la thyroïde, testostérone). Chez les femmes, les règles peuvent se dérégler.',
      ['li', 'Signes à surveiller : fatigue qui dure, tu as souvent froid, libido en baisse, sommeil qui se dégrade, force qui baisse, humeur à plat.', 'Chez les femmes : règles en retard, plus légères ou absentes.'],
      'Ne descends pas trop bas en lipides : garde au moins 20 à 25 % de tes calories en gras. Les régimes très pauvres en gras font baisser la testostérone chez l’homme.',
      'Si plusieurs signes apparaissent : remonte au maintien 1 à 2 semaines (pause diète) ou réduis le déficit. Si tes règles s’arrêtent ou si la fatigue ne passe pas, parles-en à un médecin : c’est un signal d’alerte.',
      'Le check-in du matin (énergie, faim, humeur, stress, libido) sert à repérer ces signes tôt.'],
    src: ['trexler', 'reds', 'whitt', 'helms'] },
  { id: 'pause', k: 'plan', t: 'La pause diète', s: '1 à 2 semaines au maintien pour souffler',
    b: ['Une pause diète, c’est 1 à 2 semaines au maintien au milieu d’une sèche, puis tu reprends.',
      'Chez des hommes en surpoids, alterner 2 semaines de régime et 2 semaines au maintien a fait perdre plus de poids et de gras que le régime sans pause, pour le même nombre de semaines de régime.',
      'Chez des sportifs entraînés, faire une semaine au maintien après chaque bloc de 3 semaines a donné la même perte de gras et de muscle que sans pause, mais avec moins de faim.',
      ['li', 'Utile si ta sèche dure plus de 8 à 12 semaines.', 'Ou quand la faim, la fatigue ou le moral flanchent.', 'Ou pour une période où tu ne pourras pas suivre (vacances, fêtes).'],
      'La sèche dure plus longtemps au total, mais elle est plus facile à tenir. Dans ton plan de sèche, l’app place les pauses toute seule.'],
    src: ['matador', 'icecap'], plan: true },
  { id: 'reverse', k: 'plan', t: 'Reverse diet : remonter ses calories', s: 'Finir une sèche sans tout reprendre',
    b: ['À la fin d’une sèche, ton maintien est souvent un peu plus bas qu’avant : tu pèses moins, et ton corps s’est adapté au déficit.',
      'Deux façons de finir : remonter d’un coup au maintien, ou remonter par paliers (environ 100 à 150 kcal de plus chaque semaine) en surveillant la balance.',
      'La remontée par paliers aide surtout à garder le contrôle, à ne pas tout reprendre d’un coup et à trouver ton vrai maintien. Il n’y a pas de preuve solide qu’elle « répare » le métabolisme : remonter d’un coup est aussi valable.',
      'Normal : +0,5 à 1 kg les premiers jours en remangeant plus de glucides. C’est de l’eau et du glycogène, pas du gras.',
      'Quand tu finis une sèche, l’app te propose une remontée de 2 à 8 semaines et ajuste ton objectif chaque semaine.'],
    src: ['trexler'], plan: true },
  { id: 'plateau', k: 'plan', t: 'Je ne perds plus : pourquoi ?', s: 'Les vraies causes d’une sèche qui bloque',
    b: ['Le poids bouge chaque jour avec l’eau, le sel, les glucides, la digestion et le cycle. Regarde la tendance sur 2 semaines, jamais un seul jour.',
      'On sous-estime facilement ce qu’on mange : dans une étude, des personnes qui « ne perdaient pas malgré le régime » mangeaient en réalité beaucoup plus que ce qu’elles notaient. Leur métabolisme était normal.',
      ['li', 'Jours non notés : week-ends, grignotage, huile de cuisson, sauces, boissons.', 'Moins de pas qu’avant : en déficit, on bouge moins sans s’en rendre compte.', 'Sommeil court ou stress.', 'Rétention d’eau : règles, nouvelle activité, repas salé.'],
      'Que faire : note tout pendant 2 semaines, garde tes pas, dors 7 h ou plus. Si ça ne bouge toujours pas, baisse de 100 à 150 kcal ou ajoute 2 000 pas par jour. En sèche depuis longtemps ? Fais plutôt une pause diète.',
      'Le Bilan fait ce tri avec tes données (« Pourquoi je ne perds pas ? »).'],
    src: ['lichtman', 'trexler'] },
  { id: 'cycle', k: 'corps', t: 'Le cycle et la balance', s: 'Pourquoi le poids monte autour des règles', fem: true,
    b: ['Beaucoup de femmes retiennent de l’eau autour des règles. Dans une étude sur un an, la sensation de rétention d’eau était la plus forte le premier jour des règles, et montait aussi autour de l’ovulation.',
      'Pour comparer, prends ton poids au même moment de chaque cycle, ou regarde la tendance sur un mois entier.',
      'Des règles qui s’arrêtent ou deviennent très irrégulières pendant un régime peuvent être le signe d’un déficit trop important : remonte tes calories et parles-en à un médecin.',
      'Active « Suivre mon cycle » dans le check-in : le bilan en tiendra compte quand la balance monte.'],
    src: ['white', 'reds'] },
  { id: 'pesee', k: 'corps', t: 'Bien se peser', s: 'Le matin, souvent, et regarder la tendance',
    b: [['li', 'Le matin, après les toilettes, avant de manger ou de boire.', 'Même balance, même tenue (ou sans).', 'Le plus souvent possible : idéalement chaque jour, au moins 3 fois par semaine.'],
      'Se peser chaque jour aide à garder les bonnes habitudes. Ce qui compte, c’est la moyenne : l’app calcule ta tendance et ignore les variations d’un jour.',
      'Le tour de taille et les photos montrent mieux la perte de gras, surtout si tu prends du muscle en même temps.'],
    src: ['steinberg'] }
];
const KS = [['base', 'Les bases'], ['plan', 'Sèche, pauses et remontée'], ['corps', 'Ton corps']];
const byId = id => ART.find(a => a.id === id);
const female = () => !!(D().profile && D().profile.sex === 'f');
const minor = () => { const a = J.nutr && J.nutr.ageNow(); return a != null && a < 18; };
const visible = a => (!a.fem || female()) && (!a.minor || minor());

function block(b) { return Array.isArray(b) ? `<ul>${b.slice(1).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(b)}</p>`; }
function artHtml(a) {
  return `<div class="sh"><b class="h2">${esc(a.t)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <div class="art">${a.b.map(block).join('')}</div>
    ${a.plan && D().profile ? `<button class="ghost wide" style="margin-top:6px" data-act="artGo" data-to="objectif">${ic('cal')}Mon plan de sèche</button>` : ''}
    <p class="lb grp" style="margin:18px 2px 8px">Sources</p>
    <ol class="srcs">${a.src.map(k => S[k]).filter(Boolean).map(([l, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join('')}</ol>
    <p class="src" style="margin-top:10px">Conseils généraux : ils ne remplacent pas un médecin ou un diététicien.</p>`;
}
function openArt(id) { const a = byId(id); if (!a) return; J.openSheet(artHtml(a), 'art-sh'); }
function vSavoir() {
  let h = J.head('Comprendre', '', { back: true, sub: 'Nutrition, sommeil, sèche : l’essentiel, avec les études' });
  for (const [k, l] of KS) {
    const L = ART.filter(a => a.k === k && visible(a)); if (!L.length) continue;
    h += `<div class="sec"><span class="lb ink">${l}</span></div><div class="opts">${L.map(a => `<button class="opt two" data-act="art" data-id="${a.id}"><span style="flex:1">${esc(a.t)}<small>${esc(a.s)}</small></span>${ic('right')}</button>`).join('')}</div>`;
  }
  return h + '<p class="src">Ces fiches donnent des repères généraux tirés des études citées. En cas de problème de santé, de douleur ou de trouble alimentaire, parles-en à un professionnel.</p>';
}
/* liste courte pour le Bilan */
const cards = ids => ids.map(byId).filter(a => a && visible(a)).map(a => `<button class="opt two" data-act="art" data-id="${a.id}"><span style="flex:1">${esc(a.t)}<small>${esc(a.s)}</small></span>${ic('right')}</button>`).join('');

Object.assign(J.A, {
  art: el => openArt(el.dataset.id),
  artGo: el => { J.closeSheet(); J.go(el.dataset.to); }
});
J.VIEWS.savoir = vSavoir;
J.savoir = { ART, openArt, cards, byId, S };
})();
