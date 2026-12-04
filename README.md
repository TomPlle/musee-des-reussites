# Musée des Réussites de l'Humanité (2006 – 2046)

Projet réalisé pendant la **Nuit de l'Info 2026**.

- **Établissement** : IUT Gustave Eiffel, Champs-sur-Marne (antenne de Meaux).
- **MMI 2** : Tom Pelloile, Jérémy Joffin, Sarah Thierry, Maé Nony, Mathias Bara.
- **MMI 1** : Hugo Poupart-Millet, Jade Da Costa Moura.

Une expérience web en 3D, jouable dans le navigateur, sans installation. Elle raconte quarante ans de réussites
humaines, réelles ou imaginées, de l'iPhone au portail de téléportation.

---

## 1. Le concept

**3 décembre 2046.** Un archiviste se connecte à Chronos-OS, le système qui conserve la mémoire de l'humanité.
Une commande expérimentale déclenche un paradoxe temporel : il est projeté vingt ans en arrière, le
**3 décembre 2026**, devant un musée qui n'existe pas encore tout à fait.

À l'intérieur, quatre salles, une par décennie :

- les deux premières racontent des inventions qui ont réellement marqué notre époque ;
- les deux suivantes imaginent celles qui pourraient venir.

Au bout de la dernière salle, un portail de téléportation ramène le visiteur en 2046. Le générique de l'équipe
défile pendant ce retour, puis la boucle recommence.

L'idée directrice : **une seule expérience continue**.

- Pas de page à charger entre l'intro et la visite.
- Pas de rupture entre l'extérieur et les salles.
- Pas de rupture entre une salle et la suivante.

---

## 2. Le parcours

1. **Préchargement** :
   - un écran avec une barre de 0 à 100 % prépare tout le musée : modèles 3D, textures, éclairage ;
   - la visite ne fait ensuite plus aucun chargement.
2. **Connexion à Chronos-OS** : l'identifiant et la clé se saisissent tout seuls, comme une séquence de film.
3. **Le bureau de 2046** :
   - indicateurs climatiques et énergétiques d'un futur apaisé ;
   - un terminal où la commande `run_paradox` est tapée.
4. **Le paradoxe** : alertes dans le terminal, écran qui se dérègle.
5. **L'hyperespace** : saut de trois secondes, étoiles filantes, compteur d'années de 2046 à 2026.
6. **La rue de 2026** :
   - le visiteur arrive de nuit sur le parvis, devant la façade du musée ;
   - le bouton « Entrer avant que mes souvenirs ne s'effacent » ouvre les portes de bronze.
7. **Les quatre salles**, visitées œuvre par œuvre (voir plus bas). Les portes se referment derrière le visiteur.
8. **Le portail de retour** : un vortex dans un portique électrique, au fond de la dernière salle.
9. **Le générique de fin** :
   - texte qui défile en perspective, à la manière des films de science-fiction ;
   - compteur de 2026 à 2046 ;
   - retour à l'écran de connexion.

---

## 3. Les salles et les œuvres

Les informations de chaque œuvre (date, titre, catégorie, texte, crédits, couleur, modèle 3D) viennent d'une
base de données JSON (`src/data/Base_de_donne.json`). Le musée est entièrement construit à partir de ce
fichier.

| Salle | Période | Ambiance | Œuvres |
|---|---|---|---|
| 1 | 2006 – 2016 | Bois de hinoki & béton architectural | L'iPhone (2007), Bitcoin (2009), CRISPR-Cas9 (2012), les fusées réutilisables (2015) |
| 2 | 2017 – 2026 | Aluminium brossé & fibre de carbone | Première image d'un trou noir (2019), vaccins à ARN messager (2020), ChatGPT (2022), fusion par ignition (2022) |
| 3 | 2027 – 2036 | Verre dépoli & métal blanc satiné | Organes bio-imprimés (2028), stockage massif de l'électricité (2030), dessalinisateur solaire (2031), ordinateur quantique (2032) — **pièce maîtresse : la Toyota AE2500 GTV** |
| 4 | 2037 – 2046 | Architecture blanche éthérée & verre translucide | Fusion raccordée au réseau (2038), sang artificiel universel (2040), minéralisation du carbone (2042), mémoire restaurée (2045), **portail de téléportation (2046)** |

**L'esthétique évolue d'une salle à l'autre**, du plus classique au plus futuriste :

- **Salle 1** : parquet de bois et béton banché.
- **Salle 2** : aluminium et bandeaux LED.
- **Salle 3** : verre rétroéclairé et dallage de granit.
- **Salle 4** : murs hexagonaux lumineux et sol énergétique animé.

Le brouillard, les couleurs et l'éclairage changent en douceur quand on passe d'une salle à l'autre.

**Chaque œuvre** est un tableau accroché au mur. Après 1,5 s passée devant, un **hologramme** de l'invention
sort du cadre, tourne lentement, puis se replie quand on s'en va.

