# DA — Cabaret MIDAS / Association MIDAS — Communiqués et documents (v1.2)

> Spécification actionnable de la **direction artistique officielle** pour les
> communiqués de presse et les documents internes/techniques de l'Association MIDAS.
> Toutes les valeurs ci-dessous sont extraites fidèlement de la DA source
> (voir section « Sources »). **En cas de divergence entre ce texte et le PDF de
> référence, le PDF fait foi** (DA, ligne 15).

- **Identifiant DA** : `cabaret-midas`
- **Version** : 1.2 (mise à jour le 23 décembre 2026 ; v1.0 : 9 déc. ; v1.1 : 15 déc. 2026)
- **Périmètre** : tout communiqué de presse (sections 1 à 9 de la DA) et tout document
  interne ou technique multi-pages (section 10 de la DA).
- **Statut** : officielle, appliquée.

---

## 1. Principes directeurs (DA §1)

- Format **A4 portrait**. Communiqué de presse : **une seule page**. Documents
  internes : autant de pages que nécessaire (l. 21-22).
- Rendu **sobre, institutionnel, lisible** ; aucun effet décoratif superflu (l. 23).
- **Une seule couleur d'accent** (le vert MIDAS), sur fond blanc (l. 24).
- Texte courant **noir verdatre**, jamais de noir pur ni de couleurs multiples (l. 25).
- **Aucun tiret cadratin (U+2014)** dans le texte : utiliser `-`, `:` ou `,` (l. 26).
- Langue **française**, accents corrects, guillemets français `« … »` (l. 27).

---

## 2. Couleurs (jetons CSS) — DA §2 « valeurs HTML exactes »

```css
:root {
  /* DA §2 (l. 33-38) — valeurs HTML exactes */
  --da-vert-accent:      #4F8F53; /* Vert MIDAS : bandeau fin, intitulés, labels, liens, barre (l. 33) */
  --da-vert-fonce:       #1F2A22; /* Vert foncé : texte courant ET fond du bandeau d'en-tête (l. 34) */
  --da-vert-tres-clair:  #EEF4EE; /* Fond de l'encadré « Informations pratiques » (l. 35) */
  --da-gris-secondaire:  #5F665F; /* Mentions secondaires, sous-titre, italique (l. 36) */
  --da-blanc:            #FFFFFF; /* Fond de page, texte du bandeau (l. 37) */

  /* Sous-titre du bandeau : blanc à 78 % mélangé avec #1F2A22 (gris clair) (l. 38) */
  --da-sous-titre-bandeau: color-mix(in srgb, #FFFFFF 78%, #1F2A22);
  /* Repli sans color-mix : #D4D8D5 environ (à valider visuellement) */
}
```

Usages :

| Jeton | Usage (source) |
|---|---|
| `--da-vert-accent` | bandeau fin, intitulés, labels, liens, barre (l. 33) ; liseré sous l'en-tête (l. 75) ; filet sous intitulé (l. 102) ; barre gauche d'encadré (l. 108) |
| `--da-vert-fonce` | texte courant (l. 34) ; fond du bandeau d'en-tête (l. 34, 74) ; phrase-titre (l. 55-56) |
| `--da-vert-tres-clair` | fond encadré « INFORMATIONS PRATIQUES » (l. 35, 108) |
| `--da-gris-secondaire` | mentions secondaires, sous-titre, italique (l. 36) ; mention italique visuels (l. 62) ; pied de page documents internes (l. 193-194) |
| `--da-blanc` | fond de page, texte du bandeau (l. 37) |

**Interdits** : noir pur, plusieurs couleurs d'accent (l. 24-25).

**Thème site web (hors documents imprimés)** — DA §10 (l. 220-223) :
Cabaret = violet et vert ; Pesto Comedy Club = orange `#F89828` (principal) et
rouge `#F16868` (secondaire). **Les documents PDF restent en vert MIDAS même pour
le Pesto** (l. 222-223).

---

## 3. Polices et échelle typographique — DA §3

