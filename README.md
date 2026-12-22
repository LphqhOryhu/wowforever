# Forever.gg

Site de fans en français consacré au **PvE** de **World of Warcraft: Forever** (donjons et raids) :

- **Mes persos**, sur l'accueil : la liste de tes personnages, et pour chacun son équipement noté, sa route de
  leveling, ses améliorations, la montée de ses métiers de fabrication et ses talents.
- **Classes** (9 classes, 27 spécialisations) : équipement BiS en donjon (niveaux 10 à 60) ou en raid, « quels
  donjons farmer », builds de talents aux niveaux 20 à 60, calculateur partageable, rotations mono-cible et
  multi-cibles, consommables et enchantements.
- **Donjons** (23) : boss, butin classé pour ton personnage, chances de tomber, quêtes de donjon, mécaniques
  relevées dans les journaux de combat.
- **Raids** (Barrow Deeps, Hyjal Summit, Onyxia) : date d'ouverture, préparation, accès, boss et butin connu.
- **Leveling** : une route du niveau 1 au niveau 60 (mage gnome, Alliance) qui dit où aller et quoi faire à ton niveau.
  Les autres personnages ont la leur dans leur fiche.

## Démarrer

Node.js 20 ou plus, aucune dépendance à installer.

```
npm run update   # télécharge les sources puis génère public/data/
npm start        # http://localhost:5173
npm test
```

Après un patch du jeu, ou après l'ouverture des raids, relance `npm run update` (puis recharge la page).

Le premier lancement télécharge aussi environ 35 Mo de tables du client depuis wago.tools, pour le français. Elles
sont réutilisées tant que la version du jeu ne change pas.

## Ajouter un build

Compose-le dans le calculateur (onglet « Talents »), copie le « code du build » (même format que
foreverdb.net et son addon) et ajoute-le dans `builds/<classe>.json` (`warrior`, `mage`, etc.), puis lance
`npm run build` :

```json
[
  { "name": "Givre raid", "code": "500823.…", "summary": "…" }
]
```

La spécialisation est déduite de l'arbre le plus rempli (ou précise `"spec": "Frost"`, avec le nom anglais de
l'arbre), le niveau du nombre de points.

## Objets portés inconnus

« Mon équipement » note aussi les objets que les fichiers de classe n'ont pas (sans provenance connue dans ForeverDB,
ou JcJ seulement) : `public/data/worn-items.json` donne leurs seules caractéristiques. Ils ne sont jamais proposés
comme amélioration. Un objet absent de ForeverDB se décrit dans `manual/worn-items.json` (`id`, `name`, `inv` : type
d'emplacement du jeu, et `stats`/`armor` s'il en a), relevé par exemple sur l'armurerie Blizzard.

## Ajouter un donjon à la main

Pour un donjon que ForeverDB ne publie pas encore, décris-le dans `manual/dungeons.json`, puis lance `npm run build` :

```json
{ "map": 2970, "name": "The Drowned City", "levels": [35, 40], "zone": "Stranglethorn Vale",
  "bossOrderKnown": false,
  "bosses": [
    { "name": "Zul'Alai", "npc": 258905, "loot": [{ "id": 274598, "name": "Bloodslash Axe", "quality": 3 }] }
  ],
  "quests": [{ "id": 279882, "name": "Rusted Troll War Belt", "quality": 2, "quest": "Shady Saltseers" }] }
```

- `map` : identifiant de carte du client ; le nom français du donjon et des boss vient des tables du client
  (`encounter` donne le nom du client quand celui du guide diffère).
- `npc` : la créature à laquelle ForeverDB rattache ce butin (« NPC 258905 »). Son butin devient alors du butin de
  donjon, avec la fiabilité donnée par ForeverDB (« Vu en jeu »). Sans `npc`, l'objet est étiqueté « Guide ».
- `optional` : boss rare ou à invoquer. `side` d'une quête : `a` ou `h`, quand elle est réservée à un camp.
- Les statistiques des objets viennent de ForeverDB : un objet qu'il ne connaît pas s'affiche sur la page du donjon
  mais n'entre pas dans les classements.

