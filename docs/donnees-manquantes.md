# Données manquantes

Relevé du 2026-12-09, données ForeverDB et client 1.60.1.71346. Ce qui reste à trouver, du plus important au moins
important. Les noms de boss viennent des tables du client (français, puis anglais entre parenthèses).

Pour chaque objet, l'information utile est son **identifiant** (le nombre dans l'adresse de sa fiche, par exemple
`item=123456`). Le site retrouve ensuite son nom français et, en général, ses caractéristiques.

## 1. Les 5 nouveaux donjons de Forever

**En grande partie résolu.** Niveaux, zone d'entrée, boss et butin ont été relevés sur RankedBoost et sont dans
`manual/dungeons.json`. Chaque boss correspond à une créature anonyme de ForeverDB, qui avait déjà vu tomber 94 des
107 objets. Reste à trouver :

| Donjon | Ce qui manque |
|---|---|
| Tous | chances de tomber (aucune n'est publiée) |
| La cité Submergée, Bastion Krol’dok, Repaire des Noiregueules | ordre des boss |
| La terrasse du Façonneur | butin de Fulguro (Bolt), Braise (Cinder), Serre-neigeuse (Snowtalon) et Vitrix |
| Repaire des Noiregueules | quêtes de donjon (aucune connue) |
| Plusieurs | noms français des boss absents du client : Deathless Marrow, Bossman Toof, Kroog, Gill, Umbra, « Pyromancer » Braxton, Izha'Rel and Tor'Rel, et les rares du Repaire des Noiregueules |
| Tous | 13 objets vus seulement par le guide, jamais par ForeverDB (étiquette « Guide ») : 7 au Repaire des Noiregueules (dont tout le butin de Blackmaw Behemoth and Clawbert, Moontouched Wanderer et Mopes), 2 à la terrasse du Façonneur, 1 dans chacun des trois autres |

## 2. Les raids

Les trois raids ouvrent le **2026-12-09** : les premières listes de butin devraient apparaître en ligne dans les
jours qui suivent.

### Les profondeurs des Saisons (The Barrow Deeps), 10 joueurs

Boss connus par le client, **aucun butin connu** : Sonya Darkhallow, Elder Tangleclaw, Khalith the Dreadspinner,
Amethrax, Well of Sorrow, Del'lynar Songwood, Chillhowl, Ravus and Darlissa.

### Sommet d’Hyjal (Hyjal Summit), 20 joueurs

Boss connus par le client, **aucun butin connu** : Bandalar, Ancient of Decay, Time-Lost Battalion, Sylvestris
Dusksong, Old Gloomlurker, Gharalis the Abyssal, Kathris the Haunted, Anara Chillwind, Elder Minderel, Tracker
Stillwind, Council of Thorns, Nythus the Dreambound, The Wild King.

À trouver aussi : l'ordre des boss, et les noms français (le client ne les donne pas encore).

### Repaire d’Onyxia

Le butin affiché (65 objets) et ses taux viennent **entièrement de WoW Classic**. Certains de ces objets ne sont
même pas dans le client Forever (par exemple 17067 et 17078). À trouver : la liste réelle sur Forever et des taux.

## 3. Boss sans taux mesuré sur Forever

Pour ces boss, ForeverDB n'a compté aucun kill (ou presque) : les taux affichés viennent de WoW Classic, ou il n'y a
pas de butin du tout. À trouver : des taux mesurés sur Forever, ou au moins la confirmation que les objets tombent.

| Donjon | Boss | État |
|---|---|---|
| Ruines de Lordaeron | Capitaine de Lordaeron (Lordaeron Captain) | aucun butin connu |
| Cité de Dalaran | Âme en peine de mana (Mana Wraith) | aucun butin connu |
| Hache-tripes | **les 20 boss** | aucun kill compté, taux WoW Classic |
| Mortemines | Mineur Johnson (Miner Johnson) | 1 kill |
| Profondeurs de Brassenoire | Lorgus Jett | aucun kill compté |
| Excavations : les Paluns | Horreur des hautes-terres (Highland Horror) | 1 kill |
| Souilles de Tranchebauge | Groinfendu (Ragglesnout) | 2 kills |
| Temple englouti | Hazzas, Fauche-rêve (Dreamscythe) | aucun kill compté |
| Temple englouti | Tisserand (Weaver) | 1 kill |
| Profondeurs de Rochenoire | Theldren, Princesse Moira Barbe-de-Bronze | aucun kill compté |
| Pic Rochenoire | Seigneur Valthalak, Mor Sabot-Gris (Mor Grayhoof) | aucun kill compté |
| Pic Rochenoire | Urok Hurleruine (Urok Doomhowl) | 1 kill |
| Scholomance | Marduk Noirétang, Vectus, Kormok | aucun kill compté |
| Stratholme | Postier Malown, Krân (Skul), Jarien et Sothos | aucun kill compté |
| Stratholme | Ezra Grimm, Échine-de-pierre (Stonespine) | 2 kills |

Plusieurs de ces boss sont des rares ou des boss invoqués, ce qui explique le manque de données.

## 4. Taux peu fiables (trop peu de kills)

Les taux existent, mais reposent sur peu de kills par boss : un objet à 1 chance sur 7 peut aussi bien afficher
0 % que 30 %. Toute mesure supplémentaire aide.

| Donjon | Kills comptés par boss |
|---|---|
| Temple englouti | 5 à 7 |
| Scholomance | 5 à 8 |
| Profondeurs de Rochenoire | 3 à 10 |
| Pic Rochenoire | 6 à 15 |
| Maraudon | 8 à 10 |
| Souilles de Tranchebauge | 9 à 10 |
| Stratholme | 6 à 13 |

Les donjons de bas niveau ont en général 20 à 50 kills par boss, ce qui suffit.

## Où chercher, et comment noter

- Les listes de butin (quel objet tombe sur quel boss) sont des faits : les noter avec leurs identifiants ne pose
  pas de problème. Les textes et les guides des sites appartiennent à leurs auteurs : ne pas les recopier.
- Un taux publié par un site est sa propre mesure : noter d'où il vient et sur combien de kills il repose.
- Le mieux reste vos propres relevés : `/chatlog` en jeu enregistre les butins dans `Logs/WoWChatLog.txt`. Noter le
  nombre de kills de chaque boss permet de calculer un taux fiable.
