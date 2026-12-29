# Phase 1 — Constats sécurité des routes API (lot 37)

**Date :** 2026-12-29
**Branche :** `audit/phase1-2026-12-28`
**Commande exécutée :** `node scripts/check-api-protection.mjs` (npm script `check:api`)
**Code de sortie :** 0
**Nature :** audit lecture seule, aucune modification de code métier

---

## Objectif

Recenser les routes API Next.js (`src/app/api/**/route.ts`) de MidasERP qui ne sont pas protégées par les marqueurs de contrôle d'accès détectés par le script heuristique `scripts/check-api-protection.mjs`, et classer ces constats en vue d'un suivi de remédiation (lot 37 du programme d'audit COORD3 / master-directives).

---

## Méthode

Le script `scripts/check-api-protection.mjs` effectue une détection heuristique par sous-chaîne dans chaque fichier `route.ts`. Les marqueurs recherchés sont :

- `verifierDroit`
- `verifierDroitApiPublique`
- `verifierDroitApiV1`
- `refuserSiCleInterneInvalide`
- `secretDispatchValide`
- `constructEvent`
- `secret`
- `webhook`

Il n'y a **pas d'AST**, pas de vérification d'appel effectif, pas de vérification du retour/refus par méthode HTTP. Le script retourne le code de sortie 0 même si des routes ne sont pas protégées.

Résultat brut :
- `route.ts` total : **146**
- Protégées (détectées) : **107**
- Non protégées (flaggées) : **39**

---

## Résultat brut — 39 routes flaggées "unprotected"

1. `src/app/api/auth/login/route.ts`
2. `src/app/api/auth/logout/route.ts`
3. `src/app/api/billets/[id]/entree/route.ts`
4. `src/app/api/brevo/reserver-envoi/route.ts`
5. `src/app/api/chatter/mentions/non-lues/route.ts`
6. `src/app/api/chatter/mentions/route.ts`
7. `src/app/api/chatter/mentions/[id]/lu/route.ts`
8. `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts`
9. `src/app/api/communaute/auth/connexion/route.ts`
10. `src/app/api/communaute/auth/deconnexion/route.ts`
11. `src/app/api/communaute/auth/inscription/route.ts`
12. `src/app/api/communaute/contributions/route.ts`
13. `src/app/api/communaute/contributions/[id]/route.ts`
14. `src/app/api/communaute/contributions/[id]/signalements/route.ts`
15. `src/app/api/communaute/moderation/route.ts`
16. `src/app/api/communaute/signalements/[id]/route.ts`
17. `src/app/api/contacts/[id]/anonymiser/route.ts`
18. `src/app/api/docs/route.ts`
19. `src/app/api/documents/[id]/fichier/route.ts`
20. `src/app/api/health/route.ts`
21. `src/app/api/licence/verifier/route.ts`
22. `src/app/api/modules-actifs/[slug]/executer/route.ts`
23. `src/app/api/moi/documents/route.ts`
24. `src/app/api/moi/evenements/route.ts`
25. `src/app/api/moi/paiements/route.ts`
26. `src/app/api/public/demandes-amelioration/route.ts`
27. `src/app/api/public/v1/demandes-amelioration/route.ts`
28. `src/app/api/push/abonnement/route.ts`
29. `src/app/api/push/cle-publique/route.ts`
30. `src/app/api/push/preferences/route.ts`
31. `src/app/api/sav/quota/route.ts`
32. `src/app/api/store/guideline/route.ts`
33. `src/app/api/store/modules/mes-abonnements/route.ts`
34. `src/app/api/store/modules/route.ts`
35. `src/app/api/store/modules/[slug]/activer/route.ts`
36. `src/app/api/store/modules/[slug]/executer/route.ts`
37. `src/app/api/store/modules/[slug]/route.ts`
38. `src/app/api/store/modules/[slug]/signalements/route.ts`
39. `src/app/api/utilisateurs/mentionnables/route.ts`

---

## Classification

### (A) Publiques / intentionnelles par design

Routes dont l'exposition publique ou sans session est un choix d'architecture assumé :

- `src/app/api/health/route.ts` — sonde de santé, aucun côté sensible.
- `src/app/api/docs/route.ts` — documentation OpenAPI publique (`/api/public/docs`).
- `src/app/api/auth/login/route.ts` — point d'entrée d'authentification (login).
- `src/app/api/auth/logout/route.ts` — déconnexion.
- `src/app/api/communaute/auth/inscription/route.ts`, `connexion`, `deconnexion` — portail communauté (inscription/connexion publique).
- `src/app/api/public/demandes-amelioration/route.ts` et `src/app/api/public/v1/demandes-amelioration/route.ts` — API publique Bearer (scopes fermés, jeton Ed25519, contrôle `clientId === CLIENT_ID`).
- `src/app/api/push/cle-publique/route.ts` — clé VAPID publique destinée aux clients.

### (B) Protégées par mécanisme non détecté par le script

Routes qui s'appuient sur un contrôle d'accès absent de la liste de sous-chaînes du script :

- `src/app/api/billets/[id]/entree/route.ts` — vérification d'ownership / droit par ligne (scopé artiste via `utilisateurs.artiste_id`), caméra autorisée uniquement sur `/billets/scan`.
- `src/app/api/documents/[id]/fichier/route.ts` et `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts` — garde par fichier / vérification d'accès au document.
- `src/app/api/moi/documents/route.ts`, `src/app/api/moi/evenements/route.ts`, `src/app/api/moi/paiements/route.ts` — session / cookie (`session`, HMAC, 12 h) lue via `src/app/layout.tsx`, scopé par ligne.
- `src/app/api/utilisateurs/mentionnables/route.ts` — liste filtrée par rôle/droits applicatifs.
- `src/app/api/contacts/[id]/anonymiser/route.ts` — opération d'anonymisation scopée.
- `src/app/api/licence/verifier/route.ts` — contrôle clé publique HMAC (voir point de vigilance ci-dessous).
- `src/app/api/brevo/reserver-envoi/route.ts` — clé interne (voir point de vigilance ci-dessous).
- `src/app/api/push/abonnement/route.ts` et `src/app/api/push/preferences/route.ts` — vérification par session/abonnement (voir point de vigilance ci-dessous).
- `src/app/api/modules-actifs/[slug]/executer/route.ts` — exécution scoped module/client, isolation par conteneur.
- `src/app/api/store/modules/[slug]/executer/route.ts` — idem, exécution de module store.
- `src/app/api/sav/quota/route.ts` — design quota à confirmer (voir ci-dessous).

### (C) À risque / contrôle insuffisant ou dépendant d'hypothèse

Routes pour lesquelles l'absence de marqueur détecté laisse un doute sur la couverture réelle du contrôle d'accès :

- `src/app/api/store/modules/[slug]/activer/route.ts` — POST public sans auth/RBAC détecté (point de vigilance rappelé ci-dessous).
- `src/app/api/store/modules/mes-abonnements/route.ts` — design conteneur → registre à confirmer (appels non bloquants avec repli cache/défaut).
- `src/app/api/store/modules/route.ts`, `src/app/api/store/modules/[slug]/route.ts`, `src/app/api/store/modules/[slug]/signalements/route.ts` — couverture RBAC à vérifier par lecture directe (non couverte par les marqueurs du script).
- `src/app/api/communaute/contributions/route.ts`, `contributions/[id]/route.ts`, `contributions/[id]/signalements/route.ts`, `moderation/route.ts`, `signalements/[id]/route.ts` — modération communautaire, matrice rôle × table à vérifier explicitement (deny-by-default).
- `src/app/api/chatter/mentions/non-lues/route.ts`, `chatter/mentions/route.ts`, `chatter/mentions/[id]/lu/route.ts` — déjà auditées (lot 16), couverture à confirmer dans ce lot.

---

## Constats / risques

1. **39 sur 146 routes (~27 %) ne portent aucun des marqueurs détectés par le script.** Ce chiffre est un indicateur heuristique, pas une preuve d'absence de protection.
2. **Le script retourne le code de sortie 0 même lorsque des routes ne sont pas protégées.** Il ne peut donc pas servir de gate CI bloquant en l'état.
3. Plusieurs routes de la catégorie (C) reposent sur des contrôles qui ne figurent pas dans la liste de sous-chaînes (session custom, bearer scope, clé interne, vérification d'ownership, isolation conteneur). Elles peuvent être faussement flaggées comme non protégées.
4. À l'inverse, un marqueur présent (ex. `secret`, `webhook`) ne prouve pas que l'appel effectif est effectué ni que le refus est retourné par méthode HTTP (faux positifs possibles sur tokens génériques).
5. Aucune des routes listées ne fait l'objet d'une suppression dans ce lot : il s'agit d'un état des lieux uniquement.

---

## Points de vigilance connus (rappel constats précédents)

Les éléments suivants ont déjà été signalés dans des constats de lots antérieurs. Ils sont rappelés ici à titre factuel, sans réinvention de détail :

- `auth/login` — déjà audité (lot 7).
- `auth/logout` — déjà audité (lot 16).
- `health` — déjà audité (lot 7).
- `licence/verifier` — déjà audité (lot 6) : auth clé publique HMAC.
- `brevo/reserver-envoi` — déjà audité (lot 7 / général) : clé interne non timing-safe.
- `push/*` — déjà audité (lot 4) : `push/abonnement` absence de `verifierDroit` + risque IDOR sur DELETE.
- `docs` — déjà audité (lot 4).
- `chatter mentions` — déjà audité (lot 16).
- `billets entree` — déjà audité (lot 16).
- fichiers `documents` / `chatter` — déjà audités (lot 17).
- `moi/*` — déjà audités (lots 5 / 16).
- `utilisateurs/mentionnables` — déjà audité (lot 16).
- `contacts/[id]/anonymiser` — déjà audité (lot 16).
- `modules-actifs/[slug]/executer` — déjà audité (lot 17).
- `store/guideline` — déjà audité (lots 16 / 17).
- `public demandes-amelioration` — déjà audité (lot 33).
- `communaute/*` — déjà audité (lot 22).
- `store/modules/*` — déjà audités (lots 2 / 3 / 18 / 27).
- `sav/quota` — déjà audité (lot 16).
- `store/modules/[slug]/activer` : POST public sans auth / RBAC (rappel constats précédents).
- `store/modules/mes-abonnements` : design conteneur → registre à confirmer (rappel constats précédents).
- `sav/quota` : design à confirmer (rappel constats précédents).
- `brevo/reserver-envoi` : clé interne non timing-safe (rappel constats précédents).
- `licence/verifier` : auth clé publique HMAC (rappel constats précédents).

---

## Limites du script

- Détection par sous-chaîne uniquement (pas d'AST).
- Faux positifs possibles sur les tokens génériques `secret` / `webhook` présents sans appel effectif de vérification.
- Faux négatifs possibles : garde présente mais sous un nom non listé (ex. `getSession`, `verifierJetonSession`, `verifierJetonApiPublique`, header `Authorization Bearer`).
- Pas de preuve d'appel effectif du contrôle, ni de vérification du retour/refus par méthode HTTP (GET/POST/PUT/DELETE/PATCH).
- Le code de sortie 0 n'est pas une garantie de couverture.

---

## Recommandations P1

1. Améliorer `scripts/check-api-protection.mjs` pour reconnaître les patterns réels de garde : `getSession`, `verifierJetonSession`, `verifierJetonApiPublique`, vérification du header `Authorization Bearer`, vérification d'ownership par ligne, et validation du retour/refus par méthode HTTP.
2. **OU** documenter une allowlist explicite des routes publiques intentionnelles (catégorie A ci-dessus) afin que le script puisse les exclure du décompte des "non protégées".
3. Pour les routes de la catégorie (C), procéder à une lecture directe de chaque `route.ts` afin de confirmer ou infirmer la présence d'un contrôle d'accès effectif (matrice rôle × table × droit, vérification d'ownership, repli registre non bloquant).
4. Maintenir le suivi des points de vigilance déjà signalés (push/abonnement IDOR DELETE, store activer POST public, mes-abonnements repli registre, sav/quota design, brevo clé timing-safe, licence HMAC) dans les lots de remédiation suivants.

---

Aucun changement de code métier. Audit lecture seule.
