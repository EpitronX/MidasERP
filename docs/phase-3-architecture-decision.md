# Phase 3 — Décision d'architecture : P1 critiques RBAC/IDOR

## Décision COORD1 (2026-12-29)

## 1. cles-api/route.ts et cles-api/[id]/route.ts — Option A
**Action** : Ajouter `verifierDroit(request, "clesApi", "lecture")` et `verifierDroit(request, "clesApi", "écriture")` respectivement.
**Justification** : La table `clesApi` existe déjà dans la MATRICE (administrateur uniquement : lecture, écriture, suppression). Ces routes sont appelées par des utilisateurs authentifiés avec session, pas en S2S. Le secret partagé `CLES_API_CLE_INTERNE` reste comme contrôle supplémentaire, mais `verifierDroit` devient le contrôle principal.
**Impact** : Les utilisateurs non administrateur ne pourront plus lister/révoquer les clés API. C'est le comportement prévu par la MATRICE.

## 2. store/modules/[slug]/route.ts — Option A
**Action** : Ajouter `verifierDroit(request, "modules", "lecture")`.
**Justification** : La table `modules` existe dans la MATRICE (administrateur uniquement). Cette route retourne publiquement les détails d'un module, ce qui contredit la MATRICE. L'ajout de `verifierDroit` aligne le code sur la spécification.
**Impact** : Les utilisateurs non administrateur ne pourront plus consulter les détails d'un module via cette route.

## 3. store/modules/[slug]/activer/route.ts et executer/route.ts — Option B
**Action** : Ne PAS ajouter `verifierDroit` (ces routes sont appelées en S2S par les conteneurs clients, sans session utilisateur). Implémenter un secret partagé conteneur↔registre :
- Nouveau header HTTP `X-REGISTRE-SECRET` envoyé par le conteneur client
- Nouvelle variable d'environnement `REGISTRE_SECRET` côté registre (et conteneur client)
- Validation du header avant toute logique métier
- Ajout de `REGISTRE_SECRET` dans `.env.example`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`
**Justification** : Ces routes n'ont pas de session utilisateur. Ajouter `verifierDroit` casserait les flux légitimes S2S. Le secret partagé apporte une preuve d'identité du conteneur appelant sans casser l'architecture existante.
**Impact** : Les appels sans le header correct recevront 401. Les conteneurs clients existants doivent être mis à jour pour envoyer le header.

## 4. chatter/mentions/route.ts et [id]/lu/route.ts — Option C
**Action** : Ajouter `chatterMentions` à la MATRICE de `src/lib/autorisation.ts` :
- administrateur : ["lecture", "écriture", "suppression"]
- gestionnaire : ["lecture", "écriture"]
- mc : ["lecture"]
- pilotage : ["lecture"]
Puis ajouter `verifierDroit(request, "chatterMentions", "lecture")` sur la route GET et `verifierDroit(request, "chatterMentions", "écriture")` sur la route POST.
**Justification** : La table `chatterMentions` est absente de la MATRICE. Le scopage par ligne existant (`utilisateurId = session.userId`) protège déjà contre l'IDOR, mais l'absence de `verifierDroit` contrevient à la convention "chaque route commence par verifierDroit".
**Impact** : Les utilisateurs authentifiés conservent l'accès lecture à leurs propres mentions (scopage par ligne maintenu), et l'écriture reste restreinte aux rôles appropriés.

## Ordre d'implémentation
1. cles-api/* (Option A) — 2 routes
2. store/modules/[slug]/route.ts (Option A) — 1 route
3. chatter/mentions/* (Option C) — 2 routes
4. store/modules/[slug]/activer et executer (Option B) — 2 routes (nécessite variables d'environnement)

Pour chaque correction : QA complète (lint → test → tsc → build) avant commit, commit atomique, push sur `phase-2-conception-design`.

---
Statut : Décision COORD1 prise, en attente d'implémentation
Dernière mise à jour : 2026-12-29
