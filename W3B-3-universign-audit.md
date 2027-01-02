# W3B-3 — Audit RSI `universign` (Agent 3/3)

**Périmètre audité (autorisé uniquement)**
- `src/lib/universign.ts`
- `src/lib/universign-webhook.test.ts`
- `src/lib/universign.test.ts`

**Fichiers interdits non touchés** : aucun autre `src/lib/*`, aucun `drizzle/**`, aucun `next.config.ts`, aucun `package*.json`, aucun fichier bus, aucun CRAFT-07.

## Résumé exécutif

- **Conformité globale** : OUI sur le périmètre audité.
- **Correctif auto appliqué** : 1 (idempotence création).
- **Architecture pending** : aucun nouveau point bloquant ; limites connues déjà documentées (voir section).

## Vérifications par critère

| Critère | Statut | Preuve |
|---|---|---|
| 1. Conventions FR, mapping Drizzle | OK | Noms/commentaires FR (`creerDemandeSignature`, `ErreurIssueInconnueUniversign`, etc.). Pas de mapping Drizzle dans ce périmètre (client API externe autonome, zéro dépendance ORM). |
| 2. Client lazy (`universignConfigure()` / lecture env au 1er usage) | OK | `universignConfigure()` lit `process.env.UNIVERSIGN_API_KEY` à l'appel (booléen, pas de throw). `universignBase()` lit `UNIVERSIGN_API_URL` à l'appel ; `universignCle()` lit `UNIVERSIGN_API_KEY` à l'appel. Aucun appel réseau/env au chargement du module (hors constantes). Pas de fonction `obtenirUniversign()` nommée ainsi, mais le comportement lazy requis est présent. |
| 3. Idempotence T-051 création | OK | `Idempotency-Key` envoyé (`ENTETE_IDEMPOTENCE`). Coalescence en vol via `creationsEnCours: Map<string, Promise<TransactionUniversign>>`. Fenêtre rejeu 60s via `creationsRecentes` + empreinte SHA-256 (`empreinteCreation`). Clés stables transaction : `statut-${id}`, `annulation-${id}`. Clé appelant validée (`verifierCleIdempotence`) ou UUID fallback. |
| 4. Webhooks T-051 (dédup mémoire) | OK | `webhooksTraites: Map<string, number>` (expiration). TTL 24h (`DUREE_MEMOIRE_WEBHOOK_MS`). Plafond 1000 (`TAILLE_MAX_MEMOIRE_WEBHOOK`) avec purge expirés + retrait des plus anciennes entrées. Clé `transactionId:state` (`cleWebhookUniversign`). Validation stricte id/état. Marquage uniquement après traitement réussi (API séparée `marquerWebhookUniversignTraite`). |
| 4bis. Bornes | OK | Timeout 10s (`DELAI_APPEL_UNIVERSIGN_MS`, `AbortSignal.timeout`). Bornes : ID 128 + regex `^[A-Za-z0-9_-]+$`, email 254 + regex, texte 200, ancre 500, chemin 500, URL base 300 + schéma http(s), fichier 20 Mo, corps erreur 300, signataires max 10. |
| 5. `ErreurIssueInconnueUniversign` | OK | Classe typée (`name = "ErreurIssueInconnueUniversign"`). Levée uniquement sur timeout/abort APRÈS envoi du POST création (`issueInconnueSurTimeout=true` sur `/transactions`). Message FR explicite, sans URL complète, interdisant la relance aveugle. |
| 5bis. Fail-open | OK | `universignConfigure()` renvoie `false` sans clé (aucune erreur). `universignCle()` ne throw qu'en cas d'appel effectif sans clé (erreur de programmation), message FR homogène sans secret/URL. Cohérent avec le pattern D13 (route appelante gère 503 explicite). |
| 5ter. Tests | OK | Webhook : JWKS cache, timeout + signal AbortSignal + erreur masquée, kid absent, corps volumineux, cache chaud sans refetch, signature valide/invalide/corps modifié. Universign : création, statut, annulation, téléchargement (archives + immédiat), attestation (défaut + annulée/expirée), idempotence (coalescence, rejeu fenêtre, distinctes, échec non mémorisé, expiration fenêtre, issue inconnue timeout), en-tête Idempotency-Key (fourni/généré/invalide/stable statut+annulation), dédup webhook (reconnaissance, expiration 24h, invalidation clé). |
| 6. TypeScript strict + ESLint = 0 | OK (périmètre) | `npx.cmd eslint src/lib/universign.ts src/lib/universign-webhook.test.ts src/lib/universign.test.ts` → 0 erreur. `npx.cmd vitest run ...` → 2 fichiers / 39 tests PASS. `npx.cmd tsc --noEmit` global : erreurs préexistantes hors périmètre dans `src/lib/monthly-wrapup.ts` et `src/lib/monthly-wrapup.test.ts` (non touchés, non autorisés). Aucune erreur tsc imputable aux fichiers audités. |

