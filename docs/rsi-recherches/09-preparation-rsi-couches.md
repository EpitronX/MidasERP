# Synthèse Recherche R19 — Préparation RSI Couches (Prochaines couches)

**Date** : 2027-01-01T06:15:00.000Z
**Source** : Recherche en ligne obligatoire (R19) — axes : immuabilité ledger, NF525, idempotence API, zero-trust/SECURITY headers, SEPA pain.001/pain.008 + Chorus Pro
**Auteur** : COORD-B4 (coord-20270101-100000-B4A1)

---

## 1. Immuabilité Ledger (Double-Entry, Append-Only)

### Sources
- [Design fintech ledgers for scale and audit confidence — dashhold.com](https://dashhold.com/blog/designing-fintech-ledgers) (2025-10-15)
- [Best Practices for Maintaining a Ledger — Modern Treasury](https://www.moderntreasury.com/journal/best-practices-for-maintaining-a-ledger) (2024-12-04)
- [How to Scale a Ledger, Part V: Immutability and Double-Entry — Modern Treasury](https://www.moderntreasury.com/journal/how-to-scale-a-ledger-part-v) (2023-01-04)
- [How to Build a Double-Entry Ledger System for a Fintech Product — linkit.sh](https://linkit.sh/blog/how-to-build-a-double-entry-ledger-system) (2025-02-01)
- [Designing an Immutable Audit Trail for Financial Software — clixo.sh](https://clixo.sh/blog/immutable-audit-trail-financial-software-design) (2025-02-07)
- [9 Common Mistakes Engineers Make When Building Financial Ledgers — linkit.sh](https://linkit.sh/blog/common-mistakes-building-financial-ledgers) (2025-02-11)
- [Designing audit logs that satisfy compliance requirements — AppFabric](https://app-fabric.com/blog/2025-05-audit-log-design) (2025-05-13)
- [Tamper-evident audit trails in PostgreSQL with hash chaining — AppMaster](https://appmaster.io/blog/tamper-evident-audit-trails-postgresql) (2025-08-29)
- [Ledger Overview - SQL Server — Microsoft Learn](https://learn.microsoft.com/en-us/sql/relational-databases/security/ledger/ledger-overview) (2025-08-07)

### Findings clés
| Principe | Détail | Application MidasERP |
|----------|--------|----------------------|
| **Append-only writes** | Aucun UPDATE/DELETE sur entrées ledger. Toute correction = nouvelle entrée inverse. | Table `audit_log` existante → vérifier contrainte DB `INSERT` only, pas `UPDATE`/`DELETE` pour rôle applicatif |
| **Double-entry semantics** | Chaque mouvement = debit + credit, somme = 0. Contrainte DB (pas seulement code). | Migration 0038 « Grand Livre Immuable » (CHANGELOG 1.1.0) → vérifier contrainte `CHECK (sum(amount) = 0)` au niveau DB |
| **Deterministic reconciliation** | Réconciliation planifiée vs relevés bancaires, processeurs, soldes internes. Différences surfacées immédiatement. | Cron de réconciliation à ajouter (pas encore implémenté) |
| **Idempotent ingestion** | Clé d'idempotence sur chaque écriture ledger (évite doublons lors retry). | Table `idempotency_keys` existante (CHANGELOG 1.1.0) → vérifier couverture sur toutes écritures ledger |
| **Immutable audit trails** | Table audit dédiée, séparée, `INSERT` only pour rôle app, `SELECT` pour compliance. Hash chaining optionnel (HMAC). | ADR 0004/0005 → `audit_log` avec trigger anti-UPDATE/DELETE, HMAC signé, verrouillage optimiste `version` |
| **Database-level enforcement** | Permissions DB : rôle app = `INSERT`/`SELECT` seulement sur audit. Pas de garde applicative seule. | Vérifier `GRANT INSERT, SELECT ON audit_log TO app_role` ; `REVOKE UPDATE, DELETE` |

### Patterns critiques pour RSI
- **Erreur #1** : Stocker solde comme propriété mutable (colonne `balance`) → **interdit**. Solde = dérivé depuis log immuable.
- **Erreur #4** : Traiter table `transactions` comme ledger (UPDATE/DELETE autorisés) → **interdit**. Ledger = append-only pur.
- **Hash chaining** : Chaque entrée audit inclut hash entrée précédente → détection altération même si storage compromis.
- **Schéma minimal** : `accounts`, `transactions`, `entries` (debit/credit, somme=0 contrainte DB).

---

## 2. Conformité NF525 (France — Logiciels de gestion d'encaissement)

### Sources
- [Changes to NF525 v2.3 — RetailForce](https://support.retailforce.cloud/hc/en-gb/articles/30251716235921-Changes-to-NF525-v2-3-Overview) (2024-11-21)
- [Certification Logiciel de gestion d'encaissement — AFNOR](https://certification.afnor.org/numerique/nf-logiciel-de-gestion-d-encaissement)
- [Les conditions prévues par la loi — BOFIP BOI-TVA-DECLA-30-10-30](https://nf525.com/index.php?Itemid=582&id=95&option=com_content&view=article)
- [Règles NF 525 — nf525.com](https://nf525.com/index.php?Itemid=582&id=95&option=com_content&view=article)
- [Software identification NF525 France — RetailForce](https://support.retailforce.cloud/hc/en-gb/articles/44954851410577-Software-identification-NF525-France) (2026-03-20)
- [POS Certification in France, reach NF525 compliancy — infocert](https://infocert.org/pos-certification-france) (2024-02-27)
- [Software compliance: how to get your software certified? — infocert](https://infocert.org/en/conformite-logicielle-pourquoi-comment-certifier-logiciel) (2024-02-20)
- [Certification NF525 : mise en conformité et obtention — Nehos](https://nehos-groupe.com/services/conformite/nf525)
- [NF203 Computerized Accounting - INFOCERT](https://infocert.org/en/nf203-comptabilite-informatisee) (2024-02-07)
- [PRÉSENTATION DE LA NF525 - infocert](https://infocert.org/wp-content/uploads/2024/02/Plaquette_NF525-4.pdf) (2024-02-11)
- [Certification of POS Software: NF525 certification — infocert](https://infocert.org/en/nf525) (2024-01-29)

### Les 4 conditions ISCA (BOFIP)
| Condition | Exigence | Implémentation technique |
|-----------|----------|--------------------------|
| **Inaltérabilité** | Donnée enregistrée non modifiable sans traçabilité. Erreur = nouvelle opération, pas effacement. | Append-only ledger + audit trail immuable (voir §1) |
| **Sécurisation** | Chaque enregistrement protégé : empreinte numérique + signature électronique (ou équivalent). | HMAC signé sur `audit_log` (CHANGELOG 1.1.0) + contrainte DB |
| **Conservation** | Clôtures périodiques, cumuls sécurisés, durées légales (6 ans + 10 ans selon cas). | Cron clôture + archivage (pas encore implémenté) |
| **Archivage** | Archivage fiscal format ouvert, périodicité définie, traçabilité création archive. | Export format ouvert (JSON/CSV) + journal archivage |

### Exigences produit NF525 v2.3 (nouveautés)
- **Catégorie C** : Logiciel comptable (préparation facturation électronique)
- **Signature électronique** : Depuis janvier 2024, uniquement RSA 2048 PSS ou ECDSA 256 bits minimum
- **Différenciation types clients** : Particulier / Professionnel
- **Différenciation types vente** : Biens / Services / Mixte
- **Interdiction impression ticket** : Article D541-372 Code environnement

### Double certification NF525 + NF203
- **NF525** : E-reporting (lutte fraude TVA, transmission données administration)
- **NF203** : E-invoicing (format facture, échange données, transmission administration)
- **Avantage** : Audits mutualisés, exigences vérifiées en commun
- **MidasERP** : Pas encore certifié — à tracer comme dette post-démo

### Points de vigilance RSI
- Logiciel doit afficher info identification NF525 **directement dans l'interface** (pas seulement doc/API)
- Signature électronique : migrer vers RSA-PSS 2048 ou ECDSA 256+ (actuellement HMAC ?)
- Processus certification : 5 étapes (enregistrement → intégration règles → audit → décision → surveillance annuelle)

---

## 3. Idempotence API (Idempotency-Key, Patterns Stripe)

### Sources
- [Stripe API v2 Overview — Idempotency](https://docs.stripe.com/api-v2-overview) (2026)
- [Advanced error handling — Stripe](https://stripe.com/docs/error-low-level)
- [Idempotency-Key header — MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Idempotency-Key)
- [Server-side integration — Stripe](https://docs.stripe.com/plan-integration/get-started/server-side-integration)
- [Designing robust and predictable APIs with idempotency — Stripe Blog](https://stripe.com/blog/idempotency) (2017-02-22)
- [Because nobody likes being charged twice — Stripe Dev Blog](https://stripe.dev/blog/because-nobody-likes-being-charged-twice) (2026-10-03)
- [Fixing duplicate API requests — Apache APISIX](https://apisix.apache.org/blog/2024/04/04/fix-duplicate-api-requests) (2024-04-04)
- [IETF draft-ietf-httpapi-idempotency-key-header-09](https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header) (2026-11-21)
- [Idempotency Keys for APIs: The Complete Guide — WSO2](https://wso2.com/api-platform/learn/idempotency-keys-for-apis) (2026-09-29)
- [Idempotency Explained and What It Means for Your API — OpenReplay](https://blog.openreplay.com/idempotency-api) (2026-09-06)

### Spécification IETF (draft-09, 2026-11-21)
- **Header** : `Idempotency-Key` (Item Structured Header Field, RFC 9651)
- **Valeur** : String (UUID v4 recommandé, max 255 chars)
- **Unicité** : Ne JAMAIS réutiliser avec payload différent
- **Portée** : Même compte/sandbox, fenêtre 30 jours (Stripe) / selon implémentation

### Comportement serveur (nominal)
```
POST + Idempotency-Key →
  1. Clé inconnue → exécuter, stocker (clé, réponse, fingerprint optionnel), répondre
  2. Clé connue + fingerprint identique → répondre réponse mémorisée (200/201)
  3. Clé connue + fingerprint DIFFÉRENT → 422 Unprocessable Content
```

### Codes d'erreur standardisés
| Situation | Code | Body (application/problem+json) |
|-----------|------|----------------------------------|
| Clé manquante sur endpoint idempotent | 400 | `type: "idempotency", title: "Idempotency-Key is missing"` |
| Clé réutilisée avec payload différent | 422 | `type: "idempotency", title: "Idempotency-Key is already used"` |
| Replay impossible (conflit état) | 409 | `type: "idempotency", title: "Idempotent replay failed"` |

### Best practices (Stripe + WSO2 + IETF)
1. **Exiger `Idempotency-Key`** sur tout `POST`/`PATCH` à effets de bord (paiements, commandes, création comptes)
2. **Générer côté client** : UUID v4, jamais valeurs prévisibles/réutilisées
3. **Fingerprint optionnel** : Hash du corps requête pour détecter réutilisation abusive
4. **Rétention** : Minimum 24h (Stripe) / selon politique métier
5. **Clé proche exécution** : Générer juste avant envoi (pas au chargement page)
6. **Scope** : Une clé = une action précise (ex: "paiement commande #123", pas "session utilisateur")

### État MidasERP (CHANGELOG 1.1.0)
- ✅ Table `idempotency_keys` créée
- ✅ Middleware `withIdempotence` sur routes mutantes (API publique, webhooks, checkout, paiements/billetterie)
- ✅ Rejeu → réponse mémorisée, conflit → 409, clé absente → 400 documenté
- **À vérifier RSI** : Couverture complète sur TOUTES routes mutantes (inventorier), fingerprint implémenté, tests de rejeu

---

## 4. Zero-Trust / Security Headers (CSP, HSTS)

### Sources
- [HTTP Headers - OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
- [Best Practices — OWASP Secure Headers Project](https://secure-headers-project.owasp.org/best-practices)
- [Protect your site from injection vulnerabilities — web.dev](https://web.dev/articles/security-headers)
- [Content Security Policy - OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
- [WSTG - Browser Security Controls — OWASP](https://wstg.owasp.org/latest/06-Configuration_and_Deployment_Management/12-Additional_Browser_Security_Controls)
- [Implementing HSTS across AWS services — AWS Security Blog](https://aws.amazon.com/blogs/security/implementing-http-strict-transport-security-hsts-across-aws-services) (2025-12-12)
- [Response Headers — OWASP Secure Headers Project](https://secure-headers-project.owasp.org/response-headers)
- [HTTP Security Headers: A Practical Baseline — BHP Solutions](https://bhp-solutions.com/blog/security-headers-guide) (2025-01-22)
- [Content Security Policy — MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [Security Headers Cheat Sheet — caduh.com](https://www.caduh.com/blog/security-headers-cheat-sheet) (2025-10-07)

### Headers essentiels (baseline OWASP 2025)
| Header | Valeur recommandée | Notes |
|--------|-------------------|-------|
| **Strict-Transport-Security** | `max-age=31536000; includeSubDomains; preload` | Après HTTPS stable. Commencer `max-age=300` test. |
| **Content-Security-Policy** | Nonce-based strict (voir ci-dessous) | Démarrer `Report-Only`, collecter 1 cycle métier |
| **X-Content-Type-Options** | `nosniff` | Basique, zéro risque |
| **Referrer-Policy** | `strict-origin-when-cross-origin` | Équilibre privacy/analytics |
| **Permissions-Policy** | `geolocation=(), camera=(), microphone=()` | Opt-out par défaut |
| **Cross-Origin-Opener-Policy** | `same-origin` | Tester popups/paiements d'abord |
| **Cross-Origin-Embedder-Policy** | `require-corp` | Besoin coopération ressources (CORS/CORP) |
| **Cross-Origin-Resource-Policy** | `same-site` (ou `same-origin`) | Sur assets statiques/API |
| **X-Frame-Options** | `DENY` | Legacy, garder + CSP `frame-ancestors 'none'` |
| **Origin-Agent-Cluster** | `?1` | Isolation processus |
| **Cache-Control** | `no-store` (pages auth) | Sensible ailleurs |

### CSP Strict Baseline (nonce-based)
```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-<RANDOM>' 'strict-dynamic';
  style-src 'self' 'nonce-<RANDOM>';
  img-src 'self' data: https:;
  font-src 'self' https: data:;
  connect-src 'self' https://api.example.com;
  frame-ancestors 'none';
  base-uri 'self';
  object-src 'none';
  upgrade-insecure-requests;
  frame-src https://trusted-embed.example;
  report-to csp-endpoint;
```
- **Nonce frais par réponse** → ajouter aux `<script nonce="...">` / `<style nonce="...">`
- **`strict-dynamic`** : scripts noncés de confiance chargent autres sans whitelist
- **SRI** pour CDN tiers (pins hash)
- **`form-action 'self'`** obligatoire (sinon bypass CSP via formulaires)

### Déploiement progressif (ordre recommandé)
1. `nosniff`, `Referrer-Policy`, `Permissions-Policy` — **Risque faible**
2. `HSTS` avec `max-age` court → augmenter — **Risque moyen** (sous-domaines)
3. `CSP` en `Report-Only`, collecter/review — **Risque nul** (reporting seulement)
4. `COOP` après test popups/paiements — **Risque moyen**
5. **Enforcer CSP**, puis `includeSubDomains` + `preload` — **Risque élevé** (faire en dernier)

### État MidasERP
- ✅ `X-Frame-Options: DENY` partout sauf `/widget` (iframe cliente) — `next.config.ts`
- ✅ Caméra autorisée uniquement `/billets/scan`
- ✅ HSTS ? À vérifier dans `next.config.ts`
- ✅ CSP ? À vérifier — vermutlich absent ou basique
- **RSI** : Inventorier headers actuels, gap analysis vs baseline OWASP, plan déploiement progressif

---

## 5. SEPA pain.001/pain.008 + Chorus Pro

### Sources
- [Migration SEPA to ISO 20022 2019 version — EPC](https://www.europeanpaymentscouncil.eu/news-insights/news/migration-sepa-payment-schemes-2019-version-iso-20022-postponed-sunday-17-march) (2024-03-17)
- [Guidance on migration to 2019 version ISO 20022 — EPC](https://www.europeanpaymentscouncil.eu/document-library/guidance-documents/guidance-migration-2019-version-iso-20022-based-xml-messaging) (2023-11-14)
- [Format XML SEPA : pain.001, pain.008 — generatesepa.com](https://www.generatesepa.com/fr/blog/format-fichier-xml-sepa-explique) (2026-11-06)
- [Harmonised ISO 20022 data requirements — BIS](https://www.bis.org/publications/harmonised-iso-20022-data-requirements-enhancing-cross-border-payments-original-report.pdf) (2023-10-16)
- [SEPA validator for France — ValidateFin](https://validatefin.com/en/tools/sepa/france)
- [Deutsche Bank flow briefing — New SEPA Rulebook](https://flow.db.com/files/documents/more/publications/flow-briefing/Deutsche-Bank-flow-briefing-New-SEPA-Rulebook.pdf) (2024-01-29)
- [Communication adhérent CFONB — Migration ISO 20022](https://www.img.banquebcp.fr/app/uploads/sites/21/2026/06/02145946/cfonb-migration-iso20022-2025-12-17.pdf) (2025-12-17)
- [ISO 20022 Migration – Changes in Payments — Deutsche Bank](https://corporates.db.com/files/documents/in-focus/focus-topics/iso20022/Deutsche-Bank-ISO-20022-Changes-in-Payments-and-Account-Statements.pdf) (2025-09-25)
- [Spécifications externes Chorus Pro — portail.chorus-pro.gouv.fr](https://portail.chorus-pro.gouv.fr/sys_attachment.do?sys_id=5f5fc34f3bd187d49a4625b693e45afe&view=true) (2026-04-30)

### Messages SEPA (ISO 20022)
| Message | Sens | Version 2009 (legacy) | Version 2019 (actuelle) |
|---------|------|----------------------|-------------------------|
| **pain.001** | Entreprise → Banque (virements) | `pain.001.001.03` | `pain.001.001.09` |
| **pain.008** | Entreprise → Banque (prélèvements) | `pain.008.001.02` | `pain.008.001.08` |
| **pain.002** | Banque → Entreprise (compte rendu) | `pain.002.001.03` | `pain.002.001.10` |
| **camt.053/054** | Relevés / Avis opérations | — | — |

### Migration ISO 20022 v2019
- **Date effective interbancaire** : 17 mars 2024 (reportée du 19 nov 2023)
- **Obligation corporates** : **AUCUNE** — v2009 encore acceptée par la plupart banques françaises
- **Recommandation** : Migrer vers `pain.001.001.09` / `pain.008.001.08` pour :
  - Qualité information (alignement facturation électronique future)
  - LEI (Legal Entity Identifier) — fiabilisation AML-CFT/sanctions
  - Nouveaux champs optionnels (info structurée, tags XML additionnels)
- **Banques françaises** : Acceptent encore v2009 (choix banque/contrat)
- **Deutsche Bank** : Discontinue v2006 fin 2025, v2009 encore supporté

### Chorus Pro (Facturation électronique France)
- **Portail** : `portail.chorus-pro.gouv.fr`
- **Formats** : UBL 2.1, CII, Factur-X (PDF + XML embarqué)
- **Règles** : Spécifications techniques évolutives (ex: règle G9.04 - structure/service inactif)
- **Double certification** : NF525 (e-reporting) + NF203 (e-invoicing) = préparation réforme
- **Calendrier réforme** : Progressive selon taille entreprise (2024-2026)

### Implémentation technique MidasERP (CHANGELOG 1.1.0)
- ✅ **SEPA pain.001/008 + Chorus Pro** : Génération XML ISO 20022 validée contre schémas
- ✅ Envoi asynchrone (file Postgres + cron)
- ✅ Réconciliation par webhook
- ✅ Dégradation silencieuse si connecteur non configuré
- **RSI** : Vérifier version ISO utilisée (v2009 vs v2019), validation XSD, tests Chorus Pro

---

## 6. Plan d'action RSI — Prochaines couches (R20)

### Couche 1 : Fichier par fichier (src/+scripts/+drizzle exhaustif, par vagues)
- **Cible** : `src/lib/ledger*.ts`, `src/lib/idempotence*.ts`, `src/lib/sepa*.ts`, `src/db/schema.ts` (audit_log, idempotency_keys), `next.config.ts` (headers)
- **Recherche R19** : Cette synthèse (axes 1-5)
- **Critères UX R22** : Pas applicable (backend)

### Couche 2 : Fonctionnalité par fonctionnalité
- **Ledger immuable** : Double-entry, append-only, hash chaining, réconciliation
- **Idempotence généralisée** : Couverture complète routes mutantes, fingerprint, tests rejeu
- **NF525** : Gap analysis vs 4 conditions ISCA, signature RSA-PSS/ECDSA, archivage
- **Security headers** : CSP nonce-based + HSTS progressif, COOP/COEP
- **SEPA/Chorus Pro** : Migration v2019, validation XSD, tests intégration

### Couche 3 : Module par module
- **Module Comptabilité/Ledger** : `src/app/comptabilite/**`, `src/lib/ledger*`
- **Module Paiements/SEPA** : `src/app/api/sepa/**`, `src/lib/sepa*`
- **Module API Publique** : `src/app/api/public/**`, `src/lib/jeton-api-publique.ts`, `src/lib/idempotence*`
- **Module Sécurité** : `next.config.ts`, `src/lib/autorisation.ts`, headers middleware

### Couche 4 : RSI Global MidasERP
- Synthèse transversale : cohérence ledger ↔ idempotence ↔ audit_log
- Métriques : couverture tests (baseline 76.43%), fail-open (6 fichiers/2 clusters), fraîcheur docs
- `scripts/rsi-loop.ts --deep` : inventaires exhaustifs

### Couche 5 : RSI Bootstraps
- `docs/coord-bootstrap.md`, `docs/coord-protocol.md`, `AGENTS.md`
- Vérification alignement règles R18-R24, modèle chaîne, communication boucle fermée

---

## 7. Références (URLs citées)

1. https://dashhold.com/blog/designing-fintech-ledgers
2. https://www.moderntreasury.com/journal/best-practices-for-maintaining-a-ledger
3. https://www.moderntreasury.com/journal/how-to-scale-a-ledger-part-v
4. https://linkit.sh/blog/how-to-build-a-double-entry-ledger-system
5. https://clixo.sh/blog/immutable-audit-trail-financial-software-design
6. https://linkit.sh/blog/common-mistakes-building-financial-ledgers
7. https://app-fabric.com/blog/2025-05-audit-log-design
8. https://appmaster.io/blog/tamper-evident-audit-trails-postgresql
9. https://learn.microsoft.com/en-us/sql/relational-databases/security/ledger/ledger-overview
10. https://support.retailforce.cloud/hc/en-gb/articles/30251716235921-Changes-to-NF525-v2-3-Overview
11. https://certification.afnor.org/numerique/nf-logiciel-de-gestion-d-encaissement
12. https://nf525.com/index.php?Itemid=582&id=95&option=com_content&view=article
13. https://support.retailforce.cloud/hc/en-gb/articles/44954851410577-Software-identification-NF525-France
14. https://infocert.org/pos-certification-france
15. https://infocert.org/en/conformite-logicielle-pourquoi-comment-certifier-logiciel
16. https://nehos-groupe.com/services/conformite/nf525
17. https://infocert.org/en/nf203-comptabilite-informatisee
18. https://infocert.org/wp-content/uploads/2024/02/Plaquette_NF525-4.pdf
19. https://infocert.org/en/nf525
20. https://docs.stripe.com/api-v2-overview
21. https://stripe.com/docs/error-low-level
22. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Idempotency-Key
23. https://docs.stripe.com/plan-integration/get-started/server-side-integration
24. https://stripe.com/blog/idempotency
25. https://stripe.dev/blog/because-nobody-likes-being-charged-twice
26. https://apisix.apache.org/blog/2024/04/04/fix-duplicate-api-requests
27. https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header
28. https://wso2.com/api-platform/learn/idempotency-keys-for-apis
29. https://blog.openreplay.com/idempotency-api
30. https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html
31. https://secure-headers-project.owasp.org/best-practices
32. https://web.dev/articles/security-headers
33. https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
34. https://wstg.owasp.org/latest/06-Configuration_and_Deployment_Management/12-Additional_Browser_Security_Controls
35. https://aws.amazon.com/blogs/security/implementing-http-strict-transport-security-hsts-across-aws-services
36. https://secure-headers-project.owasp.org/response-headers
37. https://bhp-solutions.com/blog/security-headers-guide
38. https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
39. https://www.caduh.com/blog/security-headers-cheat-sheet
40. https://www.europeanpaymentscouncil.eu/news-insights/news/migration-sepa-payment-schemes-2019-version-iso-20022-postponed-sunday-17-march
41. https://www.europeanpaymentscouncil.eu/document-library/guidance-documents/guidance-migration-2019-version-iso-20022-based-xml-messaging
42. https://www.generatesepa.com/fr/blog/format-fichier-xml-sepa-explique
43. https://www.bis.org/publications/harmonised-iso-20022-data-requirements-enhancing-cross-border-payments-original-report.pdf
44. https://validatefin.com/en/tools/sepa/france
45. https://flow.db.com/files/documents/more/publications/flow-briefing/Deutsche-Bank-flow-briefing-New-SEPA-Rulebook.pdf
46. https://www.img.banquebcp.fr/app/uploads/sites/21/2026/06/02145946/cfonb-migration-iso20022-2025-12-17.pdf
47. https://corporates.db.com/files/documents/in-focus/focus-topics/iso20022/Deutsche-Bank-ISO-20022-Changes-in-Payments-and-Account-Statements.pdf
48. https://portail.chorus-pro.gouv.fr/sys_attachment.do?sys_id=5f5fc34f3bd187d49a4625b693e45afe&view=true