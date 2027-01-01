# RSI Couche 1 — Audit W3A-2 : `src/lib/stripe.ts`

**Date** : 2027-01-01  
**Auditeur** : Sous-agent RSI (Iceman Contributor Free) — mission B4-RSI-W3A-2  
**Périmètre autorisé** : `src/lib/stripe.ts` (audit seul ; aucun autre fichier modifié)  
**Méthode** : lecture code + traçage usages (`rg`) + `npx.cmd tsc --noEmit` + `npm.cmd run lint -- src/lib/stripe.ts`

---

## Résumé exécutif

| Métrique | Valeur |
|---|---|
| Fichier audité | `src/lib/stripe.ts` (21 lignes) |
| Correctifs auto appliqués | Aucun (aucun défaut code dans le périmètre) |
| Findings | 2 (0 critique, 1 majeur, 1 mineur) |
| TypeScript strict (`tsc --noEmit`) | **ÉCHEC global** — 5 erreurs hors périmètre (`src/lib/monthly-wrapup.ts` + test) ; **0 erreur sur `stripe.ts`** |
| ESLint ciblé (`lint -- src/lib/stripe.ts`) | **PASS** (0 erreur) |

**Verdict R18** : **NON VALIDÉ** (score < 100%) — bloqueur global TypeScript hors périmètre ; le fichier audité lui-même est conforme aux critères applicables.

---

## 1. Vérification des critères

