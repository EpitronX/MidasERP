# Audit de régression — `src/lib/brevo-quota.ts` (SLOT 7/10, Vague 1)

- **Horodatage ISO UTC** : 2026-12-30T20:08:45Z
- **Coordinateur** : COORD2 (`coord-20261230-194902-a7f3`)
- **Statut** : **AUDIT FAIT** — lecture seule, aucune écriture de code, aucun lock, aucun bus (`phase1-coord-log.md`, `phase1-coord-registry.md`, `coord-tasks.md`, `master-directives.md` intacts), aucun commit/push/changement de branche.
- **Branche** : `phase-2-conception-design` (confirmée `git branch --show-current`).
- **Locks** : `docs/lock-t032-brevo-quota.md:7` et `docs/lock-t036-brevo-quota.md:7` confirmés **libérés** → périmètre disponible, audit mené en lecture.

## Périmètre lu

| Fichier                                           | Lignes           | Nature                                                            |
| ------------------------------------------------- | ---------------- | ----------------------------------------------------------------- |
| `src/lib/brevo-quota.ts`                          | 1–163 (intégral) | cible                                                             |
| `src/lib/brevo-quota.test.ts`                     | 1–152 (intégral) | tests                                                             |
| `src/app/api/brevo/reserver-envoi/route.ts`       | 1–165 (intégral) | seul appelant                                                     |
| `src/db/schema.ts`                                | 30–43, 60–145    | `paliers_tarifs`, `comptes_brevo`, `brevo_usage_*`, `abonnements` |
| `drizzle/0003_ajoute_quotas_brevo.sql`            | intégral         | DDL des compteurs                                                 |
| `src/db/seed.ts`                                  | 1–55             | grille paliers + plafonds                                         |
| `src/lib/sav-quota.ts`                            | 1–70             | module frère (convention de jointure)                             |
| `src/app/api/licence/verifier/route.ts`           | 85–134           | convention fail-closed abonnement                                 |
| `src/lib/notification-feedback.ts`                | 1–40             | envoi Brevo sans réservation                                      |
| `src/db/index.ts`                                 | intégral         | proxy Drizzle/postgres.js                                         |
| `node_modules/drizzle-orm/postgres-js/session.js` | 116–128          | preuve transaction connexion unique                               |

---

## Réponses aux 8 points de contrôle

### 1. Secret absent → repli propre ?

