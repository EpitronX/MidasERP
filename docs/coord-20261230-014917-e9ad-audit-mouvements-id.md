# Audit P1 (lecture seule) — `src/app/api/mouvements/[id]/route.ts`

- Coordinateur : `coord-20261230-014917-e9ad`
- Auditeur : `e9ad` (lock personnel : `docs/lock-audit-e9ad-mouvements-id-route.md`)
- Mode : lecture seule — **aucun fichier modifié hors `docs/`**
- Date : 2026-12-30

---

## Périmètre

| Fichier | Rôle |
| --- | --- |
| `src/app/api/mouvements/[id]/route.ts` | **cible** (GET / PATCH / DELETE) |
| `src/app/api/mouvements/route.ts` | contexte (GET liste, POST) |
| `src/lib/validation.ts` | `mouvementSchema`, `champVersion`, `dateSchema`, `validerCorps` |
| `src/lib/autorisation.ts` | `MATRICE` ligne `mouvements`, `verifierDroit` |
| `src/lib/ecriture-auditee.ts` | `modifierAvecAudit`, `reponseConflitVersion`, `supprimerAvecAudit` |
| `src/lib/rls.ts` | RLS applicative (`clauseResponsable`, `accesAutorise`) |
| `src/lib/rbac-middleware.ts` | `PREFIXES_RBAC` |
| `src/db/schema-metier.ts` | table `mouvements` |
| `src/lib/api.ts` | helper `supprimerParId` (référencé par AGENTS.md) |

Écarts de périmètre constatés (sans effet sur l'analyse) :

- La table `mouvements` est déclarée dans **`src/db/schema-metier.ts:272-302`**, pas dans `src/db/schema.ts` (celui-ci porte les tables du registre central). La cible importe bien `@/db/schema-metier` (`route.ts:4`).
- Deux fichiers hors liste ont dû être ouverts pour trancher deux constats : `src/app/mouvements/mouvement-form.tsx` (unique client de la route) et `src/app/mouvements/[id]/page.tsx`. Ils sont cités à titre de **preuve**, pas de cible.

Zones interdites (`src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**`) : **non lues**.

---

## Méthode

1. Lecture intégrale de la cible et des 8 fichiers de contexte.
2. Vérification croisée de chaque exigence AGENTS.md (autorisation, validation zod, `dateSchema`, erreurs JSON `{ error }`, `supprimerParId`, RLS, RBAC, D13, audit).
3. Recherche de preuves négatives : `grep` de `mouvements` dans `src/**/*.test.ts` (0 occurrence), de `TODO|FIXME|XXX|HACK` dans `src` (0 occurrence), des appels `version:` dans les formulaires `src/app/**/*.tsx`.
4. Vérification du comportement réel de zod v4 sur `z.number()` (NaN/±Infinity) dans `node_modules/zod/v4/core/compile.js:845` — littré : « Runtime z.number() rejects NaN and ±Infinity ».
5. Aucun `npm`/`npx`, aucun commit, aucune écriture hors `docs/`.

---

## Constats

### P1

**P1-1 — Le PATCH de la route exige `version` alors que l'unique client ne l'envoie jamais : l'édition d'un mouvement depuis l'UI est systématiquement refusée (400).**

- `src/app/api/mouvements/[id]/route.ts:30`
  > `const validation = validerCorps(mouvementSchema.extend(champVersion), await request.json());`
- `src/lib/validation.ts:15-17`
  > `export const champVersion = { version: z.number().int().nonnegative("Version invalide") };`
  (champ **obligatoire** : ni `.optional()` ni `.nullable()`)
- `src/app/mouvements/mouvement-form.tsx:41-50` (corps du PATCH)
  > `body: JSON.stringify({ date, poste, sens, montant: …, justificatif: …, rapproche, compteNum: …, compteLib: … })`
  → aucun `version`.
- `src/app/mouvements/[id]/page.tsx:29` : `<MouvementForm mouvement={mouvement} />` → la page d'édition est bien atteignable (`/mouvements/[id]`).

Conséquence : `POST /api/mouvements` fonctionne (aucun `champVersion`, `route.ts:21` du fichier liste), mais **toute modification d'un mouvement échoue** avec 400 `{ error }`, et le formulaire affiche le message générique `mouvement-form.tsx:54` « Impossible d'enregistrer le mouvement. » sans cause racine.
Référence du bon comportement : `src/app/contacts/[id]/contact-form.tsx:99`, `src/app/evenements/[id]/evenement-form.tsx:33`, `src/app/artistes/[id]/artiste-form.tsx:25`, `src/app/lieux/[id]/lieu-form.tsx:29` envoient tous `version`. `grep version` dans `src/app/**/*.tsx` ne retourne que ces 4 formulaires.
Écart de contrat : soit la route doit tolérer l'absence de `version`, soit le formulaire doit l'envoyer. À corriger **côté client** pour rester conforme à la convention AGENTS.md (verrouillage optimiste, cf. `ecriture-auditee.ts:59-68`).

### P2

**P2-1 — Le paramètre `id` n'est jamais validé comme uuid : un identifiant malformé produit une erreur Postgres non interceptée → 500 non JSON au lieu de 404/400, sur les trois verbes.**

- `src/app/api/mouvements/[id]/route.ts:14-15` (GET)
  > `const { id } = await params;` … `await db.select().from(mouvements).where(eq(mouvements.id, id)).limit(1);`
- `src/app/api/mouvements/[id]/route.ts:28` puis `:36` (PATCH), `:67-68` (DELETE → `supprimerAvecAudit`, `ecriture-auditee.ts:83` et `:145`).
- `mouvements.id` est un `uuid` (`src/db/schema-metier.ts:273`) : `eq(uuid, "abc")` lève `invalid input syntax for type uuid`, aucune n'y est `try/catch` → réponse 500 générée par Next, **pas au format `{ error: string }`** exigé par AGENTS.md.
- Aucun schéma de paramètre n'existe (`src/lib/validation.ts` ne contient aucun `idSchema`/`uuid` de route) : le défaut est donc systémique, mais il est ici directement observable sur la cible.
Contraste : la validation de corps est irréprochable (`validerCorps`, 400 JSON) alors que l'entrée d'URL, elle, ne l'est pas.

**P2-2 — Le PATCH n'est pas réellement « partiel » : tout champ optionnel absent est écrasé à `null`/`false`, y compris des champs que le formulaire ne porte pas (`pieceDate`, `ecritureLib`, consommés par l'export FEC).**