- **Famille unique : Carlito** (équivalent métrique libre de Calibri). Si Calibri est
  disponible sur la chaîne du graphiste, l'utiliser à la place (Calibri Light accepté
  pour le texte courant, Calibri Bold pour les gras) (l. 44-46).
- **Graisses : Regular, Bold, Italic uniquement** (l. 47).
- **Pas de serif, pas de seconde famille** (l. 48).

```css
:root {
  --da-police: "Carlito", "Calibri", "Calibri Light", sans-serif;
}
```

### Échelle (corps de page A4, DA l. 50-63)

```css
:root {
  --da-titre-bandeau:        36pt;   /* "Cabaret MIDAS", interligne 38, blanc, Regular (l. 51) */
  --da-titre-doc-interne:    30pt;   /* 34pt si titre court (l. 184) */
  --da-etiquette-bandeau:    8pt;    /* "COMMUNIQUE DE PRESSE", Bold, vert #4F8F53, MAJ, letterspacing ↑ (l. 52-53) */
  --da-date-sous-titre:      10.5pt; /* bandeau, interligne 13 (l. 54) */
  --da-phrase-titre:         15pt;   /* interligne 18,5, Bold, #1F2A22, sous bandeau (l. 55-56) */
  --da-intro:                11.2pt; /* interligne 14,6, couleur texte (l. 57-58) */
  --da-intitule:             10pt;   /* interligne 12, Bold, MAJUSCULES, vert #4F8F53 (l. 58-59) */
  --da-texte-courant:        10pt;   /* corps de base, interligne ~12 (l. 60) */
  --da-encadre:              9.8pt;  /* lignes encadré, interligne 12,5 (l. 61) */
  --da-mention-italique:     9pt;    /* italique, gris #5F665F (l. 62) */
  --da-apropos:              9.8pt;  /* interligne 12,8 (l. 63) */
  /* Documents internes (DA §10) : */
  --da-doc-corps:            10pt;   /* interligne 13,2 ; interligne général ×1,04 (l. 196) */
  --da-doc-intitule:         10.5pt; /* gras vert #4F8F53, MAJ, numéroté (l. 197-198) */
  --da-doc-sous-titre:       10pt;   /* gras, couleur texte, sans filet (l. 200) */
  --da-doc-pied:             8pt;    /* gris #5F665F (l. 193-194) */
}
```

---

## 4. Géométrie de la page (A4 portrait) — DA §4

```css
@page {
  size: A4 portrait;
  margin: 61mm 22mm 7mm 22mm; /* haut 61 mm (place au bandeau 52 mm + respiration), droite 22 mm, bas 7 mm, gauche 22 mm (l. 69-70) */
}
:root {
  --da-largeur-texte: 166mm; /* (l. 71) */
  --da-marge-gauche: 22mm;
  --da-marge-droite: 22mm;
}
```

### Bandeau d'en-tête (pleine largeur, collé au bord haut, sans marge) — DA l. 73-85

| Élément | Spécification | Source |
|---|---|---|
| Rectangle | fond `#1F2A22`, **hauteur 52 mm** | l. 74 |
| Liseré | vert `#4F8F53`, **1,2 mm** de haut, directement sous le rectangle | l. 75 |
| Logo | `logo_submark-vert.png` (224 × 223 px, vert sur transparent) : **hauteur 30 mm**, aligné à gauche à **22 mm** du bord, à **11 mm** du haut | l. 76-77, 84-85 |
| Bloc texte | aligné à gauche à **62 mm** du bord de page | l. 78 |
| Étiquette | « COMMUNIQUE DE PRESSE » : haut du texte à **11 mm** du haut | l. 79 |
| Titre | « Cabaret MIDAS » (36 pt) : centre vertical à **27 mm** du haut | l. 80 |
| Sous-titre | « Première édition • Strasbourg, le \<date\> » ou « Association MIDAS • Strasbourg, le \<date\> » (autre projet) : ligne de base à **39 mm** du haut | l. 81-83 |

**Logo : ne jamais le déformer, ne pas le recolorer** (l. 85).