Le build vérifie le fichier et s'arrête avec un message clair en cas d'erreur. Le jour où ForeverDB publie un de ces
donjons, ses données l'emportent et la saisie est ignorée (le build le signale).

## Mes persos

L'accueil montre tes personnages ; un clic ouvre la fiche, avec une barre latérale :

- **Stuff et infos** : la fiche (race, spécialisation, niveau, métiers) et l'équipement importé du jeu, noté sur 100 ;
- **Roadmap** : où aller, quoi faire, quel donjon lancer, sorts et quêtes de classe à ne pas rater, récolte, sacs et
  livres. Les cases cochées sont gardées par personnage ;
- **Améliorations** : les objets à aller chercher, au niveau du personnage ou à un niveau visé. Contrairement aux pages
  de classe, la fiche écarte le butin aléatoire et les donjons pas encore ouverts à ce niveau ;
- **Métiers**, si le personnage a un métier de fabrication : paliers, parcours de 1 à 300 (travail du cuir, couture,
  forge et alchimie), pièces à fabriquer pour lui et pour les autres persos du même camp ;
- **Talents** : le build à ce niveau et les prochains points.

Tout reste dans le navigateur (`localStorage`), y compris sur la version GitHub Pages : chaque visiteur a sa propre liste.
« Copier le lien de mes persos » donne une adresse `#/perso/importer?p=…` qui les recrée ailleurs, après un clic. Elle
contient classe, race, niveau, métiers, nom et équipement, pas les cases cochées.

Où sont les données : `public/lib/leveling.js` (route de l'Alliance, écrite pour un mage gnome), `public/lib/horde.js`
(route de la Horde), `public/lib/class-path.js` (sorts, quêtes et chaînes par classe : mage, druide, paladin, chaman,
chasseur et démoniste ; les autres classes n'ont que la route commune), `public/lib/craft-paths.js` (parcours des
métiers). `public/lib/route.js` assemble ce qui s'adresse à un personnage. L'ordre des talents se calcule à partir des builds publiés par palier
(`levelingPath`, dans `public/lib/talents.js`).

### Équipement depuis l'armurerie de Blizzard

Le site peut relire tout seul l'équipement, le niveau et les métiers de tes persos sur l'API officielle de Blizzard,
sans addon. À préparer une fois :

1. Crée une clé gratuite sur <https://develop.battle.net/access/clients> (« Create Client »).
2. Dans le dépôt GitHub, Settings › Secrets and variables › Actions, ajoute deux secrets : `BLIZZARD_CLIENT_ID` et
   `BLIZZARD_CLIENT_SECRET`. Ils ne doivent jamais être écrits dans un fichier du dépôt.
3. Mets les noms complets dans `persos.json` : `{ "region": "eu", "persos": ["Prénom Nom"] }` (région : `eu`, `us`,
   `kr` ou `tw`).

Le workflow Pages lit alors ces persos à chaque publication et toutes les heures (`npm run armory`), et range le
résultat dans `public/data/armory.json`, jamais commité. Sur l'accueil, « Récupérer leur équipement » les relie à ta
liste ; ensuite chaque visite prend ce qui est plus récent que ce que la fiche a déjà. Un import par `/fgg` plus récent
est gardé, et la spécialisation choisie aussi. Un objet inconnu du site, ou dont il n'a que la version de base (bonus
aléatoire), est noté avec les caractéristiques données par Blizzard, enchantements non compris.

Une pull request lance les mêmes étapes sans rien publier : le journal de « Équipement des persos » montre les objets lus,
et ceux dont les statistiques n'ont pas été reconnues.

- Un perso n'est dans l'API qu'à partir du niveau 10, tel qu'à sa dernière déconnexion, et seulement si « Community
  Sites and Apps » est autorisé dans la confidentialité du compte Battle.net.
- Le dépôt et le site sont publics : ces noms et cet équipement le sont donc aussi, comme sur l'armurerie.
- La partie Forever de l'API n'est pas encore documentée par Blizzard : elle peut changer. Une erreur s'affiche dans
  l'onglet Actions et n'empêche pas la publication.
- GitHub arrête les passages automatiques d'un dépôt public après 60 jours sans activité : relance le workflow à la
  main pour les reprendre.

