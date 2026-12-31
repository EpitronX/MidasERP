# Phase 3 — Validation d'architecture : P1 critiques en attente

## Contexte
7 routes API sans `verifierDroit` ont été identifiées lors de l'audit Phase 1. Les corrections secondaires (try/catch JSON + DB) sont committées, mais le RBAC et l'IDOR cross-tenant restent en attente d'une décision d'architecture avant tout fix de code.

## Routes concernées (7 P1 critiques)

| Route | Problème | Table | Statut MATRICE | Complexité |
|-------|----------|-------|----------------|------------|
| cles-api/route.ts | RBAC absent, secret partagé global uniquement | clesApi | admin seulement | Moyen |
| cles-api/[id]/route.ts | RBAC absent, clientId du corps non vérifié | clesApi | admin seulement | Moyen |
| store/modules/[slug]/route.ts | RBAC absent (table modules réservée admin), route publique | modules | admin seulement | Moyen |
| store/modules/[slug]/activer/route.ts | RBAC écriture publique, IDOR cross-tenant sousDomaine | modules + abonnementsModules + deploiements | partiel | Élevé |
| store/modules/[slug]/executer/route.ts | RBAC absent, IDOR clientId du corps (S2S) | modules + abonnementsModules + clients + deploiements | partiel | Élevé |
| chatter/mentions/route.ts | RBAC absent, table absente MATRICE | chatterMentions | absente | Faible |
| chatter/mentions/[id]/lu/route.ts | RBAC absent, table absente MATRICE | chatterMentions | absente | Faible |

## Options architecturales pour chaque problème

### Option A — Ajout de `verifierDroit` sur les routes publiques (cles-api, modules/[slug], chatter/mentions)
**Avantage** : Conforme à la convention "chaque route commence par verifierDroit"
**Inconvénient** : Casse les flux S2S conteneur→registre qui n'ont pas de session utilisateur
**Décision** : Nécessite une distinction entre routes S2S (conteneur→registre, pas de session) et routes utilisateur (session requise)

### Option B — Secret partagé conteneur↔registre (activer, executer)
**Avantage** : Préserve les flux S2S existants, ajoute une preuve d'identité du conteneur appelant
**Inconvénient** : Nécessite une nouvelle variable d'environnement (CLE_PARTENAIRE_REGISTRE), modification des 2 côtés (conteneur + registre), documentation docker-compose
**Décision** : Recommandé pour activer et executer

### Option C — Ajout de chatterMentions à la MATRICE
**Avantage** : Conforme à la convention RBAC
**Inconvénient** : Nécessite de décider quel rôle peut accéder (tous les authentifiés ? uniquement administrateur/gestionnaire ?)
**Décision** : Recommandé d'ajouter avec lecture pour tous les authentifiés, écriture pour administrateur/gestionnaire uniquement

### Option D — Scopage par ligne pour chatter/mentions (alternative à Option C)
**Avantage** : Préserve le comportement actuel (tout utilisateur authentifié peut gérer ses propres mentions)
**Inconvénient** : Ne respecte pas la convention "chaque route commence par verifierDroit"
**Décision** : Alternative si Option C est rejetée

## Recommandation d'architecture

### Priorité 1 — Résoudre cles-api et store/modules (P1 critiques, impact sécurité élevé)
1. Ajouter `verifierDroit(request, "clesApi", "lecture")` et `"ecriture"` sur cles-api/route.ts et [id]/route.ts
2. Ajouter `verifierDroit(request, "modules", "lecture")` sur store/modules/[slug]/route.ts
3. Pour activer et executer : implémenter un secret partagé conteneur↔registre (header X-REGISTRE-SECRET validé contre une variable d'environnement REGISTRE_SECRET)

### Priorité 2 — Résoudre chatter/mentions (P1, impact moyen)
1. Ajouter `chatterMentions` à la MATRICE : `administrateur: ["lecture", "ecriture", "suppression"]`, `gestionnaire: ["lecture", "ecriture"]`, `mc: ["lecture"]`, `pilotage: ["lecture"]`
2. Ou garder le scopage par ligne existant et documenter l'exception (comme mentionnables)

### Priorité 3 — Documentation et tests
1. Documenter chaque décision dans docs/phase-3-architecture-decision.md
2. Ajouter des tests unitaires pour chaque route après correction RBAC
3. Mettre à jour docs/phase-3-plan-developpement.md (statut "en cours" → "résolu")

## Sortie attendue
Un document de décision (docs/phase-3-architecture-decision.md) signé par COORD1, puis des correctifs de code un par un avec QA complète à chaque étape.

---
Statut : En attente de décision COORD1
Dernière mise à jour : 2026-12-29