**OUI pour la lib** : `brevo-quota.ts` ne lit **aucune** variable d'env (grep `process.env` : 0 occurrence) → impossible qu'un secret manquant y provoque une exception. Replis présents : garde UUID fail-closed sans requête (l.74–76), `non_configure` sur configuration absente (l.102–111), `plafondCompte === null` → refus (l.105), `plafondClient === null` → refus (l.48–50). Conforme à la convention AGENTS.md (jamais d'erreur sur variable optionnelle absente).

**Côté route** (hors lib mais chaîne concernée) : `route.ts:88-97` renvoie 500 JSON contrôlé `{ error: "Configuration serveur incomplète" }` si `BREVO_QUOTA_CLE_INTERNE` absente — pas un throw, fail-closed, message sans nom de variable (fix `d8c2a7b`). Déjà noté P3 ailleurs : **500 vs 503** (helper `cle-interne.ts` utilise 503). Le fail-open restant est `BREVO_QUOTA_SECRET_CLIENT` absente → `verifierSignature` `return true` (`route.ts:57-62`) : **P1 connu B1**, hors périmètre de cette lib (voir §Findings).

### 2. Course condition / atomicité

**ATOMIQUE — confirmé** :

- Tout se passe dans `db.transaction` (l.83) ; Drizzle postgres-js exécute `client.begin(...)` sur **une connexion dédiée** (`node_modules/drizzle-orm/postgres-js/session.js:116-128`) : `tx.select` et `tx.execute` (l.84–159) partagent la même transaction.
- Verrouillage de ligne **`SELECT ... FOR UPDATE`** sur la ligne de compte (l.120–124) **et** la ligne de client (l.131–135) **avant** toute lecture de décision (l.137–146) : aucun TOCTOU, deux réservations concurrentes ne peuvent pas lire le même compteur à 0 et s'incrémenter au-delà du plafond.
- Les `UPDATE ... + 1` (l.152–159) s'exécutent **dans la même transaction, verrous tenus**, seulement si `decision.autorise` (l.148) : pas de fenêtre entre lecture et écriture.
- **Ordre de verrouillage constant** compte → client (l.115–135) pour toutes les exécutions : pas de deadlock interne possible ; les `INSERT ... ON CONFLICT DO NOTHING` (l.115–119, 126–130) gèrent proprement la création concurrente de la ligne du jour (l'index unique attend l'autre transaction, puis DO NOTHING).
- **Aucune contrainte SQL nécessaire** pour l'atomicité : le verrou de ligne suffit. (Voir P3-2 pour un CHECK `nombre_envoye >= 0` de défense en profondeur.)

### 3. Cohérence snake_case / camelCase

**CONFORME** : mappings explicites dans le schéma — `integer("plafond_envois_par_jour")` (`schema.ts:75`), `uuid("compte_brevo_id")` (`:86`), `integer("plafond_envois_email_par_jour")` (`:90`), `brevo_usage_compte.compte_brevo_id`/`jour`/`nombre_envoye` (`:105-109`), `brevo_usage_client.client_id` (`:119-123`). La lib utilise le SQL brut en snake_case (l.116–158) et le select Drizzle en camelCase (l.86–88) : cohérent des deux côtés. INFO : le SQL brut contourne le typage Drizzle (`tx.execute<{ nombre_envoye: number }>` l.120, 131) → mapping manuel via `Number()` (l.139, 143).

### 4. Décrément / annulation (fuite de quota)

**AUCUNE restitution** : grep `src/` sur `restitu|restaurer|annulerEnvoi|brevo_usage.*- 1` → 0 décrément, 0 endpoint d'annulation. Si l'envoi échoue (ou n'est jamais fait) après réservation, les compteurs sont définitivement incrémentés (l.152–159) → **fuite de quota conservatrice** : ne dépasse jamais le plafond (sens sûr), mais gaspille du quota payant/gratuit. Aucun appelant n'existe encore en réel (P1 connu), donc impact aujourd'hui nul → classé **P2 latent**.

### 5. Bornes

- **Négatif** : impossible via la lib (uniquement `+ 1`, l.153/157) ; pas de contrainte CHECK → un décrément futur/manuel pourrait le créer (P3-2). Un compteur négatif ouvrirait du quota (`nombreEnvoye >= plafond` faux) — jamais un blocage.
- **NaN/undefined** : `Number(... ?? 0)` (l.139, 143) protège des chaînes/vides ; colonne `NOT NULL` → NaN pratique impossible. Mais si `NaN` ou `plafond: undefined` survenait : `NaN >= x` = false et `nombreEnvoye >= undefined` = false → **autorise (fail-open)** — le type TS l'interdit aujourd'hui, garde défensive recommandée (P3-3).
- **Palier manquant** : `configuration` undefined → `non_configure` (l.102–111) ✓ ; `compteBrevoId` null (leftJoin) → `non_configure` ✓ ; `plafondClient` null → `non_configure` (l.48–50) ✓.
- **Plafond 0** (seed possible) : `nombreEnvoye >= 0` → refus permanent `raison: "client"` (l.51) — fail-closed, comportement correct mais silencieux.
- **Jour** : `toISOString().slice(0,10)` (l.81) = jour **UTC** (frontière 00:00 UTC, pas locale) → INFO-5.

### 6. Tests `src/lib/brevo-quota.test.ts`

Exécution autorisée : `npx.cmd vitest run src/lib/brevo-quota.test.ts` → **15/15 verts** (2026-12-30T20:04Z, 228 ms, 1 fichier).

- **Couverts** : `estClientIdValide` (UUID v4 casse/version/variante/format, injection SQL, non-string fail-closed, l.15–75) ; garde d'entrée `reserverEnvoiBrevo` sans émettre de requête (l.77–110) ; `evaluerQuota` — 5 branches dont priorité refus client (l.112–152).
- **Manquants** : (a) corps de la transaction — configuration absente → `non_configure`, branche `leftJoin` `plafondCompte: null`, `UPDATE` émis **uniquement** si autorisé, rollback si throw ; (b) bornes — plafond 0/négatif, `NaN`/`undefined` (fail-open P3-3) ; (c) concurrence/atomicité (deux réservations simultanées) ; (d) restitution de quota (inexistante, cf. P2-2). Le test « poursuit vers la base » (l.102–109) ne teste que l'appel de `db.transaction`, pas son contenu (mock `vi.mock("@/db")` l.11).

### 7. Git

- `git log -1 --format="%h %ad %s" -- src/lib/brevo-quota.ts` → **`1b70898 Wed Dec 30 17:10:39 2026 +0100 fix(securite): T-036 clientId UUID v4 fail-closed brevo-quota (P1)`** (précédents : `5c5e90d` 2026-12-30 15:58 « C1-C6 corrections structurelles », `c7888b1` 2026-12-26 « arbitrage du quota Brevo mutualisé »).
- `git status --porcelain -- src/lib/brevo-quota.ts` → **vide (arbre propre)** ; idem `src/lib/brevo-quota.test.ts` → **vide**. Aucune modification non commitée.

### 8. Recommandations de correctif — NON APPLIQUÉES (voir §Findings et §Questions)

---

## Findings

### P1

| #                               | Fichier:ligne                                          | Explication                                                                                                                                                                                                                                                                                                                                                             | Correction recommandée (non appliquée)                                                                                              |
| ------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| P1-1 (reprise connue, hors lib) | `src/lib/notification-feedback.ts:13,66` + grep `src/` | **Mécanisme de quota inopérant** : 0 `fetch` appelant `/api/brevo/reserver-envoi` dans `src/` (seuls `proxy.ts:19` exemption + commentaires `cles-api/route.ts:19`, `sav/tickets/route.ts:49`) et l'envoi feedback Brevo part en direct → compteurs `brevo_usage_*` jamais incrémentés, plafond 300/j jamais arbitré. Déjà tracé **P1-C05** / **rsi1 P1-3** / **do0t**. | Déjà sous GO (arbitrage secret + implémenter l'appelant conteneur + brancher les envois existants). Hors périmètre vague 1.         |
| P1-2 (reprise connue, route)    | `src/app/api/brevo/reserver-envoi/route.ts:57-62`      | **HMAC fail-open permanent** : `BREVO_QUOTA_SECRET_CLIENT` absente de `env.ts`/`.env.example`/compose → `verifierSignature` renvoie toujours `true` → tout détenteur de `x-cle-interne` réserve le quota de n'importe quel `clientId` (vol inter-clients). Déjà tracé **B1** (`coord-audit-brevo-20261230.md:72`), jamais corrigé.                                      | GO atomique déjà demandé : déclarer la variable + secret par client (B4) + émetteur `x-signature-client`. Hors périmètre de la lib. |

_Aucun P1 nouveau dans `brevo-quota.ts` lui-même._

### P2

| #    | Fichier:ligne                                                | Explication                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Correction recommandée (non appliquée)                                                                                                                                                                                                                                                |
| ---- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2-1 | `src/lib/brevo-quota.ts:91-94, 99-100`                       | **Jointure palier non déterministe** : `paliers_tarifs.palier = abonnements.palier` **sans `typeStructure`**, alors que la grille seed a **8 lignes = 4 paliers × 2 structures** (`seed.ts:6-15`) → le join renvoie 2 lignes, `.limit(1)` **sans ORDER BY** → choix arbitraire du `compteBrevoId`/plafonds. Divergence avec la convention du module frère `sav-quota.ts:46-52` qui joint bien `typeStructure`. Impact **nul aujourd'hui** (le seed `:38-45` aligne les valeurs des 2 lignes « essentiel »), mais latent dès qu'un palier divergera par structure. | Jointure identique à `sav-quota` (joindre `clients` et égaler `typeStructure`), ou au minimum `ORDER BY` déterministe + commentaire.                                                                                                                                                  |
| P2-2 | `src/lib/brevo-quota.ts:152-159` (+ 0 décrément dans `src/`) | **Fuite de quota** : la réservation est définitive — si l'envoi Brevo échoue (ou n'a jamais lieu) après `reserverEnvoiBrevo`, les compteurs restent incrémentés pour la journée ; aucun mécanisme de restitution (grep `restitu\|restaurer\|annulerEnvoi` : 0). Sens sûr (ne dépasse jamais le plafond) mais gaspillage.                                                                                                                                                                                                                                          | Option A : endpoint/libération `UPDATE ... nombre_envoye = GREATEST(nombre_envoye - 1, 0)` appelé par l'appelant en cas d'échec d'envoi (dans la même transaction si possible). Option B : conserver le conservatisme et le **documenter** comme choix (README/route). → Question Q2. |