### Documents internes (DA §10)

- Bandeau page 1 **identique** à la section 4 (52 mm, liseré vert, logo 30 mm) (l. 180-181).
- Étiquette verte = type de document en MAJUSCULES (ex. « FORMATION MC »,
  « FICHE DE MODIFICATIONS », « PESTO COMEDY CLUB / MIDAS COMEDY NIGHT ») (l. 182-183).
- Titre blanc : **30 pt** (34 pt si titre court), **pas de phrase-titre** (l. 184).
- Sous-titre : `"<contexte> • Version X.Y • <date>"` (ou « Association MIDAS •
  Strasbourg, le \<date\> » pour une fiche) (l. 185-186).
- Marges pages suivantes : gauche/droite 22 mm, haut 14 mm, bas 16 mm (l. 189).
- Page 1 : espace vertical de **40 mm sous le bandeau** (43 mm si le contenu commence
  par une grande rubrique) (l. 190-191).
- Pages suivantes : pas de bandeau, texte dès le haut de page (l. 192).
- **Pied de page** : à gauche « Association MIDAS • \<titre court du document\> » en
  8 pt gris `#5F665F` ; à droite le numéro de page en 8 pt gris (l. 193-194).

```css
:root {
  --da-pied-haut: 16mm;
  --da-pied-gauche: 22mm;
  --da-pied-libelle: "Association MIDAS • <titre court>";
}
```

---

## 5. Structure du contenu — ordre fixe (communiqué, DA §5)

1. **Bandeau d'en-tête** (voir §4 ci-dessus) (l. 91).
2. **PHRASE-TITRE** — *règle du 15 décembre 2026, obligatoire* : une phrase
   accrocheuse qui résume l'annonce, **gras 15 pt**, placée juste sous le bandeau,
   avant l'introduction. Format : `"Lieu : sujet de l'annonce"`
   (ex. « Strasbourg : le Pesto Comedy Club cherche des lieux pour installer le
   stand-up en résidence »). Espace de **7 pt** entre phrase-titre et introduction
   (l. 92-96). Le bandeau reste le titre de marque/projet ; la phrase-titre porte
   l'information (l. 97-98).
3. **Paragraphe d'introduction** (11,2 pt) : annonce, date en gras, lieu, ambition (l. 99).
4. **Sections de texte**, chacune avec (l. 100-105) :
   - intitulé en majuscules vert, 10 pt gras ;
   - **petit filet vert sous l'intitulé : 22 mm de long, 1,4 pt d'épaisseur** ;
   - texte courant en dessous, noms d'artistes en gras ;
   - sections types : expérience / programmation / écosystème culturel / appel aux
     partenaires médias (adapter selon le communiqué).
5. **Encadré « INFORMATIONS PRATIQUES »** (ou intitulé adapté, ex. « PROCHAIN PESTO
   COMEDY CLUB ») (l. 106-113) :
   - fond `#EEF4EE`, **sans contour**, barre verticale gauche vert `#4F8F53` de **3 pt** ;
   - **angles droits (aucun arrondi)** ;
   - rembourrage : 10 pt gauche et droite, 5 pt haut, 3 pt bas ;
   - lignes « Libellé / valeur » : libellé en gras vert à gauche, valeur alignée à
     droite de la colonne (**colonne de valeurs de 112 mm** de large) ;
   - rubriques type : Date, Lieu, Horaires, Tarifs, Billetterie, Site web.
6. **« CONTACT PRESSE & ACCRÉDITATIONS »** (même style d'intitulé que les sections) :
   nom en gras, association, téléphone, e-mail (cliquable, vert), puis mention
   italique grise : visuels et informations complémentaires disponibles sur simple
   demande (l. 114-117).
7. **« À PROPOS DE L'ASSOCIATION MIDAS »** (même style d'intitulé) : paragraphe de
   présentation de l'association et de la licence ESV (l. 118-119).

**Ne rien ajouter qui ne soit pas dans cette liste** (l. 134).

---

