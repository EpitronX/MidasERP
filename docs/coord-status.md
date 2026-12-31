# Statut coordination — 2026-12-31T02:48:03.083Z

| Métrique | Valeur |
|---|---|
| RAM libre | 7546 MB |
| Slots cible (RAM) | 10 |
| Slots actifs | 45 / 10 |
| Locks actifs | 59 |
| Locks orphelins | 191 |
| Tâches A_FAIRE libres | 17 |
| ACK manquants | 1 |
| QA en cours | NON |
| Dernière MAJ | 2026-12-31T02:48:03.083Z |

> Généré automatiquement par `scripts/coord-status.ts`

<!-- polling:debut -->
## Dérives détectées (polling)

| Type | Cible | Détail |
|---|---|---|
| `heartbeats-stale` | coord-20261229-192825-3f21, coord-20261229-194423-K7mQ, coord-20261229-233800-h5v2, coord-20261230-001134-q4t9, coord-20261230-013042-0zyw, coord-20261230-025001-9hol, coord-20261230-153132-hdz4, coord-20261230-160427-ff3b, coord-20261230-160428-7k2m, coord-20261230-160429-4b17, coord-20261230-160431-c411, coord-20261230-161304-23VR, coord-20261230-201521-4950, coord-vague1-cloture, phase1-heartbeat-20261230-140512-a1b2, coord-20261230-002801-v8pj, coord-20261230-003650-6135, coord-20261230-004111-3ouu, coord-20261230-004816-k7f2, coord-20261230-004853-y9ra, coord-20261230-005219-77u4, coord-20261230-010210-cvc4, coord-20261230-010218-f7e6, coord-20261230-010236-bng9, coord-20261230-011719-310d, coord-20261230-012939-z4a4, coord-20261230-013042-0zyw, coord-20261230-013608-gqef, coord-20261230-013902-nluo, coord-20261230-013937-LxHq, coord-20261230-014315-Wdr6, coord-20261230-014651-r3x9, coord-20261230-014840-s52k, coord-20261230-014900-w4n7, coord-20261230-014917-e9ad, coord-20261230-014927-l79q, coord-20261230-014953-22s8, coord-20261230-014953-g2xx, coord-20261230-015111-2qh2, coord-20261230-015200-h4d9, coord-20261230-015321-2983, coord-20261230-015455-v0hf, coord-20261230-015524-dkfe, coord-20261230-020354-r9en, coord-20261230-024925-m3r9, coord-20261230-025001-9hol, coord-20261230-025006-m3d7, coord-20261230-025258-k9t4, coord-20261230-125747-k3m9, coord-20261230-130003-4035, coord-20261230-133014-az2a, coord-20261230-135708-9swh, coord-20261230-140008-m7wq, coord-20261230-144137-efje, coord-coord-20261230-154130-2783 | 55/55 heartbeat(s) sans MAJ depuis 120 s |
| `lock-orphelin` | lock-audit-23vr-bouton-revocation-cle.md | owner absent du lock |
| `lock-orphelin` | lock-audit-4b17-preferences-notifications.md | owner coord-20261230-160429-4b17 sans heartbeat actif |
| `lock-orphelin` | lock-audit-ff3b-ack-monitor.md | owner absent du lock |
| `lock-orphelin` | lock-audit-ff3b-pages-publiques.md | owner absent du lock |
| `lock-orphelin` | lock-c1-modules-page-garde.md | owner `COORD1-vague5` sans heartbeat actif |
| `lock-orphelin` | lock-champversion-echange-form.md | owner COORD1-vague4 sans heartbeat actif |
| `lock-orphelin` | lock-champversion-financement-form.md | owner COORD1-vague4 sans heartbeat actif |
| `lock-orphelin` | lock-champversion-paiement-form.md | owner COORD1-vague4 sans heartbeat actif |
| `lock-orphelin` | lock-drizzle.md | owner COORD1 sans heartbeat actif |
| `lock-orphelin` | lock-p1b-materiel-form-version.md | owner COORD1-vague4 sans heartbeat actif |
| `lock-orphelin` | lock-t024-limiteur-multi-instance.md | owner k3m9 sans heartbeat actif |
| `lock-orphelin` | lock-t025-migration-doublon-0022.md | owner T-025 sans heartbeat actif |
| `lock-orphelin` | lock-t056.md | owner coord-20261230-135708-9swh sans heartbeat actif |
| `lock-orphelin` | lock-t084v1-echanges.md | owner COORD1-vague7 sans heartbeat actif |
| `lock-orphelin` | lock-t084v1-materiel-lieux.md | owner COORD1-vague7 sans heartbeat actif |
| `lock-orphelin` | lock-t084v1-pages-publiques.md | owner absent du lock |
| `lock-orphelin` | lock-t084v2-budget-fin.md | owner COORD1-vague7 sans heartbeat actif |
| `lock-orphelin` | lock-t085-store-signalements.md | owner coord-20261230-160431-c411 sans heartbeat actif |
| `lock-orphelin` | lock-t088-idSchema-consolidation.md | owner absent du lock |
| `lock-orphelin` | lock-t089-gardes-nouveau.md | owner absent du lock |
| `parallelisme` | phase1-coord-registry.md | 45 agents actifs > slots_cible 10 (RAM 7457 MB) |
| `horodatage` | phase1-coord-log.md | 9 horodatage(s) non-UTC (ex. T01:24:41+01:00) |
| `horodatage` | lock-audit-3ouu-mouvements-route.md | 2 horodatage(s) non-UTC (ex. T19:30:00+01:00) |
| `horodatage` | lock-audit-c411-adherents-route.md | 3 horodatage(s) non-UTC (ex. T18:10:00+01:00) |
| `horodatage` | lock-audit-c411-api-docs.md | 2 horodatage(s) non-UTC (ex. T19:10:00+01:00) |
| `horodatage` | lock-audit-c411-artistes-route.md | 3 horodatage(s) non-UTC (ex. T18:10:00+01:00) |
| `horodatage` | lock-audit-c411-badge-mentions.md | 2 horodatage(s) non-UTC (ex. T22:00:00+01:00) |
| `horodatage` | lock-audit-c411-badge-midaserp.md | 3 horodatage(s) non-UTC (ex. T22:00:00+01:00) |
| `horodatage` | lock-audit-c411-barre-navigation.md | 3 horodatage(s) non-UTC (ex. T19:55:00+01:00) |
| `horodatage` | lock-audit-c411-bouton-feedback.md | 2 horodatage(s) non-UTC (ex. T21:20:00+01:00) |
| `horodatage` | lock-audit-c411-bouton-suppression.md | 2 horodatage(s) non-UTC (ex. T21:20:00+01:00) |
| `horodatage` | lock-audit-c411-chatter-mentions.md | 2 horodatage(s) non-UTC (ex. T19:10:00+01:00) |
| `horodatage` | lock-audit-c411-chatter-stockage.md | 2 horodatage(s) non-UTC (ex. T17:30:00+01:00) |
| `horodatage` | lock-audit-c411-db-schema.md | 2 horodatage(s) non-UTC (ex. T19:10:00+01:00) |
| `horodatage` | lock-audit-c411-diffusion-calcul.md | 2 horodatage(s) non-UTC (ex. T16:55:00+01:00) |
| `horodatage` | lock-audit-c411-diffusion.md | 2 horodatage(s) non-UTC (ex. T17:30:00+01:00) |
| `horodatage` | lock-audit-c411-expiration-pages.md | 2 horodatage(s) non-UTC (ex. T16:55:00+01:00) |
| `horodatage` | lock-audit-c411-installateur-pwa.md | 2 horodatage(s) non-UTC (ex. T20:40:00+01:00) |
| `horodatage` | lock-audit-c411-materiel-route.md | 2 horodatage(s) non-UTC (ex. T18:10:00+01:00) |
| `horodatage` | lock-audit-c411-modeles-questionnaires.md | 2 horodatage(s) non-UTC (ex. T16:55:00+01:00) |
| `horodatage` | lock-audit-c411-modules-capacites.md | 2 horodatage(s) non-UTC (ex. T16:55:00+01:00) |
| `horodatage` | lock-audit-c411-modules-sandbox.md | 2 horodatage(s) non-UTC (ex. T17:30:00+01:00) |
| `horodatage` | lock-audit-c411-mouvements-route.md | 3 horodatage(s) non-UTC (ex. T18:10:00+01:00) |
| `horodatage` | lock-audit-c411-pages-gardes.md | 2 horodatage(s) non-UTC (ex. T18:45:00+01:00) |
| `horodatage` | lock-audit-c411-palette-commande.md | 2 horodatage(s) non-UTC (ex. T21:20:00+01:00) |
| `horodatage` | lock-audit-c411-pied-page-legal.md | 3 horodatage(s) non-UTC (ex. T22:00:00+01:00) |
| `horodatage` | lock-audit-c411-sante.md | 2 horodatage(s) non-UTC (ex. T16:40:00+01:00) |
| `horodatage` | lock-audit-c411-schema-webhooks.md | 4 horodatage(s) non-UTC (ex. T19:55:00+01:00) |
| `horodatage` | lock-audit-c411-scripts-coord.md | 2 horodatage(s) non-UTC (ex. T19:10:00+01:00) |
| `horodatage` | lock-audit-c411-seed-demo.md | 4 horodatage(s) non-UTC (ex. T19:55:00+01:00) |
| `horodatage` | lock-audit-c411-selecteur-langue.md | 2 horodatage(s) non-UTC (ex. T21:20:00+01:00) |
| `horodatage` | lock-audit-c411-selecteur-photos.md | 2 horodatage(s) non-UTC (ex. T20:40:00+01:00) |
| `horodatage` | lock-audit-c411-suivi-erreurs-client.md | 2 horodatage(s) non-UTC (ex. T20:40:00+01:00) |
| `horodatage` | lock-audit-c411-suivi-ux-client.md | 2 horodatage(s) non-UTC (ex. T20:40:00+01:00) |
| `horodatage` | lock-audit-c411-sweep-fetch-timeout.md | 3 horodatage(s) non-UTC (ex. T22:00:00+01:00) |
| `horodatage` | lock-audit-c411-traduction.md | 2 horodatage(s) non-UTC (ex. T17:30:00+01:00) |
| `horodatage` | lock-audit-env-postfix.md | 1 horodatage(s) non-UTC (ex. T18:40:00+01:00) |
| `horodatage` | lock-audit-ff3b-ack-monitor.md | 1 horodatage(s) non-UTC (ex. T00:47:45+01:00) |
| `horodatage` | lock-audit-ff3b-pages-publiques.md | 2 horodatage(s) non-UTC (ex. T22:59:00+01:00) |
| `horodatage` | lock-audit-hdz4-admin-modules.md | 2 horodatage(s) non-UTC (ex. T15:31:32+01:00) |
| `horodatage` | lock-audit-hdz4-billets-entree.md | 1 horodatage(s) non-UTC (ex. T20:37:33+01:00) |
| `horodatage` | lock-audit-hdz4-brevo.md | 1 horodatage(s) non-UTC (ex. T23:19:26+01:00) |
| `horodatage` | lock-audit-hdz4-budget-racine.md | 2 horodatage(s) non-UTC (ex. T21:04:05+01:00) |
| `horodatage` | lock-audit-hdz4-configuration-initiale.md | 1 horodatage(s) non-UTC (ex. T20:17:15+01:00) |
| `horodatage` | lock-audit-hdz4-contacts-export.md | 1 horodatage(s) non-UTC (ex. T21:04:05+01:00) |
| `horodatage` | lock-audit-hdz4-diffusion.md | 1 horodatage(s) non-UTC (ex. T20:17:15+01:00) |
| `horodatage` | lock-audit-hdz4-dons.md | 2 horodatage(s) non-UTC (ex. T18:53:59+01:00) |
| `horodatage` | lock-audit-hdz4-mes-abonnements.md | 2 horodatage(s) non-UTC (ex. T18:53:59+01:00) |
| `horodatage` | lock-audit-hdz4-modules-actifs-executer.md | 2 horodatage(s) non-UTC (ex. T15:31:32+01:00) |
| `horodatage` | lock-audit-hdz4-parametres-financiers.md | 1 horodatage(s) non-UTC (ex. T19:16:04+01:00) |
| `horodatage` | lock-audit-hdz4-prospection-messages.md | 1 horodatage(s) non-UTC (ex. T21:04:05+01:00) |
| `horodatage` | lock-audit-hdz4-recherche-entreprises.md | 1 horodatage(s) non-UTC (ex. T20:17:15+01:00) |
| `horodatage` | lock-audit-hdz4-releves-bancaires.md | 2 horodatage(s) non-UTC (ex. T15:31:32+01:00) |
| `horodatage` | lock-audit-hdz4-sav-quota.md | 2 horodatage(s) non-UTC (ex. T18:53:59+01:00) |
| `horodatage` | lock-audit-hdz4-validation.md | 1 horodatage(s) non-UTC (ex. T23:43:09+01:00) |
| `horodatage` | lock-audit-m3d7-public-lieux-route.md | 2 horodatage(s) non-UTC (ex. T16:10:34+01:00) |
| `horodatage` | lock-audit-v0hf-budget-id.md | 1 horodatage(s) non-UTC (ex. T16:14:19+01:00) |
| `horodatage` | lock-audit-v0hf-materiel-id-route.md | 3 horodatage(s) non-UTC (ex. T21:00:19+01:00) |
| `horodatage` | lock-audit-v0hf-store-route.md | 3 horodatage(s) non-UTC (ex. T16:10:00+01:00) |
| `horodatage` | lock-audit-validation-postfix.md | 1 horodatage(s) non-UTC (ex. T18:40:00+01:00) |
| `horodatage` | lock-c4-releve-import-rapport.md | 1 horodatage(s) non-UTC (ex. T00:00:00+01:00) |
| `horodatage` | lock-champversion-mouvement-form.md | 2 horodatage(s) non-UTC (ex. T23:29:43+01:00) |
| `horodatage` | lock-e3-releve-csv.md | 2 horodatage(s) non-UTC (ex. T00:45:30+01:00) |
| `horodatage` | lock-p1-contacts-pages-garde.md | 1 horodatage(s) non-UTC (ex. T00:40:00+01:00) |
| `horodatage` | lock-p1-support-pages-garde.md | 1 horodatage(s) non-UTC (ex. T01:10:00+01:00) |
| `horodatage` | lock-p11-diffusion-idor.md | 2 horodatage(s) non-UTC (ex. T20:30:00+01:00) |
| `horodatage` | lock-rapport-bus-horodatages-20261230.md | 1 horodatage(s) non-UTC (ex. T20:40:00+01:00) |
| `horodatage` | lock-t007-correction-auth.md | 1 horodatage(s) non-UTC (ex. T19:19:20.8543768+01:00) |
| `horodatage` | lock-t023-revocation-jetons-api-publique.md | 1 horodatage(s) non-UTC (ex. T16:17:36+01:00) |
| `horodatage` | lock-t024-limiteur-multi-instance.md | 1 horodatage(s) non-UTC (ex. T19:09:47+01:00) |
| `horodatage` | lock-t026-clean-locks-exemption.md | 2 horodatage(s) non-UTC (ex. T19:19:20.8543768+01:00) |
| `horodatage` | lock-t030-registre-cache.md | 3 horodatage(s) non-UTC (ex. T15:42:38+01:00) |
| `horodatage` | lock-t031-modules-client.md | 1 horodatage(s) non-UTC (ex. T15:32:27+01:00) |
| `horodatage` | lock-t032-brevo-quota.md | 1 horodatage(s) non-UTC (ex. T15:32:27+01:00) |
| `horodatage` | lock-t033-erreurs.md | 2 horodatage(s) non-UTC (ex. T15:47:12+01:00) |
| `horodatage` | lock-t034-annuaire-quota.md | 2 horodatage(s) non-UTC (ex. T14:05:00+01:00) |
| `horodatage` | lock-t035-modules-client.md | 2 horodatage(s) non-UTC (ex. T16:10:00+01:00) |
| `horodatage` | lock-t036-brevo-quota.md | 2 horodatage(s) non-UTC (ex. T16:30:00+01:00) |
| `horodatage` | lock-t037-erreurs.md | 2 horodatage(s) non-UTC (ex. T17:15:00+01:00) |
| `horodatage` | lock-t042-diffusion.md | 3 horodatage(s) non-UTC (ex. T19:19:20.8543768+01:00) |
| `horodatage` | lock-t045-audit-ses_d37d292ebffeAOQ2qGJe2158Zv.md | 2 horodatage(s) non-UTC (ex. T19:19:00+01:00) |
| `horodatage` | lock-t045.md | 2 horodatage(s) non-UTC (ex. T19:14:37+01:00) |
| `horodatage` | lock-t046b-consentement-suivi.md | 2 horodatage(s) non-UTC (ex. T20:47:30+01:00) |
| `horodatage` | lock-t048a-audit-r4k9.md | 1 horodatage(s) non-UTC (ex. T20:20:59+01:00) |
| `horodatage` | lock-t048c-panier-commander-r3x9.md | 1 horodatage(s) non-UTC (ex. T18:39:20+01:00) |
| `horodatage` | lock-t048e-api-publique-ratelimit.md | 1 horodatage(s) non-UTC (ex. T20:52:53+01:00) |
| `horodatage` | lock-t048e-limiteur-api-publique.md | 1 horodatage(s) non-UTC (ex. T20:52:53+01:00) |
| `horodatage` | lock-t048f-universign-webhook.md | 2 horodatage(s) non-UTC (ex. T18:45:00+01:00) |
| `horodatage` | lock-t048f-webhooks-universign.md | 1 horodatage(s) non-UTC (ex. T19:04:30+01:00) |
| `horodatage` | lock-t052-plafond-ecriture-api-publique.md | 3 horodatage(s) non-UTC (ex. T23:40:00+01:00) |
| `horodatage` | lock-t053b-notification-feedback-timeout.md | 1 horodatage(s) non-UTC (ex. T21:20:24+01:00) |
| `horodatage` | lock-t054-clean-locks-exemption.md | 1 horodatage(s) non-UTC (ex. T21:14:36+01:00) |
| `horodatage` | lock-t055-erreurs-route.md | 4 horodatage(s) non-UTC (ex. T00:05:00+01:00) |
| `horodatage` | lock-t056.md | 2 horodatage(s) non-UTC (ex. T22:33:05+01:00) |
| `horodatage` | lock-t058-lint-staged.md | 1 horodatage(s) non-UTC (ex. T21:58:51+01:00) |
| `horodatage` | lock-t062-materiel-champversion.md | 3 horodatage(s) non-UTC (ex. T03:20:00+01:00) |
| `horodatage` | lock-t063-lirecorps-id.md | 1 horodatage(s) non-UTC (ex. T05:25:00+01:00) |
| `horodatage` | lock-t083c-cotisations-budget-garde.md | 1 horodatage(s) non-UTC (ex. T01:52:46+01:00) |
| `horodatage` | lock-t084v0-bouton-suppression.md | 2 horodatage(s) non-UTC (ex. T00:00:00+01:00) |
| `horodatage` | lock-t084v1-echanges.md | 2 horodatage(s) non-UTC (ex. T03:23:00+01:00) |
| `horodatage` | lock-t084v1-materiel-lieux.md | 3 horodatage(s) non-UTC (ex. T03:23:00+01:00) |
| `horodatage` | lock-t084v1-mouvements.md | 1 horodatage(s) non-UTC (ex. T03:35:00+01:00) |
| `horodatage` | lock-t084v1-pages-publiques.md | 1 horodatage(s) non-UTC (ex. T09:00:00+01:00) |
| `horodatage` | lock-t084v2-artistes.md | 1 horodatage(s) non-UTC (ex. T03:37:00+01:00) |
| `horodatage` | lock-t085-store-signalements.md | 2 horodatage(s) non-UTC (ex. T07:45:00+01:00) |

