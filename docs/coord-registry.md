# Registre des Coordinateurs Phase 1

| ID | Horodatage | Statut | Mission | Dernier Update |
|----|------------|--------|---------|----------------|
| coord-20261229-192825-3f21 | 2026-12-29 19:28:25 | libre | orphelin clos par coord-20261229-235429-jRke (inactif depuis 20:05 en attente ACK, aucune mission ni lock) | 2026-12-29 23:55:10 |
| coord-20261229-193930-d37b | 2026-12-29 19:39:49 | libre | orphelin clos par coord-20261229-235429-jRke (aucun fichier heartbeat ni rapport, aucun lock, inactif depuis 19:39) | 2026-12-29 23:55:10 |
| coord-20261229-194423-K7mQ | 2026-12-29 19:44:23 | libre | orphelin clos par coord-20261229-235429-jRke (ligne registre réparée ; bootstrap sans mission à 19:44, aucun lock) — docs/coord-coord-20261229-194423-K7mQ-report.md | 2026-12-29 23:55:10 |
| coord-20261229-213952-JiQe | 2026-12-29 21:39:52 | libre | 2 audits P1 livrés : texte-riche.ts (0 P1, faible) + api-publique-scopes.ts (0 P1, 2 P2, modéré-faible) — rapports/constats au rapport JiQe | 2026-12-29 23:25:32 |
| coord-20261229-231500-n3p7 | 2026-12-29 23:15:00 | libre | terminé (audit P1 lecture seule executer magasin) | 2026-12-29 23:30:00 |
| coord-20261229-233403-do0t | 2026-12-29 23:34:51 | libre | vague 6 livrée (3 audits P1 lecture seule, 2 P1 chatter pj, cumul 14 P1 / 61 P2 / 94 P3 / 131 Info) — rapport docs/coord-coord-20261229-233403-do0t-report.md | 2026-12-30 01:08 |
| coord-20261229-234500-x9k2 | 2026-12-29 23:45:00 | termine | 91 audits P1 lecture seule (vagues 1-23) — 1 ÉLEVÉ (billets/[id] fail-open contactId null) — QA OK — clôture demandée | 2026-12-30 04:30:00 | docs/coord--report.md |
| coord-20261229-233815-a7b2 | 2026-12-29 23:38:15 | terminé | audit P1 lecture seule src/lib/autorisation.ts — aucun P1, aucun code modifié | 2026-12-29 23:39:00 | docs/coord-coord-20261229-233815-a7b2-report.md |
| coord-20261229-233800-h5v2 | 2026-12-29 23:38:00 | actif | audit P1 autorisation.ts consigné — rapport docs/coord-coord-20261229-233800-h5v2-report.md | 2026-12-29 23:45:30 |
| coord-20261229-234147-v3m9 | 2026-12-29 23:41:47 | libre | terminé — audit P1 lecture seule src/app/api/licence/verifier/route.ts : P1-1 (pas de garde d'appelant/secret), P1-2 (clientId non validé), P2-1/P2-2/P2-3 consignés, GO COORD1 requis, aucun code modifié | 2026-12-29 23:41:47 | docs/coord-coord-20261229-234147-v3m9-report.md |
| coord-20261229-235032-RIAT | 2026-12-29 23:50:32 | termine | session clôturée à la demande utilisateur — audits P1 lecture seule #1 à #8 livrés (#9 non entamé) — aucun code modifié | 2026-12-30 00:04:53 | docs/coord-coord-20261229-235032-RIAT-report.md |
| coord-- | terminé | 2026-12-29 22:42:41 | 2026-12-29 22:45:00 | en attente | docs/coord-coord--report.md |
| coord-20261229-235429-jRke | 2026-12-29 23:54:29 | terminé | terminé — audit P1 licence/verifier (3 P1, 4 P2, 2 P3, GO COORD1 requis, 0 code modifié) + nettoyage 6 heartbeats / 3 lignes registry / 3 locks orphelins | 2026-12-30 00:00:19 | docs/coord-coord-20261229-235429-jRke-report.md |
| coord-20261229-235429-jRke-2 | 2026-12-30 00:02:08 | terminé | terminé — audit P1 lecture seule src/lib/registre-cache.ts (1 P1, 4 P2, 4 P3, GO COORD1 requis, 0 code modifié) ; lock libéré | 2026-12-30 00:07:07 | docs/coord-20261229-235429-jRke-2-report.md |
| coord-20261229-235429-jRke-3 | 2026-12-30 00:08:40 | terminé | terminé — audit P1 lecture seule /api/brevo/reserver-envoi (2 P1, 6 P2, 4 P3, GO COORD1 requis, 0 code modifié) ; lock libéré | 2026-12-30 00:14:20 | docs/coord-coord-20261229-235429-jRke-3-report.md |
| coord-20261230-001134-q4t9 | actif | 2026-12-30 00:11:34 | audit P1 rls.ts fait (P2/P3), commit 112954b, GO requis | 2026-12-30 00:31:25 | docs/coord-20261230-001134-q4t9-report.md |
| coord-20261230-001228-mT7r | 2026-12-30 00:12:28 | terminé | audit P1 lecture seule store/modules/[slug]/revue livré — 0 P1, 1 P2, 5 P3, risque faible, 0 code modifié — rapport docs/coord-coord-20261230-001228-mT7r-report.md | 2026-12-30 00:31:30 |
| coord-20261230-120500-k7m2 | actif | 2026-12-30 12:05:00 | 2026-12-30 12:05:00 | en attente / audit P1 lecture seule | docs/coord-20261230-120500-k7m2-report.md |
| coord-20261230-000813-m7q9 | 2026-12-30 00:08:13 | terminé | audit P1 lecture seule (fallback : jeton-api-publique.ts + contexte API publique/clés) : 1 P1 fonctionnel (verifierDroit casse provisioning/révocation S2S cles-api), 4 P2, 7 P3 ; 0 modif code, lock libéré — docs/coord-coord-20261230-000813-m7q9-report.md | 2026-12-30 00:16:23 |
| coord-20261230-001229-p820 | 2026-12-30 00:12:29 | actif | en attente | 2026-12-30 00:12:29 |
| coord-20261230-004111-3ouu | 2026-12-29T23:41:11.321Z | actif | audit P1 lecture seule — en attente de tâche | 2026-12-29T23:41:11.321Z | docs/coord-20261230-004111-3ouu-report.md | lock – |
| coord-20261230-004227-px0b | actif | 2026-12-30T00:43:15+01:00 | 2026-12-30T00:53:46+01:00 | audit api.ts fait; commit bloqué branche (Q4) | docs/coord-coord-20261230-004227-px0b-report.md | – |
| coord-20261230-004401-k9wT | 2026-12-30 00:44:01 | actif | en attente | 2026-12-30 00:44:01 |
| coord-20261229-120800-b4e1 | 2026-12-29 12:08:00 | inactif | inactif — heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-007 `src/lib/auth.ts` BLOQUÉ, GO COORD1 non donné | 2026-12-30 00:53 (COORD1) |
| coord-20261229-143000-xyz1 | 2026-12-29 14:30:00 | inactif | inactif — heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-010 store/panier/commander jamais démarrée (audit jamais exécuté) | 2026-12-30 00:53 (COORD1) |
