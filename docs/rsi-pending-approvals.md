# RSI Pending Human Approval

Last updated: 2026-12-31T22:45:00Z

## RSI ③ — Fonctionnalité & Code (2026-12-31)

Tous les items ci-dessous relèvent de **décisions produit / architecture / vraies clés / pagination / options_tarifs** — **JAMAIS auto-appliqués**. À valider par l'opérateur.

| # | Item | Catégorie | Description | Preuve / Référence | Impact |
|---|------|-----------|-------------|-------------------|--------|
| 1 | **Fail-open non testés avec vraies clés** | Architecture / Sécurité | Stripe (checkout/webhook), DeepL (traduction vitrine), Brevo (envoi emails/quota), age/S3 (sauvegardes chiffrées) — dégradation silencieuse documentée mais **jamais testées en conditions réelles**. Risque prod : comportement inattendu si clé invalide/quota dépassé/réseau lent. | README.md §Limites connues, guide-livraison-demo.md §8, src/lib/brevo-quota.ts, src/scripts/traduire-vitrine.ts, scripts/sauvegarde-chiffree.sh | **Élevé** — vérifier en mode test avant go-live |
| 2 | **Pagination absente sur toutes les listes** | Architecture / UX | Événements, Contacts, Adhérents, Billets, Paiements, etc. — pas de pagination ni recherche. Acceptable volume association (README), à revoir si données grossissent. | README.md §Limites connues, src/app/*/page.tsx (Server Components sans pagination) | **Moyen** — dette technique connue, à planifier |
| 3 | **Tests d'intégration absents (convention = unitaires seuls)** | Qualité / Tests | 933 tests unitaires (Vitest, node, pas de jsdom, pas de Postgres, pas de HTTP réel). Pas de tests d'intégration API/DB réels. CI ne couvre que logique pure `src/lib/`. | README.md §Limites connues, AGENTS.md §Tests & qualité, package.json (pas de test:e2e en CI) | **Moyen** — convention assumée, mais gap détection régressions API/DB |
| 4 | **Hooks pre-commit désactivés (--no-verify systématique)** | Processus / Qualité | husky pre-commit = lint-staged (eslint + prettier) uniquement. **Pas de typecheck, pas de test** en pre-commit. `T-112` : commits avec `--no-verify` contournent même ce peu. QA complète = `npm run qa` manuelle sur HEAD committé. | .husky/pre-commit, lint-staged.config.js, AGENTS.md R14 | **Élevé** — risque régression non détectée avant push |
| 5 | **Seed démo backdoor (P1-1)** | Sécurité | `npm run db:seed-demo` crée `admin.demo@midaserp.local` / mot de passe **aléatoire ≥32 car.** (ou `DEMO_MOT_DE_PASSE`). **Backdoor éliminée** commit 429fc76 : garde `DEMO_AUTORISER_PRODUCTION=true` explicite (refus prod par défaut), mot de passe aléatoire crypto, validation ≥12 car., affichage unique. La RSI ③ l'avait captée depuis docs d'audit historiques périmées. | guide-livraison-demo.md §4.2, docs/coord-audit-donnees-demo.md (P1-1, P2-1, P2-2, P3-1, P3-3) | **RÉSOLU** — backdoor éliminée commit 429fc76, vérifié 2026-12-31 ; item conservé pour traçabilité historique |
| 6 | **Grilles tarifaires 3 segments provisoires** | Produit / Tarification | `tiers_lieu`, `auto_entrepreneur`, `comedy_clubs` = réplique grille `association` (29/39/0 €, plafonds SAV 5/15/1). **Validation opérateur requise** avant mise en production. | src/db/seed.ts (GRILLE_PALIERS), docs/mapping-segments.md §3, §8.1 | **Élevé** — impact facturation/client |
| 7 | **Plafonds SAV provisoires** | Produit / SAV | `plafond_tickets_sav_par_mois` pour nouveaux segments = réplique association. Custom = NULL (négocié par abonnement). **Validation opérateur requise**. | docs/sav-modele-operatoire.md §3, docs/mapping-segments.md §3 | **Moyen** — impact quota SAV / facturation régie |
| 8 | **Table `options_tarifs` inexistante** | Architecture / Produit | Une seule option `portfolio_vitrine` (10 €/mois, uniforme). Pas de grille optionnelle par segment. Différenciation future = évolution schéma (nouvelle table ou colonne `type_structure` sur `options_abonnement`). | docs/mapping-segments.md §4, §5 | **Faible** — documenté, pas bloquant v1 |
| 9 | **Secrets central-only absents de docker-compose*.yml** | Infrastructure / Sécurité | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` non déclarés dans compose. Injection hors Compose obligatoire (coffre, script init). Lacune documentée. | README.md §API publique (lacune préexistante), guide-livraison-demo.md §1.2 | **Élevé** — déploiement incomplet sans injection manuelle |
| 10 | **Auto-fermeture tickets SAV (7 j) non implémentée** | Fonctionnel / SAV | Règle décidée (`ferme` après 7 j sans réponse client `resolu`) mais **cron manquant**. Impact clôture assistance. | docs/sav-modele-operatoire.md §4.3, §9, docs/assistance-distance.md §4.3 | **Moyen** — dette fonctionnelle |
| 11 | **Enquête satisfaction SAV non implémentée** | Fonctionnel / SAV | Optionnelle via questionnaires publics (`/repondre/[id]` modèle « Satisfaction »). Non faite. | docs/sav-modele-operatoire.md §7, §9 | **Faible** — optionnel |
| 12 | **3 cycles migration à blanc sur clone staging non automatisés** | Processus / Déploiement | Garde-fou Phase 4 (`docs/phase-4-migration-tests.md`) : 3 cycles requis avant go-live. Script `scripts/test-migration.ts` existe mais **pas d'automatisation CI/CD** pour l'imposer. | docs/phase-4-migration-plan.md §4, docs/phase-5-go-live-plan.md §3 (G-2) | **Moyen** — risque migration partielle |
| 13 | **Rollback < 5 min / < 20 min non chronométré régulièrement** | Processus / Déploiement | Procédures documentées (`docs/runbook-deploiement-prod.md`, `guide-livraison-demo.md` §7) mais **pas de drill régulier**. Critère Go G-7 (rollback testé < 5 min). | guide-livraison-demo.md §7.1, §7.3 | **Moyen** — risque dépassement RTO |
| 14 | **Source maps production non uploadées vers GlitchTip** | Observabilité | Pile d'appel potentiellement minifiée. À ajouter via `withSentryConfig` une fois auth GlitchTip en place côté CI. | README.md §Observabilité (Limite connue) | **Faible** — confort debug prod |
| 15 | **TODO prorata abonnement (écriture comptable)** | Fonctionnel / Comptabilité | `src/app/api/abonnements/[id]/route.ts:115` — `// TODO: créer une écriture comptable / facture d'avoir ou de complément` lors changement palier/cycle. Non fait. | src/app/api/abonnements/[id]/route.ts ligne 115-118 | **Moyen** — impact comptabilité / facturation |

---

## Items architecture déjà APPROUVÉS/APPLIQUÉS (RSI ② coordination, QCM #2 2026-12-31)

| # | Item | Décision | Application |
|---|------|----------|-------------|
| 1 | Normalisation métriques coord-status vs scan réel | APPROUVÉ | `scripts/coord-status.ts` + `coord-health.ts` corrigés |
| 2 | Daemons automation Node v26 incompatibles | APPROUVÉ | `scripts/coord-automation.ts` + `coord-polling.ts` refactorisés |
| 3 | Registre coordinateurs corrompu (mojibake U+FFFD) | APPROUVÉ | `docs/phase1-coord-registry.md` réparé |
| 4 | Lifecycle des locks (purge auto, TTL, heartbeat) | APPROUVÉ | `scripts/clean-locks.ts` + `coord-ack.ts` |
| 5 | Cohérence tâches/locks (T-023, T-055, T-053) | APPROUVÉ | États réconciliés |
| 6 | Synchronisation observation RSI vs activité git | APPROUVÉ | `scripts/rsi-loop.ts` (cron 1h + `--once`) |

**Aucun item architecture en attente.** Prochains items éventuels seront ajoutés ici par le script RSI lors d'une future exécution.