## 6. Règles typographiques (DA §6)

- Texte courant aligné à gauche et justifié normalement (césure acceptée) (l. 125).
- **Liens (billetterie, site, e-mail) en vert `#4F8F53`, cliquables dans le PDF** (l. 126).
- Liens web affichés avec le **préfixe `https://`** (ex. `https://associationmidas.fr`) ;
  adresses e-mail **sans préfixe** (l. 127-128).
- Montants : « 15 € à 25 € » — **espace insécable avant €** (l. 129).
- Heures : « 19h45 ». Dates : « samedi 16 janvier 2027 » (jour en minuscule) (l. 130).
- Noms d'artistes et de lieux importants en gras **uniquement dans le corps de
  texte, jamais dans l'intro** (l. 131-132).
- Pas de puces, pas d'emojis, pas de soulignement de texte (l. 133).
- Ordre éditorial : d'abord ce qui aide à comprendre (présentation du format), puis
  l'information opérationnelle (critères, lieux, dates), puis les informations
  pratiques (l. 135-137).
- Éviter « au moins » avec une fourchette (écrire « 25 à 30 places minimum ») ;
  préciser « bimensuel » (deux fois par mois) ou utiliser « bimestriel » (l. 138-139).
- Pour un projet autre que le Cabaret : remplacer le titre du bandeau et le
  sous-titre (ex. « Association MIDAS - Strasbourg, le \<date\> ») (l. 140-141).

### Documents internes (DA §10, compléments)

- Intitulés de section **numérotés** (« 1. Principe »), 10,5 pt gras vert `#4F8F53`,
  MAJUSCULES, filet vert de 22 mm sous l'intitulé ; **jamais seuls en bas de page**
  (réserver au moins 6 lignes) (l. 197-199).
- Sous-titres : 10 pt gras, couleur texte, **sans filet** (l. 200).
- Listes à puces : **puce ronde verte (niveau 1)**, tiret demi-cadratin vert
  (niveau 2) ; interligne serré. Seules listes autorisées (l. 201-202).
- Étapes : numéros gras verts « 1. » « 2. » … (l. 203).
- Encadrés : fond `#EEF4EE`, barre gauche verte 3 pt, texte 9,8 pt — formule clé,
  texte à reprendre tel quel ou règle centrale (l. 204-205).
- Montants : « 15 € » avec espace insécable. Opérations : signes × ÷ − mis en forme
  mathématique, **jamais `x` ou `/` tapés au clavier** (l. 206-207).
- Liens longs : coupés automatiquement, **jamais débordants de la marge** (l. 208).
- Contrôle de chiffres : tout document avec calculs/exemples chiffrés est vérifié par
  script **avant** mise en page (arrondis, sommes de contrôle) (l. 209-211).
- Saut de page : avant un bloc d'exemple qui serait coupé en deux, forcer le bloc sur
  la page suivante (l. 212-213).

---

## 7. Données fixes de l'Association (à réutiliser telles quelles, DA §7)

| Donnée | Valeur | Source |
|---|---|---|
| Nom | Association MIDAS | l. 147 |
| Statut | licence d'entrepreneur de spectacles vivants **ESV catégorie 2** | l. 148 |
| E-mail | `contact@associationmidas.fr` (**obligatoire sur tout support**) | l. 149 |
| Téléphone presse | 06 87 77 62 52 | l. 150 |
| Site | associationmidas.fr | l. 151 |
| Contact presse (communiqué déc. 2026) | Clyventz | l. 152 |
| Mention « propulsé par Dysteel Music » | **NE PAS utiliser** sur les communiqués | l. 153 |

---

## 8. Production technique et vérifications (DA §8)

- Moteur : **XeLaTeX** (nécessaire pour Carlito/Calibri), compiler **deux fois**.
  Packages : fontspec, xcolor, tikz, tcolorbox, graphicx, hyperref, microtype,
  geometry (l. 159-161).
