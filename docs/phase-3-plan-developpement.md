# Phase 3 — Build & Configuration : Plan de développement

## Objectif
Développer les modules fonctionnels, les intégrations tierces et les rapports de MidasERP selon les spécifications Phase 2 (docs/phase-2-spec-*.md).

## Prérequis
- QA complète débloquée (voir docs/phase-3-blocage-tsc-preexistant.md)
- Branche de travail : phase-2-conception-design (ou nouvelle branche phase-3-*)

## Tâches de développement (par ordre de priorité)

### 1. Correctifs P1 secondaires (try/catch JSON + DB) — Faits
| Fichier | Statut | SHA commit |
|---------|--------|------------|
| src/app/api/store/modules/[slug]/activer/route.ts | ✅ | 3a2c783 |
| src/app/api/store/modules/[slug]/executer/route.ts | ✅ | 94129a4 |
| src/app/api/cles-api/[id]/route.ts | ✅ | d988072 |
| src/app/api/cles-api/route.ts | ✅ | 655dab9 |
| src/app/api/store/modules/[slug]/route.ts | ✅ | f96e674 |
| src/app/api/chatter/mentions/route.ts | ✅ | bb1a956 |
| src/app/api/chatter/mentions/[id]/lu/route.ts | ✅ | c9ceccb |

### 2. Correctifs P1 critiques (en attente d'architecture)
| Fichier | Problème | Action requise |
|---------|----------|---------------|
| src/app/api/store/modules/[slug]/activer/route.ts | RBAC écriture publique, IDOR cross-tenant `sousDomaine` | Plan secret partagé conteneur↔registre — validation architecture |
| src/app/api/store/modules/[slug]/executer/route.ts | RBAC absent, IDOR `clientId` du corps | Idem |
| src/app/api/cles-api/route.ts | RBAC absent (secret partagé global), IDOR liste `clientId` en query | Ajout `verifierDroit` + filtrage session — validation architecture |
| src/app/api/cles-api/[id]/route.ts | RBAC absent | Idem |
| src/app/api/store/modules/[slug]/route.ts | RBAC absent (table `modules` réservée administrateur), IDOR slug | Idem |
| src/app/api/chatter/mentions/route.ts | RBAC absent (table `chatterMentions` absente MATRICE) | Idem |
| src/app/api/chatter/mentions/[id]/lu/route.ts | RBAC absent | Idem |

### 3. Développement fonctionnel Phase 3 (à planifier)
- Questionnaires : routes déjà complètes (RBAC, validation, IDOR fixé)
- Tests unitaires questionnaires : créés (non committés, bloqués par tsc)
- Billetterie/scan : routes existantes, audit P1 fait, P1 secondaires corrigés
- Contacts/consentements RGPD : verrou COORD3 batch2 — ne pas toucher
- GED/signature : verrou lot30 — ne pas toucher
- Store/panier : T-010 assigné à coord-20261229-143000-xyz1, audit en attente

### 4. Dépendances
- Blocage tsc pré-existant doit être résolu avant tout commit de code
- Pas de modification de code source existant hors périmètre
- Pas de push sur main, pas de force push

---
Statut : En planification
Dernière mise à jour : 2026-12-29
