# Rapport — Vague hygiène 2/7 (revue et libération des locks `docs/lock-*.md`)

- **Agent** : sous-agent COORD1 (vague hygiène 2/7), modèle `opencode-go/mimo-v2.6-flash`
- **Périmètre d'écriture respecté** : uniquement 4 fichiers `docs/lock-*.md` + ce rapport
- **`docs/coord-tasks.md`** : lu en **lecture seule**, aucune écriture
- **Aucun `git commit`** ; seule commande git exécutée : `git status --porcelain` (lecture)
- **Fenêtre d'exécution** : 2026-12-30T17:46Z → 2026-12-30T18:05Z (heure de référence fournie : 17:40Z ; TTL 15 min)

---

## 1. FAITS

1. **Scan initial (17:46Z)** : 46 fichiers `docs/lock-*.md`. Extraction slug / tâche / cible / horodatage / statut / owner pour chacun.
2. **4 verrous révoqués** (conditions (a)+(b) vérifiées, statut re-relu juste avant chaque édition) :
   - `lock-audit-c411-seed-demo.md` — révoqué à 18:02:13Z
   - `lock-audit-c411-schema-webhooks.md` — révoqué à 18:02:13Z
   - `lock-audit-c411-barre-navigation.md` — révoqué à 18:02:13Z
   - `lock-audit-23vr-init-diffusion.md` — révoqué à 18:03:28Z (âge 87 min)
   - Chaque édition : `statut` → `libéré` + ligne `libéré par COORD1 — TTL 15 min dépassé, tâche non EN_COURS — <ISO8601 UTC Z>` + note sur l'horodatage conservé. **Aucun fichier lock supprimé.**
