# ADR 0005 - Vague 1 « Noyau Vital » : périmètre Section 1 de `a-faire.txt`

- **Date** : 2027-01-01
- **Statut** : accepte

## Contexte

La Vague 1 « Noyau Vital » reprend la Section 1 du fichier de tâches de
l'opérateur (`a-faire.txt`) : les garanties fondamentales à poser avant
toute évolution (Vague 2 « Noyau Dur & Conformité » : NF525, dunning,
tests d'intégration — cf. `docs/roadmap-vagues-2-3.md`).

Sans ces garanties, aucune comptabilité, aucun paiement et aucune donnée
sensible ne peuvent être considérés comme fiables : l'audit doit être
inaltérable, les appels mutants doivent être rejouables sans doublon, le
navigateur doit être verrouillé, et les flux de paiement SEPA / facturation
publique doivent être générés, envoyés et réconciliés de façon traçable.

La Vague 1 s'exécute sous les conventions projet (cf. ADR 0004) : stack
existante, Postgres seul, dégradation silencieuse, secrets central-only.

## Décision

### 1. Ledger immuable

- Le journal d'audit `audit_log` reste **append-only** : trigger
  `audit_log_immuable` (`BEFORE UPDATE OR DELETE FOR EACH ROW`) qui lève
  une exception sur toute modification ou suppression (ADR 0004 « journal
  d'audit immuable », migration 0031) — étendu sans exception aux écritures
  du Grand Livre (migration 0038 « Grand Livre Immuable »).
- **Chaque ligne est signée par HMAC** (secret dédié, central-only) : toute
  altération hors application — y compris réécriture directe en base — est
  détectable à la vérification (tamper-evident). La signature couvre le
  contenu de la ligne (horodatage, action, table, entité, états
  `avant`/`apres`).
- L'audit continue d'être écrit **dans la même transaction** que
  l'écriture (`creerAvecAudit` / `modifierAvecAudit` /
  `supprimerAvecAudit`) : une ligne d'audit existe si et seulement si
  l'écriture a eu lieu.
- Correction = nouvelle ligne, jamais de retouche ; le verrouillage
  optimiste (colonne `version`, 409 en cas de divergence) complète le
  dispositif contre les écrasements concurrents.

### 2. Idempotence généralisée

- Table **`idempotency_keys`** : clé reçue (`Idempotency-Key`), hash du
  corps, réponse mémorisée, état (`en_cours` / `terminee` / `echouee`),
  TTL purgé par cron, contrainte d'unicité sur la clé.
- Middleware **`withIdempotence`** appliqué aux routes mutantes exposées à
  un rejeu réseau ou client : API publique, webhooks entrants, checkout et
  écritures de paiement/billetterie.
  - Rejeu avec la même clé et le même corps → **la réponse mémorisée est
    renvoyée**, sans seconde écriture.
  - Rejeu avec un corps différent → **409** (conflit de clé).
  - Absence de clé sur une route qui l'exige → 400 documenté.
- Complémentaire du verrouillage optimiste (§1) et de l'idempotence webhook
  déjà en place (`event.id` côté Stripe) : ces mécanismes ne se
  remplacent pas, ils se couvrent à des couches différentes (transport,
  concurrence, fournisseur).

### 3. CSP strict + HSTS

- **CSP avec nonce par requête** : nonce généré côté serveur à chaque
  requête, injecté uniquement dans les balises `<script>`/styles
  concernés ; **aucune directive `unsafe-inline`** (ni `unsafe-eval`).
- **HSTS** : `Strict-Transport-Security` sur toutes les réponses HTTPS
  (`max-age` long, `includeSubDomains`), en-têtes consolidés dans
  `next.config.ts` avec l'existant (`X-Frame-Options: DENY`, caméra
  réservée à `/billets/scan`).
