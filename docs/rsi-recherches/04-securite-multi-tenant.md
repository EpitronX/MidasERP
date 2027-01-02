# 04 — Sécurité Multi-tenant

## 1. Sources

- OWASP Multi-Tenant Security Cheat Sheet — cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- devshire.ai — isolation multi-tenant
- aetherio.tech — zero trust + risk scoring
- designrevision — 67% brèches = misconfigurations
- Anti-patterns (sortnex + direlli) — filtrage applicatif seul, clés partagées

## 2. Findings clés

- **OWASP Multi-Tenant Cheat Sheet** : 4 stratégies d'isolation — **Separate Databases** (boundary credential/réseau/admin/backups — la plus forte), Separate Schemas (grants disciplinés, search_path), Shared Tables+RLS (politiques couvrant TOUTES les tables tenant, rôles contraints, **NEGATIVE-PATH TESTS**), Hybrid (documenter/tester par classe de données).
- **devshire.ai** : tout filtre tenant dérivé de la session AUTHENTIFIÉE, jamais du body ; **RLS Postgres = 2e couche** (« le code applicatif peut avoir tort — la DB applique ce que le code devrait appliquer ») ; **BOLA = vectoriel n°1 des fuites SaaS** ; tester l'isolation en CI/CD par tentatives d'accès cross-tenant ; surveiller les « zombie tenants ».
- **aetherio.tech** : zero trust + risk scoring ; isolation DB-per-tenant (réglementé) / schema-per-tenant / shared+RLS (low-risk) ; secrets : gestionnaire centralisé, rotation auto, **JAMAIS dans containers/git/config** ; signer commits/tags GPG ; SBOM supply chain.
- **designrevision** : 67 % brèches SaaS = misconfigurations ; auth (MFA/SSO/RBAC) + chiffrement (AES-256, TLS 1.3) d'abord ; SOC 2 Type II pour B2B enterprise (6 mois prépa) ; scanning sécurité automatisé en CI/CD.
- **Anti-patterns** : filtrage applicatif seul en couches (risque bypass) ; clés de chiffrement partagées entre tenants.

## 3. Application à MidasERP

### Architecture MidasERP : **DB dédiée par conteneur client** (D24/D25)
- **Modèle « Separate Databases »** — le PLUS fort selon OWASP ✓
- **Isolation par infrastructure** : un conteneur + une base Postgres par client (pas de filtre `client_id` applicatif sur tables métier) — anti-pattern structurellement évité ✓
- `AGENTS.md` : « ne jamais ajouter de filtre client_id applicatif aux tables métier »
- `docker-compose.prod.yml` + `scripts/provisionner-client.sh` : provisionnement complet (DB dédiée, volumes, réseau isolé)
- Registre central (tables `schema.ts`) : multi-client (clients, abonnements, tarifs, clés API, tickets SAV, store, communauté)
- Conteneurs clients (tables `schema-metier.ts`) : utilisateurs, événements, billets, paiements… — **aucune table partagée entre clients**

### Risque résiduel : REGISTRE CENTRAL (multi-client)
| Table registre | Risque cross-tenant | Protection actuelle |
|---------------|---------------------|---------------------|
| `clients` | Lecture/écriture données autres clients | Rôle `editeur` uniquement (équipe MIDAS) — fix récent ✓ |
| `abonnements` | Facturation/paliers autres clients | Rôle `editeur` uniquement ✓ |
| `tickets` (SAV) | Tickets autres clients visibles | Rôle `editeur` + `administrateur`/`gestionnaire` client scopé via `clientId` dans session |
| `cles_api` | Clés API autres clients | `clientId` obligatoire, scopes fermés, secretHash argon2id ✓ |
| `jetons_emis/revokes` | Jeton autres clients | `clientId` + `cleId` FK, révocation par clé ✓ |
| `modules`, `commandes_modules` | Store : données éditeur + auteurs communautaires | Admin uniquement (registre) ✓ |