- Livrables : le PDF (1 page) + le fichier source `.tex` renommé en `.txt` (l. 162).
- Vérifications avant envoi (l. 163-168) :
  1. une seule page, rien ne déborde ;
  2. aucun tiret cadratin dans le PDF ;
  3. logo net, non déformé ;
  4. liens cliquables ;
  5. accents corrects.
- **Nommage** : `AAAA-MM-JJ_HHhMM_CabaretMIDAS_CommuniquePresse_vN.pdf` (l. 169).

---

## 9. Historique des décisions (DA §9, invariants à respecter)

- Police : Calibri (Carlito en production), demande explicite de l'Association (l. 229).
- Header retenu : bandeau sombre, logo grand, titre blanc 36 pt (v4) (l. 231).
- Corps retenu : intitulés verts soulignés + encadré vert clair (v3) (l. 232).
- **15 déc. 2026** : phrase-titre obligatoire sous le bandeau (annule la règle du
  9 déc. qui l'interdisait) ; `https://` obligatoire sur les liens web (l. 233-234).
- **23 déc. 2026** : section 10 ajoutée (documents internes multi-pages) ; les
  documents Pesto restent en vert MIDAS ; vérification des calculs par script avant
  mise en page (l. 235-238).
- Écartés : mise en page à deux colonnes avec bloc latéral (v2) et grille à intitulés
  en marge gauche (v4) (l. 239-240).
- **La phrase-titre sous le bandeau n'est plus supprimée** : règle du 15 déc. 2026
  en vigueur (l. 230, 233-234).

---

## 10. Checklist de conformité (avant livraison)

- [ ] A4 portrait, communiqué sur **une seule page** (l. 21-22, 164).
- [ ] Bandeau `#1F2A22` 52 mm + liseré vert 1,2 mm + logo 30 mm à 22 mm/11 mm (l. 74-77).
- [ ] Étiquette verte 8 pt MAJ + titre blanc 36 pt + sous-titre gris 10,5 pt (l. 51-54).
- [ ] Phrase-titre 15 pt gras sous le bandeau, 7 pt d'écart avant l'intro (l. 92-96).
- [ ] Intitulés de section verts 10 pt gras MAJ + filet vert 22 mm × 1,4 pt (l. 101-102).
- [ ] Encadré `#EEF4EE`, barre gauche verte 3 pt, angles droits (l. 108-110).
- [ ] Liens verts `#4F8F53` cliquables, `https://` affiché (l. 126-127).
- [ ] Aucun tiret cadratin, aucun emoji, aucune puce (communiqué), aucun soulignement (l. 26, 133).
- [ ] Espace insécable avant €, heures en `19h45`, dates avec jour en minuscule (l. 129-130).
- [ ] `contact@associationmidas.fr` présent ; mention Dysteel Music absente (l. 149, 153).
- [ ] Nom de fichier `AAAA-MM-JJ_HHhMM_CabaretMIDAS_CommuniquePresse_vN.pdf` (l. 169).

---

## Sources

- **DA officielle (texte)** : `C:\Users\hj\Downloads\2026-12-23_CabaretMIDAS_DA_CommuniquesEtDocuments_v1-2.txt`
  (version 1.2, mise à jour 23 décembre 2026 ; lignes citées : 1-241).
- **PDF de référence structure de base** : `2026-12-08_23h08_CabaretMIDAS_CommuniquePresse_v5.pdf` (DA l. 12).
- **PDF de référence la plus récente (phrase-titre)** : `2026-12-15_04h45_PestoComedyClub_CommuniquePresse_v4.pdf` (DA l. 13).
- **Source LaTeX** : `..._CommuniquePresse_v5_source.txt` (DA l. 14).
- **PDF d'exemple analysé** : `C:\Users\hj\Downloads\2026-12-27_17h47_PestoComedyClub_AttestationDecompte-2027-01-28_v1.pdf`
  (rendu : `C:\Users\hj\AppData\Local\Temp\opencode\da-pdf\..._page_1.png`) —
  analyse de conformité dans le rapport de mission (2027-01-02).
- **Date de la spec** : 2027-01-02.
