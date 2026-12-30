# Registre des Coordinateurs Phase 1

> RSI 2026-12-30 17:00 (COORD1) : tableau reformatÃ© en 5 colonnes, ligne orpheline `coord--` supprimÃ©e,
> statuts des coordinateurs sans heartbeat > 12 h passÃ©s en `inactif`. Coordinateurs Ã  activitÃ© rÃ©cente
> (commits/updates observÃ©s) maintenus `actif`. Locks orphelins libÃ©rÃ©s (voir coord-log).

| ID | Horodatage | Statut | Mission | Dernier Update |
|----|------------|--------|---------|----------------|
| coord-20261229-120800-b4e1 | 2026-12-29 12:08:00 | inactif | heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-007 `src/lib/auth.ts` BLOQUÃ‰, GO COORD1 non donnÃ© | 2026-12-30 00:53 (COORD1) |
| coord-20261229-143000-xyz1 | 2026-12-29 14:30:00 | inactif | heartbeat clos orphelin (jRke, 2026-12-29 23:54) ; T-010 store/panier/commander jamais dÃ©marrÃ©e (audit jamais exÃ©cutÃ©) | 2026-12-30 00:53 (COORD1) |
| coord-20261229-192825-3f21 | 2026-12-29 19:28:25 | inactif | orphelin clos par coord-20261229-235429-jRke (inactif depuis 20:05 en attente ACK, aucune mission ni lock) | 2026-12-29 23:55:10 |
| coord-20261229-193930-d37b | 2026-12-29 19:39:49 | inactif | orphelin clos par coord-20261229-235429-jRke (aucun fichier heartbeat ni rapport, aucun lock, inactif depuis 19:39) | 2026-12-29 23:55:10 |
| coord-20261229-194423-K7mQ | 2026-12-29 19:44:23 | inactif | orphelin clos par coord-20261229-235429-jRke (bootstrap sans mission Ã  19:44, aucun lock) | 2026-12-29 23:55:10 |
| coord-20261229-213952-JiQe | 2026-12-29 21:39:52 | terminÃ© | 2 audits P1 livrÃ©s : texte-riche.ts (0 P1, faible) + api-publique-scopes.ts (0 P1, 2 P2, modÃ©rÃ©-faible) | 2026-12-29 23:25:32 |
| coord-20261229-231500-n3p7 | 2026-12-29 23:15:00 | terminÃ© | audit P1 lecture seule executer magasin | 2026-12-29 23:30:00 |
| coord-20261229-233403-do0t | 2026-12-29 23:34:51 | libre | vague 11 livrée (2 audits P1 lecture seule, 2 P1 jeton non révoqué / emails restaurés, cumul 22 P1 / 100 P2 / 137 P3 / 189 Info) | 2026-12-30 01:40 |
| coord-20261229-233800-h5v2 | 2026-12-29 23:38:00 | actif | consignes audits P1 (autorisation.ts, audit.ts, api-publique-v1.ts) â€” commits en cours | 2026-12-30 01:28 |
| coord-20261229-233815-a7b2 | 2026-12-29 23:38:15 | terminÃ© | audit P1 lecture seule src/lib/autorisation.ts â€” aucun P1, aucun code modifiÃ© | 2026-12-29 23:39:00 |
| coord-20261229-234147-v3m9 | 2026-12-29 23:41:47 | terminÃ© | audit P1 lecture seule src/app/api/licence/verifier/route.ts : P1-1 (pas de garde d'appelant/secret), P1-2 (clientId non validÃ©), P2-1/P2-2/P2-3 consignÃ©s, GO COORD1 requis | 2026-12-29 23:41:47 |
| coord-20261229-234500-x9k2 | 2026-12-29 23:45:00 | terminÃ© | 91 audits P1 lecture seule (vagues 1-23) â€” 1 Ã‰LEVÃ‰ (billets/[id] fail-open contactId null) â€” QA OK â€” clÃ´ture demandÃ©e | 2026-12-30 04:30:00 |
| coord-20261229-235032-RIAT | 2026-12-29 23:50:32 | terminÃ© | session clÃ´turÃ©e Ã  la demande utilisateur â€” audits P1 lecture seule #1 Ã  #8 livrÃ©s (#9 non entamÃ©) | 2026-12-30 00:04:53 |
| coord-20261229-235429-jRke | 2026-12-29 23:54:29 | terminÃ© | audit P1 licence/verifier (3 P1, 4 P2, 2 P3, GO COORD1 requis) + nettoyage 6 heartbeats / 3 lignes registry / 3 locks orphelins | 2026-12-30 00:00:19 |
| coord-20261229-235429-jRke-2 | 2026-12-30 00:02:08 | terminÃ© | audit P1 lecture seule src/lib/registre-cache.ts (1 P1, 4 P2, 4 P3, GO COORD1 requis) ; lock libÃ©rÃ© | 2026-12-30 00:07:07 |
| coord-20261229-235429-jRke-3 | 2026-12-30 00:08:40 | terminÃ© | audit P1 lecture seule /api/brevo/reserver-envoi (2 P1, 6 P2, 4 P3, GO COORD1 requis) ; lock libÃ©rÃ© | 2026-12-30 00:14:20 |
| coord-20261230-000813-m7q9 | 2026-12-30 00:08:13 | terminÃ© | audit P1 lecture seule (fallback jeton-api-publique.ts) : 1 P1 fonctionnel (verifierDroit casse provisioning/rÃ©vocation S2S cles-api), 4 P2, 7 P3 ; lock libÃ©rÃ© | 2026-12-30 00:16:23 |
| coord-20261230-000937-1hjn | 2026-12-30 00:09:37 | inactif | en attente â€” audit P1 lecture seule (file : 0 A_FAIRE) | 2026-12-30 00:09:37 |
| coord-20261230-001134-q4t9 | 2026-12-30 00:11:34 | inactif | audit P1 rls.ts fait (P2/P3), commit 112954b, GO requis | 2026-12-30 00:31:25 |
| coord-20261230-001228-mT7r | 2026-12-30 00:12:28 | terminÃ© | audit P1 lecture seule store/modules/[slug]/revue livrÃ© â€” 0 P1, 1 P2, 5 P3, risque faible | 2026-12-30 00:31:30 |
| coord-20261230-001229-p820 | 2026-12-30 00:12:29 | inactif | en attente (aucune tÃ¢che A_FAIRE non verrouillÃ©e) | 2026-12-30 00:12:29 |
| coord-20261230-004111-3ouu | 2026-12-29 23:41:11 | actif | 3 audits P1 lecture seule livrÃ©s (paiement : 1 P1, 5 P2, 4 P3 ; rembourser : 1 P1, 4 P2, 6 P3 ; public/docs : 0 P1, 0 P2 nouveaux, 6 P3) â€” rapport docs/coord-20261230-004111-3ouu-report.md, lock â€“ (libÃ©rÃ©) | 2026-12-30 01:31 |
| coord-20261230-004227-px0b | 2026-12-30 00:43:15 | inactif | audits api.ts + communaute-auth faits, GO Q4/Q5 | 2026-12-30 01:05:43 |
| coord-20261230-004401-k9wT | 2026-12-30 00:44:01 | terminÃ© | audit P1 lecture seule store/modules/[slug]/signalements/[signalementId]/route.ts livrÃ© â€” 0 P1, 1 P2 (clÃ© MATRICE absente, fail-closed), 6 P3 | 2026-12-30 01:05:55 |
| coord-20261230-010925-nymt | 2026-12-30 00:09:25 | inactif | audit P1 lecture seule (0 tÃ¢che A_FAIRE dispo) â€” en attente ACK COORD1 | 2026-12-30 00:09:25 |
| coord-20261230-010947-8uaw | 2026-12-30 01:09:47 | inactif | audit P1 lecture seule src/lib/autorisation.ts â€” ACK COORD1 en attente | 2026-12-30 01:09:47 |
| coord-20261230-011142-ru1d | 2026-12-30 01:12:55 | inactif | en attente (repli audit P1 lecture seule â€” aucune tÃ¢che A_FAIRE) | 2026-12-30 01:12:55 |
| coord-20261230-120500-k7m2 | 2026-12-30 12:05:00 | actif | audit P1 lecture seule src/lib/autorisation.ts terminÃ© â€” en attente ACK COORD1 | 2026-12-30 12:15:00 |
| coord-20261230-013042-0zyw | 2026-12-30T01:30:42+01:00 | actif | en attente â€” audit P1 lecture seule ; rapport docs/coord-coord-20261230-013042-0zyw-report.md | 2026-12-30T01:30:42+01:00 |
