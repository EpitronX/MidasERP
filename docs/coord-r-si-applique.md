# RSI appliqué — Orchestration interne MidasERP

## Principe
Chaque cycle de travail (vague d'agents ou tâche terminée) doit déclencher le cycle RSI :
Observer → Mesurer → Constater → Corriger → Valider → Consigner → Répéter

## Cycle appliqué après chaque vague

### 1. Observer
- RAM gate : wmic OS get FreePhysicalMemory /Value
- Gate RAM :
  - > 2.5M KB : 10 agents max
  - 1.3M - 2.5M KB : 6 agents max
  - < 1.3M KB : 1 agent + ollama stop qwen2.5-coder:14b-instruct-q3_K_M + alerte
- Gate canal : micro-sonde avant chaque vague (3 échecs consécutifs = suspension du canal)
- État des locks : docs/coord-lock-*.md

### 2. Mesurer
- Nombre de commits dans la vague
- Nombre de tests passés / échoués
- Nombre de fichiers modifiés
- Durée de chaque étape QA
- Erreurs tsc / lint / build

### 3. Constater
- Cause racine de chaque échec (ex. canal qwen cassé 3/3 → suspendu ; 429 avec 3 agents → stagger ; import mort → supprimé)
- Tâches EN_COURS sans lock (à corriger)
- Tâches A_FAIRE non prises (à réarbitrer)
- Enfants sans ACK (à réaffecter ou fermer)

### 4. Corriger
- Patch du processus, du prompt, ou du code
- Mise à jour des fichiers de coordination (docs/coord-*.md)
- Mise à jour des schémas Drizzle si colonnes manquantes

### 5. Valider
- QA séquentielle complète (lint → test → tsc → build)
- Tous les tests existants passent (pas de régression)

### 6. Consigner
- Ligne log dans docs/coord-log.md (FIX/DONE/ALERTE/REJET)
- Mise à jour docs/coord-registry.md et docs/coord-tasks.md
- Mise à jour docs/etat-courant.md si pertinent

### 7. Répéter
- Le cycle suivant commence avec ce qui a été consigné
- Jamais relancer avec les mêmes erreurs

---
Statut : En vigueur
Dernière mise à jour : 2026-12-30