# ADR 0004 - Les conventions du projet priment sur la stack proposée

- **Date** : 2027-01-01
- **Statut** : accepte

> **Note de registre** : le numéro 0004 est déjà porté par
> `0004-audit-log-immuable.md` (0006 et 0007 sont également pris ; 0005 est
> attribué à `0005-vague-1-noyau-vital.md`). Numérotation à réconcilier par
> COORD1 — prochain numéro libre : 0008 (preuve de décision tracée au bus
> `docs/phase1-coord-log.md`). Les tâches T-165/T-166/T-167 portent la
> mention « ADR 0002 par B3 » (numérotation d'origine) : la décision est
> celle du présent fichier.

## Contexte

Le fichier de tâches de l'opérateur (`a-faire.txt`, référencé par
`docs/charte-ux-userflow.md`) proposait une pile technique cible :

- **Biome** pour le lint/format (à la place d'ESLint + Prettier) ;
- **Better-Auth** pour l'authentification (à la place de la session HMAC
  maison) ;
- **Redis / BullMQ / NATS** pour l'idempotence, les files d'attente et le
  cache (à la place de primitives Postgres + cron).

Trois tâches du backlog en héritaient directement : T-165 (lint/format),
T-166 (auth), T-167 (files/queue). Ces propositions se heurtent aux
conventions déjà en place, validées et outillées (AGENTS.md) : ESLint flat
(`eslint.config.mjs`), session cookie HMAC 12 h lue dans le layout, Postgres
comme unique service d'état, déploiement par conteneur client isolé (D13).

Le QCM opérateur du 2027-01-01 a tranché : **les conventions projet
priment sur la stack exacte listée dans `a-faire.txt`**.

## Décision

1. **ESLint flat retenu, Biome écarté (T-112 / T-165)**
   - `eslint.config.mjs` (flat config) + Prettier restent l'outillage unique.
   - Les hooks `lint-staged` + `husky/pre-commit` (`--no-stash`) sont
     réalignés sur ESLint flat ; Biome a été retiré (T-112, FAIT).
   - Une seule chaîne de lint/format = une seule source de vérité en CI et
     en local (`npm ci`, lockfile npm uniquement).

2. **Auth HMAC actuelle (12 h) retenue, Better-Auth écarté (T-166)**
   - Le cookie de session HMAC 12 h (`src/lib/auth.ts`, lecture dans
     `src/app/layout.tsx`) reste la mécanique d'authentification.
   - L'autorisation repose sur la `MATRICE` deny-by-default
     (`src/lib/autorisation.ts`), déjà testée : Better-Auth n'apporterait
     qu'une couche de sessions concurrente à réconcilier avec elle.

3. **Postgres seul retenu, Redis/BullMQ/NATS écartés (T-167)**
   - Idempotence, files et cache s'appuient sur des primitives déjà en
     place : tables Postgres (ex. `rate_limit_counters`, migration 0035),
     verrous, cron Docker, `registre-cache`, idempotence webhook Stripe
     (`event.id`).
   - Aucun service d'état externe n'est ajouté au déploiement par conteneur
     client : tout se replie proprement si un composant manque (D13).

4. **Principe d'interprétation : l'intention de `a-faire.txt` prime sur sa
   stack exacte**
   - Chaque item est retraité par son **objectif** (lint propre et rapide,
     authentification robuste, files/idempotence fiables) et réalisé avec
     la stack du projet.
   - La pile exacte listée dans le fichier n'est pas contractualisée : elle
     reste une suggestion d'outil, pas une obligation de moyen.
   - Les tâches T-165/T-166/T-167 sont donc réorientées en « adaptation —
     conventions projet » (leur stack d'origine n'est plus une cible).

## Conséquences

- **Positives**
  - Zéro nouvelle dépendance npm ni service d'infrastructure à opérer :
     pas de Redis à provisionner par client, pas de refonte du cookie de
     session, pas de double linter.
  - Cohérence totale entre local, CI et déploiement (mêmes hooks, mêmes
     règles ESLint flat, même lockfile).
  - La dégradation silencieuse et l'isolation par infrastructure (D13)
     sont préservées : rien à faire tomber si un composant optionnel est
     absent.
  - Les objectifs de `a-faire.txt` restent couverts : lint/format
     (ESLint + Prettier + hooks T-112), auth (HMAC 12 h + MATRICE),
     files/idempotence (Postgres + cron).

- **Coûts et limites acceptés**
  - Briques maison à maintenir : files d'attente = tables + cron (pas de
     reprise automatique multi-instances horizontales tant que Postgres
     suffit), cache = mémoire/DB (pas de TTL partagé entre instances).
  - Better-Auth aurait livré plus vite OAuth/MFA : reporté tant que non
     exigé par le produit ; si une telle exigence arrive, réouverture par
     nouvelle ADR (remplace la présente décision).
  - L'unité de décision reste le test unitaire : toute brique maison
     ajoutée doit être testée dans `src/**/*.test.ts` (couverture baseline
     76,43 %).

## Alternatives

- **Biome (T-165)** : écarté — double linter en conflit d'attributions,
  hooks T-112 déjà réalignés sur ESLint flat (FAIT au moment de la
  décision), migration à risque pour un bénéfice marginal.
- **Better-Auth (T-166)** : écarté — nouvelle dépendance + refonte du
  cycle de session 12 h + réconciliation avec `verifierDroit`/MATRICE ;
  l'auth HMAC actuelle couvre les six rôles existants sans réécriture.
- **Redis/BullMQ/NATS (T-167)** : écarté — service externe par
  déploiement client, contredit l'isolation par infrastructure (D13) et la
  dégradation silencieuse ; les primitives Postgres + cron suffisent aux
  volumes actuels.
- **Adopter `a-faire.txt` tel quel** : écarté — l'outil listé est un
  moyen ; le contrat est l'intention (qualité, sécurité, fiabilité), pas
  la marque d'outil proposée.
