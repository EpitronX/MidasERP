# W3A-3 — Audit RSI `src/lib/push.ts`

**Date** : 2027-01-01  
**Périmètre** : `src/lib/push.ts` (seul fichier autorisé modifié)  
**Agent** : sous-agent W3A-3

## Résumé

Audit RSI Couche 1 (fichier) réalisé. Correctifs appliqués (mojibake commentaires + durcissement fail-open). Aucun changement d'API publique.

## Critères vérifiés

| # | Critère | Statut | Preuve / note |
|---|---|---|---|
| 1 | Conventions FR, mapping Drizzle | ✅ Corrigé | Commentaires FR restaurés (mojibake UTF-8/Latin-1 corrigé). Mapping TS camelCase ↔ schéma snake_case conforme (`abonnementsPush`, `preferencesNotifications`, `utilisateurs`). |
| 2 | Web Push VAPID lazy | ✅ Conforme | `sAssurerVapidConfigure()` : cache `vapidConfigure`, lit `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`, retourne `false` si absent, appelle `webpush.setVapidDetails()` une seule fois. |
| 3 | `notifier(categorie, charge)` | ✅ Conforme | Catégories `"financier" \| "billetterie"`. Destinataires rôles `administrateur`/`gestionnaire` (aligné matrice autorisations). Jointure `preferencesNotifications` (left join). Défaut activé : `prefValeur !== false` (pas de ligne = activé, choix D5). |
| 4 | `notifierMention(utilisateurId, charge)` | ✅ Conforme | Notification directe par `utilisateurId`, pas de jointure préférences, pas de catégorie désactivable. Envoi à tous les abonnements push de l'utilisateur. |
| 5 | `envoyerAuxClesEtNettoyer` 404/410 + fail-open | ✅ Corrigé/renforcé | Nettoyage abonnement sur `statusCode === 404 \|\| 410`. Erreurs d'envoi non 404/410 avalées (fail-open). **Correctif** : suppression DB protégée par try/catch (best-effort) pour éviter qu'un échec de delete ne casse le flux. |
| 5b | lib `web-push`, `AbortSignal.timeout` absent | ⚠️ Constat | `web-push` utilisé (`import * as webpush from "web-push"`). Pas de support `AbortSignal` dans l'API `sendNotification` de web-push ; aucun timeout applicatif ajouté. Risque faible car appels fail-open et non bloquants pour le métier, mais un endpoint push lent peut retenir une promesse. |
| 6 | TypeScript strict + ESLint = 0 erreur | ✅ Conforme (scope fichier) | `npx.cmd eslint src/lib/push.ts` → 0 erreur. `npx.cmd tsc --noEmit` → erreurs préexistantes hors périmètre (`src/lib/monthly-wrapup.ts`, `src/lib/monthly-wrapup.test.ts`, `src/lib/sav-registre.ts` lint) ; aucune erreur sur `src/lib/push.ts`. |

## Correctifs appliqués

1. **Mojibake commentaires FR** : restauration des accents/caractères (`accès`, `catégories`, `échéances`, `événements`, `désactivées`, `défaut`, `clés`, `échouer`, `métier`, `à`, `fonctionnalité`, `rôles`, `gère`, `même`, `périmètre`, `préférences`, `activé`, `expiré/révoqué`, `côté`, `précise`, `désactivable`, `être mentionné`, `réponse`, `actualité`).
2. **Fail-open renforcé** :
   - `notifier()` enveloppé dans `try/catch` global (échec select DB ne remonte plus à l'action métier).
   - `notifierMention()` enveloppé dans `try/catch` global.
   - `Promise.all` → `Promise.allSettled` (isolation par destinataire).
   - `envoyerAuxClesEtNettoyer()` : `try/catch` explicite, extraction défensive du `statusCode`, suppression 404/410 protégée par try/catch interne.

## Non modifié (volontaire)

- Pas d'ajout de timeout artificiel autour de `web-push` (pas de support `AbortSignal` natif ; un wrapper `Promise.race` serait une décision d'architecture/comportement à valider).
- Pas de changement de signature/export (compatibilité callers : API routes billets/événements/échéances/chatter, lib billetterie).
- Pas de modification des fichiers hors périmètre.

## Architecture pending (human-in-the-loop)

- **Timeout envoi push** : évaluer un wrapper de timeout (ex. `Promise.race` avec délai borné) pour éviter les envois pendants sur endpoint dégradé. Impact faible mais à arbitrer (valeur délai, logging/metrics). 
- **Observabilité fail-open** : les erreurs push sont actuellement silencieuses (choix cohérent "fonctionnalité annexe"). Décider si un log structuré minimal (niveau warn, sans PII) est souhaitable pour diagnostic prod.
- **Dette préexistante bloquant QA globale** (hors périmètre, constatée) : `src/lib/monthly-wrapup.ts`/test (erreurs TS) et `src/lib/sav-registre.ts` (3 vars inutilisées ESLint) empêchent `tsc --noEmit` et `npm run lint` global d'être verts sur HEAD de travail.

## Validation exécutée

- `npx.cmd eslint src/lib/push.ts` : **PASS**
- `npx.cmd tsc --noEmit` : **FAIL global préexistant**, aucune erreur mentionnant `src/lib/push.ts`

## Fichiers touchés

- `src/lib/push.ts` (correctifs)
- `docs/rsi-findings/couche1/W3A-3-push-audit.md` (ce rapport)
