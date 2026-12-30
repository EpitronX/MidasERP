# Phase 5 — Checklist pré-déploiement / Checklist production

## Objectif

Valider la **readiness complète** pour la mise en production du registre central MidasERP et des conteneurs clients. Cette checklist est la porte finale avant tout go-live.

> **Critères de validation** : 100 % des items validés (Oui), sign-off du responsable désigné, date apposée. Aucun item en « Non » bloquant ne doit subsister.

---

## Légende

- **Oui** : Validé, evidence disponible
- **Non** : Non validé, bloquant (nécessite correction avant go-live)
- **N/A** : Non applicable, justifié dans commentaires
- **Resp.** : Responsable de la validation
- **Date** : Date de validation (JJ/MM/AAAA)

---

## 1. Infrastructure & Infra

| #    | Item                                                                                                                                                                                 | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------------ | ----- | ---- |
| I-01 | Dockerfile multi-target (`deps`, `builder`, `migrator`, `cron`, `runner`) build sans erreur                                                                                          | ☐ ☐ ☐       |              |       |      |
| I-02 | `docker-compose.yml` (dev) valide : services `db`, `migrate`, `app`, `cron` démarment                                                                                                | ☐ ☐ ☐       |              |       |      |
| I-03 | `docker-compose.prod.yml` valide : même topologie, variables production, healthchecks                                                                                                | ☐ ☐ ☐       |              |       |      |
| I-04 | `scripts/provisionner-client.sh` provisionne un conteneur client complet (DB dédiée, volumes, réseau)                                                                                | ☐ ☐ ☐       |              |       |      |
| I-05 | Variables d'env **obligatoires** présentes dans `.env.example` et documentées                                                                                                        | ☐ ☐ ☐       |              |       |      |
| I-06 | Secrets **central-only** (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) injectés hors Docker Compose (ex. gestionnaire de secrets)                  | ☐ ☐ ☐       |              |       |      |
| I-07 | `API_PUBLIQUE_CLE_PUBLIQUE` présent sur registre **et** chaque conteneur client                                                                                                      | ☐ ☐ ☐       |              |       |      |
| I-08 | SSL/TLS : certificats valides (Let's Encrypt via Traefik ou équivalent), renouvellement auto                                                                                         | ☐ ☐ ☐       |              |       |      |
| I-09 | DNS : `registre.midaserp.io` (ou domaine prod) pointe vers Traefik/VPS, wildcard pour sous-domaines clients                                                                          | ☐ ☐ ☐       |              |       |      |
| I-10 | Monitoring : Prometheus + Grafana (ou équivalent) scrapping `/api/health` et métriques Node                                                                                          | ☐ ☐ ☐       |              |       |      |
| I-11 | Logs centralisés : Loki / ELK / Datadog — collecte `stdout`/`stderr` conteneurs, rotation                                                                                            | ☐ ☐ ☐       |              |       |      |
| I-12 | Alertes critiques : CPU > 80 % 5 min, RAM > 85 %, disque > 80 %, santé DB, taux 5xx > 1 %                                                                                            | ☐ ☐ ☐       |              |       |      |
| I-13 | Réseau : conteneurs clients isolés (pas de `client_id` applicatif), seul le registre les joint via `REGISTRE_URL`                                                                    | ☐ ☐ ☐       |              |       |      |
| I-14 | Volumes persistants : `uploads_data` → `public/uploads`, `wasm_modules_data` → `/app/wasm-modules` (non servis en statique)                                                          | ☐ ☐ ☐       |              |       |      |
| I-15 | Sauvegarde volumes : stratégie définie (snapshot quotidien, rétention 30 j), testée                                                                                                  | ☐ ☐ ☐       |              |       |      |
| I-16 | Volume WASM : propriétaire correct vérifié et runbook `chown` appliqué si nécessaire (voir `docs/deploiement-coolify-dokploy.md` §7 « Volume WASM : permissions après mise à jour ») | ☐ ☐ ☐       |              |       |      |

---

## 2. Base de données

| #    | Item                                                                                                       | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | ---------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- | ---- |
| D-01 | Migrations Drizzle (`drizzle/NNNN_*.sql` + `drizzle/meta/`) versionnées, additives uniquement              | ☐ ☐ ☐       |              |       |      |
| D-02 | `npm run db:generate` → SQL généré cohérent avec schémas (`schema.ts`, `schema-metier.ts`)                 | ☐ ☐ ☐       |              |       |      |
| D-03 | `npm run db:migrate` s'applique sans erreur sur base vierge et sur base existante (idempotent)             | ☐ ☐ ☐       |              |       |      |
| D-04 | Rollback migration : procédure documentée (scripts SQL inverses, `drizzle-kit migrate:down` non utilisé)   | ☐ ☐ ☐       |              |       |      |
| D-05 | 3 cycles de migration à blanc sur clone staging validés (cf. `docs/phase-4-migration-tests.md`)            | ☐ ☐ ☐       |              |       |      |
| D-06 | `npm run db:seed` peuple `paliers_tarifs` + compte Brevo Essentiel sans erreur                             | ☐ ☐ ☐       |              |       |      |
| D-07 | Sauvegarde quotidienne automatisée (pg_dump + compression + chiffrement), stockée hors site                | ☐ ☐ ☐       |              |       |      |
| D-08 | Test de restauration complet effectué < 30 j (RPO ≤ 24 h, RTO ≤ 4 h)                                       | ☐ ☐ ☐       |              |       |      |
| D-09 | Index critiques présents (clés étrangères, `audit_log.created_at`, `modules.slug`, `clients.sous_domaine`) | ☐ ☐ ☐       |              |       |      |
| D-10 | `ANALYZE` / `VACUUM` planifiés (autovacuum activé, seuils adaptés)                                         | ☐ ☐ ☐       |              |       |      |
| D-11 | Connexions poolées (PgBouncer ou équivalent), `max_connections` dimensionné                                | ☐ ☐ ☐       |              |       |      |
| D-12 | Réplication / HA : standby configuré, bascule testée (si architecture le requiert)                         | ☐ ☐ ☐       |              |       |      |

---

## 3. Application

| #    | Item                                                                                                                              | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- | ---- |
| A-01 | `npm run build` réussit (Next.js standalone, TypeScript strict, pas d'erreur ESLint)                                              | ☐ ☐ ☐       |              |       |      |
| A-02 | `npx tsc --noEmit` passe (typecheck complet)                                                                                      | ☐ ☐ ☐       |              |       |      |
| A-03 | Dépendances : `npm audit --audit-level=high` propre (0 vulnérabilité high/critical)                                               | ☐ ☐ ☐       |              |       |      |
| A-04 | Variables d'env **lues paresseusement** (`src/db/index.ts`, `src/lib/auth.ts`) — pas de crash au build si absentes                | ☐ ☐ ☐       |              |       |      |
| A-05 | Health check `/api/health` (ou équivalent) répond 200 avec `{ status: "ok", version, uptime }`                                    | ☐ ☐ ☐       |              |       |      |
| A-06 | Feature flags documentés (ex. `REGISTRE_URL` optionnel, `STRIPE_*` optionnels) et dégradation silencieuse validée                 | ☐ ☐ ☐       |              |       |      |
| A-07 | Cron `traduire-vitrine.ts` (3h) configuré dans `cron` service, idempotent, logs visibles                                          | ☐ ☐ ☐       |              |       |      |
| A-08 | Middleware RBAC (`verifierDroit`) couvre **toutes** les routes API — matrice deny-by-default à jour                               | ☐ ☐ ☐       |              |       |      |
| A-09 | API publique (`/api/public/*`) : jeton Ed25519 vérifié, scopes fermés, `clientId === CLIENT_ID`                                   | ☐ ☐ ☐       |              |       |      |
| A-10 | OpenAPI servi par `/api/public/docs`, généré depuis zod v4 (`z.toJSONSchema`)                                                     | ☐ ☐ ☐       |              |       |      |
| A-11 | En-têtes sécurité `next.config.ts` : `X-Frame-Options: DENY` (sauf `/widget`), caméra uniquement `/billets/scan`                  | ☐ ☐ ☐       |              |       |      |
| A-12 | Pages non authentifiées accessibles : `/login`, `/vitrine*`, `/widget`, `/repondre/[id]`, `/confidentialite`, `/mentions-legales` | ☐ ☐ ☐       |              |       |      |
| A-13 | Contenu public échappé avant rendu (`src/lib/texte-riche.ts`)                                                                     | ☐ ☐ ☐       |              |       |      |
| A-14 | Session cookie HMAC 12 h, `SameSite=Lax`, `Secure` en prod, `HttpOnly`                                                            | ☐ ☐ ☐       |              |       |      |
| A-15 | Navigation filtrée par rôle (`src/components/barre-navigation.tsx`) cohérente avec matrice RBAC                                   | ☐ ☐ ☐       |              |       |      |

---

## 4. Sécurité

| #    | Item                                                                                                               | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ----------- | ------------ | ----- | ---- |
| S-01 | Secrets non commités (`.env*` dans `.gitignore`, `git-secrets` ou équivalent en pre-commit)                        | ☐ ☐ ☐       |              |       |      |
| S-02 | CORS : origine restreinte (registre + conteneurs connus), pas de `*` en prod                                       | ☐ ☐ ☐       |              |       |      |
| S-03 | CSP : `script-src 'self'`, `style-src 'self' 'unsafe-inline'` (Next.js), `frame-ancestors 'none'` (sauf `/widget`) | ☐ ☐ ☐       |              |       |      |
| S-04 | Rate limiting : global (ex. 100 req/s/IP) + par route critique (`/api/store/commandes`, `/api/public/*`)           | ☐ ☐ ☐       |              |       |      |
| S-05 | `npm audit --audit-level=high` dans CI (pré-lint) — 0 high/critical                                                | ☐ ☐ ☐       |              |       |      |
| S-06 | Dépendances : `package-lock.json` verrouillé, pas de `pnpm`/`yarn`, `npm ci` en CI                                 | ☐ ☐ ☐       |              |       |      |
| S-07 | Authentification : argon2id (hash mot de passe), session HMAC, pas de JWT en localStorage                          | ☐ ☐ ☐       |              |       |      |
| S-08 | RBAC : rôles `administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur` — matrice complète           | ☐ ☐ ☐       |              |       |      |
| S-09 | `artiste` : aucun droit table-wide, accès scopé via `/api/moi/*` (jointure `artiste_id`)                           | ☐ ☐ ☐       |              |       |      |
| S-10 | `editeur` : non assignable via UI (`utilisateurSchema` l'exclut), créé uniquement via `db:creer-editeur`           | ☐ ☐ ☐       |              |       |      |
| S-11 | Audit log immuable : trigger `audit_log_immuable` présent, UPDATE/DELETE refusé                                    | ☐ ☐ ☐       |              |       |      |
| S-12 | Webhooks (Stripe, Brevo, UniversalSign, WhatsApp) : signature vérifiée, idempotence via `idempotency_key`          | ☐ ☐ ☐       |              |       |      |
| S-13 | Uploads : validation type/taille, stockage hors webroot (`public/uploads` via volume), scan antivirus si requis    | ☐ ☐ ☐       |              |       |      |
| S-14 | WASM modules : sandbox Extism (`src/lib/modules-sandbox.ts`), pas d'exécution arbitraire                           | ☐ ☐ ☐       |              |       |      |
| S-15 | Tests de pénétration / audit sécurité externe réalisés < 6 mois (si applicable)                                    | ☐ ☐ ☐       |              |       |      |

---

## 5. CI/CD

| #    | Item                                                                                                              | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | ----------------------------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- | ---- |
| C-01 | Pipeline CI : `npm audit --audit-level=high` → `npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build` | ☐ ☐ ☐       |              |       |      |
| C-02 | Tests unitaires Vitest (26 fichiers, ~154 tests) passent en CI (environnement `node`, alias `@` → `src`)          | ☐ ☐ ☐       |              |       |      |
| C-03 | Audit statique `scripts/test-integration.ts` passe en CI (sans base)                                              | ☐ ☐ ☐       |              |       |      |
| C-04 | Audit statique `scripts/test-performance.ts` passe en CI (sans application)                                       | ☐ ☐ ☐       |              |       |      |
| C-05 | Build Docker multi-target (`docker build --target runner`) réussit, image < 500 Mo                                | ☐ ☐ ☐       |              |       |      |
| C-06 | Déploiement : stratégie définie (blue/green, rolling, canary) avec health check avant bascule                     | ☐ ☐ ☐       |              |       |      |
| C-07 | Rollback automatisé : `docker compose down && docker compose up -d` image précédente < 5 min                      | ☐ ☐ ☐       |              |       |      |
| C-08 | Variables d'env CI séparées (GitHub Actions secrets, GitLab CI variables, etc.)                                   | ☐ ☐ ☐       |              |       |      |
| C-09 | Artefacts build conservés 30 j (images Docker, rapports test, coverage)                                           | ☐ ☐ ☐       |              |       |      |
| C-10 | Notification déploiement (Slack, email, Teams) : succès, échec, rollback                                          | ☐ ☐ ☐       |              |       |      |

---

## 6. Documentation

| #    | Item                                                                                           | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | ---------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- | ---- |
| O-01 | `README.md` à jour : décisions D12–D25, quotas par palier, limites connues, commandes dev/prod | ☐ ☐ ☐       |              |       |      |
| O-02 | API docs publiques : `/api/public/docs` accessible, exemples requêtes/réponses                 | ☐ ☐ ☐       |              |       |      |
| O-03 | Runbooks opérationnels : démarrage, arrêt, redémarrage, rollback, migration, incident DB       | ☐ ☐ ☐       |              |       |      |
| O-04 | On-call : rota définie, contacts (principal + backup), escalade, SLA réponse                   | ☐ ☐ ☐       |              |       |      |
| O-05 | Procédure provisionnement client : `scripts/provisionner-client.sh` documentée, testée         | ☐ ☐ ☐       |              |       |      |
| O-06 | Procédure création admin (`db:creer-admin`) et éditeur (`db:creer-editeur`) documentée         | ☐ ☐ ☐       |              |       |      |
| O-07 | Charte de publication modules (store) à jour, versionnée, acceptée à la soumission             | ☐ ☐ ☐       |              |       |      |
| O-08 | Aide utilisateur store/commandes accessible dans l'UI (tooltips, pages aide)                   | ☐ ☐ ☐       |              |       |      |
| O-09 | Mentions légales / RGPD / CGU accessibles (`/mentions-legales`, `/confidentialite`)            | ☐ ☐ ☐       |              |       |      |
| O-10 | Architecture decision records (ADR) pour choix majeurs (D12–D25)                               | ☐ ☐ ☐       |              |       |      |

---

## 7. Sauvegarde & DRP (Disaster Recovery Plan)

| #    | Item                                                                                                | Oui/Non/N/A | Commentaires | Resp. | Date |
| ---- | --------------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- | ---- |
| B-01 | Stratégie backup : DB (pg_dump quotidien + WAL-G ou barman pour PITR), volumes (snapshot quotidien) | ☐ ☐ ☐       |              |       |      |
| B-02 | Chiffrement au repos (backup) et en transit (TLS)                                                   | ☐ ☐ ☐       |              |       |      |
| B-03 | Stockage hors site (région/cloud différente), rétention 30 j (quotidien), 12 mois (mensuel)         | ☐ ☐ ☐       |              |       |      |
| B-04 | RPO cible ≤ 24 h (perte max 1 jour), RTO cible ≤ 4 h (reprise max 4 h)                              | ☐ ☐ ☐       |              |       |      |
| B-05 | Test de restauration complet effectué < 30 j, documenté (durée, données récupérées, écarts)         | ☐ ☐ ☐       |              |       |      |
| B-06 | Procédure DRP écrite : déclenchement, rôles, étapes, communication, validation post-reprise         | ☐ ☐ ☐       |              |       |      |
| B-07 | Test DRP partiel (restauration DB seule) effectué < 90 j                                            | ☐ ☐ ☐       |              |       |      |
| B-08 | Sauvegarde configuration (Docker Compose, secrets, DNS, certs) versionnée dans repo privé           | ☐ ☐ ☐       |              |       |      |
| B-09 | Plan de communication incident : clients, support, direction, autorités (si RGPD)                   | ☐ ☐ ☐       |              |       |      |
| B-10 | Post-mortem template prêt, blameless, publié < 48 h après incident majeur                           | ☐ ☐ ☐       |              |       |      |

---

## Sign-off final

| Rôle                    | Nom | Signature | Date | Décision     |
| ----------------------- | --- | --------- | ---- | ------------ |
| Tech Lead / Architecte  |     |           |      | ☐ Go ☐ No-go |
| Responsable Sécurité    |     |           |      | ☐ Go ☐ No-go |
| Responsable Ops / Infra |     |           |      | ☐ Go ☐ No-go |
| Product Owner           |     |           |      | ☐ Go ☐ No-go |
| COORD1 (Pilotage)       |     |           |      | ☐ Go ☐ No-go |

**Décision globale** : ☐ **GO-LIVE AUTORISÉ** — Tous les items validés, sign-offs complets
☐ **NO-GO** — Items bloquants restants (lister ci-dessous)

### Items bloquants restants (si No-go)

| #   | Section | Item | Description | ETA résolution |
| --- | ------- | ---- | ----------- | -------------- |
| 1   |         |      |             |                |
| 2   |         |      |             |                |
| 3   |         |      |             |                |

---

## Références

- `docs/phase-4-plan.md` — périmètre Phase 4 (T-015 à T-018)
- `docs/phase-4-tests-integration-plan.md` — scénarios S-001…S-005
- `docs/phase-4-tests-performance-plan.md` — cibles P95 < 200 ms, 100 req/s
- `docs/phase-4-uat-plan.md` / `docs/phase-4-uat-checklist.md` — validation utilisateur
- `docs/phase-4-migration-tests.md` — garde-fous 3 cycles à blanc
- `README.md` — référence produit (décisions D12–D25)
- `AGENTS.md` — conventions projet, commandes, architecture
