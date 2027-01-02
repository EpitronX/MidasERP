# W3D-2 — Audit RSI `sav-registre` (vague W3D, agent 2/8)

**Périmètre audité (seul autorisé)** :
- `src/lib/sav-registre.ts`
- `src/lib/sav-registre.test.ts`

**Périmètre interdit (non touché)** : autres `src/lib/*`, `drizzle/**`, `next.config.ts`, `package*.json`, fichiers bus, CRAFT-07.

## Résumé exécutif

- **Statut** : ✅ conforme sur le périmètre réel du module SAV (proxy tickets/quota/messages conteneur→registre). Aucun correctif source nécessaire ; couverture de tests renforcée.
- **Tests ciblés** : `npx.cmd vitest run src/lib/sav-registre.test.ts` → **43/43 PASS** (baseline 39 après W3A-4, +4 tests wrapper `obtenirMonTicket`).
- **ESLint ciblé** : `npx.cmd eslint src/lib/sav-registre.ts src/lib/sav-registre.test.ts` → **0 erreur**.
- **TypeScript global** : `npx.cmd tsc --noEmit` → **exit 1** pour erreurs préexistantes hors périmètre (`src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts`, conflit de type discriminé). **Aucune erreur `sav-registre`**.

## Note de cadrage (écart mission / code réel)

Le brief de mission liste des critères appartenant au module registre de **modules** (marketplace/exécution) : `listerModulesSouscritsDistant/executerModuleDistant`, `REGISTRE_SECRET`, headers `X-CLIENT-ID`/`X-REGISTRE-SECRET`, `moduleSouscritSchema` (strictObject, slug regex), `corpsExecutionSchema` (z.json()), `corpsErreurSchema` (error string 1-1000), body `{clientId, fonctionExportee, entree}`, raisons `non_configure/url_non_https/erreur_inconnue/registre_injoignable`, `raisonPropageable` vs `Object.prototype`. Ces éléments **ne correspondent pas** à `sav-registre.ts`.

Le module audité est le proxy SAV conteneur→registre (tickets support), contrat réel confirmé par `src/app/api/sav/*` + `src/lib/cle-interne.ts` :
- auth S2S par clé interne `SAV_S2S_CLE_INTERNE` (env) ;
- en-tête `x-cle-interne` ;
- repli D13 non bloquant (`undefined` ou discriminant fermé `indisponible | introuvable | trouve`).

Aucun alignement forcé vers le contrat « modules » n'a été effectué (régression fonctionnelle/sécurité). Référence antérieure : `W3A-4-sav-registre-audit.md` (même constat).

## Audit par critère (réels + applicables)