- **Exceptions documentées et minimales** :
  - `/widget` : iframe cliente — seule page autorisée à être embarquée
    (déjà l'exception `X-Frame-Options`), CSP dédiée.
  - `/billets/scan` : `Permissions-Policy` caméra inchangée.
- Rapports de violation (`report-uri` / `report-to`) en écho silencieux
  (T-135) : aucune erreur bloquante levée si le point de collecte n'est
  pas configuré.

### 4. SEPA pain.001/008 + Chorus Pro

- **Génération XML ISO 20022** : `pain.001` (virements) et `pain.008`
  (prélèvements) validés contre les schémas officiels avant mise en file ;
  mandats SEPA rattachés aux mandants.
- **Facturation publique (Chorus Pro)** : export XML ISO 20022 accepté par
  Chorus Pro, généré depuis les écritures de facturation.
- **Envoi asynchrone** : la mise en file, l'envoi et les tentatives
  suivent le mécanisme de file du projet (tables Postgres + cron — ADR
  0004, pas de broker externe), avec backoff et journalisation.
- **Réconciliation webhook** : statuts renvoyés par la banque ou le portail
  rapprochés automatiquement des écritures (paiement, échéance,
  rapprochement bancaire), écarts tracés dans le journal d'audit.
- **Dégradation silencieuse** : sans connecteur bancaire ni identifiant
  Chorus Pro configuré, les modules restent inactifs sans erreur au
  démarrage (secret/variable optionnelle = comportement constant du
  projet).

### 5. Conventions projet (garde-fous de la Vague 1)

Toutes les livraisons de la Vague 1 — et les suivantes — respectent :

1. **Tests unitaires seuls** : logique testable dans des fonctions pures
   de `src/lib/`, stubs d'env (`vi.stubEnv`), aucun test d'intégration DB
   ni HTTP réel.
2. **Migrations additives uniquement** : une migration appliquée ne se
   modifie jamais ; `npm run db:generate` → relecture du SQL → `db:migrate`.
3. **Granularité < 30 min** : chaque tâche = une action atomique
   vérifiable (cf. principes roadmap §20).
4. **QA 4/4** : `npm run lint` → `npm test` → `npm run build`
   (+ `check:env`, typecheck, intégrité fichiers via `npm run qa`),
   validé sur HEAD committé (R14).
5. **Dégradation silencieuse** : une intégration optionnelle absente
   (Stripe, DeepL, Brevo, registre…) désactive sa fonctionnalité sans
   lever d'erreur.
6. **Secrets central-only** : `BREVO_QUOTA_CLE_INTERNE`,
   `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` (+ nouveau secret
   HMAC du ledger) jamais injectés dans les déploiements clients.

## Conséquences

- **Positives**
  - L'audit et le grand livre deviennent une preuve : altérations
    détectables (HMAC), inaltérables par le code ou SQL (trigger),
    atomiques avec les écritures.
  - Les appels mutants deviennent rejouables : plus de doublon de
    paiement ni de billet après un rejeu réseau, réponse stable pour le
    client.
  - Surface d'attaque navigateur réduite (CSP nonce, HSTS) avec un
    périmètre d'exception unique et explicite (`/widget`).
  - Les paiements SEPA et la facturation publique sortent en fichiers
    standardisés, traçables de bout en bout (file → envoi → webhook de
    réconciliation → audit).
  - Les conventions §5 rendent la Vague 1 vérifiable : même définition du
    « fait » pour chaque tâche.

- **Coûts et limites acceptés**
  - CSP strict = coût d'implémentation (propagation du nonce partout,
    tests d'en-têtes) et régression possible sur un contenu inline non
    prévu → migration progressive avec exceptions minimales documentées.
  - `idempotency_keys` = table à purger (cron TTL) et volume de stockage
    à surveiller.
  - HMAC du ledger = secret supplémentaire à garder et faire tourner
    (central-only) ; il **détecte** l'altération, il ne prouve pas
    l'origine sans protection du secret (limite assumée, cf. ADR 0004
    « TRUNCATE »).
  - SEPA/Chorus Pro : formats stricts, rejets bancaires possibles →
    journal d'erreurs + reprise ; les clés réelles restent une attente
    opérateur (QCM #4 : aucune clé fournie).

## Alternatives

- **Ledger signé par chiffrement (AES) au lieu de HMAC** : écarté — le
  besoin est la détection d'altération, pas le secret sur un journal déjà
  lisible ; le chiffrement complexifie la lecture et la purge.
- **Idempotence uniquement sur les webhooks Stripe** : écarté — ne couvre
  ni l'API publique ni les rejeux client ; `withIdempotence` généralise
  le même principe à toutes les routes mutantes.
- **CSP avec `unsafe-inline` + nonce optionnel** : écarté — l'assouplissement
  neutralise l'objectif (injection script) ; le nonce strict est la
  seule posture cohérente avec le durcissement des en-têtes existants.
- **Broker externe (Redis/BullMQ/NATS) pour l'envoi SEPA asynchrone** :
  écarté — voir ADR 0004 : tables Postgres + cron suffisent, sans service
  additionnel par déploiement client.
- **Conventions en « temps opportun » (hors périmètre Vague 1)** :
  écarté — les six garde-fous font partie du livrable : sans eux, la
  Vague 2 (NF525, dunning) s'appuierait sur des fondations non vérifiées.
