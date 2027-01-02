# W3D-6 — Audit RSI `src/lib/api-publique-v1.ts`

**Ordre** : B4-RSI-W3D-6 (COORD-B4 → sous-agent 6/8)  
**Date** : 2026-12-31 (session)  
**Périmètre audité** : `src/lib/api-publique-v1.ts` (seul fichier autorisé modifié)

## Résumé

- **Statut** : conforme, 1 durcissement défensif appliqué.
- **TypeScript** : `npx.cmd tsc --noEmit` → aucune erreur sur `api-publique-v1.ts` (erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup*.ts`).
- **ESLint** : `npx.cmd eslint src/lib/api-publique-v1.ts` → 0 erreur.
- **Tests** : `npx.cmd vitest run src/lib/api-publique-v1.test.ts` → **9/9 PASS**.

## Critères vérifiés

### 1) Conventions FR, mapping Drizzle
- Nommage FR cohérent (`reponseProbleme`, `verifierDroitApiV1`, `analyserRequeteListe`, `encoderCurseur`, `decoderCurseur`, `filtrerChamps`, `enveloppeListe`, types `RequeteListe`/`CurseurListe`/`TriListe`).
- Commentaires FR explicites (RFC 7807, curseur opaque, comportement v1 vs `/api/public/*`).
- Aucun mapping Drizzle dans ce module (logique pure/testable, sans accès base) — conforme à l'intention du fichier.

### 2) API publique v1 (`/api/public/v1/*`) — RFC 7807, débit, corps 64KB, scopes fermés
- `reponseProbleme()` produit des erreurs **RFC 7807** `application/problem+json; charset=utf-8` (`type`, `title`, `status`, `detail` optionnel). ✅
- `verifierDroitApiV1()` : contrôle Bearer Ed25519 via `obtenirJetonApiPublique()` (jeton vérifié localement + contrôle `clientId === process.env.CLIENT_ID` dans `autorisation.ts`) puis scope fermé via `estAutoriseParScope()` (`table:droit`). Réponses 401/403 en problem+json (différencié de `verifierDroitApiPublique` qui conserve `{ error }` pour `/api/public/*`). ✅
- `verifierDebitProbleme()` (rate-limit, RFC 7807 sur 429, conserve `retry-after`) et `lireCorpsJson()` (borne corps **64 Ko** par défaut `TAILLE_CORPS_MAX`, 413 si dépassement annoncé/streamé, 400 JSON invalide) sont implémentés dans `src/lib/limiteur-api-publique.ts` et bien utilisés par les routes v1 (constaté en lecture : `evenements`, `billets`, `contacts`, `lieux`, `demandes-amelioration` sous `src/app/api/public/v1/*`). ✅
- Pagination curseur opaque base64url (`{v,i}`), tri whitelisté (`trisAutorises`, préfixe `-` pour desc), sélection de champs whitelistée avec `id` toujours inclus, limite bornée `1..100` (défaut 50). ✅

### 3) TypeScript strict + ESLint
- Aucun `any`, unions discriminées (`RequeteListe`), types readonly pour options/listes autorisées, garde de type sur le curseur décodé. ✅
- ESLint cible = 0. ✅

## Correctif auto appliqué (dans le fichier autorisé)

| Fichier | Changement | Justification |
|---|---|---|
| `src/lib/api-publique-v1.ts` | `decoderCurseur` : rejet précoce si `texte` vide ou `> 1024` caractères (commentaire FR). | Durcissement défensif (borne d'entrée avant décodage/parsing JSON d'un paramètre curseur). Aucun changement de comportement sur les curseurs légitimes (très courts) ; les cas invalides retournaient déjà `null`. Tests existants toujours verts. |

## Constats (sans correctif / hors périmètre)

- **Aucun bug fonctionnel** identifié dans le périmètre.
- Les messages d'erreur de validation de liste (`"Parametre ..."`, `"separee"`) sont sans accents, alors que d'autres modules utilisent des accents ; mineur, non bloquant, et non modifié pour éviter une dérive de contrat textuel.
- Le retour d'erreur `RequeteListe.statut` est typé `number` (valeurs effectives : 400). Précision possible (`400`) mais cosmétique.

## Architecture / points à arbitrer (pending)

- **Aucun pending architecture bloquant** pour ce fichier.
- Note de cohérence (hors fichier, non modifiée) : certaines routes v1 (`evenements`, `billets`, `contacts`, `demandes-amelioration`) réimplémentent inline la vérification jeton+scope au lieu d'utiliser `verifierDroitApiV1()`, tandis que `lieux` utilise l'helper. Unification recommandée côté routes pour réduire la duplication (risque de dérive 401/403), mais **hors périmètre autorisé** de cette mission.

## Validation exécutée

```powershell
npx.cmd vitest run src/lib/api-publique-v1.test.ts   # 9/9 PASS
npx.cmd eslint src/lib/api-publique-v1.ts              # 0 erreur
npx.cmd tsc --noEmit                                   # 0 erreur sur ce fichier (erreurs préexistantes hors périmètre: monthly-wrapup)
```