- `src/app/api/mouvements/[id]/route.ts:41-42`
  > `justificatif: d.justificatif ?? null,` / `rapproche: d.rapproche ?? false,`
- `src/app/api/mouvements/[id]/route.ts:43-44` et `:49-50`
  > `compteNum: d.compteNum ?? null,` … `pieceDate: d.pieceDate ?? null,` / `ecritureLib: d.ecritureLib ?? null,`
- `src/lib/validation.ts:151-163` : ces champs sont `.nullable().optional()` → « absent » et « explicitement null » sont confondus.
- Incohérence **interne au même objet** : `compteTresorerieNum`, `compteTresorerieLib`, `journalCode`, `journalLib` (colonnes `NOT NULL`) sont traités en spread conditionnel et donc **préservés** (`route.ts:45-48`), alors que les colonnes `NULL` sont réinitialisées.
- Impact concret : `src/app/mouvements/mouvement-form.tsx:41-50` n'envoie ni `pieceDate` ni `ecritureLib` ; or ces deux champs alimentent l'export FEC avec repli (`src/lib/export-fec.ts:195-196` : `dateFec(mouvement.pieceDate ?? mouvement.date)`, `mouvement.ecritureLib ?? mouvement.poste`). Une édition (une fois P1-1 corrigé) effacerait donc des valeurs comptables importées.
- Le schéma ne dispose pas de variante `.partial()` type `evenementMajSchema` (`src/lib/validation.ts:44`) ni de distinction « champ absent » vs « champ null ».

### P3

**P3-1 — Aucun test unitaire lié aux mouvements.**

