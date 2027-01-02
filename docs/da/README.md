# docs/da — Registre des Directions Artistiques (multi-DA)

Ce dossier centralise les **directions artistiques (DA) officielles** du projet
MidasERP / Association MIDAS sous forme de specs actionnables (jetons CSS, polices,
géométrie, règles de mise en page), prêtes à être consommées par les agents et par
le code (génération de PDF, templates, vitrine…).

Un déploiement / un client / un périmètre peut avoir **sa propre DA** : la structure
ci-dessous est volontairement multi-DA.

## Convention de nommage

```
docs/da/<id>-v<version>.md
```

- `<id>` : identifiant DA en kebab-case, sans suffixe de version
  (ex. `cabaret-midas`, `pesto-comedy-club`, `client-x`).
- `<version>` : numéro de version **de la DA source**, sans points si la source
  l'écrit ainsi (ex. `1-2` pour la v1.2).
- Exemple : `docs/da/cabaret-midas-communiques-v1-2.md`.

Le fichier doit contenir, en tête : identifiant DA, version, périmètre, statut ;
et en fin de fichier une section **« Sources »** (chemin du fichier source, chemin
du PDF de référence le cas échéant, date d'enregistrement).

## Registre des DA

| ID DA | Fichier spec | Périmètre | Version | Statut | Enregistrée le |
|---|---|---|---|---|---|
| `cabaret-midas` | [`cabaret-midas-communiques-v1-2.md`](./cabaret-midas-communiques-v1-2.md) | Communiqués de presse + documents internes/techniques de l'Association MIDAS (A4, vert MIDAS) | 1.2 | ✅ Officielle | 2027-01-02 |

> Pour ajouter une DA : créer la ligne ci-dessus en même temps que la spec
> (registre toujours synchronisé avec les fichiers présents dans `docs/da/`).

## Processus d'ajout d'une nouvelle DA

1. **Placer le fichier source** de la DA (texte officiel fourni par le client /
   l'Association) dans un emplacement pérenne hors `docs/da/`
   (les sources d'origine sont des fichiers de travail ; en pratique on cite leur
   chemin dans la section « Sources » de la spec — ex.
   `C:\Users\hj\Downloads\..._DA_....txt`).
2. **Créer la spec** `docs/da/<id>-v<version>.md` en reprenant fidèlement et
   exhaustivement : couleurs (hex + usage), polices (titres/corps + sources),
   règles de mise en page (en-tête, pied, marges, titres, blocs), traitement du
   logo, règles d'application aux communiqués/documents, + jetons CSS `--da-*`
   prêts à copier + section « Sources ».
   *Modèle : `cabaret-midas-communiques-v1-2.md`.*
3. **Référencer dans le registre** : ajouter la ligne correspondante au tableau
   « Registre des DA » ci-dessus.
4. **Validation COORD1** : la nouvelle DA n'est réputée applicable qu'après
   validation COORD1 (et, pour une DA à impact code, après passe RSI — cf.
   lien bootstraps ci-dessous). Ne jamais modifier `docs/coord-bootstrap.md` ni
   `AGENTS.md` pour référencer une DA sans décision COORD1 explicite.

## Lien attendu avec les bootstraps (à appliquer après passe RSI, décision COORD1)

Deux emplacements de référence doivent pointer vers ce registre **après** une passe
RSI validée par COORD1 — **ne pas les modifier sans cette décision** :

- `docs/coord-bootstrap.md` — section proposée « DA graphiques » (voir ci-dessous) ;
- `AGENTS.md` — rappel court vers `docs/da/README.md`.

Texte prêt à insérer (proposition, non appliqué) :

```markdown
## DA graphiques

- Registre des directions artistiques : `docs/da/README.md` (multi-DA, convention
  `docs/da/<id>-v<version>.md`).
- DA en vigueur — `cabaret-midas` v1.2 (communiqués de presse + documents internes
  Association MIDAS) : `docs/da/cabaret-midas-communiques-v1-2.md`
  (couleurs `--da-*` #4F8F53 / #1F2A22 / #EEF4EE / #5F665F, police Carlito/Calibri,
  A4 bandeau 52 mm, phrase-titre obligatoire).
- Toute génération de document PDF/communiqué suit la DA du registre ; en cas de
  doute, le PDF de référence de la DA fait foi.
```

## Règles

- Une DA ne se modifie pas « à la volée » : toute évolution passe par une nouvelle
  version `<id>-v<nouvelle-version>.md` (les specs sont des documents datés, jamais
  réécrits en place) + mise à jour du registre.
- Les specs sont **lecture seule** pour les agents générant des documents : elles
  ne sont pas des directives de code applicatif (ne pas en déduire de règles UI
  sans validation).
- Aucune DA ne doit introduire de filtre `client_id` applicatif (règle projet
  d'isolation par infrastructure, cf. `AGENTS.md`).
