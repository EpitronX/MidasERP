# RSI Couche 1 — Audit W3A-1 : `brevo-quota`

**Date** : 2027-01-01  
**Auditeur** : sous-agent biz-logic (session W3A-1)  
**Périmètre autorisé** : `src/lib/brevo-quota.ts`, `src/lib/brevo-quota.test.ts`  
**Méthode** : lecture fichier-par-fichier, exécution tests ciblés, lint ciblé, vérification tsc ciblée, revue fail-closed/sécurité/conventions.

---

## Résumé exécutif

| Métrique | Valeur |
|---|---|
| Fichiers audités | 2 |
| Tests avant | 17/17 pass (1 fichier) |
| Tests après correctif auto | 28/28 pass (1 fichier) |
| ESLint ciblé | 0 erreur |
| `tsc --noEmit` (ciblé brevo-quota) | 0 erreur |
| `tsc --noEmit` (global) | échec préexistant hors périmètre (`src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts`, CRAFT-07 interdit) |
| Verdict R18 | **NON VALIDÉ** (score < 100% global projet ; périmètre audité conforme après correctif auto) |

---

## Critères vérifiés

| # | Critère | Statut | Détail |
|---|---|---|---|
| 1 | Conventions FR / snake_case SQL ↔ camelCase TS | ✅ | Commentaires FR, noms métier FR (`DecisionQuota`, `autorise`, `raison`, `evaluerQuota`, `reserverEnvoiBrevo`). SQL en snake_case (`brevo_usage_compte`, `nombre_envoye`, `compte_brevo_id`, `client_id`), mapping TS camelCase explicite dans les `select` (`plafondClient`, `compteBrevoId`, `plafondCompte`). |
| 2 | `verifierDroit` en tête de routes API / validation zod `validerCorps` | N/A | Fichiers de lib pure (pas de route API). Aucun handler HTTP exposé ici. |
| 3 | Fail-open/closed documenté : try/catch → décision JSON, jamais `autorise: true` sans quota réservé | ✅ | Entrée invalide refusée sans requête DB. Config absente / `compteBrevoId` absent / plafond null ou non borné → `non_configure`. Compteur illisible/absent → `erreur` (fail-closed T-032). Updates bornés SQL (`nombre_envoye < plafond`) + `RETURNING` ; 0 ligne → `RefusQuota` rollback. `catch` global retourne `{ autorise:false, raison:"erreur" }` sans fuite de détail SQL. Aucun chemin ne retourne `autorise:true` sans les deux UPDATE RETURNING réussis. |
| 4 | Pas de secret en code/log, lecture paresseuse env (`BREVO_QUOTA_CLE_INTERNE` central-only) | ✅ | Aucun `process.env`, aucune lecture de secret. Le commentaire documente explicitement que la lib ne lit pas `BREVO_QUOTA_CLE_INTERNE` (secret central-only géré par la route appelante). `console.warn` ne contient qu'un UUID client (identifiant interne, non secret) en cas de repli déterministe. |
| 5 | Tests couvrent fonctions pures + edge cases (fail-closed T-032, UUID v4 strict, jointure palier+typeStructure, repli déterministe association) | ✅ après correctif | 17 tests initiaux passaient mais couverture insuffisante sur chemins fail-closed de `reserverEnvoiBrevo` et cas limites `evaluerQuota`. Ajout de 11 tests (total 28) couvrant frontière, plafonds/compteurs invalides, config absente, compte non mutualisé, plafond non borné, compteur illisible/absent, erreur DB, UPDATE sans RETURNING (compte/client). |
| 6 | TypeScript strict : `npx.cmd tsc --noEmit` = 0 erreur sur fichiers ciblés | ✅ (ciblé) | `npx.cmd tsc --noEmit` global = exit 1 pour erreurs préexistantes hors périmètre (`monthly-wrapup*`, interdit CRAFT-07). Filtre `Select-String "brevo-quota"` = aucune erreur. |
| 7 | ESLint ciblé = 0 erreur | ✅ | `npm.cmd run lint -- src/lib/brevo-quota.ts src/lib/brevo-quota.test.ts` sans erreur. |

---

## Findings

### Critiques
Aucun.

### Majeurs