3. **Purge concurrente majeure pendant l'exécution** (pas par moi) : 46 locks (17:46Z) → 15 (17:55Z) → 10 (17:59Z) → 14 (18:04Z, après mes 4 révocations et de nouvelles créations). `git status` : **~77 suppressions trackées (` D`)** + suppressions non trackées sans trace.
   - **Locks sur tâches `EN_COURS` emportés par la purge** : `lock-t024-limiteur-multi-instance`, `lock-t025-migration-doublon-0022`, `lock-t041`, `lock-t047-documents-stockage-p2`, `lock-t048e-limiteur-api-publique`, `lock-t048g-m3d7-openreplay` — **non supprimés par moi**, disparus du disque entre 17:46Z et 18:04Z.
   - **Locks `A_FAIRE` éligibles à la révocation mais disparus avant édition** : `lock-t046a-bouton-deconnexion`, `lock-t046b-banniere-consentement` (00:00:00.000Z), `lock-t048d-commandes-paiement` (00:00:00.000Z), `lock-t045-rembourser`, `lock-t048a-licence-verifier`, `lock-t048b-brevo-secret` (tâche BLOQUE) — purgés par le nettoyage concurrent.
   - Cette purge correspond au bug corrigé en cours par **COORD1-vague3** via `lock-t026-clean-locks-exemption.md` (« ne jamais purger le lock d'une tâche EN_COURS ou BLOQUE »).
4. **Locks créés pendant l'exécution** : `lock-audit-3ouu-materiel-route`, `lock-audit-hdz4-dons`, `lock-t048g-m3d7-openreplay`, `lock-t026-clean-locks-exemption`, re-lock `lock-t042-diffusion` (18:00:54Z), réapparition `lock-t047-compose-413`, `lock-audit-23vr-init-diffusion`, `lock-t007-correction-auth` (staged puis disparu).
5. **`coord-tasks.md` a évolué pendant l'exécution** (lu à 17:46Z puis re-vérifié) : T-025 alignée `EN_COURS`, T-048g → `EN_COURS` (m3d7), T-048e owner arbitré (GO unique), T-048f → GO 2983 avec lock concurrent l79q signalé.

---

## 2. TABLEAUX

### 2.1 Locks révoqués (conditions (a)+(b) réunies)

| Lock                               | Horodatage / âge                                            | Statut lock          | Statut tâche (coord-tasks)                    | Action                                            |
| ---------------------------------- | ----------------------------------------------------------- | -------------------- | --------------------------------------------- | ------------------------------------------------- |
| `lock-audit-c411-seed-demo`        | `19:55+01` = 18:55Z → **futur aberrant** (âge réel inconnu) | `locké` → **libéré** | aucune tâche correspondante (audit hors file) | **RÉVOQUÉ 18:02:13Z**, horodatage conservé + note |
| `lock-audit-c411-schema-webhooks`  | `19:55+01` futur                                            | `locké` → **libéré** | aucune tâche                                  | **RÉVOQUÉ 18:02:13Z**, idem                       |
| `lock-audit-c411-barre-navigation` | `19:55+01` futur                                            | `locké` → **libéré** | aucune tâche                                  | **RÉVOQUÉ 18:02:13Z**, idem                       |
| `lock-audit-23vr-init-diffusion`   | `16:36:00Z` → **87 min**                                    | `locké` → **libéré** | aucune tâche (audit repli)                    | **RÉVOQUÉ 18:03:28Z**                             |

### 2.2 Locks `locké` signalés **sans y toucher** (tâche `EN_COURS` → « stale à confirmer auprès du owner »)

| Lock                                   | Âge                                   | Statut tâche      | Owner                      | Observation                                                                                                      |
| -------------------------------------- | ------------------------------------- | ----------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `lock-t048f-webhooks-universign-route` | 17:37:01Z → **27 min**                | T-048f `EN_COURS` | coord-20261230-014927-l79q | stale >15 min — confirmer auprès du owner                                                                        |
| `lock-t048f-universign-webhook`        | 17:45Z → **19 min**                   | T-048f `EN_COURS` | coord-20261230-015321-2983 | stale >15 min — **double attribution T-048f** (l79q vs 2983) à trancher                                          |
| `lock-t048c-panier-commander-r3x9`     | début `18:40:00Z` → **futur +43 min** | T-048c `EN_COURS` | coord-20261230-014651-r3x9 | non révocable (EN_COURS) ; horodatage futur noté                                                                 |
| `lock-t047-compose-413`                | pris `18:45:00Z` → **futur +54 min**  | T-047 `EN_COURS`  | COORD1-vague3              | non révocable (EN_COURS) ; horodatage futur noté ; conflit de périmètre avec l'ex-lock t047-documents déjà purgé |

### 2.3 Locks conservés (condition (a) ou (b) non réunie)

| Lock                                                                                                          | Âge                             | Statut tâche                                                                                             | Décision                                                                                        |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `lock-t026-clean-locks-exemption`                                                                             | `19:05:00Z` → **futur +65 min** | T-026 `FAIT` dans la file, **mais mission active COORD1-vague3** (correctif P1 `scripts/clean-locks.ts`) | **Non révoqué** (dérogation motivée — voir Q1)                                                  |
| `lock-t042-diffusion`                                                                                         | `18:00:54Z` → 3 min             | T-042 `FAIT`                                                                                             | Conservé : âge < 15 min → **révocable dès 18:15:54Z** (re-lock sur tâche FAIT = stale probable) |
| `lock-audit-hdz4-dons`                                                                                        | `17:53:59Z` → 10 min            | aucune tâche (audit)                                                                                     | Conservé : âge < 15 min → **révocable dès 18:08:59Z**                                           |
| `lock-audit-3ouu-questionnaires-route`, `lock-audit-3ouu-cotisations-route`, `lock-audit-3ouu-materiel-route` | —                               | libérés par leurs owners                                                                                 | Aucune action                                                                                   |

### 2.4 Horodatages aberrants / futurs signalés (aucune réécriture d'histoire)

| Lock(s)                                                                                                                                  | Anomalie                                                  | Traitement                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `c411-*` (19:10+01 et 19:55+01 = 18:10Z/18:55Z)                                                                                          | futur de +30 à +75 min                                    | 4 locks encore `locké` au scan : dont **3 révoqués** avec note (horodatage d'origine conservé, âge réel inconnu) ; ceux déjà `libéré` par leurs owners : **notés seulement** |
| `lock-t046b`, `lock-t048d` (et `lock-t048c` ANNULÉ)                                                                                      | `00:00:00.000Z`                                           | **disparus du disque avant édition** (purge concurrente) → notés, non corrigés                                                                                               |
| `lock-t048c-panier-commander-r3x9` (`18:40:00Z`), `lock-t047-compose-413` (`18:45:00Z`), `lock-t026-clean-locks-exemption` (`19:05:00Z`) | futur                                                     | tâches `EN_COURS` / mission active → **notés seulement**                                                                                                                     |
| `lock-audit-env-postfix`, `lock-audit-validation-postfix` (`18:43:01/04` local = 17:43Z)                                                 | 3 min après l'heure de référence 17:40Z (bruit d'horloge) | non révoqués (âge < 15 min à mon évaluation) ; **disparus ensuite** par purge                                                                                                |

---

## 3. PREUVES

- **Édition 1-3 (18:02:13Z)** — remplacement de la ligne de statut puis vérification `grep statut` immédiate (3 fichiers encore `locké` à 18:02:13Z juste avant édition) :
  - `docs/lock-audit-c411-seed-demo.md:6` : `- **statut** : \`locké\``→`libéré`+`libéré par COORD1 — TTL 15 min dépassé, tâche non EN_COURS — 2026-12-30T18:02:13Z`
  - `docs/lock-audit-c411-schema-webhooks.md:6` : idem
  - `docs/lock-audit-c411-barre-navigation.md:7` : idem
- **Édition 4 (18:03:28Z)** — `docs/lock-audit-23vr-init-diffusion.md:7` : `- statut : locké` → `libéré` + ligne COORD1 + note âge 87 min (statut re-relu `locké` 1 seconde avant édition).
- **Vérification finale (18:04Z)** : `grep statut` sur les 14 locks présents → les 4 cibles affichent `libéré` avec la ligne COORD1 ; aucun autre lock `locké > 15 min` sur tâche non `EN_COURS`.
- **Inventaire** : glob `docs/lock-*.md` : 46 (17:46Z) → 15 (17:55Z) → 10 (17:59Z) → 14 (18:04Z).
- **Purge** : `git status --porcelain -- docs/lock-*.md` (18:00:04Z) : ~77 entrées ` D` (ex. `lock-t024`, `lock-t025`, `lock-t035`, `lock-t048b-brevo-quota-cle-interne`…), 2 `A` (`lock-t007-correction-auth`, `lock-t047-compose-413`), ~16 `??`.
- **Lecture seule coord-tasks** : 2 lectures (17:46Z, 17:57Z), 0 écriture.

---

## 4. AUCUN COMMIT

Confirmé : **aucun `git commit` / `git add` / `git checkout`** exécuté. Écritures limitées à 4 fichiers `docs/lock-*.md` + le présent rapport. Aucun fichier lock supprimé, aucun fichier hors `docs/lock-*.md` et rapport modifié.

---

## 5. RISQUES

1. **Environnement en churn continu** : la purge (bug `clean-locks` sur tâches EN_COURS/BLOQUE) supprime des locks actifs en ce moment même ; ce rapport sera partiellement obsolète à la minute. Le correctif `lock-t026-clean-locks-exemption` (COORD1-vague3) doit être priorisé.
2. **Révocation des 3 locks c411** : horodatage futur → âge réel inconnu, c411 **pourrait être en mission active** sur `src/db/seed-demo.ts`, `src/db/schema-webhooks.ts`, `src/components/barre-navigation.tsx` ; ré-lock conseillé si actif (audit lecture seule = risque de conflit faible, doublon de travail possible).
3. **Double attribution T-048f** (2983 GO COORD1 + l79q lock concurrent) non tranchée — je n'ai touché à aucun des deux locks.
4. **`lock-t042-diffusion`** : re-lock sur tâche `FAIT`, révocable dès 18:15:54Z — si personne ne l'ait fait, le prochain pass doit le libérer.
5. **Locks `EN_COURS` pursés** (t024, t025, t041, t047-documents, t048e-limiteur, t048g) : plus aucun verrou sur des fichiers en cours de modification (ex. `src/lib/limiteur.ts`, `drizzle/0022_*`) → risque de double prise jusqu'au correctif clean-locks.

---

## 6. PROCHAINE ACTION

1. Laisser COORD1-vague3 terminer le correctif `scripts/clean-locks.ts` (exemption EN_COURS/BLOQUE + mode sûr si fichier illisible) avant tout nouvel arbitrage de locks.
2. Réévaluer : `lock-audit-hdz4-dons` (dès 18:08:59Z), `lock-t042-diffusion` (dès 18:15:54Z), `lock-t026-clean-locks-exemption` (fin de mission COORD1-vague3), `lock-t048f-*` (owners l79q/2983, >15 min).
3. Après stabilisation : re-scan complet `docs/lock-*.md` + vérification que les tâches `EN_COURS` (T-024, T-025, T-041, T-047, T-048c, T-048e, T-048f, T-048g) ont à nouveau un lock valide.

---

## 7. QUESTIONS POUR COORD1

1. **Q1 — `lock-t026-clean-locks-exemption`** : je ne l'ai **pas** révoqué alors que (a) est rempli (horodatage futur 19:05Z) et que T-026 est `FAIT` dans la file : la mission est en réalité active (COORD1-vague3, correctif P1 sur `scripts/clean-locks.ts`). Confirmez-vous cette dérogation, ou faut-il re-lire (b) comme « mission dérivée = tâche correspondante » ?
2. **Q2 — 3 locks c411 révoqués** à horodatage futur (19:55+01) : validez-vous, ou faut-il les restaurer à l'identique si c411 confirme être en mission ?
3. **Q3 — T-048f** : owner unique à arbitrer (GO COORD1 → 2983 vs lock l79q sur la même route, tous deux >15 min).
4. **Q4 — T-048b (`BLOQUE`)** : ses deux locks ont disparu dans la purge avant toute décision de ma part ; l'arbitrage Q22-25 (23VR) est-il toujours en attente ?
5. **Q5 — Deuxième passage** : faut-il relancer une vague hygiène après déploiement du fix clean-locks ? À traiter alors : `t042` (FAIT/re-lock), `hdz4-dons`, et la re-vérification des 8 tâches `EN_COURS` sans lock.
6. **Q6 — Cause racine des horodatages** : `00:00:00.000Z` (t046b/t048d/t048c) et horodatages futurs (+30 à +75 min : c411, t026, t047, t048c) — à imposer en revue (validation d'horodatage à la création des locks) ?