### P3

| #    | Fichier:ligne                                                                     | Explication                                                                                                                                                                                                                                                                                                                                           | Correction recommandée (non appliquée)                                                                                                                      |
| ---- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P3-1 | `src/lib/brevo-quota.ts:90-99` vs `src/app/api/licence/verifier/route.ts:121-134` | **Aucun filtre `statut`/`dateFin` sur `abonnements`** : un abonnement `expire`/`annule` (enum `schema.ts:32-37`) réserve toujours du quota, alors que la licence échoue fermé sur les mêmes données. (Cohérent en revanche avec `sav-quota.ts:53` qui ne filtre pas non plus → convention à trancher.)                                                | Aligner sur la convention retenue (fail-closed `STATUTS_ACTIFS` + `dateFin`, comme `licence/verifier`) ou documenter l'ouverture volontaire. → Question Q3. |
| P3-2 | `drizzle/0003_ajoute_quotas_brevo.sql:5,13` ; `schema.ts:109,123`                 | **Pas de CHECK `nombre_envoye >= 0`** : un décrément futur (P2-2) ou une écriture manuelle peut rendre le compteur négatif → `nombreEnvoye >= plafond` faux → quota ouvert au-delà du plafond (sans dépasser le plafond, mais compteur incohérent).                                                                                                   | Migration **additive** `CHECK (nombre_envoye >= 0)` sur les 2 tables + `$default`/drizzle `.check()` au prochain `db:generate`.                             |
| P3-3 | `src/lib/brevo-quota.ts:48, 51, 54, 139, 143`                                     | **Fail-open latent sur valeur non finie** : `plafond === null` ne capture pas `undefined` (`nombreEnvoye >= undefined` → false → **autorise**) et `Number()` peut propager `NaN` (`NaN >= plafond` → false → **autorise**). Types TS stricts l'interdisent aujourd'hui (colonnes `NOT NULL`, select Drizzle typé) → défense en profondeur uniquement. | `plafond == null` (capture null+undefined) + `Number.isFinite(nomberEnvoye)` / rejet `!Number.isFinite(plafond)` → `non_configure`.                         |
| P3-4 | `src/app/api/brevo/reserver-envoi/route.ts:143`                                   | **Pas de try/catch** autour de `reserverEnvoiBrevo` : une erreur DB (connexion, deadlock rare) propage → 500 **non-JSON** alors que la convention est `{ error: string }` (AGENTS.md).                                                                                                                                                                | `try/catch` → `NextResponse.json({ error: ... }, { status: 503 })` (message générique, sans détail DB).                                                     |
| P3-5 | `src/lib/brevo-quota.ts:81`                                                       | **Jour UTC** : `new Date().toISOString().slice(0,10)` place la frontière de quota à 00:00 UTC ; réservation 23:59 UTC + envoi 00:01 UTC = 2 jours différents (et inversement).                                                                                                                                                                        | Documenter (README/ commentaire) ou choisir une timezone de référence unique ; impact limité (Brevo compte aussi en UTC).                                   |