| ID | Fichier | Constat | Risque | Correctif auto |
|---|---|---|---|---|
| W3A1-M1 | `src/lib/brevo-quota.test.ts` | Le test « cas ambigu » affirmait vérifier le filtrage `typeStructure` mais ne contrôlait ni l'absence de repli ni le parcours nominal (seulement `autorise === true` avec mock permissif). Faux positif possible en régression. | Régression de la jointure palier+typeStructure non détectée. | ✅ Renforcé : `expect(decision).toEqual({ autorise: true })`, `limit` appelé 1 fois, pas de `console.warn`, 6 appels `execute` (INSERT/SELECT/UPDATE complets). |
| W3A1-M2 | `src/lib/brevo-quota.test.ts` | Couverture fail-closed T-032 incomplète pour `reserverEnvoiBrevo` : pas de test pour config introuvable (exacte+repli), `compteBrevoId` null, plafonds null/NaN/non bornés, compteur illisible, ligne compteur absente, erreur DB inattendue, UPDATE compte/client sans `RETURNING`. | Défaut de non-régression sur garanties « jamais `autorise:true` sans quota réservé ». | ✅ Ajout de 8 tests fail-closed couvrant ces chemins. |

### Mineurs

| ID | Fichier | Constat | Recommandation |
|---|---|---|---|
| W3A1-m1 | (ordre/rapport) | L'ordre mentionnait « 24 tests actuels » ; la base réelle mesurée est 17 tests avant intervention. | Aligner les comptages dans les ordres futurs sur `vitest run` réel. |
| W3A1-m2 | `src/lib/brevo-quota.ts:194-196` | `console.warn` inclut `clientId` (UUID) lors du repli déterministe. | Acceptable (identifiant interne, non secret/PII sensible), conserver sobre. Aucune action. |
| W3A1-m3 | `src/lib/brevo-quota.ts:240-260` | En cas de refus après lecture (quota atteint), la transaction a déjà exécuté les `INSERT ... ON CONFLICT DO NOTHING` (matérialisation d'une ligne compteur à 0). | Effet de bord bénin, sans impact sécurité/quota. Pas de changement (éviter complexité/risque). |
| W3A1-m4 | `src/lib/brevo-quota.test.ts` | Le test de repli ne prouve pas structurellement que le SQL du 2e essai cible `typeStructure='association'` (les objets SQL Drizzle ne sont pas inspectés). | Couverture comportementale suffisante (2e essai + warn + parcours nominal). Pour une preuve structurelle, il faudrait capturer les args SQL tagués (refactor test plus invasif). |

---

## Correctifs auto appliqués

- Catégorie : `script` (tests uniquement, aucun changement de logique production).
- Fichiers modifiés : `src/lib/brevo-quota.test.ts` uniquement.
- Changements :
  - Renforcement de 2 tests existants (jointure exacte / repli déterministe) avec assertions de non-repli, compteur d'appels, absence/présence d'avertissement, nombre d'exécutions SQL.
  - Ajout de 3 tests `evaluerQuota` (frontière juste sous plafond, plafonds invalides T-032, compteurs illisibles T-032).
  - Ajout de 8 tests `reserverEnvoiBrevo` fail-closed T-032 (config absente, compte non mutualisé, plafonds absents/non bornés dont NaN/float, compteur illisible, ligne compteur absente, erreur DB inattendue, UPDATE compte sans RETURNING, UPDATE client sans RETURNING).
- Validation post-correctif :
  - `npm.cmd run test -- src/lib/brevo-quota.test.ts` → **28/28 PASS**
  - `npm.cmd run lint -- src/lib/brevo-quota.ts src/lib/brevo-quota.test.ts` → **0 erreur**
  - `npx.cmd tsc --noEmit` filtré `brevo-quota` → **0 erreur** (échec global préexistant hors périmètre)

---

## Architecture pending

Aucune entrée ajoutée à `docs/rsi-pending-approvals.md`. Aucun finding architecture dans le périmètre audité.

---

## Preuves

- Tests : 28 passed (28), fichier `src/lib/brevo-quota.test.ts`.
- Lint ciblé : propre.
- TSC ciblé : aucune erreur `brevo-quota` (global en échec sur `monthly-wrapup*` hors scope, non modifié).
- Aucun fichier hors périmètre modifié.