Chez toi, `BLIZZARD_CLIENT_ID=… BLIZZARD_CLIENT_SECRET=… npm run armory` écrit le même fichier pour `npm start`.

## Armurerie

La page « Armurerie » cherche un personnage (région, mode, nom) sur [armorywowforever.com](https://armorywowforever.com/)
et calcule ses prochaines améliorations. Le serveur local (`npm start`) lit la fiche publique, dont les données JSON
sont intégrées à la page : une requête par seconde au plus, réponse gardée dix minutes, jamais l'API du site, que son
`robots.txt` interdit. Le nom cherché est envoyé à ce site. Si sa page change de forme, la recherche échoue avec un
message. Les personnages épinglés restent dans le navigateur ; « Ajouter à mes persos » en fait une fiche de l'accueil.

L'armurerie est protégée par Cloudflare, qui renvoie souvent sa page anti-robot (« Just a moment... ») aux
recherches du serveur : la recherche échoue alors avec un message qui renvoie à l'import en jeu. Le site ne contourne
pas cette protection.

L'**import en jeu**, dans la fiche d'un perso ou dans l'onglet « Mon équipement » d'une classe, est la voie sûre. Le plus simple est l'**addon
ForeverGG** (`addon/ForeverGG`, téléchargeable sur le site : `npm run build` ou `npm run addon` le range dans
`public/data/ForeverGG.zip`) : la commande `/fgg` ouvre une fenêtre avec le texte à copier, sans rien envoyer. Sans
addon, quatre lignes à coller dans le chat donnent le même texte. Ce texte donne les objets portés avec leur emplacement (sans chemise ni tabard), les statistiques avec l'équipement, le
**niveau** (qui règle le curseur) et les **métiers avec leur niveau** (noms anglais ou français du jeu). Si un membre de
la guilde porte le même nom, un bouton met ses métiers d'artisanat à jour dans la guilde. Les lignes et l'addon sont
testés par Lua 5.1 avec une fausse API du jeu, et doivent donner le même texte (`test/macro.test.mjs`, ignoré sans
`lua5.1`) ; ils n'ont pas encore été essayés dans le jeu. L'addon vise l'interface 16001, celle du client Forever
(comme l'addon ForeverDB).

L'équipement se lit sur deux pages : l'onglet « Mon équipement » d'une classe et l'onglet « Améliorations » à côté
(dans « Armurerie », un sélecteur « Mon équipement / Améliorations » ; dans la fiche d'un perso, deux onglets).

- **Mon équipement** : un **bilan sur 100**, avec pour chaque emplacement la part du meilleur objet accessible au
  niveau choisi que tu portes (pour ta spécialisation, ta faction et les provenances cochées), puis une note globale
  où chaque emplacement compte selon sa valeur.
- **Améliorations** : les **meilleures améliorations** à ton niveau, un objet par emplacement (plus deux autres
  choix), du plus gros gain au plus petit ; puis l'équipement idéal **rangé par lieu** : donjons, artisanat avec le
  total des matériaux (tirés des recettes du client), quêtes et le reste.
« Armurerie » et la fiche d'un perso permettent de viser un niveau plus haut que celui du personnage. Les bijoux ne sont notés que si leurs
statistiques suffisent à les classer, et la note reste une pondération de statistiques.

Pour le **druide tank** (Combat farouche), le bilan suit l'**indice tank** décrit ci-dessous au lieu des poids de
statistiques : la note globale est l'indice, et chaque emplacement est noté par ce que l'objet porté apporte à l'indice
face à ce qu'y apporterait l'objet de l'équipement idéal. Un **simulateur** suit le bilan, sur les seules statistiques des objets,
personnage nu (sans talent, forme, sort, buff, enchantement ni effet « Équipé ») :

- un **indice tank sur 100** qui combine temps de survie (30 %), dégâts infligés à l'attaque automatique (30 %, qui
  valent la menace sans forme), dégâts subis au total par seconde (20 %, après évitement, armure et régénération),
  points de vie (15 %) et régénération (5 %), poids réglables. Chaque composante est rapportée au meilleur atteignable
  sur elle seule (le minimum pour les dégâts subis) ;
  100 correspond au meilleur équipement accessible selon l'indice, cherché emplacement par emplacement ;
- l'**ennemi** choisi (normal de ton niveau, élite +2, boss de raid 63) fixe la réduction par l'armure, ce qu'il évite
  de tes attaques et ses dégâts bruts par seconde (estimés, modifiables) pour le **temps de survie** sans soin ;
- six KPI principaux de l'équipement porté face à l'équipement idéal, les autres dans un panneau replié, puis la
  **variation** de chaque KPI et de l'indice objet par objet, avec un tri au choix ;
- **Tester un équipement** : un objet par emplacement (listes des objets accessibles, numéros collés pour les autres),
  en partant de l'équipement porté, de l'idéal ou de rien ; l'indice et tous les KPI sont comparés à l'équipement porté ;
- une **base nue** relevée en jeu par une macro (PV, armure, esquive, puissance d'attaque), estimée sinon.

Les indicateurs et les réglages (poids, base nue) sont sur « Mon équipement » ; le test d'un équipement et la
comparaison par emplacement sur « Améliorations ». Ce sont des panneaux repliables qui restent ouverts quand la page
se redessine. Pour le druide tank, les améliorations sont classées par points d'indice tank gagnés, en remplaçant un
seul objet ; l'équipement idéal, lui, est le meilleur ensemble complet, donc un emplacement peut y avoir un autre
objet que la meilleure amélioration seule.

Formules de WoW Classic (`public/lib/tank.js`), non confirmées sur Forever, avec les scores de Forever convertis aux
valeurs du niveau 60 (12 d'esquive = 1 %, 10 de toucher = 1 %, 14 de critique = 1 %).

## Guilde

La page « Guilde » partage entre les membres un roster, les métiers de chacun et des demandes de craft. Les données
sont dans `data/guild.json`, protégées par un code commun (affiché au lancement de `npm start`, ou fixé par `GUILD_CODE` ;
`GUILD_NAME` donne son nom à la guilde). Par défaut le serveur n'écoute que cet ordinateur : pour la guilde, lance-le avec
`HOST=0.0.0.0` et transmets le code aux membres. L'identité (« Je suis ») est déclarative : le site repose sur la confiance.

- **Demandes** : filtres « Pour moi », « Mes demandes », « Toutes les ouvertes » et « Terminées ». Une pastille du menu
  compte les demandes qui attendent le personnage choisi ; la page se met à jour toute seule (30 s).
- **Boutique** : les objets que les artisans de la guilde peuvent fabriquer, avec filtres, et un bouton pour commander.
- **Artisans** : métiers et niveaux de chacun, recettes connues (déclarées : le site ne lit pas les recettes en jeu).
- **Roster** et **Métiers** : ajout **depuis le jeu** (le texte des quatre lignes de la macro : nom, classe, race,
  faction, niveau, équipement et métiers d'artisanat, vérifiés par le serveur et marqués « importé en jeu » ; on
  actualise en refaisant l'import), ou par recherche sur l'armurerie quand elle répond ; niveaux de métier.

Dans « Mes persos », « Armurerie » et « Mon équipement », les améliorations fabricables proposent d'envoyer la demande à l'artisan
le plus adapté (recette connue d'abord, puis niveau de métier le plus haut).

## Leveling

La page « Leveling » suit une route : mage gnome de l'Alliance, en Givre, avec herboristerie et minage. Tape un niveau
et elle affiche la zone, les tâches à cocher, le donjon du moment et ses donneurs de quêtes, les sorts, le point de
talent, la récolte et les à-côtés (sacs gratuits, livres, sac de couchage). Le niveau et les cases restent dans le
navigateur. Côté Horde, la page est masquée.

- La route est saisie à la main dans `public/lib/leveling.js` : étapes, donjons conseillés, à-côtés. Garde les
  identifiants des tâches, ils sont mémorisés avec les cases cochées.
- Les noms de donjons, d'objets et de talents viennent des données du site. Les « plus gros gains du moment » aussi :
  c'est le classement des pages d'équipement, limité aux objets devenus les meilleurs de leur emplacement depuis 5
  niveaux, sans butin mondial ni chance de tomber sous 1 %.
- `test/leveling.test.mjs` vérifie que chaque niveau a son étape, que les donjons existent dans leur tranche et que
  l'ordre des talents est légal : relance `npm test` après une modification ou un `npm run update`.
- La bannière est dessinée par `public/views/landscape.js` (SVG, sans image du jeu).

## La faction

Le bouton « Alliance / Horde », en haut de chaque page, est mémorisé dans le navigateur. Il masque ce qui est
réservé à l'autre camp : objets, quêtes et marchands, chaîne d'accès au raid, tête d'Onyxia et donjons situés dans
une capitale ennemie (Gouffre de Ragefeu côté Alliance ; La Prison et The Hall of Thanes côté Horde, même si des
guides indiquent que la Horde peut atteindre ce dernier en traversant Forgefer). Les 9 classes se jouent dans les
deux camps.

Ce que ForeverDB n'indique pas est listé dans `scripts/lib/factions.mjs` (capitales, ces donjons, marchands de
recettes d'enchantement) : relance `npm run build` après l'avoir modifié. Un marchand hors capitale dont le camp est
inconnu reste affiché des deux côtés.

## Le français

Deux origines, à ne pas confondre :

- **Textes officiels**, tirés des tables du client exportées par [wago.tools](https://wago.tools/) : noms d'objets,
  de talents et de sorts, descriptions de talents, donjons, boss, zones et enchantements. Beaucoup d'objets absents
  des tables françaises de Forever prennent leur nom dans WoW Classic Era (même identifiant, même nom anglais). Seul
  le nom en est repris : statistiques et provenances restent celles de ForeverDB. Quand le nom anglais d'une table ne
  correspond plus (renommage), le texte reste en anglais.
- **Traductions faites pour ce site**, non officielles : explications de rotation, titres de builds et textes de raid
  (`i18n/fr/*.json`), ainsi que les phrases construites sur un modèle, comme les conseils chiffrés et les provenances
  d'enchantements (`scripts/lib/phrases.mjs`).

Un texte ajouté ou modifié par la source s'affiche en anglais ; `npm run build` le signale et le liste dans
`data/i18n-missing.json`. Pour une entrée avec une clé (`rotation`, `builds`, `raids`), copie la clé dans un fichier de
`i18n/fr/` avec sa traduction : `{ "clé": "texte français" }`. Une phrase listée sans clé demande un nouveau modèle
dans `phrases.mjs`. Relance ensuite `npm run build`.

## Organisation

| Dossier | Contenu |
|---|---|
| `scripts/` | téléchargement (`fetch-sources.mjs`) et conversion PvE (`build-data.mjs`) |
| `i18n/fr/` | traductions faites pour ce site |
| `manual/` | donjons et objets portés saisis à la main |
| `public/lib/` | classement d'équipement et règles des talents |
| `public/views/` | une page par fichier |
| `public/data/`, `data/raw/` | fichiers générés ou téléchargés (non versionnés) |

## Sources et licences

| Source | Contenu | Licence |
|---|---|---|
| [ForeverDB.net](https://foreverdb.net) (fichiers de données de l'addon) | objets, provenances, poids des stats, arbres de talents, builds, rotations, consommables, enchantements, donjons, raids | GPL-3.0 avec attribution obligatoire |
| [Talents Forever](https://talentsforever.com/), via [wowforevertalent.com](https://wowforevertalent.com/sources/) | fiches de talents | CC BY 4.0 (hors textes et images du jeu) |
| [wowforever-helper](https://github.com/alsh0083/wowforever-helper) | quelques variantes de builds | MIT |
| [wago.tools](https://wago.tools/) (exports CSV des tables du client) | noms et textes officiels en français | textes de Blizzard Entertainment |
| [Armurerie Blizzard](https://worldofwarcraft.blizzard.com/) | emplacement et caractéristiques de 2 objets absents de ForeverDB (`manual/worn-items.json`) | faits relevés à la main |
| [RankedBoost](https://rankedboost.com/world-of-warcraft/forever/dungeons/) | butin par boss, niveaux et entrée des 5 donjons absents de ForeverDB (`manual/dungeons.json`) | faits relevés à la main ; aucun texte repris |
| Guides de joueurs (liste sur la page « Sources ») | zones, quêtes, XP, coordonnées et à-côtés de la page « Leveling » (`public/lib/leveling.js`) | faits relevés à la main ; aucun texte repris |

**Data from ForeverDB.net (https://foreverdb.net)**

Les descriptions et icônes des talents, les noms et les textes du jeu appartiennent à Blizzard Entertainment : la
licence CC BY des fiches ne les couvre pas. Les fichiers de `i18n/fr/` traduisent des textes de ForeverDB et de
wowforever-helper : ils suivent la licence de leur source.

Obligations si le site est mis en ligne :

- garder le crédit ForeverDB visible, avec le lien, et les fichiers de licence servis dans `public/data/` ;
- le code qui reprend leur calcul de score (`public/lib/gear.js`) et les données dérivées sont sous GPL-3.0 ;
- les icônes de talents sont chargées depuis wowforevertalent.com : héberge-les toi-même si le trafic grandit.

### Sites volontairement non aspirés

Wowhead interdit les robots d'IA dans son `robots.txt`, Icy Veins refuse la lecture automatisée de ses pages
(HTTP 403), et le contenu de leurs guides appartient à leurs auteurs. Les dépôts GitHub qui recopient ces guides
ne sont pas utilisés non plus.

## Limites actuelles

- Cinq des neuf nouveaux donjons de Forever (The Drowned City, Krol'dok Stronghold, Alcaz Prison, Blackmaw Hold,
  Shaper's Terrace) ne sont pas publiés par ForeverDB : leurs boss et leur butin ont été relevés à la main sur
  [RankedBoost](https://rankedboost.com/world-of-warcraft/forever/dungeons/) (`manual/dungeons.json`), sans chance de
  tomber. Quatre boss de Shaper's Terrace n'ont pas encore de butin connu.
- Les objets viennent du client Forever, mais une partie des provenances et des taux de butin vient de WoW Classic
  (signalée « Classic »). La case « Seulement les objets vus en jeu » écarte les objets non confirmés par des joueurs.
- Les infobulles montrent les caractéristiques, pas les effets « Équipé » ou « Utiliser ».
- Le JcJ est volontairement absent. Le jeu en solo se limite à la page « Leveling », qui ne couvre qu'une route.
- La route de leveling donne des niveaux à un ou deux près, et des noms de PNJ parfois en anglais.
- Aucun build propre au raid n'est publié : en raid, le site montre les builds PvE de niveau 60.
- Barrow Deeps et Hyjal Summit : seuls les noms des boss sont connus avant leur ouverture ; le butin d'Onyxia vient
  de WoW Classic.
- Le classement d'équipement est une pondération de statistiques, pas une simulation.
- Les consommables au-dessus du niveau sont masqués : certains paliers n'en proposent presque aucun. Les tanks et
  les soigneurs n'ont pas de classement chiffré.
- La source se contredit parfois entre fiche de rotation et simulateur : le sort concerné est signalé.
- Pour les recettes d'enchantement vendues par un marchand de l'Alliance, la source ne donne pas d'équivalent Horde.
- Restent en anglais : environ 12 % des noms d'objets (presque tous des objets absents des tables du client), la
  description de 9 talents sur 467 (dont deux talents druide renommés, nom compris), les titres de quêtes, les noms
  de PNJ, ainsi que The Barrow Deeps, Hyjal Summit et leurs boss.

## Version en ligne (GitHub Pages)

`.github/workflows/pages.yml` publie la version statique du site à chaque push sur `main` : les tests, puis l'envoi
du dossier `public`. ForeverDB refuse les serveurs de GitHub Actions (HTTP 403) : les données de `public/data` sont
donc commitées. Pour les rafraîchir, lance `npm run update` sur ta machine, puis commite et pousse `public/data`. À activer une fois dans
Settings › Pages › Source : « GitHub Actions ». Sur `*.github.io`, la guilde partagée et la recherche sur l'armurerie
sont masquées (elles demandent le serveur, `npm start`) ; tout le reste marche dans le navigateur, import en jeu
compris.