**La Toyota AE2500 GTV** est la pièce maîtresse de la salle 3 :

- hologramme rouge, détaillé, posé sur un socle rectangulaire ;
- voiture immobile, dans le sens de la longueur de la salle ;
- projecteur de calandre qui s'intensifie quand on reste devant ;
- c'est le seul hologramme toujours actif.

---

## 4. La démarche, étape par étape

### Étape 1 — Partir de prototypes séparés
Au départ, l'équipe disposait de morceaux indépendants :

- une introduction en HTML / CSS / JavaScript (connexion, bureau, hyperespace) ;
- quatre salles construites séparément ;
- un hologramme de la Toyota.

Chaque morceau fonctionnait, mais passer de l'un à l'autre demandait de changer de page.

### Étape 2 — Réunir le tout en une seule expérience
Tout a été réécrit en **TypeScript** et réuni dans **une seule scène Three.js** :

- les quatre salles sont contiguës le long d'un même couloir, reliées par des embrasures ;
- elles sont toutes présentes dès le départ, donc on passe de l'une à l'autre sans écran de chargement ;
- l'introduction est devenue une petite machine à états (connexion → bureau → paradoxe → hyperespace → musée)
  qui passe la main à la scène 3D déjà prête.

### Étape 3 — Faire parler la base de données
La base JSON fournit le contenu ; le code se charge de la mise en page :

- le plan du musée (largeur, hauteur, position des tableaux en alternance gauche / droite) ;
- les arrêts de la visite guidée ;
- les cartels.

Ajouter ou modifier une œuvre ne demande que de toucher au fichier JSON.

### Étape 4 — Une visite guidée sur rails
La caméra se déplace d'un arrêt à l'autre :

- chemin qui contourne le socle de la Toyota et passe par le milieu des portes ;
- départ et arrivée en douceur, léger balancement de tête pendant la marche ;
- arrêt de trois quarts devant chaque tableau, pour voir l'œuvre et l'hologramme qui en sort.

Des boutons « ◂ Œuvre précédente / Œuvre suivante ▸ » (ou les flèches du clavier) font avancer et reculer.

### Étape 5 — Construire l'extérieur
Pour que l'arrivée en 2026 soit crédible, une rue de nuit a été modélisée devant le musée :

- **la rue** : chaussée, trottoirs, passage piéton, lampadaires, potelets lumineux, bancs, arbres, immeubles ;
- **la façade monumentale** :
  - colonnes cannelées ;
  - fronton décoré (globe doré, orbite, lauriers) ;
  - corniches ;
  - inscription gravée « MUSÉE DES RÉUSSITES DE L'HUMANITÉ • 2006 – 2046 » ;
- **les portes de bronze** : elles s'ouvrent sur les salles, puis se referment derrière le visiteur. L'extérieur
  n'est alors plus affiché, ce qui allège le rendu.

Seul ce que la caméra peut voir a été modélisé.

### Étape 6 — Une visite libre
En plus du parcours guidé, on peut se promener librement à la première personne :

- `Z` `Q` `S` `D` pour marcher, la souris pour regarder ;
- collisions avec les murs, le socle, les colonnes et le mobilier urbain ;
- à proximité d'une œuvre, l'invite **« [ Appuyer sur E ] »** apparaît ; `E` projette son hologramme ;
- `E` sert aussi à ouvrir les portes et à traverser le portail.

### Étape 7 — Le menu « Échap » et la téléportation
Un menu latéral, ouvert avec `Échap` ou par le repère **[Échap] Menu** en haut à gauche :

- bascule entre visite guidée et visite libre ;
- liste cliquable des salles et de leurs œuvres :
  - un clic sur une salle mène à son entrée ;
  - un clic sur une œuvre place directement face à elle ;
- la visite est en pause tant que le menu est ouvert.

Pour garder la mise en scène de l'arrivée, **le menu et la visite libre ne se débloquent qu'une fois arrivé
devant l'iPhone**, la première œuvre.

### Étape 8 — Des modèles 3D faits dans Blender
Les hologrammes des inventions sont des modèles **créés avec Blender** et exportés au format `.glb`
(glTF compressé avec Draco) :

- iPhone, pièce Bitcoin et chaîne de blocs, double hélice d'ADN, fusée, trou noir ;
- virus à ARN, réseau de neurones, réacteur, cœur imprimé, batteries, dessalinisateur ;
- ordinateur quantique, tokamak, globules rouges, roche carbonée, cerveau, portail.

Ils sont générés par un script Python qui pilote Blender sans interface (`tools/blender/museum_models.py`) :

- primitives et modificateurs (révolution, arrondis, courbes à profil) ;
- déformations pour les formes organiques ;
- un rendu d'aperçu de chaque modèle a servi à les contrôler un par un.

Dans le musée, chaque modèle reçoit un matériau holographique : lumineux, liseré sur les bords, lignes de
balayage et léger scintillement.

