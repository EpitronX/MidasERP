# W3C-1 — Audit RSI `src/lib/whatsapp.ts`

**Périmètre audité (autorisé)** :
- `src/lib/whatsapp.ts`
- `src/lib/whatsapp.test.ts`

**Hors périmètre (non modifié)** : tout autre fichier (`schema-metier.ts`, routes, `prospection.ts`, etc.).

## Résumé

| Critère | Statut | Détail |
|---|---|---|
| 1. Conventions FR / mapping Drizzle | ✅ Conforme | Noms FR explicites (`DeclencheurWhatsapp`, `notifierGroupesWhatsapp`), camelCase TS. Mapping SQL vérifié dans `schema-metier.ts` (`whatsapp_groupes`, `groupe_id`, `notifie_*`) — lecture seule, cohérent. |
| 2. `whatsappConfigure()` | ✅ Conforme | Retourne un booléen strict (`Boolean(...)`), exige `WHATSAPP_TOKEN` ET `WHATSAPP_PHONE_NUMBER_ID`. |
| 3. `envoyerMessageGroupeWhatsapp` | ✅ Conforme | Fail-open si non configuré ou `groupeId` falsy. POST Meta Cloud API `https://graph.facebook.com/v27.0/{phoneNumberId}/messages`. Headers `Authorization: Bearer` + `Content-Type: application/json`. Body conforme (`messaging_product`, `recipient_type: "group"`, `to`, `type: "text"`, `text.body`). Erreur explicite si réponse non OK. |
| 4. `notifierGroupesWhatsapp` | ✅ Conforme (avec correctif) | 3 déclencheurs (`paiement_sans_facture`, `ticket_support_ouvert`, `relance_prospection_bloquee`). Mapping vers colonnes `whatsappGroupes`. Filtre `actif=true` + colonne déclencheur. Skip si `groupeId` absent. Erreur d'envoi par groupe catchée + log. |
| 5. Dégradation silencieuse | ✅ Conforme | Absence de token/phone number ID => retour immédiat sans appel Meta ni erreur. |
| 6. TypeScript strict + ESLint | ✅ Conforme (périmètre) | `npx.cmd eslint src/lib/whatsapp.ts src/lib/whatsapp.test.ts` = 0 erreur. `npx.cmd tsc --noEmit` : erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup.ts` / `monthly-wrapup.test.ts` ; **aucune erreur TS sur `whatsapp.ts` / `whatsapp.test.ts`**. |
| 7. Tests existants | ✅ Conforme | Tests demandés présents et passants (`whatsappConfigure`, `colonneDeclencheur`, fail-open `envoyerMessageGroupeWhatsapp`). |

## Correctifs appliqués (périmètre autorisé)

1. **`src/lib/whatsapp.ts` — contrat non bloquant réellement garanti** : `notifierGroupesWhatsapp` promettait « jamais bloquant » mais une erreur de lecture DB (`db.select()`) aurait été remontée à l'appelant. Ajout d'un `try/catch` global autour de la lecture + boucle d'envoi, avec log explicite (`Notification WhatsApp (<declencheur>) impossible : lecture des groupes échouée`). Les échecs d'envoi par groupe restent isolés (comportement existant conservé). Impact : alignement du code avec le contrat D-WA / critère 4, sans changement de signature ni de comportement nominal.

## Tests ajoutés (`src/lib/whatsapp.test.ts`)

- `envoyerMessageGroupeWhatsapp` : n'appelle jamais Meta quand `groupeId` est absent (token configuré).
- `notifierGroupesWhatsapp` : ne lit pas la base quand WhatsApp n'est pas configuré (fail-open).
- `notifierGroupesWhatsapp` : ne remonte pas une erreur de lecture DB (contrat non bloquant) + log d'erreur.
- `notifierGroupesWhatsapp` : envoie aux groupes actifs abonnés, ignore les groupes sans `groupeId`, vérifie URL v27.0 / headers Bearer / body JSON.
- `notifierGroupesWhatsapp` : continue les notifications suivantes si un envoi échoue (erreur catchée + log).

**Résultat tests ciblés** : `npx.cmd vitest run src/lib/whatsapp.test.ts` → **1 fichier, 9 tests passants**.

## Observations / architecture pending (non corrigées, hors correctif auto sûr)

1. **Double mapping déclencheur** : `COLONNE_PAR_DECLENCHEUR` (nom de propriété TS, utilisé par `colonneDeclencheur`) et `COLONNE_SQL_PAR_DECLENCHEUR` (colonne Drizzle, utilisé par `notifierGroupesWhatsapp`) sont deux sources séparées. Risque de divergence lors d'un ajout de déclencheur. Mitigation actuelle : typage TS sur les mêmes clés + test `colonneDeclencheur`. Recommandation : centraliser la définition des déclencheurs (source unique) ou ajouter un test de cohérence exhaustif des clés.
2. **Pas de timeout fetch** : `envoyerMessageGroupeWhatsapp` appelle `fetch` Meta sans `AbortSignal.timeout`. Un réseau pendant peut bloquer la notification (non bloquant pour l'appelant car isolé par `notifierGroupesWhatsapp`, mais la promesse peut rester pendante). Recommandation : timeout explicite (ex. 10s) avec `AbortSignal.timeout`, à valider avec le pattern projet.
3. **`reponse.text()` sur chemin d'erreur** : si la lecture du corps échoue, l'erreur originale HTTP est masquée par une erreur de lecture. Impact faible (chemin d'erreur déjà catché).
4. **Couverture nominale directe limitée hors tests ajoutés** : le module dépend de `@/db` (mocké en test). Pas de test d'intégration DB (conforme au pattern projet).

## Fichiers modifiés

- `src/lib/whatsapp.ts` (correctif non bloquant DB)
- `src/lib/whatsapp.test.ts` (ajout 5 tests, mock DB/schema)
- `W3C-1-whatsapp-audit.md` (ce rapport)

## Commandes exécutées

- `npx.cmd vitest run src/lib/whatsapp.test.ts` → PASS (9/9)
- `npx.cmd eslint src/lib/whatsapp.ts src/lib/whatsapp.test.ts` → PASS (0 erreur)
- `npx.cmd tsc --noEmit` → FAIL global hors périmètre (`monthly-wrapup.ts/.test.ts`), aucune erreur sur les fichiers audités (filtre `whatsapp` = vide)

## Statut

**Audit W3C-1 terminé.** Aucun bloqueur dans le périmètre. Correctif sûr appliqué (contrat non bloquant). 2 observations architecture à arbitrer (mapping unique déclencheurs, timeout fetch).