## Correctif auto appliqué

### C-1 — Empreinte d'idempotence : normalisation `nomTransaction`

- **Fichier** : `src/lib/universign.ts`
- **Constat** : `creerDemandeSignature()` envoyait au prestataire `name: nomTransaction ?? nomDocument`, mais l'empreinte de dédup utilisait `nomTransaction` brut (potentiellement `undefined` → `null`). Deux demandes métier identiques pouvaient donc produire des empreintes différentes (une sans `nomTransaction`, une avec `nomTransaction` égal au nom du document), ce qui créait un trou de coalescence/rejeu.
- **Correctif** : l'empreinte utilise désormais le nom effectif envoyé (`nomTransaction ?? nomDocument`).
- **Test de non-régression ajouté** : `src/lib/universign.test.ts` — « coalesce une création sans nomTransaction et une avec nomTransaction égal au nom du document ».
- **Impact** : faible, local, sans changement d'API publique, sans touche hors périmètre.

## Points vérifiés sans correction nécessaire

- Validation des identifiants interpolés dans l'URL (`verifierIdUniversign`) : anti-injection chemin/paramètre.
- Validation de la clé d'idempotence appelant (`verifierCleIdempotence`) : anti-injection d'en-tête.
- `formaterCorpsErreur` masque les URL complètes et tronque à 300 caractères.
- Erreur réseau normalisée FR, sans cause/URL.
- Timeout couvre fetch + lecture corps (`AbortSignal.timeout` transmis au fetch).
- Dédup webhook : clé bornée, purge expirés, plafond avec éviction des plus anciennes (jamais des fraîches), `reinitialiserWebhooksUniversign()` réservé tests/redémarrage.
- Test webhook JWKS vérifie le signal `AbortSignal` (pas seulement le timeout logique) et l'absence de refetch sur kid inconnu en cache chaud.

## Architecture pending (aucune action auto)

- **Dédup/idempotence en mémoire process** (déjà assumé/documenté dans le code) : `creationsEnCours`, `creationsRecentes`, `webhooksTraites` ne sont pas partagés entre instances et se réinitialisent au redémarrage. La garde base `statutSignature = "signe"` reste le filet de sécurité webhook. Aucun changement d'architecture proposé ici (hors périmètre et cohérent avec le standard repo : `src/lib/limiteur.ts`).
- **Distinction timeout avant/après envoi impossible côté client HTTP** : le code adopte la posture sûre (issue inconnue) pour le POST création, ce qui est conforme au critère T-051.

## Commandes exécutées

```powershell
npx.cmd vitest run src/lib/universign-webhook.test.ts src/lib/universign.test.ts
npx.cmd eslint src/lib/universign.ts src/lib/universign-webhook.test.ts src/lib/universign.test.ts
npx.cmd tsc --noEmit
```

## Résultats

- Vitest ciblé : **2 fichiers PASS, 39 tests PASS**.
- ESLint ciblé : **0 erreur**.
- TSC global : **échec préexistant hors périmètre** (`src/lib/monthly-wrapup.test.ts`, `src/lib/monthly-wrapup.ts` — conflits de types `never`), aucun diagnostic sur les 3 fichiers audités.