- `grep mouvements src/**/*.test.ts` → **0 correspondance** (ni `src/app/api/mouvements/**/route.test.ts`, ni test de `mouvementSchema`).
- `src/lib/validation.test.ts` ne teste ni `mouvementSchema` ni `dateSchema` (grep `dateSchema|AAAA-MM-JJ|Date invalide` → 0).
- Précedent existant et réutilisable : `src/app/api/questionnaires/[id]/route.test.ts:1-40` (mock `@/db`, mock `verifierDroit`, tests 401/403/404).
- AGENTS.md décrit le pattern attendu (logique pure testée, pas d'intégration DB) — ici, rien n'est couvert.

**P3-2 — `dateSchema` ne valide que le motif, pas la validité calendaire.**

- `src/lib/validation.ts:7-9`
  > `.regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)")`
- Utilisé pour `date` (`validation.ts:147`) et `pieceDate` (`:162`) de `mouvementSchema` → `2026-02-30` ou `2026-13-01` passent la validation (`route.ts:30`) et sont rejetés par Postgres lors de l'écriture (`schema-metier.ts:274,290`), exception non interceptée → **500 non JSON** (cf. P2-1). La saisie UI (`<input type="date">`, `mouvement-form.tsx:71`) l'empêche, l'API non.
- À confirmer par un test : le motif exact du rejet PG dépend du `DateStyle`.

**P3-3 — `montant` sans aucune contrainte de signe, contrairement aux autres schémas financiers.**

- `src/lib/validation.ts:150` > `montant: z.number(),`
- Contraste : `validation.ts:190` (`cotisationSchema` → `.nonnegative("Le montant ne peut pas être négatif")`), `validation.ts:196` (`donSchema` → `.positive(...)`).
- Non bloquant : l'export FEC prend la valeur absolue et ignore le signe (`src/lib/export-fec.ts:111-116`), donc pas de corruption, mais le couple `(montant négatif, sens)` est ambigu à la saisie. `z.number()` refuse bien NaN/±Infinity (zod v4, `node_modules/zod/v4/core/compile.js:845`) : **pas** de risque `Infinity` → `toString()`.

**P3-4 — La réponse 409 de conflit de version peut contenir `actuel: null`.**

- `src/lib/ecriture-auditee.ts:100-105`
  > `return { statut: "conflit", actuel: actuel ?? null };`
- `src/lib/ecriture-auditee.ts:119-128` : `reponseConflitVersion` sérialise tel quel → corps `{ error, actuel: null }` en 409, alors que l'intention affichée est « Rechargez-la avant de réessayer » (`route.ts:56-58`). Cas de course étroit, mais le client n'a alors aucun état à recharger depuis la réponse.

**P3-5 (hors périmètre de la cible, signalé pour information) — Les pages UI `/mouvements` lisent la table sans aucun contrôle de rôle.**

- `src/app/mouvements/page.tsx:9-12` > `await db.select().from(mouvements).orderBy(...)` — aucun `verifierDroit`.
- `src/app/mouvements/[id]/page.tsx:16-20` > idem.
- Seul le proxy exige une session valide (`src/proxy.ts:84-91`) : n'importe quel rôle authentifié (`mc`, `artiste`, `pilotage`, `editeur`) atteint la liste et le détail d'une table financière alors que la `MATRICE` n'accorde à `mc`/`artiste` **aucun** droit sur `mouvements` (`autorisation.ts:59-63`). La route API elle-même est correctement protégée ; c'est le rendu serveur qui ne l'est pas.
- Hors du périmètre déclaré de cet audit : à traiter par un auditeur dédié.

---

## Points conformes

| Exigence | Preuve |
| --- | --- |
| Contrôle d'autorisation GET | `route.ts:11-12` > `verifierDroit(request, "mouvements", "lecture")`, refus retourné tel quel |
| Contrôle d'autorisation PATCH | `route.ts:25-26` > `verifierDroit(request, "mouvements", "ecriture")` |
| Contrôle d'autorisation DELETE | délégué à `supprimerParId` → `src/lib/api.ts:23-24` > `verifierDroit(request, droitTable, "suppression")` (helper documenté AGENTS.md) |
| Convention `verifierDroit(request, "<table>", …)` | conforme pour GET/PATCH ; DELETE conforme en substance via le helper (aucune vérification de rôle ad hoc n'est codée en dur, conforme à l'esprit de la MATRICE deny-by-default) |
| Ligne `mouvements` présente dans la MATRICE | `autorisation.ts:59-63` → `administrateur` : lecture+écriture+suppression, `gestionnaire` : lecture+écriture, `pilotage` : lecture. Rôle `editeur` absent → deny-by-default (`estAutorise`, `autorisation.ts:277-279`) |
| Validation du corps PATCH | `route.ts:30-33` > `validerCorps(mouvementSchema.extend(champVersion), …)` → 400 `{ error }` (`validation.ts:695-707`, messages zod rejoints, aucune fuite d'intégration) |
| Dates `AAAA-MM-JJ` | `validation.ts:7-9` `dateSchema`, appliqué à `date` (`:147`) et `pieceDate` (`:162`) — voir P3-2 pour la validité calendaire |
| Erreurs JSON `{ error }` | 401 `Non authentifié` (`autorisation.ts:294`), 403 `Non autorisé` (`:298`), 400 validation (`route.ts:32`), 404 `Introuvable` (`route.ts:18,54` et `api.ts:30`), 409 FK (`api.ts:32-36`), 409 version (`ecriture-auditee.ts:122-125`) |
| 404 si ligne absente | GET `route.ts:17-19` ; PATCH via `resultat.statut === "introuvable"` `route.ts:53-55` ; DELETE via `supprimerAvecAudit` `ecriture-auditee.ts:85,147` |
| 409 sur conflit FK en suppression | `supprimerParId` → `ecriture-auditee.ts:151-155` (`estViolationContrainteFk`) → `api.ts:31-37` 409, jamais un 500 |
| Verrouillage optimiste | `champVersion` (`validation.ts:15-17`) + `modifierAvecAudit` (`ecriture-auditee.ts:87-89, 91-98`) : `version` conditionne l'`UPDATE`, incrémente à `+1` |
| Audit transactionnel | `ecriture-auditee.ts:107-113` (modification) et `:158-163` (suppression), dans la même transaction ; `src/lib/audit.ts:38-48` journalise acteur, rôle, chemin, IP |
| Injection / champs non whitelistés | `mouvementSchema` est un `z.object` → zod v4 **strip** les clés inconnues (`validation.ts:146-164`) ; le payload d'écriture est reconstruit champ par champ (`route.ts:36-51`) : `id`, `version`, `devise`, `tauxChangeId`, `tauxApplique`, `origineImportId` (`schema-metier.ts:273,296-301`) ne sont **pas** modifiables via cette route |
| `undefined` vs null | explicite et cohérent : `?? null` pour les colonnes nullables, spread conditionnel pour les colonnes `NOT NULL` (`route.ts:41-48`) — voir P2-2 sur le choix sémantique |
| Fuite d'informations / logging sensible | aucun `console.*` dans la cible ; 409 renvoie la ligne courante (`route.ts:57`) mais au périmètre exact d'un utilisateur déjà autorisé en `lecture` sur `mouvements` → aucune extension de périmètre ; messages zod sans valeur d'entrée |
| RLS | `mouvements` **ne porte pas** de `responsableId` (`schema-metier.ts:272-302`) → `conditionAcces` non pertinente, volontairement non passé (`route.ts:36-51`, signature `ecriture-auditee.ts:77`) ; cohérent avec `rls.ts:12-13` (« chaque table concernée porte une colonne responsableId ») et avec la liste `src/app/api/mouvements/route.ts:13` qui ne filtre pas non plus. Aucune omission d'appel `clauseResponsable` |
| RBAC redondant | `src/lib/rbac-middleware.ts:35` > `{ prefix: "/api/mouvements", table: "mouvements" }` ; `droitPourMethode` mappe GET→lecture, PATCH→ecriture, DELETE→suppression (`:77-90`) ; branché dans `src/proxy.ts:96-99` (double indépendante du contrôle de route, cf. commentaire `rbac-middleware.ts:4-8`) |
| D13 / dégradation registre | la cible n'importe **aucune** librairie registre (imports : `db`, `schema-metier`, `api`, `autorisation`, `ecriture-auditee`, `validation`) → aucun appel réseau, rien à faire dégrader proprement. Conforme |
| Secrets | aucun secret lu ni journalisé dans la cible |
| TODO / FIXME / dette | `grep TODO|FIXME|XXX|HACK src` → **0 correspondance** ; aucun commentaire TODO dans la cible |
| Style / conventions générales | code et commentaires en français, `params` en `Promise` (style Next 16), chemins `src/app/api/<table>/[id]/route.ts`, pas d'export de config inutile |

---

## Recommandations

1. **P1-1 (à faire en premier)** — ajouter `version: mouvement.version` dans le corps de `mouvement-form.tsx` (référence : `contacts/[id]/contact-form.tsx:99`). Vérifier ensuite, sur les autres formulaires financiers (`paiement-form`, `echeance-form`, `cotisation-form`, `adherent-form`, `budget-form`, `echange-form`, `financement-form`, `materiel-form`, `billet-form`), s'ils envoient `version` : le grep indique qu'aucun ne le fait alors que leurs routes utilisent `champVersion` → **vérification hors périmètre à lancer séparément**.
2. **P2-2** — décider la sémantique du PATCH : soit passer `mouvementSchema` en variante partielle dédiée (comme `evenementMajSchema`, `validation.ts:44`) qui n'écrase que les champs **présents** dans le corps, soit garantir que tout client envoie l'objet complet. Dans les deux cas, aligner le traitement des colonnes nullables et des colonnes `NOT NULL` au sein du même payload.
3. **P2-1** — ajouter un schéma de paramètre (uuid) et renvoyer 404 `{ error }` avant toute requête DB, sur GET, PATCH et DELETE. C'est le même pattern que la validation de corps, déjà en place.
4. **P3-2** — renforcer `dateSchema` (validation calendrier réelle) plutôt que de dupliquer un regex par route : AGENTS.md indique explicitement « un seul motif ».
5. **P3-1** — créer `src/app/api/mouvements/[id]/route.test.ts` sur le modèle de `questionnaires/[id]/route.test.ts` : 401 sans session, 403 rôle insuffisant (`mc`, `pilotage` en PATCH/DELETE), 404 id absent, 400 corps invalide, 409 version. C'est aussi le filet qui aurait détecté P1-1.
6. **P3-3 / P3-4** — trancher une contrainte de signe sur `montant` (cohérence avec `cotisationSchema`) ; propager un état ou un message explicite quand `actuel` est nul en 409.
7. **P3-5** — transmettre à l'auditeur des pages UI : `/mouvements` et `/mouvements/[id]` sans `verifierDroit`.

---

## Non couvert

- **Écriture/lecture de données** : aucun appel réseau, aucune requête exécutée, aucun test lancé (`npm`/`npx` interdits) — les constats P1/P2 reposent sur la lecture statique et sur des faits vérifiables dans le code.
- **Comportement réel de Postgres** sur une date calendaire invalide (P3-2) : non exécuté, à confirmer par un test.
- **Les autres formulaires/écrans** que `mouvement-form.tsx` (P1-1, point 1 des recommandations) : hors périmètre.
- **Les pages UI `/mouvements`** (P3-5) : signalées, non auditées en profondeur.
- **Zones interdites** : `src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**` — non lues.
- **`src/db/schema.ts`** : la table `mouvements` n'y est pas (voir Périmètre) ; les tables du registre central n'ont pas été analysées.
- **Performance / indexation** de la table `mouvements`, couverture FEC (`src/lib/export-fec.ts`), cron, migrations : hors périmètre.
- **Lint / typecheck / build / tests** : non exécutés (interdiction `npm`/`npx`).