### INFO

| #      | Fichier:ligne                                                 | Constat                                                                                                                                                                                                                                                                           |
| ------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INFO-1 | `brevo-quota.ts:83-162`                                       | **Atomicité saine** : transaction connexion unique (`postgres-js/session.js:116-128`) + `FOR UPDATE` (l.120-135) + ordre de verrouillage constant compte→client → pas de TOCTOU, pas de deadlock interne, pas de dépassement de plafond possible entre réservations concurrentes. |
| INFO-2 | `brevo-quota.ts:74-79`                                        | Garde UUID v4 stricte fail-closed (T-036) : aucune requête émise pour une entrée invalide, `lowercase()` avant requête, même décision que « pas d'abonnement » (pas d'oracle sur cette voie).                                                                                     |
| INFO-3 | `schema.ts:75,86,90,105-123` + `brevo-quota.ts:86-88,116-158` | Mapping snake_case/camelCase explicite et cohérent entre schéma Drizzle et SQL brut (cf. point 3).                                                                                                                                                                                |
| INFO-4 | `brevo-quota.test.ts` (exécution 2026-12-30T20:04Z)           | **15/15 verts** ; couverture correcte sur la logique pure et la garde d'entrée, **corps de transaction non testé** (voir point 6).                                                                                                                                                |
| INFO-5 | `brevo-quota.ts:81`                                           | Jour UTC + tables par jour : remise à zéro automatique sans purge applicative (croissance ~1 ligne/jour/compte et /client ; purge VACUUM future possible).                                                                                                                        |
| INFO-6 | git                                                           | Dernier commit `1b70898` (T-036, 2026-12-30 17:10 +0100) ; arbre propre sur les 2 fichiers ; locks t032/t036 libérés.                                                                                                                                                             |
| INFO-7 | `route.ts:88-97`                                              | Secret absent → 500 JSON contrôlé sans nom de variable (fail-closed, conforme « jamais d'exception sur variable optionnelle ») ; 500→503 déjà proposé ailleurs (P3 connu, hors périmètre).                                                                                        |

---

## Questions pour COORD1

- **Q1 (P2-1)** : Faut-il aligner la jointure palier de `brevo-quota.ts` sur `sav-quota.ts` (joindre `clients` + `typeStructure`) pour supprimer le choix non déterministe des 2 lignes `paliers_tarifs`, ou considère-t-on que les plafonds seront toujours identiques par structure (et donc trancher « non concerné ») ?
- **Q2 (P2-2)** : Quelle politique de restitution de quota après échec d'envoi — (A) endpoint de libération (décrément `GREATEST(-1, 0)`) à implémenter avec l'appelant conteneur, ou (B) conserver « la réservation est définitive » et le documenter explicitement comme choix conservatoire ?
- **Q3 (P3-1)** : Convention abonnement pour le quota : fail-closed sur `statut` expiré/annulé + `dateFin` (comme `licence/verifier`) ou ouverture comme `sav-quota` ?
- **Q4** : Confirmer que les P1 connus repris ici (**B1** fail-open `BREVO_QUOTA_SECRET_CLIENT`, **P1-C05** quota inopérant 0 appelant) restent hors périmètre de la vague 1 (déjà sous GO) — aucune action de ce slot.
- **Q5 (P3-4)** : Le `try/catch` JSON de `reserver-envoi/route.ts:143` (convention `{ error }`) entre-t-il dans le périmètre d'une tâche ultérieure, ou reste-t-il en liste d'attente ?

---

**Statut : AUDIT FAIT** — 2 P1 repris (connus, hors périmètre lib) · 2 P2 · 5 P3 · 7 INFO · 0 modification de fichier hors présent rapport `docs/coord-a7f3-slot7-audit-brevo-quota.md`.