| # | Critère mission | Constat sur `sav-registre` | Statut |
|---|---|---|---|
| 1 | Conventions FR, mapping Drizzle | Noms/commentaires FR, types TS explicites (`Ticket`, `MessageTicket`, `QuotaSav`, `ResultatLectureTicket`). Aucun mapping Drizzle (client HTTP registre uniquement) — N/A propre. | ✅ |
| 2 | Proxy registre `REGISTRE_URL` + `CLIENT_ID` + `REGISTRE_SECRET` (https obligatoire) | `configuration()` exige `REGISTRE_URL` + `CLIENT_ID` ; `normaliserUrlRegistre()` refuse tout non-`https://` (repli D13, aucun appel réseau). Secret réel = `SAV_S2S_CLE_INTERNE` (trim + ignoré si vide/blanc), transmis en `x-cle-interne`. `REGISTRE_SECRET`/`X-REGISTRE-SECRET` n'appartiennent pas au contrat SAV. | ✅ (contrat SAV) |
| 3 | Repli non bloquant D13 (`listerModulesSouscritsDistant/executerModuleDistant`) | Fonctions réelles : `listerMesTickets`, `obtenirMonTicket`, `consulterMonTicket`, `obtenirMonQuotaSav`, `creerMonTicket`, `envoyerMonMessage`. Toutes replient sans exception : config absente / URL non https / réseau / timeout / JSON invalide / schéma invalide / statut HTTP non-OK → `undefined` (ou `indisponible`). Pas de raisons string propagées (surface plus sûre que le modèle « raisonPropageable »). | ✅ |
| 4 | Validation zod stricte (moduleSouscritSchema strictObject slug regex, corpsExecutionSchema z.json(), corpsErreurSchema error 1-1000) | Non applicable au domaine tickets. Schémas réels stricts en forme/typage : `ticketSchema`, `messageTicketSchema` (`auteur` enum fermé `client|editeur`), `quotaSavSchema`, `ticketAvecMessagesSchema`, `ticketCreeSchema`, `listeTicketsSchema` ; `safeParse` systématique. Choix délibéré : `z.object` (tolérant champs additionnels) plutôt que `strictObject` pour compatibilité ascendante registre→conteneur (D13) — éviter un fail-open de masse sur ajout de champ serveur. | ✅ (délibéré) |
| 4b | `executerModuleDistant` : headers `X-CLIENT-ID`, `X-REGISTRE-SECRET`, timeout 5s, body JSON `{clientId, fonctionExportee, entree}` | Non applicable (pas d'exécution de module). Équivalent réel vérifié : header `x-cle-interne` injecté quand clé présente (`construireEntetes`) ; `AbortSignal.timeout(5000)` sur `appelRegistre` et `consulterMonTicket` ; POST JSON avec `Content-Type: application/json` + body `{ clientId, ...donnees }` ; IDs encodés `encodeURIComponent`. | ✅ (équivalent SAV) |
| 5 | Fail-open : jamais d'exception propagée, raisons filtrées (`raisonPropageable` vs `Object.prototype`) | Aucun throw propagé (`try/catch` global fetch+json+parse). Aucune raison interne exposée au caller (API = `undefined` / discriminant fermé) → pas de surface de confusion prototype. Plus restrictif que le filtre `raisonPropageable`. | ✅ |
| 6 | Couverture tests (repli, validation, timeout, erreurs) | 43 tests couvrent : injection `x-cle-interne` (5 endpoints), config absente (REGISTRE_URL/CLIENT_ID/clé vide-blanche), URL non https (liste + consulter), 401/404/403/500, erreur réseau, JSON invalide / exception JSON, normalisation slash final, body/headers POST, encodage ID, timeout+headers (liste/consulter), retours succès, wrapper `obtenirMonTicket` (succès/404/erreur/config absente). | ✅ |
| 7 | TypeScript strict + ESLint = 0 | ESLint cible = 0. TSC global sans erreur sur les fichiers audités (échecs préexistants monthly-wrapup hors périmètre). | ✅ |

## Correctifs auto appliqués

1. **`src/lib/sav-registre.test.ts` — couverture wrapper `obtenirMonTicket`** (+4 tests) : succès, 404→`undefined`, erreur réseau→`undefined`, config absente sans appel réseau. Le wrapper était exporté mais non testé directement.

*Aucun correctif source dans `src/lib/sav-registre.ts`* : le code est déjà conforme (correctifs W3A-4 présents : trim clé vide/blanche, point unique d'injection header).

## Architecture / pending (non modifié)

- **Aucun point architecture bloquant** dans le périmètre.
- **Observation (coordination, hors périmètre)** : le template de mission W3D-2 est le même template « modules registre » déjà signalé en W3A-4 ; risque futur de régression si un agent aligne mécaniquement le SAV sur `REGISTRE_SECRET`/`X-CLIENT-ID`/`X-REGISTRE-SECRET`. Contrat source de vérité : `src/app/api/sav/*` (`refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE")`, header `x-cle-interne`).
- **Observation (délibérée, non actionnée)** : schémas de réponse en `z.object` (tolérant) pour compatibilité ascendante D13. Passage en `strictObject` = décision d'architecture (risque de rupture sur ajout de champ registre).

## Commandes exécutées

```powershell
npx.cmd vitest run src/lib/sav-registre.test.ts
# Test Files 1 passed (1) / Tests 43 passed (43)

npx.cmd eslint src/lib/sav-registre.ts src/lib/sav-registre.test.ts
# (aucune sortie, exit 0)

npx.cmd tsc --noEmit
# exit 1 global ; erreurs UNIQUEMENT src/lib/monthly-wrapup.ts + monthly-wrapup.test.ts (préexistantes, hors périmètre)
# 0 erreur sur sav-registre.ts / sav-registre.test.ts
```

## Fichiers modifiés

- `src/lib/sav-registre.test.ts` (+4 tests couverture `obtenirMonTicket`)
- `W3D-2-sav-registre-audit.md` (ce rapport)

## Fichiers explicitement NON modifiés

- `src/lib/sav-registre.ts` (aucun correctif nécessaire)
- Tout autre fichier hors périmètre autorisé.
