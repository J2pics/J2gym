/* J2shape — fiche exercice : bonhomme blanc avec les muscles visés en rouge, « comment faire ».
   Calculateur de charges : seulement dans la séance, sur la charge en train d'être notée (ligne sous les valeurs du pavé).
   Silhouette et zones musculaires : react-body-highlighter (© 2020 GV79, licence MIT,
   https://github.com/giavinh79/react-body-highlighter), polygones repris tels quels (face : a, dos : p).
   Texte complet de la licence : vendor/LICENSE-react-body-highlighter.txt
   Zones : ch pecs, ob obliques, ab abdos, bi biceps, tr triceps, ne haut des trapèzes (vue de face), fd épaules, bd arrière d'épaule,
   fo avant-bras, ad adducteurs, qu quadriceps, ca mollets, tp trapèzes, ub haut du dos, lb lombaires, gl fessiers, ha ischios ; hd tête, kn genoux. */
(() => {
'use strict';
const J = window.J2;
const { esc, ic, fk } = J;
const $ = s => document.querySelector(s);
const D = () => J.db;
const BODY = { a: [['ch','518 416 510 551 580 580 678 555 706 473 620 416'],['ch','298 465 314 555 408 580 482 551 478 420 376 420'],['ob','686 633 673 571 588 596 600 641 604 833 657 788 665 698'],['ob','339 784 331 718 310 633 322 571 408 592 392 633 392 837'],['ab','563 592 580 641 584 780 584 927 563 984 551 1041 514 1078 510 845 506 673 510 571'],['ab','437 588 486 571 490 673 486 845 482 1073 445 1037 408 914 408 784 412 645'],['bi','167 682 180 714 229 661 290 539 278 494 204 559'],['bi','714 494 702 547 763 661 816 718 829 690 788 555'],['tr','694 555 694 616 759 727 776 702 755 673'],['tr','224 694 298 555 298 608 229 731'],['ne','555 237 506 335 506 392 616 400 706 449 694 367 633 351 584 306'],['ne','290 449 302 371 363 351 412 302 445 245 490 339 486 392 380 396'],['fd','784 531 796 478 792 412 759 380 710 363 722 429 714 473'],['fd','282 473 212 531 200 478 204 408 245 371 286 371 269 433'],['hd','424 29 400 118 420 196 461 233 498 253 547 224 576 192 592 102 571 24 498 0'],['ad','527 1102 543 1249 600 1102 620 1000 649 943 600 927 567 1045'],['ad','478 1106 449 1253 420 1159 404 1131 396 1073 380 1024 347 939 396 922 416 992 437 1053'],['qu','347 988 371 1082 371 1278 343 1371 310 1327 294 1200 282 1114 294 1008 322 947'],['qu','633 1057 645 1000 669 947 702 1012 710 1118 682 1331 653 1376 624 1286 620 1114'],['qu','388 1294 384 1122 412 1184 445 1294 429 1351 400 1461 363 1465 355 1400'],['qu','596 1457 555 1290 608 1139 612 1302 641 1396 629 1465'],['qu','327 1384 265 1457 257 1367 257 1273 269 1143 294 1335'],['qu','718 1131 739 1241 739 1404 727 1457 665 1384 702 1335'],['kn','339 1400 347 1433 355 1473 363 1510 351 1567 298 1567 273 1527 273 1473 302 1441'],['kn','657 1400 722 1478 722 1522 698 1571 649 1567 629 1510'],['ca','714 1604 735 1535 767 1612 796 1678 784 1878 796 1955 747 1955'],['ca','249 1947 278 1649 282 1604 261 1543 249 1576 224 1616 208 1678 220 1882 208 1955'],['ca','727 1951 698 1592 653 1584 641 1624 641 1653 657 1771'],['ca','355 1584 359 1624 359 1669 351 1722 351 1767 322 1820 306 1873 269 1947 273 1878 282 1804 286 1755 290 1698 298 1641 302 1588'],['fo','61 886 102 751 147 702 163 743 192 735 45 976 0 1000'],['fo','845 698 833 735 800 731 951 984 1000 1004 935 894 898 763'],['fo','776 722 776 776 804 841 853 898 922 1012 947 996'],['fo','69 1012 135 906 188 841 216 771 212 718 49 988']], p: [['hd','506 0 460 9 409 55 404 128 451 200 557 200 591 136 596 47 557 13'],['tp','447 217 477 217 472 383 477 647 383 532 353 409 311 366 391 332 438 272'],['tp','523 217 557 217 566 272 609 328 689 366 647 404 617 532 523 647 532 383'],['bd','294 370 230 391 174 443 183 536 243 494 272 464'],['bd','711 370 783 396 826 447 817 536 749 489 723 451'],['ub','311 387 281 489 285 553 340 753 472 711 472 664 366 540 336 413'],['ub','689 387 719 494 715 562 660 753 528 711 528 664 634 545 664 417'],['tr','268 498 179 557 145 723 166 817 217 638 268 557'],['tr','736 502 821 557 860 732 834 821 779 630 732 557'],['tr','268 583 268 685 230 753 191 774 226 655'],['tr','728 583 770 647 804 774 766 753 728 689'],['lb','477 728 345 770 353 834 494 1021 468 830'],['lb','523 728 655 770 647 834 506 1021 532 838'],['fo','864 757 911 834 932 940 1000 1064 962 1043 881 894 843 838'],['fo','136 757 89 838 68 936 0 1064 38 1043 123 885 157 830'],['fo','813 796 774 779 791 847 911 1038 932 1089 945 1047'],['fo','187 796 221 779 209 843 94 1030 68 1085 51 1047'],['gl','447 996 302 1085 298 1187 315 1260 472 1213 494 1149'],['gl','553 991 511 1145 523 1209 681 1260 698 1191 694 1085'],['ad','481 1230 447 1230 413 1255 451 1443 485 1357 489 1294'],['ad','519 1226 557 1234 591 1260 549 1443 519 1362 511 1294'],['ha','289 1221 311 1294 366 1260 353 1353 345 1502 294 1583 289 1468 277 1413 272 1315'],['ha','715 1217 694 1289 638 1260 655 1366 664 1502 711 1583 715 1477 728 1421 736 1319'],['ha','387 1255 443 1460 404 1668 362 1528 370 1353'],['ha','617 1255 634 1362 643 1532 600 1668 562 1464'],['kn','345 1532 311 1591 336 1664 374 1626'],['kn','664 1536 630 1630 668 1664 694 1591'],['ca','294 1604 285 1672 247 1796 238 1928 255 1970 285 1932 298 1800 319 1711 319 1668'],['ca','374 1651 353 1677 332 1719 311 1804 302 1919 340 2000 387 1906 391 1689'],['ca','630 1651 613 1685 617 1906 664 1996 706 1919 689 1796 668 1702'],['ca','706 1604 723 1685 757 1791 766 1928 745 1966 723 1936 706 1796 681 1681'],['ca','285 1957 302 1957 336 2017 306 2200 285 2136 268 1983'],['ca','698 1957 719 1957 736 1983 719 2132 702 2196 672 2021']] }, BH = { a: 1955, p: 2200 };

/* [principaux, secondaires, 3 conseils séparés par |, erreur à éviter] */
const I = {
  bench: ['ch', 'tr fd', 'Omoplates serrées et basses, pieds bien à plat, légère cambrure.|Descends la barre sous contrôle jusqu’au bas des pecs, coudes à environ 45° du corps.|Pousse en expirant, fesses collées au banc, poignets droits.', 'Rebondir la barre sur la poitrine ou écarter les coudes à 90° (épaules en danger).'],
  'db-bench': ['ch', 'tr fd', 'Haltères au-dessus des épaules, omoplates serrées.|Descends en arc jusqu’à sentir l’étirement des pecs, coudes à environ 45°.|Remonte en rapprochant un peu les haltères, sans les cogner.', 'Descendre trop bas en laissant les épaules partir vers l’avant.'],
  incline: ['ch', 'fd tr', 'Banc à 30–45° : plus haut, ce sont surtout les épaules qui bossent.|Descends la barre vers le haut des pecs, sous les clavicules.|Omoplates serrées, bas du dos en contact avec le banc.', 'Décoller les fesses pour pousser plus lourd.'],
  'db-incline': ['ch', 'fd tr', 'Banc à 30°, haltères alignés avec le haut des pecs.|Descends lentement, coudes légèrement rentrés.|Pousse vers le haut et un peu vers l’intérieur.', 'Laisser les haltères partir trop loin derrière (épaules étirées).'],
  decline: ['ch', 'tr', 'Jambes bien bloquées sous les boudins.|Descends la barre vers le bas des pecs.|Contrôle la descente et garde un pareur.', 'Descendre la barre vers le cou ou s’entraîner sans pareur.'],
  'smith-bench': ['ch', 'tr fd', 'Place le banc pour que la barre arrive au milieu des pecs.|Omoplates serrées, coudes à environ 45°.|Règle les sécurités à hauteur de poitrine.', 'Banc mal placé : la barre descend vers le cou.'],
  'chest-press': ['ch', 'tr fd', 'Règle le siège : poignées à hauteur du milieu des pecs.|Dos collé au dossier, omoplates serrées.|Pousse sans verrouiller les coudes, reviens lentement.', 'Décoller le dos du siège en fin de série.'],
  'db-fly': ['ch', 'fd', 'Bras légèrement fléchis : cet angle ne bouge plus.|Ouvre en arc jusqu’à l’étirement des pecs, pas plus.|Referme comme pour enlacer un tronc d’arbre.', 'Plier les coudes pendant le mouvement (ça devient un développé).'],
  'cable-fly': ['ch', 'fd', 'Un pied en avant, buste légèrement penché.|Bras presque tendus, ramène les mains devant toi en arc.|Serre les pecs une seconde, reviens lentement.', 'Tirer avec les bras et les épaules au lieu des pecs.'],
  'pec-deck': ['ch', 'fd', 'Règle le siège : poignées à hauteur des épaules.|Ferme les bras en serrant les pecs.|Reviens lentement jusqu’à l’étirement.', 'Laisser la charge revenir d’un coup.'],
  pushup: ['ch', 'tr fd ab', 'Mains un peu plus larges que les épaules, corps gainé de la tête aux pieds.|Descends la poitrine près du sol, coudes à environ 45°.|Pousse en gardant les fesses alignées.', 'Creuser le bas du dos ou ne faire que la moitié du mouvement.'],
  'dips-chest': ['ch', 'tr fd', 'Buste penché vers l’avant, coudes légèrement écartés.|Descends jusqu’à ce que les épaules arrivent au niveau des coudes.|Pousse sans balancer les jambes.', 'Descendre trop bas en forçant sur les épaules.'],
  deadlift: ['lb gl ha', 'ub tp qu fo', 'Barre au-dessus du milieu des pieds, tibias près de la barre.|Dos plat et gainé, poitrine sortie : pousse le sol avec les jambes.|Barre collée aux jambes, verrouille hanches et genoux ensemble en haut.', 'Arrondir le bas du dos ou laisser la barre s’éloigner du corps.'],
  pullup: ['ub', 'bi bd fo', 'Prise un peu plus large que les épaules, bras tendus au départ.|Tire les coudes vers le bas et les côtes, poitrine vers la barre.|Menton au-dessus de la barre, puis redescends contrôlé jusqu’en bas.', 'Se balancer ou faire des demi-répétitions.'],
  chinup: ['ub bi', 'bd fo', 'Paumes vers toi, mains à largeur d’épaules.|Tire en serrant les omoplates, poitrine vers la barre.|Redescends lentement jusqu’aux bras tendus.', 'Tirer avec de l’élan au lieu des muscles.'],
  'lat-pull': ['ub', 'bi bd', 'Cuisses bloquées, buste légèrement incliné en arrière.|Tire la barre vers le haut des pecs en baissant les coudes.|Remonte lentement jusqu’aux bras tendus.', 'Tirer derrière la nuque ou se pencher très en arrière.'],
  'lat-pull-close': ['ub', 'bi', 'Prise serrée (poignée en V), buste droit.|Tire vers le haut du ventre, coudes le long du corps.|Étire bien le dos en remontant.', 'Arrondir le dos et tirer seulement avec les bras.'],
  row: ['ub tp', 'lb bi bd', 'Buste penché à environ 45°, dos plat, genoux fléchis.|Tire la barre vers le nombril en serrant les omoplates.|Redescends contrôlé sans bouger le buste.', 'Se redresser à chaque répétition pour donner de l’élan.'],
  'db-row': ['ub', 'bi bd tp', 'Main et genou en appui sur le banc, dos plat.|Tire l’haltère vers la hanche, coude près du corps.|Descends jusqu’à l’étirement du dos.', 'Tourner le buste pour monter l’haltère.'],
  'cable-row': ['ub tp', 'bi bd', 'Assis, genoux légèrement fléchis, dos droit.|Tire la poignée vers le ventre en serrant les omoplates.|Reviens en laissant les épaules s’avancer, sans arrondir le dos.', 'Se balancer d’avant en arrière avec le buste.'],
  'tbar-row': ['ub tp', 'lb bi', 'Buste penché, dos plat, poitrine sortie.|Tire la barre vers la poitrine, coudes près du corps.|Contrôle la descente.', 'Arrondir le bas du dos.'],
  'machine-row': ['ub tp', 'bi bd', 'Poitrine contre l’appui, poignées à bout de bras.|Tire les coudes vers l’arrière en serrant les omoplates.|Reviens lentement.', 'Décoller la poitrine de l’appui pour tricher.'],
  pullover: ['ub', 'ch tr', 'Face à la poulie haute, bras presque tendus.|Ramène la barre vers les cuisses en arc, en contractant le dos.|Remonte lentement jusqu’à l’étirement.', 'Plier les coudes (ça devient une extension triceps).'],
  shrug: ['tp ne', 'fo', 'Haltères le long du corps, bras tendus.|Monte les épaules vers les oreilles, tiens une seconde.|Redescends lentement.', 'Rouler les épaules en cercle (inutile et risqué).'],
  hyperext: ['lb', 'gl ha', 'Bassin calé sur l’appui, corps aligné.|Descends le buste en gardant le dos plat.|Remonte jusqu’à l’alignement, sans hyper-cambrer.', 'Monter trop haut en cambrant le bas du dos.'],
  ohp: ['fd', 'tr tp ab', 'Debout, fesses et abdos serrés, barre sur le haut des pecs.|Pousse à la verticale : la tête recule, puis revient sous la barre.|Bras tendus, barre au-dessus du milieu des pieds.', 'Cambrer fort le bas du dos pour pousser.'],
  'db-ohp': ['fd', 'tr tp', 'Assis dos droit, haltères à hauteur des oreilles.|Pousse au-dessus de la tête sans cogner les haltères.|Redescends jusqu’aux oreilles, contrôlé.', 'Décoller le dos du dossier et cambrer.'],
  arnold: ['fd', 'tr bd', 'Départ paumes vers toi, haltères devant le visage.|Pousse en tournant les poignets pour finir paumes vers l’avant.|Redescends en refaisant la rotation inverse.', 'Aller trop vite et perdre le contrôle de la rotation.'],
  'shoulder-press': ['fd', 'tr', 'Règle le siège : poignées à hauteur des épaules.|Pousse sans verrouiller complètement les coudes.|Redescends lentement.', 'Siège trop bas : la descente devient risquée pour l’épaule.'],
  lateral: ['fd bd', 'tp', 'Buste légèrement penché, bras presque tendus.|Monte les haltères sur les côtés jusqu’à hauteur d’épaules, coudes en premier.|Redescends lentement, sans balancer.', 'Prendre trop lourd et lancer avec le dos.'],
  'cable-lateral': ['fd bd', 'tp', 'Poulie basse, poignée dans la main opposée à la machine.|Monte le bras sur le côté jusqu’à l’épaule.|Contrôle toute la descente : la tension reste en bas.', 'Hausser l’épaule (ce sont alors les trapèzes qui travaillent).'],
  'rear-delt': ['bd', 'ub tp', 'Buste penché presque à l’horizontale, dos plat.|Ouvre les bras sur les côtés, coudes légèrement fléchis.|Serre l’arrière des épaules en haut, redescends lentement.', 'Serrer les omoplates à fond : le dos prend le relais.'],
  'face-pull': ['bd', 'tp ub', 'Poulie à hauteur du visage, corde en prise neutre.|Tire la corde vers le front en écartant les mains.|Finis coudes hauts, pouces vers l’arrière.', 'Tirer vers le ventre ou se pencher en arrière.'],
  'reverse-deck': ['bd', 'ub tp', 'Poitrine contre le dossier, bras tendus devant toi.|Ouvre les bras vers l’arrière à hauteur d’épaules.|Reviens lentement.', 'Charge trop lourde : le dos et les bras compensent.'],
  'upright-row': ['fd tp', 'bd ne bi', 'Prise largeur d’épaules (plus large = plus confortable).|Monte la barre le long du corps, coudes au-dessus des mains.|Arrête-toi quand les coudes sont à hauteur d’épaules.', 'Prise trop serrée et barre trop haute : épaules coincées.'],
  curl: ['bi', 'fo', 'Debout, coudes collés au corps.|Monte la barre en contractant les biceps, sans bouger les coudes.|Redescends lentement jusqu’aux bras tendus.', 'Balancer le buste pour monter la barre.'],
  'ez-curl': ['bi', 'fo', 'Mains sur les parties inclinées de la barre, coudes fixes.|Monte sans avancer les coudes.|Descends complètement, contrôlé.', 'Ne pas tendre les bras en bas (amplitude réduite).'],
  'db-curl': ['bi', 'fo', 'Haltères le long du corps, paumes vers l’avant.|Monte en gardant les coudes fixes.|Contrôle la descente.', 'Balancer le corps ou avancer les coudes.'],
  hammer: ['bi fo', '', 'Prise neutre, pouces vers le haut.|Monte l’haltère sans tourner le poignet.|Coudes fixes le long du corps.', 'Monter avec de l’élan.'],
  'incline-curl': ['bi', 'fo', 'Banc incliné à 45–60°, bras pendants derrière le corps.|Monte sans avancer les coudes.|Descends jusqu’à l’étirement complet.', 'Décoller les épaules du banc.'],
  preacher: ['bi', 'fo', 'Aisselles calées en haut du pupitre.|Monte la barre en contractant.|Descends lentement, sans lâcher en bas.', 'Laisser tomber la charge en bas (tendon du biceps en danger).'],
  'cable-curl': ['bi', 'fo', 'Face à la poulie basse, coudes fixes.|Monte jusqu’à la contraction complète.|Descends en gardant la tension.', 'Avancer les coudes en fin de mouvement.'],
  dips: ['tr', 'ch fd', 'Buste droit, coudes vers l’arrière.|Descends jusqu’à ce que les bras fassent environ 90°.|Pousse jusqu’aux bras tendus.', 'Descendre trop bas en écrasant les épaules.'],
  skull: ['tr', '', 'Allongé, barre au-dessus du front, coudes vers le plafond.|Descends la barre vers le front en ne pliant que les coudes.|Remonte en contractant les triceps.', 'Écarter les coudes ou bouger les épaules.'],
  'pushdown-rope': ['tr', '', 'Coudes collés au corps, buste légèrement penché.|Pousse la corde vers le bas et écarte les mains en fin de mouvement.|Remonte jusqu’à l’angle droit sans bouger les coudes.', 'Utiliser le poids du corps pour pousser.'],
  pushdown: ['tr', '', 'Coudes fixes le long du corps.|Pousse la barre jusqu’aux bras tendus.|Remonte lentement jusqu’à hauteur de poitrine.', 'Laisser les coudes partir vers l’avant.'],
  'oh-ext': ['tr', '', 'Haltère tenu à deux mains derrière la tête.|Coudes pointés vers le haut, descends l’haltère derrière la nuque.|Tends les bras sans cambrer.', 'Écarter les coudes et cambrer le dos.'],
  cgbp: ['tr', 'ch fd', 'Mains à largeur d’épaules, pas plus serré.|Descends la barre vers le bas des pecs, coudes près du corps.|Pousse en gardant les poignets droits.', 'Prise trop serrée : poignets en souffrance.'],
  kickback: ['tr', '', 'Buste penché, bras collé au corps à l’horizontale.|Tends l’avant-bras vers l’arrière.|Contrôle le retour sans bouger le coude.', 'Balancer le bras pour lancer l’haltère.'],
  squat: ['qu gl', 'ha lb ab ad', 'Barre sur le haut du dos, pieds largeur d’épaules, pointes un peu ouvertes.|Descends en poussant les fesses en arrière, genoux dans l’axe des pieds.|Va au moins à la parallèle, remonte en poussant dans tout le pied.', 'Genoux qui rentrent vers l’intérieur ou talons qui décollent.'],
  'front-squat': ['qu', 'gl ab ub', 'Barre sur l’avant des épaules, coudes hauts.|Buste bien droit, descends entre les talons.|Remonte en gardant les coudes hauts.', 'Laisser tomber les coudes : la barre roule vers l’avant.'],
  'leg-press': ['qu gl', 'ha ad', 'Pieds largeur d’épaules au milieu du plateau.|Descends jusqu’à environ 90° aux genoux, bas du dos collé.|Pousse sans verrouiller complètement les genoux.', 'Descendre si bas que le bassin décolle du siège.'],
  hack: ['qu', 'gl', 'Dos et épaules bien calés contre l’appui.|Descends contrôlé, genoux dans l’axe des pieds.|Pousse avec tout le pied.', 'Talons qui décollent en bas.'],
  'leg-ext': ['qu', '', 'Règle le dossier : genoux alignés avec l’axe de la machine.|Tends les jambes et tiens une seconde en haut.|Redescends lentement.', 'Lancer la charge avec de l’élan.'],
  lunge: ['qu gl', 'ha ad', 'Grand pas en avant, buste droit.|Descends jusqu’à ce que le genou arrière frôle le sol.|Pousse sur le talon avant pour remonter.', 'Genou avant qui part vers l’intérieur.'],
  bulgarian: ['qu gl', 'ha ad', 'Pied arrière posé sur un banc, pied avant loin devant.|Descends verticalement, genou avant au-dessus du pied.|Remonte en poussant sur le talon avant.', 'Pied avant trop près du banc : le genou souffre.'],
  goblet: ['qu gl', 'ab ad', 'Haltère tenu contre la poitrine, coudes vers le bas.|Descends entre les genoux, buste droit.|Remonte en poussant dans les talons.', 'Arrondir le dos en bas.'],
  'smith-squat': ['qu gl', 'ha', 'Pieds légèrement en avant de la barre.|Descends contrôlé, dos plat.|Règle les sécurités à la bonne hauteur.', 'Pieds sous la barre : stress sur les genoux.'],
  rdl: ['ha gl', 'lb fo', 'Genoux légèrement fléchis : ils ne bougent plus.|Pousse les fesses en arrière, la barre glisse le long des cuisses, dos plat.|Descends jusqu’à l’étirement des ischios, remonte en serrant les fessiers.', 'Arrondir le dos ou plier les genoux comme un squat.'],
  'db-rdl': ['ha gl', 'lb fo', 'Haltères devant les cuisses, genoux légèrement fléchis.|Bascule le buste en poussant les fesses en arrière.|Remonte en contractant les fessiers.', 'Laisser les haltères s’éloigner des jambes.'],
  'lying-curl': ['ha', 'ca', 'Allongé, genoux juste après le bord du banc.|Ramène les talons vers les fesses.|Redescends lentement sans décoller le bassin.', 'Lever les hanches pour tricher.'],
  'seated-curl': ['ha', 'ca', 'Cuisses bloquées, dos contre le dossier.|Ramène les talons sous le siège.|Contrôle la remontée.', 'Lâcher la charge en fin de mouvement.'],
  'good-morning': ['ha lb', 'gl', 'Barre sur le haut du dos, genoux légèrement fléchis.|Bascule le buste en poussant les fesses en arrière, dos plat.|Remonte en contractant fessiers et ischios.', 'Charge trop lourde et dos qui s’arrondit.'],
  nordic: ['ha', 'gl ca', 'Chevilles bloquées, corps droit des genoux à la tête.|Descends vers l’avant le plus lentement possible.|Rattrape-toi avec les mains, remonte avec les ischios.', 'Casser au niveau des hanches (fesses en arrière).'],
  'hip-thrust': ['gl', 'ha qu', 'Haut du dos sur un banc, barre sur les hanches avec une mousse.|Pousse les hanches vers le haut jusqu’à l’alignement épaules-genoux.|Serre les fessiers en haut, menton rentré.', 'Cambrer le bas du dos au lieu de monter avec les hanches.'],
  'hip-thrust-m': ['gl', 'ha', 'Dos calé, pieds à plat, tibias verticaux en haut.|Monte les hanches en serrant les fessiers.|Redescends contrôlé.', 'Pousser avec le dos en cambrant.'],
  abductor: ['gl', '', 'Dos contre le dossier, coussins contre l’extérieur des genoux.|Écarte les jambes en contrôlant.|Reviens lentement sans laisser claquer la charge.', 'Revenir trop vite et perdre la tension.'],
  adductor: ['ad', '', 'Coussins contre l’intérieur des genoux.|Serre les jambes en contrôlant.|Ouvre lentement jusqu’à un étirement confortable.', 'Ouvrir trop grand avec trop de charge.'],
  'glute-kick': ['gl', 'ha', 'Sangle à la cheville, mains sur la machine, buste penché.|Pousse la jambe vers l’arrière en serrant le fessier.|Reviens sans cambrer le dos.', 'Cambrer le bas du dos pour monter la jambe plus haut.'],
  'kb-swing': ['gl ha', 'lb ab fo', 'Pieds largeur d’épaules, la kettlebell part entre les jambes.|Projette les hanches vers l’avant : ce sont elles qui lancent, pas les bras.|La kettlebell monte à hauteur de poitrine, corps gainé en haut.', 'Faire un squat ou lever avec les bras.'],
  'calf-stand': ['ca', '', 'Avant du pied sur la marche, jambes tendues.|Monte le plus haut possible sur la pointe des pieds.|Descends lentement jusqu’à l’étirement du talon.', 'Rebondir en bas avec des demi-répétitions.'],
  'calf-seat': ['ca', '', 'Genoux sous les coussins, avant du pied sur la plateforme.|Monte sur la pointe des pieds, tiens une seconde.|Descends lentement jusqu’à l’étirement.', 'Aller trop vite : les mollets progressent au contrôle.'],
  'calf-press': ['ca', '', 'Avant des pieds sur le bas du plateau, jambes presque tendues.|Pousse avec la pointe des pieds.|Reviens jusqu’à l’étirement.', 'Plier les genoux pendant le mouvement.'],
  crunch: ['ab', 'ob', 'Allongé, genoux pliés, mains près des tempes.|Enroule le haut du dos en rapprochant les côtes du bassin.|Redescends lentement, sans tirer sur la nuque.', 'Tirer sur la tête avec les mains.'],
  'cable-crunch': ['ab', 'ob', 'À genoux face à la poulie haute, corde près de la tête.|Enroule le buste vers le bas en contractant les abdos.|Les hanches restent fixes.', 'Descendre avec les bras ou en s’asseyant sur les talons.'],
  'leg-raise': ['ab', 'ob fo', 'Suspendu à la barre, corps immobile.|Monte les jambes en enroulant le bassin.|Redescends lentement sans te balancer.', 'Se balancer pour monter les jambes.'],
  plank: ['ab', 'ob fd gl', 'Avant-bras sous les épaules, corps aligné.|Serre abdos et fessiers, bassin légèrement rentré.|Respire normalement pendant tout le temps.', 'Fesses trop hautes ou ventre qui s’affaisse.'],
  'side-plank': ['ob', 'ab gl', 'Sur un avant-bras, coude sous l’épaule.|Corps aligné, hanches bien hautes.|Tiens sans laisser le bassin tomber.', 'Hanches qui descendent vers le sol.'],
  'ab-wheel': ['ab', 'ob ub tr', 'À genoux, roulette sous les épaules.|Roule vers l’avant en gardant le dos plat, bassin rentré.|Reviens en contractant les abdos.', 'Creuser le bas du dos en allant trop loin.'],
  russian: ['ob', 'ab', 'Assis, buste incliné en arrière, dos droit.|Tourne le buste d’un côté à l’autre.|Garde les pieds au sol si c’est trop dur.', 'Bouger seulement les bras sans tourner le buste.'],
  'wrist-curl': ['fo', '', 'Avant-bras posés sur les cuisses, poignets dans le vide.|Monte la barre en fléchissant les poignets.|Descends lentement.', 'Charge trop lourde et mouvement saccadé.'],
  farmer: ['fo tp', 'ab gl qu', 'Charge lourde dans chaque main, bras tendus.|Marche à petits pas, buste droit, épaules en arrière.|Serre fort les poignées.', 'Pencher d’un côté ou arrondir le dos.'],
  'muscle-up': ['ub tr', 'ch bi fd ab', 'Traction explosive jusqu’au bas de la poitrine.|Bascule les poignets et la poitrine par-dessus la barre.|Finis par un dips jusqu’aux bras tendus.', 'Tirer vers soi au lieu de tirer la barre vers les hanches.'],
  'muscle-up-band': ['ub tr', 'ch bi fd ab', 'Élastique sous les genoux ou les pieds pour t’aider.|Traction explosive, puis bascule par-dessus la barre.|Prends un élastique plus fin au fil des séances.', 'Compter sur l’élastique sans tirer fort.'],
  hspu: ['fd tr', 'tp ch', 'Mains largeur d’épaules, pieds contre un mur.|Descends la tête vers le sol, entre les mains.|Pousse jusqu’aux bras tendus, corps gainé.', 'Descendre sans contrôle : attention à la nuque.'],
  handstand: ['fd', 'tr tp ab fo', 'Mains largeur d’épaules, doigts écartés.|Pousse le sol, épaules près des oreilles, corps gainé.|Corrige l’équilibre avec les doigts.', 'Corps en banane (dos cambré).'],
  'front-lever': ['ub', 'ab tr bd', 'Suspendu, bras tendus, corps à l’horizontale.|Abaisse les épaules et pousse la barre vers les hanches.|Progresse : jambes groupées, une jambe, puis complet.', 'Plier les bras ou laisser le bassin tomber.'],
  planche: ['fd', 'ch tr ab fo', 'Mains au sol, bras tendus, épaules en avant des mains.|Pousse le sol, dos légèrement arrondi, corps gainé.|Progresse : grenouille, groupé, jambes écartées, puis complet.', 'Plier les coudes.'],
  'l-sit': ['ab qu', 'tr ob', 'Mains au sol ou sur des parallettes, bras tendus.|Pousse les épaules vers le bas, jambes tendues à l’horizontale.|Commence jambes pliées si c’est trop dur.', 'Épaules qui remontent vers les oreilles.'],
  pistol: ['qu gl', 'ab ca', 'Sur une jambe, l’autre tendue devant.|Descends en contrôlant, genou dans l’axe du pied.|Remonte sans élan (tiens un support au début).', 'Talon qui décolle ou genou qui rentre.'],
  'air-squat': ['qu gl', 'ha ad ab', 'Pieds largeur d’épaules, pointes légèrement ouvertes, bras devant pour l’équilibre.|Descends en poussant les fesses en arrière, genoux dans l’axe des pieds, talons au sol.|Va au moins à la parallèle, puis remonte en poussant dans tout le pied.', 'Genoux qui rentrent vers l’intérieur ou talons qui décollent.'],
  'bw-lunge': ['qu gl', 'ha ad', 'Grand pas en avant, buste droit, mains sur les hanches.|Descends jusqu’à ce que le genou arrière frôle le sol.|Pousse sur le talon avant pour revenir, puis change de jambe.', 'Genou avant qui part vers l’intérieur.'],
  'jump-squat': ['qu gl', 'ca ha', 'Descends en squat, bras vers l’arrière.|Saute le plus haut possible en lançant les bras.|Réception souple sur l’avant du pied, genoux fléchis, et enchaîne.', 'Retomber jambes tendues (choc dans les genoux).'],
  'box-pistol': ['qu gl', 'ab ca', 'Debout devant un banc ou une chaise, sur une jambe, l’autre tendue devant.|Descends lentement jusqu’à t’asseoir sur le banc.|Remonte sans élan ; baisse la hauteur du banc au fil des séances.', 'Se laisser tomber sur le banc au lieu de contrôler la descente.'],
  'wall-sit': ['qu', 'gl', 'Dos collé au mur, cuisses parallèles au sol, genoux à 90°.|Pieds à plat, genoux au-dessus des chevilles.|Respire calmement et tiens.', 'Poser les mains sur les cuisses pour s’aider.'],
  'glute-bridge': ['gl', 'ha lb', 'Allongé sur le dos, genoux pliés, pieds à plat près des fesses.|Monte les hanches en serrant les fessiers jusqu’à l’alignement épaules-genoux.|Tiens une seconde en haut, redescends lentement. Plus dur : sur une jambe.', 'Cambrer le bas du dos au lieu de serrer les fessiers.'],
  'bw-calf': ['ca', '', 'Avant du pied sur une marche, une main au mur pour l’équilibre.|Monte le plus haut possible sur la pointe.|Descends lentement sous le niveau de la marche. Plus dur : sur une jambe.', 'Rebondir en bas avec des demi-répétitions.'],
  'knee-pushup': ['ch', 'tr fd', 'Genoux au sol, corps aligné des genoux à la tête.|Descends la poitrine près du sol, coudes à environ 45°.|Pousse jusqu’aux bras tendus.', 'Fesses en l’air : le corps doit rester droit.'],
  'incline-pushup': ['ch', 'tr fd', 'Mains sur un banc, une table ou un mur, corps gainé.|Descends la poitrine vers le support, coudes à environ 45°.|Plus le support est bas, plus c’est dur : baisse-le au fil des séances.', 'Creuser le bas du dos.'],
  'decline-pushup': ['ch fd', 'tr ab', 'Pieds sur un banc ou une chaise, mains au sol.|Corps gainé, descends la poitrine près du sol.|Pousse fort jusqu’aux bras tendus.', 'Laisser le bassin tomber vers le sol.'],
  'diamond-pushup': ['tr', 'ch fd', 'Mains rapprochées sous la poitrine, pouces et index en losange.|Descends en gardant les coudes près du corps.|Pousse jusqu’aux bras tendus.', 'Écarter les coudes sur les côtés.'],
  'archer-pushup': ['ch', 'tr fd', 'Mains très écartées, doigts vers l’extérieur.|Descends vers une main en gardant l’autre bras tendu.|Pousse, puis alterne les côtés.', 'Plier les deux bras pareil (ça redevient une pompe large).'],
  'pike-pushup': ['fd', 'tr tp', 'Fesses en l’air, corps en V inversé, mains largeur d’épaules.|Descends la tête vers le sol, devant les mains.|Pousse jusqu’aux bras tendus. Plus dur : pieds surélevés.', 'Descendre la poitrine au lieu de la tête (ça devient une pompe).'],
  'wall-handstand': ['fd', 'tr tp ab', 'Mains à une main du mur, monte les pieds contre le mur.|Bras tendus, pousse le sol, gaine tout le corps.|Tiens en respirant, redescends en contrôlant.', 'Dos très cambré ou bras pliés.'],
  'bench-dips': ['tr', 'fd ch', 'Mains sur le bord d’un banc ou d’une chaise stable, jambes devant.|Descends en pliant les coudes vers l’arrière, dos près du banc.|Remonte jusqu’aux bras tendus. Plus dur : jambes tendues.', 'Descendre trop bas : douleur à l’avant de l’épaule.'],
  'inverted-row': ['ub', 'bi bd tp', 'Sous une barre basse (ou une table solide), corps droit, talons au sol.|Tire la poitrine vers la barre en serrant les omoplates.|Redescends bras tendus. Plus dur : pieds surélevés.', 'Laisser les hanches tomber.'],
  'band-pullup': ['ub', 'bi bd', 'Élastique accroché à la barre, un pied ou un genou dedans.|Tire comme une traction normale, poitrine vers la barre.|Prends un élastique plus fin au fil des semaines.', 'Rebondir sur l’élastique en bas.'],
  'negative-pullup': ['ub', 'bi bd fo', 'Monte au-dessus de la barre (saut ou chaise), menton au-dessus.|Descends le plus lentement possible : 3 à 5 secondes.|Remonte avec le saut, et recommence.', 'Se laisser tomber : c’est la descente lente qui fait progresser.'],
  'scap-pullup': ['ub tp', 'fo', 'Suspendu à la barre, bras tendus.|Tire les épaules vers le bas sans plier les coudes : le corps monte de quelques centimètres.|Relâche lentement.', 'Plier les bras.'],
  'dead-hang': ['fo', 'ub', 'Suspendu à la barre, prise largeur d’épaules.|Épaules légèrement actives, corps immobile.|Tiens le plus longtemps possible.', 'Se balancer.'],
  'superman': ['lb', 'gl ha', 'Allongé sur le ventre, bras tendus devant.|Décolle bras et jambes du sol en serrant les fessiers.|Tiens deux secondes, redescends.', 'Lever la tête vers le haut : garde le regard vers le sol.'],
  'hollow': ['ab', 'ob qu', 'Allongé sur le dos, bas du dos collé au sol.|Décolle épaules et jambes tendues, bras tendus derrière la tête.|Plus facile : genoux pliés ou bras le long du corps.', 'Bas du dos qui se décolle du sol.'],
  'mountain': ['ab', 'qu fd', 'Position de pompe, bras tendus.|Ramène les genoux vers la poitrine en alternant, vite.|Garde les hanches basses.', 'Fesses trop hautes.'],
  'burpee': ['qu ch', 'fd tr ab gl', 'Accroupi, mains au sol.|Saute en position de pompe et fais une pompe.|Ramène les pieds et saute bras en l’air.', 'Creuser le dos en position de pompe.'],
  'tuck-front-lever': ['ub', 'ab tr bd', 'Suspendu bras tendus, genoux ramenés contre la poitrine.|Monte le dos à l’horizontale en poussant la barre vers les hanches.|Tiens, dos plat, bras tendus.', 'Plier les bras.'],
  'tuck-planche': ['fd', 'ch tr ab fo', 'Mains au sol (ou sur des parallettes), bras tendus.|Penche les épaules en avant et décolle les pieds, genoux contre la poitrine.|Pousse le sol, dos rond.', 'Plier les coudes.'],
  'frog-stand': ['fd', 'tr ab fo', 'Accroupi, mains au sol, genoux posés sur l’arrière des bras.|Penche-toi en avant jusqu’à décoller les pieds.|Tiens en regardant un peu devant toi.', 'Ne pas protéger sa tête : mets un coussin devant toi au début.'],
  'tuck-lsit': ['ab', 'tr qu', 'Mains au sol ou sur des parallettes, bras tendus.|Pousse les épaules vers le bas et décolle les fesses, genoux pliés.|Tiens, puis tends une jambe quand ça devient facile.', 'Épaules qui remontent vers les oreilles.'],
  /* cardio */
  tapis: ['qu ha gl ca', 'ab', 'Monte en posant les pieds sur les bords, accroche la clé de sécurité et démarre doucement.|Cours au milieu du tapis, buste droit, les bras bougent librement.|1 % d’inclinaison, c’est l’effort de la course dehors. Monte la vitesse par petits pas.', 'Te tenir aux poignées : ça fausse ta posture et l’effort.'],
  'tapis-marche': ['gl ha ca', 'qu lb', 'Monte l’inclinaison petit à petit (10 à 12 %) en gardant une vitesse de marche (4,5 à 5,5 km/h).|Grands pas, pousse dans le talon, buste droit.|Garde un rythme où tu peux encore parler.', 'Te pencher en avant en t’accrochant aux poignées : les fessiers ne travaillent plus.'],
  velo: ['qu', 'gl ha ca', 'Règle la selle : la jambe est presque tendue quand la pédale est en bas.|Pédale régulièrement, autour de 70 à 90 tours par minute.|Pour plus d’effort, monte le niveau plutôt que de pédaler dans le vide.', 'Selle trop basse : les genoux souffrent.'],
  'velo-couche': ['qu', 'gl ha', 'Règle le siège : la jambe est presque tendue quand la pédale est la plus loin.|Dos bien calé contre le dossier, mains sur les poignées du côté.|Pédale régulièrement, autour de 70 à 90 tours par minute.', 'Siège trop près : genoux trop pliés et pédalage haché.'],
  biking: ['qu', 'gl ha ca ab', 'Selle à hauteur de hanche, guidon au même niveau ou un peu plus haut.|Garde toujours un peu de résistance : jamais de pédalage dans le vide.|En danseuse, ajoute de la résistance et garde les hanches au-dessus de la selle.', 'Pédaler très vite sans résistance : ça abîme les genoux.'],
  elliptique: ['qu gl', 'ha ca ch ub', 'Pieds à plat sur les pédales pendant tout le mouvement.|Pousse et tire les poignées : les bras travaillent aussi.|Monte le niveau ou l’inclinaison pour plus d’effort.', 'Te laisser porter par l’élan, sans résistance.'],
  escalier: ['gl qu', 'ha ca', 'Pose tout le pied sur la marche et pousse dans le talon.|Buste droit, mains posées légèrement sur les rampes, juste pour l’équilibre.|Choisis un niveau que tu tiens sans t’agripper.', 'T’affaler sur les rampes : les bras portent ton poids et l’effort chute.'],
  stepper: ['qu gl', 'ha ca', 'Pieds entiers sur les pédales, genoux dans l’axe des pieds.|Mouvement ample et régulier, sans à-coups.|Buste droit, mains légères sur les poignées.', 'Petits mouvements rapides sur la pointe des pieds.'],
  rameur: ['ub qu', 'gl ha bi bd lb', 'Dans l’ordre : pousse avec les jambes, bascule un peu le buste en arrière, puis tire avec les bras.|Au retour, l’inverse : bras, buste, puis jambes.|Volet (résistance) entre 3 et 5 : plus haut, ce n’est pas plus efficace.', 'Tirer d’abord avec les bras, ou arrondir le dos.'],
  'ski-erg': ['ub tr', 'ab lb gl', 'Bras tendus en haut, tire vers le bas en pliant les hanches et un peu les genoux.|Finis les mains près des cuisses, puis remonte en douceur.|La force vient du buste qui plonge, pas seulement des bras.', 'Tirer seulement avec les bras, le buste bien droit.'],
  'air-bike': ['qu', 'gl ha ch ub fd', 'Règle la selle comme sur un vélo : jambe presque tendue en bas.|Pousse et tire les poignées en même temps que tu pédales.|Plus tu vas vite, plus c’est dur : parfait pour le fractionné.', 'Partir à fond sur un bloc long : tu exploses au bout de 30 secondes.'],
  corde: ['ca', 'qu fd fo', 'Bonne longueur : un pied sur le milieu de la corde, les poignées arrivent sous les aisselles.|Petits sauts sur l’avant des pieds, genoux souples.|Ce sont les poignets qui font tourner la corde, les coudes restent près du corps.', 'Sauter trop haut ou faire tourner la corde avec les épaules.']
};

const ZN = { ch: 'Pectoraux', ob: 'Obliques', ab: 'Abdos', bi: 'Biceps', tr: 'Triceps', ne: 'Trapèzes', fd: 'Épaules', bd: 'Arrière des épaules', fo: 'Avant-bras', ad: 'Adducteurs', qu: 'Quadriceps', ca: 'Mollets', tp: 'Trapèzes', ub: 'Dos (grand dorsal)', lb: 'Lombaires', gl: 'Fessiers', ha: 'Ischios' };
/* exercices perso : zones d'après le muscle choisi */
const BYM = { pecs: ['ch', 'fd tr'], dos: ['ub', 'tp bd bi'], epaules: ['fd bd', 'tp tr'], biceps: ['bi', 'fo'], triceps: ['tr', ''], quadri: ['qu', 'gl'], ischios: ['ha', 'gl'], fessiers: ['gl', 'ha'], mollets: ['ca', ''], abdos: ['ab ob', ''], avbras: ['fo', ''], cardio: ['qu', 'gl ha ca'] };
function zones(e) {
  const x = I[e.id] || BYM[e.muscle] || ['', ''];
  const p = new Set(x[0].split(' ').filter(Boolean)), s = new Set(x[1].split(' ').filter(z => z && !p.has(z)));
  return { p, s };
}
const names = S => [...new Set([...S].map(z => ZN[z]).filter(Boolean))].join(', ');
/* les deux silhouettes ne changent jamais : on garde le SVG par combinaison de zones */
const figCache = new Map();
function figure(side, P, S) {
  const k = side + [...P].join('') + '|' + [...S].join('');
  if (!figCache.has(k)) figCache.set(k, `<svg viewBox="-10 -10 1020 ${BH[side] + 20}" class="bm-f" aria-hidden="true" focusable="false">${BODY[side].map(([z, pts]) => `<polygon points="${pts}"${P.has(z) ? ' class="p"' : S.has(z) ? ' class="s"' : ''}/>`).join('')}</svg>`);
  return figCache.get(k);
}
function bodyCard(e) {
  const { p, s } = zones(e);
  if (!p.size) return '';
  const back = ['ub', 'lb', 'tp', 'gl', 'ha', 'bd'].some(z => p.has(z)) && !['ch', 'qu', 'ab', 'bi', 'fd', 'ob'].some(z => p.has(z));
  const F = `<div><span>Face</span>${figure('a', p, s)}</div>`, B = `<div><span>Dos</span>${figure('p', p, s)}</div>`;
  return `<div class="card bm"><div class="bm-figs">${back ? B + F : F + B}</div>
    <div class="bm-leg"><p><i class="p"></i><span><small>Muscle visé</small><b>${esc(names(p))}</b></span></p>${s.size ? `<p><i class="s"></i><span><small>Travaillent aussi</small><b>${esc(names(s))}</b></span></p>` : ''}</div></div>`;
}
function howCard(e) {
  const x = I[e.id]; if (!x) return '';
  return `<div class="card how"><b class="h2">Comment faire</b><ol>${x[2].split('|').map(c => `<li>${esc(c)}</li>`).join('')}</ol>
    ${x[3] ? `<p class="how-err"><span aria-hidden="true">⚠️</span><span><b>À éviter :</b> ${esc(x[3])}</span></p>` : ''}</div>`;
}

/* ---------- calculateur : disques, échauffement, charges selon les reps ---------- */
/* disques et barre : ceux des Réglages (« Ta barre », « Tes disques ») */
const PLATES = () => { const P = (D().settings.plates || []).filter(v => v > 0); return (P.length ? P : [25, 20, 15, 10, 5, 2.5, 1.25]).slice().sort((a, b) => b - a); };
const PH = { 25: 56, 20: 52, 15: 46, 10: 40, 5: 30, 2.5: 24, 2: 23, 1.25: 20, 1: 19, 0.5: 16 };
const PLATE_ID = new Set(['leg-press', 'hack', 'calf-press']);
const hasPlates = e => ['barre', 'ez', 'smith'].includes(e.equip) || PLATE_ID.has(e.id);
const stepOf = e => (e.equip === 'halteres' || e.equip === 'kb' ? 2 : D().settings.step > 0 ? D().settings.step : 2.5);
const barOf = e => (PLATE_ID.has(e.id) ? 0 : e.equip === 'ez' ? 10 : e.equip === 'smith' ? 15 : D().settings.bar > 0 ? D().settings.bar : 20);
let cs = null;
function platesFor(total, bar) {
  let side = (total - bar) / 2; const out = [];
  if (side < -1e-9) return null;
  for (const p of PLATES()) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { out, rest: Math.round(side * 2 * 100) / 100 };
}
function warmup(W, e) {
  const st = stepOf(e), bar = hasPlates(e) ? barOf(e) : 0, rd = v => Math.max(bar || st, Math.round(v / st) * st), sets = [];
  if (!(W >= 20)) return sets;
  if (bar && W >= 50) sets.push([bar, 10]);
  for (const [f, r] of [[0.45, 8], [0.65, 5], [0.8, 3]]) { const v = rd(W * f); if (v < W && (!sets.length || v > sets[sets.length - 1][0])) sets.push([v, r]); }
  if (W >= 100) { const v = rd(W * 0.9); if (v < W && v > sets[sets.length - 1][0]) sets.push([v, 1]); }
  return sets;
}
const pc = p => String(p).replace('.', '_');
function calcBody() {
  const e = J.exById(cs.id), W = cs.w, st = stepOf(e), b = (J.prPass().best[e.id] || {}).e1 || 0, c = J.pad.ctx();
  let h = c && W > 0 && c.st.w !== W ? `<button class="btn wide cl-use" data-act="calcUse">Mettre ${fk(W)} kg sur la série</button>` : '';
  if (hasPlates(e)) {
    const P = W > 0 ? platesFor(W, cs.bar) : null;
    h += `<p class="lb grp">Disques de chaque côté</p>
      <div class="chips cl-bars">${(PLATE_ID.has(e.id) ? [[0, 'Machine (sans barre)']] : [[20, 'Barre 20 kg'], [15, 'Barre 15 kg'], [10, 'Barre EZ 10 kg']]).map(([v, l]) => `<button class="chip ${cs.bar === v ? 'on' : ''}" data-act="calcBar" data-v="${v}">${l}</button>`).join('')}</div>
      ${!P ? `<p class="tx">${W > 0 ? 'Plus léger que la barre seule.' : 'Indique une charge.'}</p>`
        : `<div class="cl-bar" aria-hidden="true"><i class="sl"></i>${P.out.map(p => `<i class="pl p${pc(p)}" style="height:${PH[p] || 18}px">${fk(p)}</i>`).join('')}<i class="end"></i></div>
        <p class="tx">${P.out.length ? Object.entries(P.out.reduce((o, p) => { o[p] = (o[p] || 0) + 1; return o; }, {})).sort((a, b) => b[0] - a[0]).map(([p, n]) => `${n} × ${fk(+p)} kg`).join(' + ') + ' par côté' : 'Barre seule'}${P.rest ? ` · <b>il manque ${fk(P.rest)} kg</b> (pas de disque assez petit)` : ''}</p>`}`;
  }
  const wu = warmup(W, e);
  if (wu.length) {
    const canAdd = c && c.it.ex === e.id && !c.it.sets.some(x => x.t === 'w' || x.done);
    h += `<p class="lb grp">Échauffement conseillé</p><div class="card cl-t">${wu.map(([v, r], i) => `<div><span>${i + 1}</span><b>${fk(v)} kg × ${r}</b><small>${Math.round(v / W * 100)} %</small></div>`).join('')}<div class="w"><span>▶</span><b>${fk(W)} kg</b><small>séries de travail</small></div></div>
      ${canAdd ? `<button class="ghost wide cl-wu" data-act="calcWarm">Ajouter ces ${wu.length} séries d’échauffement</button>` : ''}`;
  }
  if (b) {
    const rd = v => Math.round(v / st) * st;
    h += `<p class="lb grp">Charges selon les reps <small>(1RM ≈ ${fk(Math.round(b * 2) / 2)} kg)</small></p>
      <div class="card cl-t cl-r">${[1, 3, 5, 8, 10, 12, 15].map(r => { const v = rd(r === 1 ? b : b / (1 + r / 30));
        return c ? `<button data-act="calcRep" data-w="${v}" data-r="${r}"><span>${r}</span><b>${fk(v)} kg</b><small>${r === 1 ? 'max' : r + ' reps'}</small></button>` : `<div><span>${r}</span><b>${fk(v)} kg</b><small>${r === 1 ? 'max' : r + ' reps'}</small></div>`; }).join('')}</div>
      <p class="src">Estimation (formule d’Epley) : garde 1 ou 2 reps en réserve sur les séries de travail.${c ? ' Touche une ligne pour la mettre sur ta série.' : ''}</p>`;
  }
  return h || '<p class="tx">Pas de calcul possible pour cet exercice.</p>';
}
function calcSheet() {
  const e = J.exById(cs.id);
  J.openSheet(`<div class="sh"><b class="h2">Calculer mes charges</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>
    <p class="tx">${esc(e.name)}</p>
    <label class="field-l" for="clw">Charge de travail (kg)</label>
    <input class="inp" id="clw" type="text" inputmode="decimal" value="${cs.w ? String(cs.w).replace('.', ',') : ''}" data-in="calcW" autocomplete="off">
    <div id="clb">${calcBody()}</div>`, 'top');
}

/* ---------- accroches ---------- */
J.on('exHead', id => {
  const e = D().exercises.find(x => x.id === id); if (!e) return '';
  return bodyCard(e) + howCard(e);
});
Object.assign(J.A, {
  exHow: el => {
    const e = J.exById(el.dataset.id);
    J.openSheet(`<div class="sh"><b class="h2">${esc(e.name)}</b><button class="icb f" data-act="sheetClose" aria-label="Fermer">${ic('x')}</button></div>${bodyCard(e)}${howCard(e) || '<p class="tx">Exercice perso : ajoute tes repères dans sa note.</p>'}
      ${D().active && J.route[0] === 'wk' ? `<button class="ghost wide" data-act="nav" data-to="e/${e.id}" style="margin-top:12px">Mes records et ma progression</button>` : ''}`);
  },
  /* depuis le pavé de la séance : la charge en train d'être notée (pour un échauffement : celle des séries de travail) */
  calcPad: () => {
    const c = J.pad.ctx(); if (!c) return;
    const e = c.e, b = J.prPass().best[e.id] || {}, st = stepOf(e), ws = c.st.t === 'w' && c.it.sets.find(x => x.t !== 'w' && x.w > 0);
    const W = ws ? ws.w : c.st.w ?? (c.ph ? c.ph.w : null);
    cs = { id: e.id, w: W > 0 ? W : b.e1 ? Math.round(b.e1 / (1 + 8 / 30) / st) * st : (hasPlates(e) ? barOf(e) + 20 : 10), bar: barOf(e) };
    calcSheet();
  },
  calcUse: () => { if (!cs || !(cs.w > 0)) return; const w = cs.w; J.closeSheet(); J.pad.set({ w }); },
  calcRep: el => { const w = +el.dataset.w, r = +el.dataset.r; J.closeSheet(); J.pad.set({ w, r }); },
  calcWarm: () => {
    if (!cs) return; const wu = warmup(cs.w, J.exById(cs.id));
    J.closeSheet(); const n = J.pad.warm(wu);
    if (n) J.toast(`${n} séries d’échauffement ajoutées : touche ✓ après chacune`);
  },
  calcBar: el => { if (!cs) return; cs.bar = +el.dataset.v; const b = $('#clb'); if (b) b.innerHTML = calcBody(); }
});
J.on('input', (k, t) => {
  if (k !== 'calcW' || !cs) return;
  const v = parseFloat(String(t.value).replace(',', '.'));
  cs.w = v > 0 && v < 1000 ? v : 0;
  const b = $('#clb'); if (b) b.innerHTML = calcBody();
});
/* pavé de la séance, question « Combien de kg ? » d'un exercice à disques : ce qu'il faut mettre de chaque côté → calculateur */
J.on('padCalc', c => {
  const e = c.e; if (e.type !== 'wr' || c.f !== 'w' || !hasPlates(e)) return '';
  const W = c.st.w ?? (c.ph ? c.ph.w : null), bar = barOf(e), P = W != null ? platesFor(W, bar) : null;
  let body;
  if (W == null) body = '<span class="t">Quels disques mettre ?</span>';
  else if (!P) body = `<span class="t">Moins lourd que la barre (${fk(bar)} kg)</span>`;
  else body = `<span class="pls" aria-hidden="true">${P.out.slice(0, 10).map(p => `<i class="p${pc(p)}" style="height:${Math.round((PH[p] || 18) * 0.4)}px"></i>`).join('')}</span>
    <span class="t">${P.out.length ? `Mets <b>${P.out.map(fk).join(' + ')} kg</b> de chaque côté` : `La barre seule (${fk(bar)} kg)`}${P.rest ? ` · il manque ${fk(P.rest)} kg` : ''}</span>`;
  return `<button class="pcl" data-act="calcPad">${body}${ic('right')}</button>`;
});
/* fiche d'un mouvement d'échauffement / d'étirement (mob.js) : mêmes silhouettes, zones données directement */
function zoneCard(P, S, lab = ['Muscle visé', 'Travaillent aussi']) {
  const p = new Set(String(P || '').split(' ').filter(Boolean)), s = new Set(String(S || '').split(' ').filter(z => z && !p.has(z)));
  if (!p.size) return '';
  const back = ['ub', 'lb', 'tp', 'gl', 'ha', 'bd'].some(z => p.has(z)) && !['ch', 'qu', 'ab', 'bi', 'fd', 'ob', 'ad'].some(z => p.has(z));
  const F = `<div><span>Face</span>${figure('a', p, s)}</div>`, B = `<div><span>Dos</span>${figure('p', p, s)}</div>`;
  return `<div class="card bm"><div class="bm-figs">${back ? B + F : F + B}</div>
    <div class="bm-leg"><p><i class="p"></i><span><small>${esc(lab[0])}</small><b>${esc(names(p))}</b></span></p>${s.size ? `<p><i class="s"></i><span><small>${esc(lab[1])}</small><b>${esc(names(s))}</b></span></p>` : ''}</div></div>`;
}
J.exinfo = { bodyCard, howCard, zones, I, zoneCard };
})();
