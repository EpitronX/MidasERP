# W3D-1 — Audit RSI sav-fermeture

## Périmètre (respecté)
- Autorisés audités/modifiés : `src/lib/sav-fermeture.ts`, `src/lib/sav-fermeture.test.ts`
- Consultés en lecture seule (preuve contexte) : `src/scripts/fermer-tickets-sav-expirer.ts`, `Dockerfile` (entrée cron), `src/db/schema.ts` (enum `auteur_message_ticket`)
- Aucun autre fichier modifié.

## Résumé exécutif
- **Helper pur présent** : `estTicketAFermer` (`src/lib/sav-fermeture.ts`) — logique pure, injectable (`maintenant`), testable, sans I/O.
- **Règle métier** : seuls tickets `statut === "resolu"` éligibles ; fermeture si dernière activité (max(dernier message, createdAt)) **strictement** antérieure à `maintenant - delaiJours` (défaut 7). Cas limite 7j exact = non fermé (conforme tests).
- **Script cron** : `src/scripts/fermer-tickets-sav-expirer.ts` — sélectionne tickets `resolu`, récupère dernier message, applique `estTicketAFermer`, transaction (update statut + insert message système), idempotent (filtre statut), lot de 100.
- **Dockerfile cron** : entrée présente `30 5 * * * cd /app && npx tsx src/scripts/fermer-tickets-sav-expirer.ts >> /proc/1/fd/1 2>> /proc/1/fd/2` (confirmé).
- **Constantes** : `MESSAGE_AUTO_FERMETURE`, `AUTEUR_AUTO_FERMETURE="editeur"` (conforme enum schema), `AUTEUR_NOM_AUTO_FERMETURE`.

## Correctifs auto appliqués (périmètre autorisé)
1. **Mojibake/encodage corrigé** dans `src/lib/sav-fermeture.ts` et `src/lib/sav-fermeture.test.ts` (accents FR corrompus : `Détermine/être/fermé/après/délai/inactivité/référence/création/où/daté/éligible/dernière/système/ajouté/§/réponse/à`, etc.). Aucun changement de logique métier.
2. **Message de raison "Actif" clarifié** dans `estTicketAFermer` (`src/lib/sav-fermeture.ts`) : l'ancien calcul `joursRestants` pouvait produire une valeur négative/confuse ("il y a -X jour(s) avant seuil"). Remplacé par un message déterministe : `Actif (inactif depuis ${joursInactivite} jour(s), dernière activité: YYYY-MM-DD)`. Les tests existants (assert `toContain("Actif")`) restent valides.

## Vérifications (preuves)
- `npm.cmd run test -- src/lib/sav-fermeture.test.ts` : **PASS** — 1 fichier, **15 tests passés**.
- `npx.cmd eslint src/lib/sav-fermeture.ts src/lib/sav-fermeture.test.ts` : **PASS** (0 erreur).
- `npx.cmd tsc --noEmit` : **ÉCHEC global préexistant hors périmètre** (`src/lib/monthly-wrapup.ts` + `src/lib/monthly-wrapup.test.ts`, intersection `never` / `titre`). **Aucune erreur TS sur `src/lib/sav-fermeture.ts` ni `src/lib/sav-fermeture.test.ts`** (filtre `Select-String sav-fermeture` = vide).

## Conformité critères
| Critère | Statut | Preuve / note |
|---|---|---|
| Conventions FR, mapping Drizzle | OK (lib) | Noms FR, JSDoc FR, pas de mapping Drizzle dans ce lib pur ; constantes alignées schema (`editeur`). |
| Auto-fermeture 7j helper pur + script cron + Dockerfile cron 30 5 | OK | `estTicketAFermer` pur ; script `fermer-tickets-sav-expirer.ts` ; Dockerfile `30 5 * * *`. |
| Logique pure testable, résolu >7j sans activité -> fermeture | OK | Fonction pure, seuil strict `<`, référence = max(dernier message, createdAt). |
| 15 tests existants PASS | OK | Vitest: 15/15 PASS. |
| TypeScript strict + ESLint = 0 (fichiers ciblés) | OK | ESLint 0 sur les 2 fichiers ; pas d'erreur TS sur les 2 fichiers. |

## Architecture / points en attente (non modifiés, hors périmètre autorisé)
1. **Nom attendu par mission vs code** : la mission cite `fermerTicketsSavExpirer` comme helper pur ; le helper pur réel est `estTicketAFermer`. Le script s'appelle bien `fermer-tickets-sav-expirer.ts`. Renommage non appliqué (casserait import script interdit). À arbitrer si la convention impose le nom `fermerTicketsSavExpirer`.
2. **Mojibake dans le script cron** (`src/scripts/fermer-tickets-sav-expirer.ts`) : commentaires/console.log corrompus (même motif d'encodage). Non corrigé car fichier hors périmètre autorisé. Recommandé : correction UTF-8.
3. **Mojibake dans `Dockerfile`** (commentaires) : hors périmètre, non modifié.
4. **N+1 requêtes** dans le script : `obtenirDernierMessageDate` appelé par ticket (1 requête/ticket). Volume SAV attendu faible ; acceptable court terme. Optimisation possible : requête agrégée `max(createdAt) group by ticketId` pour le lot.
5. **Filtre SQL incomplet** : le script charge tous les tickets `resolu` puis filtre en mémoire (commentaire le signale). Correct pour ne pas rater un ticket avec message récent, mais peut scanner large à terme. Acceptable avec lot 100 + volume faible.
6. **`and()` à 1 argument** dans le script (`where(and(eq(tickets.statut, "resolu")))`) : fonctionne mais inutile/bruyant ; à simplifier en `where(eq(tickets.statut, "resolu"))`.
7. **Aucune validation de `delaiJours`** (<=0 ou NaN) dans le helper : comportement indéfini si mal appelé. Risque faible (défaut 7, appel interne). À durcir si exposé.
8. **`tsc --noEmit` global rouge** sur `monthly-wrapup` (préexistant) — bloque la gate TS globale mais pas lié à ce périmètre.

## Fichiers modifiés
- `src/lib/sav-fermeture.ts` (encodage + message raison Actif)
- `src/lib/sav-fermeture.test.ts` (encodage)

## Fichiers créés
- `W3D-1-sav-fermeture-audit.md` (ce rapport)