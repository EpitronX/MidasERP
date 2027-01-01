# W3A-4 — Audit RSI `sav-registre` (relance)

**Périmètre audité (seul autorisé)** :
- `src/lib/sav-registre.ts`
- `src/lib/sav-registre.test.ts`

**Périmètre interdit (non touché)** : autres `src/lib/*`, `drizzle/**`, `next.config.ts`, `package*.json`, fichiers bus, CRAFT-07.

## Résumé exécutif

- **Statut** : ✅ conforme sur le périmètre réel du module SAV, avec 2 correctifs auto appliqués.
- **Tests ciblés** : `npx.cmd vitest run src/lib/sav-registre.test.ts` → **39/39 PASS** (baseline 28, +11 tests de couverture).
- **ESLint ciblé** : `npx.cmd eslint src/lib/sav-registre.ts src/lib/sav-registre.test.ts` → **0 erreur**.
- **TypeScript global** : `npx.cmd tsc --noEmit` → **exit 1** pour erreurs préexistantes hors périmètre (`src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts`, conflit de type discriminé). **Aucune erreur `sav-registre`**.

## Note de cadrage (écart mission / code réel)

Le brief de mission mentionne des critères appartenant au module registre de modules (`listerModulesSouscritsDistant/executerModuleDistant`, `REGISTRE_SECRET`, headers `X-CLIENT-ID`/`X-REGISTRE-SECRET`, `moduleSouscritSchema` strictObject/slug, `corpsExecutionSchema` z.json, `corpsErreurSchema`, raisons `non_configure/url_non_https/erreur_inconnue/registre_injoignable`, `raisonPropageable` vs `Object.prototype`). Ces éléments **ne correspondent pas** à `sav-registre.ts`.

Le module audité est le proxy SAV conteneur→registre (tickets/quota/messages), dont le contrat réel (confirmé par `src/app/api/sav/*` et `src/lib/cle-interne.ts`) est :
- auth S2S par clé interne `SAV_S2S_CLE_INTERNE` ;
- header `x-cle-interne` ;
- repli D13 non bloquant (`undefined` / résultat discriminé `indisponible|introuvable|trouve`).

Aucun alignement forcé vers le contrat "modules" n'a été effectué (cela aurait été une régression fonctionnelle/sécurité).

## Audit par critère

| # | Critère | Constat | Statut |
|---|---|---|---|
| 1 | Conventions FR, mapping Drizzle | Noms/commentaires FR, types TS explicites (`Ticket`, `MessageTicket`, `QuotaSav`, `ResultatLectureTicket`). Pas de mapping Drizzle dans ce module (client HTTP registre uniquement). | ✅ |
| 2 | Proxy registre `REGISTRE_URL` + `CLIENT_ID` + secret (https obligatoire) | `configuration()` exige `REGISTRE_URL` + `CLIENT_ID`; `normaliserUrlRegistre()` refuse tout non-`https://` (D13, pas d'appel réseau). Secret réel SAV = `SAV_S2S_CLE_INTERNE` (pas `REGISTRE_SECRET`), conforme au contrat serveur SAV. | ✅ |
| 3 | Repli non bloquant D13 | Toutes les fonctions capturent erreurs réseau/timeout/JSON invalide/schéma invalide/réponse non-OK et replient sans exception. `consulterMonTicket` discrimine `indisponible` vs `introuvable` (404/403 masqué). | ✅ |
| 4 | Validation zod stricte | Schémas zod pour toutes les réponses (`ticketSchema`, `messageTicketSchema`, `quotaSavSchema`, `ticketAvecMessagesSchema`, `ticketCreeSchema`, `listeTicketsSchema`) + `safeParse` systématique. Réponses invalides => repli fail-open. *Choix délibéré* : `z.object` (tolérant aux champs additionnels) plutôt que `strictObject` pour éviter qu'un ajout de champ côté registre ne casse les conteneurs clients (compatibilité ascendante D13). | ✅ (délibéré) |
| 4b | Timeout 5s / headers / body | `AbortSignal.timeout(5000)` sur `appelRegistre` et `consulterMonTicket`. Header `x-cle-interne` injecté quand clé présente. POST envoie `Content-Type: application/json` + body `{ clientId, ...donnees }`. IDs encodés via `encodeURIComponent`. | ✅ |
| 5 | Fail-open | Aucun throw propagé ; `try/catch` global sur fetch+json+parse. Aucune raison interne propagée (API retourne `undefined` / discriminant fermé). | ✅ |
| 6 | Couverture tests | Baseline 28 tests. Ajout de 11 tests : erreur réseau `consulterMonTicket`, config absente (quota/consulter/créer/envoyer), clé interne vide/blanche ignorée, JSON invalide sur POST créer/envoyer, assertion signal `AbortSignal` + headers sur consulter, valeurs de retour succès créer/envoyer, Content-Type+x-cle-interne sur POST. | ✅ renforcé |
| 7 | TypeScript strict + ESLint = 0 | ESLint cible = 0. TSC global sans erreur sur les fichiers audités (erreurs préexistantes hors périmètre). | ✅ |

## Correctifs auto appliqués

1. **`src/lib/sav-registre.ts` — normalisation clé interne vide/blanche** : `SAV_S2S_CLE_INTERNE` est désormais `trim()` puis ignorée si vide (`undefined`). Évite d'envoyer un header `x-cle-interne` vide/espaces (bruit réseau ; le serveur le refuserait de toute façon).
2. **`src/lib/sav-registre.ts` — suppression double construction des headers POST** : `creerMonTicket`/`envoyerMonMessage` passent désormais `headers: { "Content-Type": "application/json" }`; `appelRegistre` reste l'unique point d'injection de `x-cle-interne` (comportement identique, code plus clair, moins de risque de divergence).
3. **`src/lib/sav-registre.test.ts` — couverture renforcée** (+11 tests) sur les cas D13/fail-open/config absente/signal/retours succès.

## Architecture / points en attente (non modifiés)

- **Aucun point architecture bloquant** identifié dans le périmètre.
- **Observation (hors périmètre, non actionnée)** : le brief mission reçu semble être un template "module-registre" appliqué au SAV ; à clarifier côté coordination pour éviter qu'un futur agent "corrige" le SAV vers `REGISTRE_SECRET`/`X-REGISTRE-SECRET` (régression). Contrat source de vérité : `src/app/api/sav/*` utilise `refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE")`.
- **Observation (délibérée)** : les schémas de réponse restent tolérants (`z.object`) pour la compatibilité ascendante registre→conteneur ; passer en `strictObject` serait une décision d'architecture (risque de fail-open sur ajout de champ serveur).

## Commandes exécutées

```powershell
npx.cmd vitest run src/lib/sav-registre.test.ts   # 39/39 PASS
npx.cmd eslint src/lib/sav-registre.ts src/lib/sav-registre.test.ts  # 0 erreur
npx.cmd tsc --noEmit  # exit 1 global, 0 erreur sur sav-registre (erreurs préexistantes monthly-wrapup)
```

## Fichiers modifiés

- `src/lib/sav-registre.ts` (correctifs mineurs robustesse/clarté)
- `src/lib/sav-registre.test.ts` (couverture +11 tests)
- `W3A-4-sav-registre-audit.md` (ce rapport)
