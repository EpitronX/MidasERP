# Radar des plateaux — réseau des comedy clubs (MIDAS ERP, v2.45)

Service **gratuit et public**, dédié et séparé de chaque instance MIDAS ERP
(voir la note de conception postée dans le fil de travail). Il centralise
les dates de comedy clubs et plateaux d'Alsace, de Lorraine et alentours,
les montre par zone (liste et carte), prévient avant un conflit et facilite
les micro-tournées, sans ajouter de charge de travail aux clubs.

## Pourquoi une application séparée

Le dépôt `midaserp` (à la racine de ce dépôt) est une application
multi-tenant : chaque client dispose d'un conteneur et d'une base Postgres
qui lui sont propres, sans base partagée entre clients (voir le README
racine, D24/D25). Un réseau qui doit par nature voir les dates de
plusieurs structures différentes ne peut donc pas être un simple ajout de
tables dans une base cliente : `radar/` est une application Next.js
indépendante, avec sa propre base Postgres, aucune donnée financière ni
personnelle de MIDAS n'y est accessible.

**Architecture proposée, en attente de confirmation explicite** (le
responsable du projet a choisi de lire la note de conception en entier
avant de trancher) : voir le message du fil de travail pour le détail.
Cet incrément peut être adapté sans perte si un autre choix est retenu :
rien n'est déployé, le code reste dans une branche.

## État de ce dépôt (incrément A)

Livré et testé :
- Schéma de données (`src/db/schema.ts`) : Structures, Lieux (avec
  latitude/longitude et alias), Résidences, Événements (avec statut,
  places d'humoristes à pourvoir, type de rémunération, niveau
  recherché), Sources d'un événement, Connecteurs, Doublons, Abonnements
  d'alertes, Affiliations (table créée par anticipation de l'incrément
  B), Journal. Identifiants statiques (UUID), retrait logique uniquement
  (`retire`), jamais de suppression physique.
- Déduplication (`src/lib/dedup.ts`, `src/lib/normalisation.ts`) :
  normalisation des noms (accents, ponctuation, mots vides, numéro
  d'édition extrait à part), similarité Jaro-Winkler, distance
  géographique (Haversine), seuils réglables (fusion automatique ≥ 0,85,
  confirmation entre 0,60 et 0,85, distinct en dessous). Deux
  représentations le même soir au même lieu restent distinctes si
  l'heure ou le numéro d'édition diffère clairement.
- Fusion non destructive (`src/lib/fusion.ts`) : priorité des champs
  (saisie humaine > API billetterie > ICS > collecte de pages).
- Alerte "déjà pris" (`src/lib/deja-pris.ts`) : résidences du lieu visé
  et dates d'autres structures à moins de 14 jours dans un rayon
  configurable. Toujours informative, jamais bloquante.
- Connecteur ICS (`src/lib/ics.ts`,
  `src/app/api/connecteurs/ics/route.ts`) : import d'un flux calendrier
  public (déclenché manuellement dans cet incrément, la collecte de nuit
  automatique étant l'incrément D) et génération du flux ICS public
  (`/api/ics`), liste blanche de champs uniquement.
- Géocodage (`src/lib/geocodage.ts`) : Nominatim/OpenStreetMap, gratuit,
  sans clé, mis en cache dans la table Lieux (un lieu n'est géocodé
  qu'une fois).
- Page publique (`/`) : liste des dates à venir et carte Leaflet sur fond
  OpenStreetMap (chargée depuis un CDN, sans dépendance npm), sans
  compte requis.
- "Ajouter une date" (`/evenements/nouveau`) : formulaire court (date,
  heure, titre, structure, lieu, ville, places d'humoristes), pensé pour
  30 secondes, qui affiche l'alerte "déjà pris" après l'envoi, de façon
  courtoise et non bloquante.
- 18 tests unitaires (`npm test`), tous verts, couvrant les scénarios 1
  (résidence existante), 2 (même événement, trois sources, trois
  écritures du nom) et 3 (deux représentations distinctes le même soir)
  de la demande.

Reporté aux incréments suivants, comme prévu dans la méthode de travail :
- Incrément B : comptes (code personnel propre au Radar, jamais le mot
  de passe Google), affiliations, offres "plateau à compléter", "je
  passe dans la région", alertes e-mail (digest Brevo).
- Incrément C : connecteurs HelloAsso, Billetweb, OpenAgenda, JSON-LD,
  paa.ge, page web générique. **Non trouvé dans le dépôt `midaserp`** :
  contrairement à la demande initiale, aucune intégration HelloAsso
  n'existe dans ce dépôt à ce jour ; elle sera vérifiée et construite à
  cet incrément, pas réutilisée.
- Incrément D : tâche de nuit de collecte, seulement après validation
  des règles (autorisation vérifiée par source, robots.txt, fréquence
  faible, citation de la source).

## Limites connues, à corriger si nécessaire

- L'analyseur ICS (`src/lib/ics.ts`) couvre le sous-ensemble courant du
  format (VEVENT, SUMMARY, DTSTART, UID, URL, déplis de lignes), pas les
  récurrences RRULE ni les fuseaux horaires personnalisés.
- Aucune donnée réelle de structure, de lieu ou d'événement n'a été
  utilisée pour les tests : tout est simulé (noms d'exemple comme "Pesto
  Comedy Club", "Cab'Anne", coordonnées approximatives de Strasbourg,
  Nancy et Vandœuvre-lès-Nancy).
- Le lint (`npm run lint`) échoue pour une raison indépendante de ce
  code : conflit de versions ESLint avec le dépôt racine lorsqu'il est
  exécuté depuis cette configuration. Le typage (`tsc --noEmit`) et la
  compilation (`npm run build`) passent sans erreur ; les tests aussi.
  À corriger avant la mise en production (isolement complet des
  dépendances, par exemple un `package-lock.json` propre une fois ce
  dossier extrait en dépôt séparé si ce choix est confirmé).

## Démarrage

```
cd radar
cp .env.example .env   # renseigner DB_PASSWORD
npm install
npm test
docker compose up --build
```
