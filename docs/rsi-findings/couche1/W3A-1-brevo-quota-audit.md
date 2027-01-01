# RSI Couche 1 — W3A-1 — Audit `brevo-quota`

**Date :** 2027-01-01  
**Agent :** B4-RSI-W3A-1 (sous-agent, relance)  
**Périmètre autorisé :** `src/lib/brevo-quota.ts`, `src/lib/brevo-quota.test.ts`  
**Périmètre interdit respecté :** aucun autre fichier modifié.

## Méthode

- Lecture intégrale des deux fichiers.
- Vérification critère par critère (8 critères mission).
- Exécution ciblée : `npm.cmd run test -- src/lib/brevo-quota.test.ts` (Vitest), `npx.cmd eslint src/lib/brevo-quota.ts src/lib/brevo-quota.test.ts`.
- `npx.cmd tsc --noEmit` global : échecs préexistants hors périmètre (`src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts`) ; aucune erreur sur les fichiers ciblés.

## Résultats tests/lint (ciblés)

| Contrôle | Résultat |
|---|---|
| Vitest `brevo-quota.test.ts` | **31/31 PASS** (28 existants + 3 ajouts de durcissement) |
| ESLint ciblé (2 fichiers) | **0 erreur** |
| tsc global | **Échec préexistant hors périmètre** (`monthly-wrapup`), 0 erreur ciblée |

## Checklist critères

1. **Conventions FR, mapping Drizzle, `verifierDroit`/`validerCorps` si routes** — ✅ OK. Code/commentaires en français. Imports Drizzle (`db`, schéma) corrects ; SQL paramétré via `sql` template. Pas de route (lib pure/service), donc `verifierDroit`/`validerCorps` N/A.
2. **`reserverEnvoiBrevo` : transaction atomique, fail-closed (T-032), jointure palier+typeStructure, repli déterministe `association`, verrouillage ligne `FOR UPDATE`** — ✅ OK. `db.transaction(...)` (L166). Fail-closed global : try/catch → `{autorise:false,raison:"erreur"}` (L310-321), `RefusQuota` converti en décision (L317-319), jamais d'exception propagée. Jointure exacte palier+typeStructure (L174-186). Repli déterministe `association` avec `console.warn` (L193-215). Verrouillage `FOR UPDATE` sur compte (L245-249) puis client (L256-260), précédé d'`INSERT ... ON CONFLICT DO NOTHING`.
3. **`evaluerQuota` : fail-closed (plafond null/NaN/≤0 → `non_configure`, compteur illisible → `erreur`), priorité refus client sur refus compte** — ✅ OK. Plafond null/invalide → `non_configure` (L103-108). Compteur invalide → `erreur` (L109-114). Priorité client avant compte (L115-120).
4. **`estClientIdValide` : UUID v4 strict (RFC 4122), fail-closed sur non-string** — ✅ OK. Regex v4 stricte + variante `[89ab]` (L35-36). Garde `typeof !== "string"` → `false` (L52-55). Entrée typée `unknown` (défense en profondeur).
5. **`estPlafondValide` / `estCompteurValide` / `compteurLis` : validation stricte, jamais `null` → `0`** — ✅ OK. Plafond : entier > 0 (L63-65). Compteur : entier >= 0 (L69-71). `compteurLis` : nombre valide ou chaîne numérique entière uniquement, sinon `null` ; `null`/absent jamais converti en `0` (L79-88).
6. **Pas de secret en code, lecture paresseuse env, `BREVO_QUOTA_CLE_INTERNE` central-only** — ✅ OK. Aucun secret, aucun `process.env`, aucune lecture d'env. Commentaire explicite D13/T-032 documente que la clé `BREVO_QUOTA_CLE_INTERNE` (central-only) est vérifiée en amont par la route (L18-26).
7. **Tests existants (24) : `estClientIdValide` (UUID v4, variantes, fail-closed), `evaluerQuota` (plafonds, priorités), `reserverEnvoiBrevo` (validation entrée, jointure, repli association)`** — ✅ OK (couverture présente ; total réel 28 avant ajout, 31 après). Cas couverts : UUID v4 minuscules/majuscules, mauvaise version, mauvaise variante, formats invalides, fail-closed non-string ; evaluerQuota non-configuré, plafond atteint client/compte, autorisé, frontière, priorité client>compte, plafonds non bornés, compteurs illisibles ; reserverEnvoiBrevo validation entrée (pas de requête DB), jointure palier+typeStructure, repli déterministe association+warn, config absente, compte non mutualisé, plafonds invalides, compteur illisible, ligne absente, erreur DB inattendue, conflit UPDATE compte/client.
8. **TypeScript strict + ESLint = 0 sur fichiers ciblés** — ✅ OK (voir tableau).

## Findings

| ID | Sévérité | Fichier | Constat | Action |
|---|---|---|---|---|
| B4-W3A1-F1 | INFO | `brevo-quota.test.ts` | Mission indiquait « 24 tests existants » ; le fichier en contenait 28 (écart texte mission, pas un défaut code). | Aucune correction code. Comptage réel consigné. |
| B4-W3A1-F2 | FAIBLE (durcissement test) | `brevo-quota.test.ts` | Branches fail-closed non exercées explicitement via `reserverEnvoiBrevo` : ligne compteur client absente, refus `evaluerQuota` (client au plafond) sans incrément, compteur string numérique toléré. | **Auto-fix appliqué** : +3 tests ciblés (31/31 PASS). |

Aucun finding architecture / sécurité / logique métier bloquant. Aucun correctif source `brevo-quota.ts` nécessaire.

## Architecture pending

Aucun. Pas d'entrée ajoutée à `docs/rsi-pending-approvals.md`.

## Correctifs auto

- `src/lib/brevo-quota.test.ts` : ajout de 3 tests de durcissement fail-closed (client row absente, refus quota client sans incrément, compteur string numérique). Aucun changement de comportement production.

## Conclusion

**Audit conforme.** `brevo-quota.ts` respecte les critères T-032/D13 demandés (fail-closed, transaction atomique, jointure palier+typeStructure, repli déterministe `association`, `FOR UPDATE`, validation UUID v4 stricte, pas de secret/env). Aucune action architecture requise.