<!-- polling:fin -->

## RSI - VÉRIFICATION FINALE AVANT PUSH (2026-12-30T20:52:00Z, UTC strict)

> Miroir RSI exigé par coord-protocol.md §7 / §9.6. Section régénérée après écrasement par scripts/coord-status.ts (incident consigné ; préservation codée dans le script - cf. preserverSections()).

### 1. MESURER - 10 points de contrôle

| #   | Contrôle                             | Résultat | Preuve                                                                                                                   |
| --- | ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | docs/coord-tasks.md propre           | VERT     | 0 NUL byte (998 → 0), 0 marqueur de conflit, doublons T-051/052/053 fusionnés, statuts T-049/T-050/T-051 réalignés FAIT  |
| 2   | docs/phase1-coord-log.md propre      | VERT     | 0 NUL byte (916 → 0), 0 marqueur de conflit                                                                              |
| 3   | docs/phase1-coord-registry.md propre | VERT     | 0 NUL byte, 0 marqueur de conflit                                                                                        |
| 4   | docs/coord-status.md                 | VERT     | métriques régénérées + section RSI rétablie et désormais préservée                                                       |
| 5   | docs/conflits.md propre              | VERT     | 0 NUL byte, 0 marqueur de conflit                                                                                        |
| 6   | Locks r3x9 / e9ad / m3d7 / r9en      | VERT     | tous libéré (finalisé) ; lock-layout-conflit-r3x9.md libéré (21:05 locale)                                               |
| 7   | Lock T-045                           | VERT     | libéré (T-045 commit 0237878 validé)                                                                                     |
| 8   | Lock T-046b (r3x9)                   | VERT     | libéré (finalisé) ; délai 2h NON dépassé (posé 20:25Z → livré 20:39Z = 14 min), tâche FAIT commit 4f7eb8c                |
| 9   | git status                           | AMBER    | ~198 entrées (157 docs, 20 src, 12 scripts, 3 drizzle) - WIP multiprocessus                                              |
| 10  | QA globale 4/4                       | VERT     | `npm run qa` : lint 0 / tsc 0 / test 0 (78 fichiers, 625 tests) / build 0 = 4/4 (1 avertissement non bloquant check:env) |

