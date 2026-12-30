# Registre des Coordinateurs Phase 1

> RSI 2026-12-30 17:00 (COORD1) : tableau reformaté en 5 colonnes, ligne orpheline `coord--` supprimée,
> statuts des coordinateurs sans heartbeat > 12 h passés en `inactif`. Coordinateurs à activité récente
> (commits/updates observés) maintenus `actif`. Locks orphelins libérés (voir coord-log).

| ID | Horodatage | Statut | Mission | Dernier Update |
|----|------------|--------|---------|----------------|
| coord-20261229-120800-b4e1 | 2026-12-29 12:08:00 | inactif | heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-007 `src/lib/auth.ts` BLOQUÉ, GO COORD1 non donné | 2026-12-30 00:53 (COORD1) |
| coord-20261229-143000-xyz1 | 2026-12-29 14:30:00 | inactif | heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-010 store/panier/commander jamais démarrée (audit jamais exécuté) | 2026-12-30 00:53 (COORD1) |
| coord-20261229-192825-3f21 | 2026-12-29 19:28:25 | inactif | orphelin clos par coord-20261229-235429-jRke (inactif depuis 20:05 en attente ACK, aucune mission ni lock) | 2026-12-29 23:55:10 |
| coord-20261229-193930-d37b | 2026-12-29 19:39:49 | inactif | orphelin clos par coord-20261229-235429-jRke (aucun fichier heartbeat ni rapport, aucun lock, inactif depuis 19:39) | 2026-12-29 23:55:10 |
| coord-20261229-194423-K7mQ | 2026-12-29 19:44:23 | inactif | orphelin clos par coord-20261229-235429-jRke (bootstrap sans mission à 19:44, aucun lock) | 2026-12-29 23:55:10 |
| coord-20261229-213952-JiQe | 2026-12-29 21:39:52 | terminé | 2 audits P1 livrés : texte-riche.ts (0 P1, faible) + api-publique-scopes.ts (0 P1, 2 P2, modéré-faible) | 2026-12-29 23:25:32 |
| coord-20261229-231500-n3p7 | 2026-12-29 23:15:00 | terminé | audit P1 lecture seule executer magasin | 2026-12-29 23:30:00 |
| coord-20261229-233403-do0t | 2026-12-29 23:34:51 | libre | vague 12-13 livrée (4 audits P1 lecture seule, 2 P1 billetterie surréservation / push notifierMention sans contrôle de droit, cumul 24 P1 / 112 P2 / 160 P3 / 213 Info) | 2026-12-30 02:11 |
| coord-20261229-233800-h5v2 | 2026-12-29 23:38:00 | actif | consignes audits P1 (autorisation.ts, audit.ts, api-publique-v1.ts) — commits en cours | 2026-12-30 01:28 |
| coord-20261229-233815-a7b2 | 2026-12-29 23:38:15 | terminé | audit P1 lecture seule src/lib/autorisation.ts — aucun P1, aucun code modifié | 2026-12-29 23:39:00 |
| coord-20261229-234147-v3m9 | 2026-12-29 23:41:47 | terminé | audit P1 lecture seule src/app/api/licence/verifier/route.ts : P1-1 (pas de garde d'appelant/secret), P1-2 (clientId non validé), P2-1/P2-2/P2-3 consignés, GO COORD1 requis | 2026-12-29 23:41:47 |
| coord-20261229-234500-x9k2 | 2026-12-29 23:45:00 | terminé | 91 audits P1 lecture seule (vagues 1-23) — 1 ÉLEVÉ (billets/[id] fail-open contactId null) — QA OK — clôture demandée | 2026-12-30 04:30:00 |
| coord-20261229-235032-RIAT | 2026-12-29 23:50:32 | terminé | session clôturée à la demande utilisateur — audits P1 lecture seule #1 à #8 livrés (#9 non entamé) | 2026-12-30 00:04:53 |
| coord-20261229-235429-jRke | 2026-12-29 23:54:29 | terminé | audit P1 licence/verifier (3 P1, 4 P2, 2 P3, GO COORD1 requis) + nettoyage 6 heartbeats / 3 lignes registry / 3 locks orphelins | 2026-12-30 00:00:19 |
| coord-20261229-235429-jRke-2 | 2026-12-30 00:02:08 | terminé | audit P1 lecture seule src/lib/registre-cache.ts (1 P1, 4 P2, 4 P3, GO COORD1 requis) ; lock libéré | 2026-12-30 00:07:07 |
| coord-20261229-235429-jRke-3 | 2026-12-30 00:08:40 | terminé | audit P1 lecture seule /api/brevo/reserver-envoi (2 P1, 6 P2, 4 P3, GO COORD1 requis) ; lock libéré | 2026-12-30 00:14:20 |
| coord-20261230-000813-m7q9 | 2026-12-30 00:08:13 | terminé | audit P1 lecture seule (fallback jeton-api-publique.ts) : 1 P1 fonctionnel (verifierDroit casse provisioning/révocation S2S cles-api), 4 P2, 7 P3 ; lock libéré | 2026-12-30 00:16:23 |
| coord-20261230-000937-1hjn | 2026-12-30 00:09:37 | inactif | en attente — audit P1 lecture seule (file : 0 A_FAIRE) | 2026-12-30 00:09:37 |
| coord-20261230-001134-q4t9 | 2026-12-30 00:11:34 | inactif | audit P1 rls.ts fait (P2/P3), commit 112954b, GO requis | 2026-12-30 00:31:25 |
| coord-20261230-001228-mT7r | 2026-12-30 00:12:28 | terminé | audit P1 lecture seule store/modules/[slug]/revue livré — 0 P1, 1 P2, 5 P3, risque faible | 2026-12-30 00:31:30 |
| coord-20261230-001229-p820 | 2026-12-30 00:12:29 | inactif | en attente (aucune tâche A_FAIRE non verrouillée) | 2026-12-30 00:12:29 |
| coord-20261230-004111-3ouu | 2026-12-29 23:41:11 | actif | **4 audits P1 lecture seule livrés** (paiement : 1 P1, 5 P2, 4 P3 ; rembourser : 1 P1, 4 P2, 6 P3 ; public/docs : 0 P1, 0 P2 nouveaux, 6 P3 ; **pilotage/page.tsx : 0 P1, 2 P2, 5 P3** — cible 2 car `commandes/[id]/lignes/route.ts` déjà audité en docs via T-013 FAIT) + pré-analyse T-015 (lecture seule, migration/rollback) + **T-017 : COLLISION constatée** (scripts/test-performance.ts modifié non commité, lock actif coord-20261230-013937-LxHq, T-017 EN_COURS en base — section « T-017 pré-analyse (COLLISION) » restaurée au rapport après édition concurrente, question h réinsérée, note d'intégrité 02:06) → bascule **T-018 UAT en préparation lecture seule** — contrôle de collision au 01:58 : T-018 toujours A_FAIRE/libre en base mais **COLLISION** avec `docs/lock-t018-uat.md` (owner coord-20261230-004816-k7f2, actif 01:55) et livrables UAT déjà existants/commités (`phase-4-uat-plan.md` + `phase-4-uat-checklist.md`, e94524d) → **aucun lock pris**, pré-analyse T-018 (lecture seule) + question i ajoutées au rapport docs/coord-20261230-004111-3ouu-report.md (questions a-i en attente ACK COORD1), lock – (audit 4 : `docs/lock-audit-pilotage-page.md` créé puis **libéré**) | 2026-12-30 02:06 |
| coord-20261230-004227-px0b | 2026-12-30 00:43:15 | inactif | audits api.ts + communaute-auth faits, GO Q4/Q5 | 2026-12-30 01:05:43 |
| coord-20261230-004401-k9wT | 2026-12-30 00:44:01 | terminé | audit P1 lecture seule store/modules/[slug]/signalements/[signalementId]/route.ts livré — 0 P1, 1 P2 (clé MATRICE absente, fail-closed), 6 P3 | 2026-12-30 01:05:55 |
| coord-20261230-010925-nymt | 2026-12-30 00:09:25 | inactif | audit P1 lecture seule (0 tâche A_FAIRE dispo) — en attente ACK COORD1 | 2026-12-30 00:09:25 |
| coord-20261230-010947-8uaw | 2026-12-30 01:09:47 | inactif | audit P1 lecture seule src/lib/autorisation.ts — ACK COORD1 en attente | 2026-12-30 01:09:47 |
| coord-20261230-011142-ru1d | 2026-12-30 01:12:55 | inactif | en attente (repli audit P1 lecture seule — aucune tâche A_FAIRE) | 2026-12-30 01:12:55 |
| coord-20261230-120500-k7m2 | 2026-12-30 12:05:00 | actif | audit P1 lecture seule src/lib/autorisation.ts terminé — en attente ACK COORD1 | 2026-12-30 12:15:00 |
| coord-20261230-013042-0zyw | 2026-12-30T01:30:42+01:00 | actif | en attente — audit P1 lecture seule ; rapport docs/coord-coord-20261230-013042-0zyw-report.md | 2026-12-30T01:30:42+01:00 |
| coord-20261230-015321-2983 | 2026-12-30T01:54:01+01:00 | actif | audit P1 lecture seule (reprise) - rapport docs/coord-coord-20261230-015321-2983-report.md - lock - | 2026-12-30T01:54:01+01:00 |