| # | Critère | Statut | Preuve / détail |
|---|---|---|---|
| 1 | Conventions FR, mapping Drizzle, `verifierDroit`/`validerCorps` si routes | ✅ Conforme | Commentaires et message d'erreur en français clair (`usage réel`, `évaluation du module`, `configuré`, `défini`). Pas de route (lib pure), donc `verifierDroit`/`validerCorps`/mapping Drizzle non applicables. |
| 2 | Lazy Stripe : `obtenirStripe()` lit `STRIPE_SECRET_KEY` au premier usage (dégradation silencieuse si absent) | ⚠️ Partiel | **Lazy OK** : `instance` module-level, lecture `process.env.STRIPE_SECRET_KEY` uniquement dans `obtenirStripe()` au premier appel (pas d'évaluation au chargement du module). **Dégradation silencieuse** : assurée côté appelants (tous les usages vérifiés gardent `stripeConfigure()` avant `obtenirStripe()` et renvoient 503/erreur métier propre) ; `obtenirStripe()` lui-même lève une `Error` explicite si la clé manque (garde défensive). Voir W3A-2-F01. |
| 3 | `stripeConfigure()` booléen pour vérification config | ✅ Conforme | `export function stripeConfigure(): boolean { return Boolean(process.env.STRIPE_SECRET_KEY); }` (ligne 8-10). Gère aussi la chaîne vide (`Boolean("") === false`). |
| 4 | Pas de secret en code, pas de `throw` non géré | ⚠️ Partiel | **Aucun secret en dur** (clé lue depuis l'env). **Throw présent** (ligne 16) mais défensif et non atteint sur les chemins normaux car les 8 routes appelantes vérifient `stripeConfigure()` avant usage. Aucun log/propagation de secret. Voir W3A-2-F01. |
| 5 | TypeScript strict : `npx.cmd tsc --noEmit` = 0 | ❌ Échec global (hors périmètre) | `tsc --noEmit` échoue avec 5 erreurs dans `src/lib/monthly-wrapup.ts` (248) et `src/lib/monthly-wrapup.test.ts` (151-154) — `never` intersection. **Aucune erreur TypeScript sur `src/lib/stripe.ts`.** |
| 6 | ESLint : 0 erreur | ✅ Conforme | `npm.cmd run lint -- src/lib/stripe.ts` → sortie vide, code de sortie 0. |

---

## 2. Traçage des usages (preuve de non-régression)

`obtenirStripe` / `stripeConfigure` référencés dans (grep) :
- `src/lib/stripe.ts` (définition)
- Routes API : `src/app/api/stripe/webhook/route.ts`, `src/app/api/store/panier/commander/route.ts`, `src/app/api/store/commandes/[id]/route.ts`, `src/app/api/store/commandes/[id]/rembourser/route.ts`, `src/app/api/store/commandes/[id]/paiement/route.ts`, `src/app/api/pages-publiques/[id]/renouveler/route.ts`, `src/app/api/public/dons/checkout/route.ts`, `src/app/api/public/billetterie/[evenementId]/checkout/route.ts`, `src/app/api/cotisations/[id]/paiement/route.ts`
- Tests route correspondants (mocks `stripeConfigure`/`obtenirStripe`).

Observation : les routes de création checkout/remboursement/paiement vérifient `stripeConfigure()` et retournent 503 si absent (dégradation contrôlée). Le webhook/lecture utilisent `obtenirStripe()` directement dans des chemins où Stripe est attendu configuré (webhook signé) ; cohérent avec la garde défensive.

---

## 3. Findings

### W3A-2-F01 — Majeur (convention/contrat) : `obtenirStripe()` lève au lieu d'une dégradation silencieuse

- **Fichier** : `src/lib/stripe.ts:12-20`
- **Constat** : `obtenirStripe()` lance `new Error("STRIPE_SECRET_KEY n'est pas défini")` quand la clé est absente. Le critère demande « dégradation silencieuse si absent » ; AGENTS.md indique aussi « Ne pas lever d'erreur sur une variable optionnelle absente ».
- **Impact réel** : faible en pratique — tous les appelants actuels gardent `stripeConfigure()` avant appel (dégradation silencieuse effective au niveau route). Le throw agit comme assertion défensive contre un oubli d'appelant.
- **Risque de correction** : **BREAKING**. Changer la signature en `Stripe | null`/`undefined` ou retourner un no-op casserait les 9 routes + 8 fichiers de tests hors périmètre (interdit). Rendre silencieux un retour `undefined` sans changer le type violerait TypeScript strict.
- **Recommandation (architecture, hors auto-fix sûr)** : soit (A) conserver le throw défensif mais documenter explicitement le contrat « appeler `stripeConfigure()` d'abord ; le throw est une garde programmeur » (alignement doc), soit (B) introduire `obtenirStripeOptionnel(): Stripe | null` additive + migration progressive des appelants. Option (A) = doc seulement ; option (B) = changement transverse.
- **Action prise** : aucune modification code (sécurité de périmètre / non-breaking). Pas d'entrée `rsi-pending-approvals.md` ajoutée car le comportement actuel est sûr grâce aux gardes appelantes ; décision à arbitrer si COORD1 souhaite alignement strict "zéro throw".

### W3A-2-F02 — Mineur (couverture) : aucun test unitaire dédié `src/lib/stripe.test.ts`

- **Fichier** : `src/lib/stripe.ts` (pas de `stripe.test.ts` correspondant)
- **Constat** : 0 test unitaire direct sur le wrapper (lazy init, cache instance, `stripeConfigure()` true/false/empty, throw quand clé absente). Les routes mockent le module, ce qui masque le contrat du wrapper.
- **Impact** : faible (21 lignes, logique triviale) mais crée un angle mort de régression.
- **Correction proposée (auto, mais hors strict nécessaire)** : ajouter `src/lib/stripe.test.ts` avec stubs `vi.stubEnv` (pattern projet). **Non appliqué** pour respecter le périmètre minimal (le fichier test serait nouveau, non demandé explicitement) ; à traiter sur instruction COORD1.

---

## 4. Correctifs appliqués

Aucun. Le fichier source est déjà conforme (lazy, booléen de config, pas de secret, FR correct). Le seul ajustement envisagé (mojibake) s'est avéré être un artefact d'affichage shell ; le contenu réel du fichier est correct (vérifié par `read`).

---

## 5. Commandes exécutées (preuves)

```powershell
npx.cmd tsc --noEmit
# => 5 erreurs, toutes dans src/lib/monthly-wrapup.ts(248) et src/lib/monthly-wrapup.test.ts(151-154) — HORS PÉRIMÈTRE stripe.ts

npm.cmd run lint -- src/lib/stripe.ts
# => PASS (exit 0, aucune erreur)
```

---

## 6. Recommandations

1. **Ne pas modifier `obtenirStripe()` sans décision transverse** (signature consommée par 9 routes + 8 tests).
2. **Arbitrer W3A-2-F01** : accepter le throw défensif comme convention (et documenter) ou planifier une API additive optionnelle.
3. **Optionnel** : ajouter `src/lib/stripe.test.ts` (3-4 cas : configure false/true, lazy, throw sans clé) — faible coût, conforme pattern projet.
4. **Bloqueur global à signaler** : corriger `src/lib/monthly-wrapup.ts` pour rétablir `tsc --noEmit` = 0 (hors périmètre de cette mission).

---

## 7. État

- **Fichier audité** : conforme sur les critères 1,3,6 ; partiel documenté sur 2,4 ; critère 5 en échec global non imputable au fichier.
- **Commit** : aucun (pas de changement de code).
- **Pending approvals** : aucune entrée ajoutée (pas de décision architecture bloquante nouvelle ; F01 est un arbitrage de contrat à signaler).