### Étape 9 — Le réalisme des matériaux et de la lumière
- **Textures** :
  - textures photographiques libres de droits (CC0, Poly Haven) pour le bois, le béton, le granit, l'enrobé,
    les trottoirs et les pierres ;
  - chacune avec sa couleur, son relief et sa rugosité.
- **Lumière** :
  - ciel nocturne réel (HDRI) pour les reflets extérieurs ;
  - ombres douces ;
  - projecteurs sur la façade et au-dessus des pièces maîtresses.

### Étape 10 — Le confort de lecture et de vision
Après les premiers essais, plusieurs gênes ont été corrigées :

- **textes trop petits** : toutes les polices ont été agrandies d'environ 44 % ; les textes posés sur la 3D ont un
  fond sombre ;
- **page brute au rafraîchissement** : un fond sombre s'affiche immédiatement. L'interface n'apparaît qu'une fois
  la page, les styles et les polices chargés ;
- **éblouissements** en se tournant vers le portail ou les murs lumineux. Désormais :
  - le musée imite l'**adaptation de l'œil** : il mesure en continu la luminosité de ce que l'on regarde ;
  - il assombrit vite l'image face à une source intense, puis la rééclaircit doucement ;
  - le halo lumineux et les sources trop fortes ont aussi été atténués.

### Étape 11 — La fluidité
Pour que la visite reste fluide, même sur une machine modeste :

- **déplacements** :
  - les mouvements de caméra sont lissés, indépendamment du nombre d'images par seconde ;
  - une téléportation, elle, est instantanée ;
- **affichage limité à ce qui se voit** :
  - seules la salle courante et ses voisines sont affichées et animées ;
  - un hologramme replié ne calcule plus rien ;
  - l'extérieur disparaît une fois les portes refermées ;
- **géométrie** : les éléments répétés (colonnes, lampadaires, clous des portes…) sont dessinés en une seule
  fois ;
- **démarrage** :
  - les ombres ne sont recalculées que lorsqu'une porte bouge ;
  - les shaders sont compilés pendant le préchargement, donc aucune saccade à l'entrée d'une salle.

### Étape 12 — Le générique
Le générique de l'équipe défile **à la fin**, pendant la traversée du portail de retour :

- texte jaune incliné qui s'éloigne vers l'horizon, sur fond d'étoiles ;
- `Entrée` permet de le passer ;
- texte fixe si le système demande de réduire les animations.

---

## 5. Choix techniques

| Besoin | Outil |
|---|---|
| Langage | TypeScript |
| Rendu 3D | Three.js (WebGL) |
| Outil de développement | Vite |
| Modèles 3D | Blender 5 (script Python), export glTF + Draco |
| Textures et ciel | Poly Haven (CC0) |
| Contenu | Base de données JSON |

**Organisation du code :**

| Dossier | Contenu |
|---|---|
| `src/core` | Règles du musée sans affichage : plan, parcours, portes, collisions, menu, exposition, générique |
| `src/render` | Construction de la scène 3D : salles, extérieur, tableaux, hologrammes, portail, Toyota |
| `src/car` | Hologramme de la Toyota |
| `src/ui` | Interface : introduction, préchargement, HUD, menu Échap, contrôleur de visite |
| `src/styles` | Feuilles de style |
| `src/data` | Base de données des œuvres |
| `public/` | Modèles `.glb`, textures, ciel HDRI, décodeur Draco |
| `tools/` | Génération des modèles (Blender) et téléchargement des textures |

---

## 6. Lancer le projet

```bash
npm ci
npm run dev        # serveur local
npm run build      # version publiable dans dist/
```

Ouvrir `index.html` en double-cliquant ne fonctionne pas : le navigateur bloque le chargement des modules et
des modèles depuis le disque. Il faut passer par `npm run dev`, ou servir le dossier `dist/` avec un petit
serveur.

Les ressources sont déjà dans `public/`. Pour les régénérer :

```bash
npm run models     # modèles 3D, avec Blender (BLENDER_PATH si Blender n'est pas trouvé)
npm run assets     # textures et ciel Poly Haven
```

**Commandes :**

| Action | Touche |
|---|---|
| Œuvre suivante / précédente (visite guidée) | `→` `Espace` `Entrée` / `←` |
| Marcher (visite libre) | `Z` `Q` `S` `D` ou flèches |
| Regarder (visite libre) | souris, après un clic dans la scène |
| Interagir | `E` |
| Menu (après l'iPhone) | `Échap` |
| Passer le générique | `Entrée` |

---

## 7. À compléter

- Le numéro officiel de l'équipe, dans `src/core/credits.ts` (`TEAM_NUMBER`), affiché dans le générique.

## 8. Crédits

- Conception et réalisation : l'équipe de l'IUT Gustave Eiffel citée en tête de ce document.
- Textures et ciel nocturne : Poly Haven, licence CC0 (détail dans `public/textures/CREDITS.md`).
- Modèles des inventions : créés pour le projet avec Blender.