### Matrice RBAC : `src/lib/autorisation.ts` (MATRICE deny-by-default)
- Rôles : `administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`
- `editeur` = équipe MIDAS, **non assignable via UI** (`utilisateurSchema` l'exclut volontairement, schema-metier.ts:24-29)
- `artiste` : **aucun droit table-wide** — accès scopé via `/api/moi/*` (jointure `utilisateurs.artiste_id`) ✓
- `pilotage` : lecture seule (KPI + stats questionnaires) ✓
- Chaque route API : `const refus = verifierDroit(request, "<table>", "lecture|ecriture|suppression")` — retourne 401/403 tel quel ✓
- **Toute nouvelle table doit être ajoutée explicitement à la MATRICE** — pas de vérification rôle ad hoc ✓

### API Publique : `/api/public/*` (Bearer, Ed25519, scopes fermés)
- `src/lib/api-publique-scopes.ts` : scopes `table:droit` (ex. `evenements:lecture`)
- Jeton vérifié localement, contrôle `clientId === CLIENT_ID` ✓
- OpenAPI servi par `/api/public/docs`, généré depuis zod v4 (`z.toJSONSchema`) ✓

### Sécurité intégrations optionnelles (D13 : dégradation silencieuse)
- Stripe, DeepL, Brevo, VAPID, UniversalSign, WhatsApp, Extism/WASM, Registre
- **Variables manquantes = pas d'erreur, dégradation silencieuse** (ex. cron traduction sort sans rien faire)
- Secrets central-only : `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` — **pas dans docker-compose*.yml** (lacune connue README)

### Gaps identifiés vs recherche
| Recommandation OWASP/devshire | État MidasERP | Gap |
|------------------------------|---------------|-----|
| Separate Databases (modèle le plus fort) | **IMPLÉMENTÉ** ✓ | — |
| RLS Postgres comme 2e couche | **ABSENT** sur registre central | **CANDIDAT BACKLOG** |
| Negative-path tests cross-tenant en CI/CD | **ABSENTS** | **P1** |
| Surveillance « zombie tenants » | **ABSENTE** | **P2** |
| Secrets : gestionnaire centralisé + rotation auto | **Partiel** (central-only hors compose) | **P2** |
| SBOM supply chain | **ABSENT** | **P3** |
| Scanning sécurité automatisé CI/CD | **Partiel** (npm audit, pas SAST/DAST) | **P2** |
| Clés chiffrement partagées entre tenants | **ÉVITÉ** (DB dédiées = secrets isolés) ✓ | — |

### Preuves d'ancrage repo
- `AGENTS.md:D24-D25` — architecture DB dédiée par conteneur
- `src/db/schema.ts` — tables registre central (multi-client)
- `src/db/schema-metier.ts` — tables métier client (isolées par DB)
- `src/lib/autorisation.ts:12-200+` — MATRICE deny-by-default, 30+ tables
- `src/lib/autorisation.ts:223-225` — webhooks abonnements réservés administrateur
- `src/app/api/public/*` — routes API publique Bearer Ed25519
- `src/lib/api-publique-scopes.ts` — scopes fermés `table:droit`
- `src/db/schema.ts:235-249` — `cles_api` avec `clientId` obligatoire, `secretHash`
- `src/db/schema.ts:253-276` — `jetons_emis` + `jetons_revokes` avec `clientId` + `cleId`
- `docker-compose.prod.yml` + `scripts/provisionner-client.sh` — provisionnement isolé

## 4. Critères/Actions recommandés pour les RSI futures

1. **Ajouter RLS Postgres sur registre central** : politiques `USING (client_id = current_setting('app.current_client_id')::uuid)` sur `clients`, `abonnements`, `tickets`, `cles_api`, `jetons_emis`, `jetons_revokes` — couche 2 défense en profondeur
2. **Tests negative-path cross-tenant en CI** : suite de tests `vitest` tentant d'accéder aux données d'un autre `clientId` via API registre (ex. `GET /api/clients/<autre-id>` avec token client A) → doit retourner 403/404
3. **Surveillance zombie tenants** : job cron `scripts/detect-zombie-tenants.ts` (hebdo) → détection conteneurs clients sans heartbeat `deploiements.derniere_verification` > 30j → alerte + nettoyage optionnel
4. **Gestionnaire secrets centralisé** : évaluer HashiCorp Vault / AWS Secrets Manager / Doppler pour `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` — rotation auto 90j
5. **SBOM supply chain** : `npm install -g @cyclonedx/bom` → `cyclonedx-bom -o sbom.xml` en CI, publier en artefact, scanner vulnérabilités transitives
6. **SAST/DAST en CI** : ajouter `npm run security:scan` (ex. `eslint-plugin-security`, `semgrep`, `owasp-zap` baseline) — non bloquant au début, puis gate
7. **Documenter modèle isolation par classe de données** : tableau `docs/architecture/isolation-model.md` (registre = multi-tenant logique + RLS futur, conteneurs = separate databases physique)
8. **Valider clés chiffrement** : confirmer qu'aucune clé (ex. `API_PUBLIQUE_CLE_PRIVEE` Ed25519) n'est partagée entre registre et conteneurs clients (actuellement : `API_PUBLIQUE_CLE_PUBLIQUE` partagée publiquement, privée = registre only ✓)