### 2. ANALYSE - Irritants résiduels

| #   | Irritant                                                                                | Gravité           | Décision                                                                                                   |
| --- | --------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | drizzle/0032_*.sql untracked + "0033" supprimé + _journal.json modifié                  | **BLOQUANT push** | doit partir dans le même commit sinon `npm run check:migrations` échoue sur HEAD                           |
| 2   | T-048d BLOQUE : paiement/route.ts:64 bascule encore à payee sans preuve Stripe (P1-C01) | P1 ouvert         | hors périmètre du push, escalade parent                                                                    |
| 3   | T-048b A_FAIRE (secret Brevo), T-048g A_FAIRE (openreplay), T-052/053/054 A_FAIRE       | P1/P2 ouverts     | suite de vague, suivis dans coord-tasks.md                                                                 |
| 4   | 8+ commits locaux non poussés + WIP src/ non committé (734 insertions)                  | Moyen             | push atomique à pathspec explicite (docs, drizzle, `0`, package.json, scripts) - règle anti course d'index |
| 5   | Doublons annotés T-035/T-036/T-037                                                      | Faible            | conservés (note de réalignement RSI vague 3 présente)                                                      |
| 6   | 57 heartbeats stale, 12 locks orphelins restants                                        | Faible            | clean-locks + polling en continu                                                                           |

### 3. PROCHAINES ACTIONS

1. Commit atomique git commit -- docs drizzle 0 package.json scripts puis git push.
2. Escalade T-048d (P1 fail-open payee) au parent.
3. Surveiller la préservation des sections RSI lors des régénérations.

### 4. VALIDATION

**QA 4/4 VERT, bus documents propre, locks résolus = LIVRABLE pour push.**
