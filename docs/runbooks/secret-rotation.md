# Runbook — Rotation des secrets

> Référence unique pour toutes les rotations programmées (calendrier) ou
> d'urgence (compromission). Public : DevOps, COORD1, DBA.
> S'appuie sur `docs/on-call.md` (décision, escalade),
> `docs/alerting-runbook.md` (si la rotation casse un service) et
> `docs/runbooks/rollback.md` (retour arrière).

## 0. Principes non négociables

1. **Jamais dans git, jamais dans l'historique shell** : les secrets vivent
   dans les fichiers `.env` (ignorés par git) et dans le coffre de
   l'association. Une valeur qui a été committée est réputée compromise.
2. **Génération** : `openssl rand -hex 32` (ou `-base64 32`), jamais de
   valeur mémorisée ou réutilisée entre environnements/clients.
3. **Deux signatures** pour toute rotation à impact service : **COORD1 +
   DevOps** (DBA en plus si base concernée).
4. **Fenêtre de maintenance** : toute rotation qui invalide des connexions
   existantes se fait en fenêtre planifiée (voir calendrier §8), sauf
   rotation d'urgence.
5. **Vérification post-rotation obligatoire** : `scripts/smoke-tests.sh`
   + checklist §9. Une rotation sans vérification n'est pas faite.
6. **Une rotation ratée se restaure** : garder l'ancienne valeur écrite
   (coffre) jusqu'à la fin de la vérification.

### Enregistrement des rotations

Chaque rotation (programmée ou d'urgence) est consignée dans le journal des
incidents/ops : date, secret, portée, opérateur, vérification, incident
éventuel. C'est la preuve pour l'audit et le point d'entrée du post-mortem
si ça dérape.

## 1. Inventaire & fréquence

| Secret | Portée | Impact d'une rotation | Fréquence | Fenêtre |
|---|---|---|---|---|
| `SESSION_SECRET` (cookie `session`, HMAC) | par conteneur | **toutes les sessions coupées** → reconnexion | 90 j | Oui (faible) |
| `DB_PASSWORD` / `DATABASE_URL` | par base | redémarrage app + db | 90 j | Oui |
| `API_PUBLIQUE_CLE_PRIVEE` | registre seul | jetons API publique invalidés | 1 an ou urgence | Oui |
| `API_PUBLIQUE_CLE_PUBLIQUE` | registre + **tous** les clients | idem (doit rester alignée sur la privée) | idem | Oui |
| `CLES_API_CLE_INTERNE` | registre + tous les clients | gestion des clés API en erreur (repli D13 : 503 / inactive) | 90 j | Oui (courte) |
| `BREVO_QUOTA_CLE_INTERNE` | registre seul | réservation d'envoi Brevo refusée côté client | 90 j | Non (impact limité) |
| `REGISTRE_SECRET` | registre + tous les clients | activation/exécution modules store en erreur | 90 j | Oui (courte) |
| `STRIPE_SECRET_KEY` | registre/conteneur paiement | paiements en erreur | au besoin | Oui |
| `STRIPE_WEBHOOK_SECRET` | conteneur recevant les webhooks | **webhooks Stripe rejetés** (signature invalide) | au besoin | Oui |
| `BREVO_CLE_API_TRANSACTIONNEL` | concernés | notifications/feedback non envoyés | 1 an | Non |
| `DEEPL_API_KEY` | concernés | traduction vitrine/interface silencieusement arrêtée | 1 an | Non |
| VAPID (`VAPID_*`) | par conteneur | **abonnements push invalidés** (re-abonnement) | 1 an | Oui |
| `SAUVEGARDE_AGE_CLE_PUBLIQUE` | concernés | nouveaux dumps chiffrés avec une clé différente (voir §7) | 2 an | Non |
| `SAUVEGARDE_S3_*` | concernés | sauvegardes qui échouent silencieusement (alerte `sauvegarde_echouee`) | 90 j | Non |
| `UNLEASH_API_TOKEN` | tous les clients | flags indisponibles (repli : flags à `false`) | 1 an | Non |
| `MINIO_*`, `CONNECTEURS_PROSPECTION_CLE` | concernés | GED / connecteurs prospection en erreur | 1 an | Oui (GED) |

> Règle d'or : **aligner d'abord tous les récepteurs, puis la source**, ou
> l'inverse selon le sens de vérification — chaque section indique l'ordre
> exact. Un désalignement temporaire se traduit par des 401/403/503, pas
> par une perte de données.

## 2. `SESSION_SECRET` (cookie de session HMAC)

Sessions de 12 h (`src/lib/auth.ts`) signées avec HMAC : une rotation
invalide **toutes** les sessions, sur **un seul** conteneur à la fois (c'est
par conteneur que la valeur est lue).

```sh
NOUVEAU=$(openssl rand -hex 48)     # 1) générer, noter au coffre
# 2) éditer le .env du conteneur concerné : SESSION_SECRET=<nouveau>
# 3) redémarrer UNIQUEMENT le service app du conteneur
docker compose -p client-<sous-domaine> up -d --no-deps app
# 4) vérifier : nouvelle connexion sur https://<sous-domaine>.<racine>/login
#    + scripts/smoke-tests.sh https://<sous-domaine>.<racine> --client <sous-domaine>
```

- **Impact utilisateur** : déconnexion immédiate, reconnexion sans perte de
  données (aucun état côté client). Prévenir le client si rotation
  programmée (fenêtre hors heures ouvrées).
- **Ordre multi-clients** : jamais tous les conteneurs d'un coup — vaguées
  de 5 clients max pour garder la capacité de rétablir (garder l'ancienne
  valeur au coffre).
- **Urgence (fuite)** : rotation immédiate sur le conteneur touché, puis
  sur tous les autres sous 24 h, en vaguées.

## 3. Mots de passe base de données

`DB_PASSWORD` sert à la fois au service `db` (Postgres) et à
`DATABASE_URL` (application). Ordre exact, fenêtre de ~2 min par conteneur :

```sh
NOUVEAU=$(openssl rand -hex 24)
# 1) Créer le nouvel utilisateur dans Postgres (l'ancien reste valide)
docker compose -p client-<sous-domaine> exec -T db \
  psql -U midaserp -d midaserp -c \
  "CREATE ROLE midaserp_nouveau LOGIN PASSWORD '<NOUVEAU>'; GRANT ALL ON SCHEMA public TO midaserp_nouveau; GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO midaserp_nouveau; GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO midaserp_nouveau;"
# Alternative simplifiée en fenêtre d'arrêt : ALTER ROLE midaserp WITH PASSWORD '<NOUVEAU>';
# 2) Mettre à jour DB_PASSWORD + DATABASE_URL dans le .env du projet client
# 3) Redémarrer db puis app (ordre important)
docker compose -p client-<sous-domaine> up -d db
docker compose -p client-<sous-domaine> up -d --no-deps app
# 4) Vérifier : /api/health → {"statut":"ok"} + smoke tests
# 5) Sur l'ancien mot de passe (si étape 1 en parallèle) :
#    REVOKE/ DROP l'ancien rôle une fois vérifié
```

- Ne jamais toucher au rôle `postgres` (super-utilisateur de maintenance).
- Base du **registre** : mêmes étapes avec le projet compose registre
  (`infra/docker-compose.yml` + surcouche registre), décision COORD1 + DBA.
- Base `unleash-db` / `glitchtip-db` : même principe, remettre
  `UNLEASH_DB_PASSWORD` / `GLITCHTIP_DB_PASSWORD` en cohérence (ils sont
  dans `DATABASE_URL` du service concerné).

## 4. Paire Ed25519 de l'API publique (`API_PUBLIQUE_CLE_PRIVEE` / `_PUBLIQUE`)

Le registre **signe** les jetons avec la clé privée, chaque client les
**vérifie** avec la clé publique (`src/lib/jeton-api-publique.ts`). Les deux
doivent donc être changées ensemble, et les jetons déjà émis (durée 1 h) ne
sont plus valides après rotation.

```sh
# 1) Générer la nouvelle paire (PEM)
openssl genpkey -algorithm ed25519 -o cle-privee.pem
openssl pkey -in cle-privee.pem -pubout -o cle-publique.pem
# 2) ORDRE : publique chez TOUS les clients d'abord, privée au registre ensuite.
#    (l'inverse crée ~1 h de rejets de jetons — acceptable en urgence,
#     mais jamais en rotation planifiée)
#    → scripts/provisionner-client.sh réinjecte API_PUBLIQUE_CLE_PUBLIQUE ;
#      sinon éditer le .env de chaque conteneur + up -d --no-deps app
# 3) Registre : API_PUBLIQUE_CLE_PRIVEE=<pem sur une ligne \n converti>, up -d app
# 4) Vérifier : POST /api/public/... avec un jeton frais (200), et un jeton
#    de la veille (401 attendu)
```

- **Compromission de la privée** : rotation **immédiate** + révocation de
  toutes les clés d'accès de la table `cles-api` (les tiers reçoivent de
  nouveaux jetons à la prochaine connexion).
- La clé privée ne doit **jamais** exister sur un conteneur client (règle
  AGENTS.md) : vérifier `docker inspect` après rotation.

## 5. Clés internes partagées (`CLES_API_CLE_INTERNE`, `BREVO_QUOTA_CLE_INTERNE`, `REGISTRE_SECRET`)

Ce sont des secrets **symétriques partagés** : registre ↔ tous les clients,
envoyés dans l'en-tête `X-Cle-Interne`. Désalignement = refus (repli D13
non bloquant : 503 / service inactive, jamais de crash).

**Procédure (fenêtre ~5 min, tous les clients d'un coup) :**

1. Générer la nouvelle valeur, l'écrire au coffre.
2. **Registre d'abord** : éditer `infra/.env.registre`, `up -d --no-deps app`.
3. **Clients ensuite, immédiatement** : boucle sur les `.env` clients
   (`CLES_API_CLE_INTERNE` / `REGISTRE_SECRET`), puis
   `docker compose -p client-X up -d --no-deps app` pour chacun.
4. Pendant la fenêtre, les appels concernés répondent 503/inactifs — c'est
   attendu et non bloquant (D13) : aucune donnée n'est perdue.
5. Vérifier : `POST /api/cles-api/*`, `POST /api/brevo/reserver-envoi`,
   activation de module store (`/store/modules/<slug>/activer`), puis
   smoke tests registre + 2 clients au hasard.

`BREVO_QUOTA_CLE_INTERNE` (registre seul) : rotation simple, sans fenêtre —
seul le quota d'envoi Brevo est touché pendant la seconde de redémarrage.

## 6. Clés tierces

### 6.1 Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`)

1. **Secret key** : Dashboard Stripe → Developers → API keys → *Rollable
   secret* → générer, noter l'ancien (révocation programmée à J+7).
2. Mettre à jour `STRIPE_SECRET_KEY` dans le `.env` du conteneur concerné,
   `up -d --no-deps app`, tester un paiement réel de 0,50 € puis rembourser.
3. **Webhook secret** : Dashboard → Webhooks → l'endpoint → *Reveal signing
   secret* → nouvelle valeur dans `STRIPE_WEBHOOK_SECRET`, redémarrer.
   Ordre : ajouter la **nouvelle signature** avant de retirer l'ancienne
   (Stripe accepte plusieurs *signing secret* en révélation successive) ;
   pendant la fenêtre, un webhook signé avec l'ancien secret est rejeté →
   rejouer les événements depuis le Dashboard (button *Resend*).
4. Vérifier : `POST /api/webhooks/...` Stripe répond 200 dans les logs
   (`docs/webhooks-idempotence.md` : rejouer est sûr, idempotence assurée).

### 6.2 Brevo (`BREVO_CLE_API_TRANSACTIONNEL`)

Brevo → Settings → API keys → generate. Mettre à jour le `.env`,
`up -d --no-deps app`. Aucune fenêtre : sans clé valide, la notification
n'est simplement pas envoyée (dégradation silencieuse autorisée).
Vérifier avec un envoi réel (bouton de feedback / email transactionnel).

### 6.3 DeepL (`DEEPL_API_KEY`)

Même procédure que Brevo, sans fenêtre. Vérifier par
`npm run vitrine:traduire` manuel sur un conteneur de test : sans erreur
`403` dans les logs du service `cron`.

### 6.4 VAPID (notifications push)

`npx web-push generate-vapid-keys` → `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, garder `VAPID_SUBJECT` (mailto identifiant
l'exploitant).

- **Impact** : les abonnements existants (table `abonnementsPush`) deviennent
  invalides côté service push : les envois échouent et les abonnements en
  erreur sont purgés automatiquement (`src/lib/push.ts`). Les utilisateurs
  doivent réactiver les notifications (une fois, sans impact sur les autres
  fonctionnalités).
- Fenêtre conseillée + message interne « réactivez vos notifications ».
- Vérifier : préférence de notification poussée depuis `/parametres`, ou
  reprise d'un envoi réel.

## 7. Sauvegardes (`SAUVEGARDE_AGE_CLE_PUBLIQUE`, `SAUVEGARDE_S3_*`)

- **Clé `age`** : `age-keygen` → nouvelle clé. La nouvelle valeur ne
  chiffre que les **nouveaux** dumps : **conserver l'ancienne clé privée
  au coffre** tant que des `.age` chiffrés avec elle subsistent (rétention
  365 j). Le test de restauration mensuel
  (`docs/runbooks/backup-restore.md` §5) doit déchiffrer **un dump ancien et
  un dump récent** après rotation.
- **Identifiants S3** : créer les nouveaux côté fournisseur (anciens encore
  valides), mettre à jour le `.env`, `docker compose up -d --no-deps
  sauvegarde`, déclencher une sauvegarde manuelle
  (`docker compose run --rm sauvegarde`), vérifier l'upload, puis révoquer
  les anciens identifiants. Ne jamais laisser une fenêtre où la sauvegarde
  échoue silencieusement (alerte `sauvegarde_echouee`).

## 8. Calendrier type

| Périodicité | Secrets |
|---|---|
| **Trimestriel (90 j)** | `SESSION_SECRET`, `DB_PASSWORD`, `CLES_API_CLE_INTERNE`, `REGISTRE_SECRET`, `BREVO_QUOTA_CLE_INTERNE`, `SAUVEGARDE_S3_*` |
| **Annuel** | paire API publique Ed25519, `BREVO_CLE_API_TRANSACTIONNEL`, `DEEPL_API_KEY`, VAPID, `UNLEASH_API_TOKEN`, `MINIO_*`, `CONNECTEURS_PROSPECTION_CLE` |
| **Biannuel** | `SAUVEGARDE_AGE_CLE_PUBLIQUE` (+ rétro-déchiffrement des dumps) |
| **À chaque compromission** | tout secret concerné, immédiatement, procédure d'urgence (§9.3) |

Ordre dans un même créneau : secrets **sans fenêtre** d'abord (Brevo,
DeepL, Unleash, S3), puis **avec fenêtre** (sessions → DB → clés internes),
toujours un secret à la fois, avec vérification entre chaque.

## 9. Check-lists

### 9.1 Avant

- [ ] Décision COORD1 + DevOps tracée (DBA si base)
- [ ] Nouvelle valeur générée et écrite au **coffre** (pas dans le ticket)
- [ ] Ancienne valeur conservée jusqu'à vérification finale
- [ ] Fenêtre annoncée (clients concernés + interne) si impact visible
- [ ] Snapshot frais si base concernée (`docs/runbooks/backup-restore.md` §7)

### 9.2 Après

- [ ] `/api/health` `ok` (registre + client touché)
- [ ] `scripts/smoke-tests.sh` : 0 échec
- [ ] Test fonctionnel ciblé (connexion, clé API concernée, push, paiement…)
- [ ] Ancienne valeur révoquée côté fournisseur (quand applicable)
- [ ] Rotation consignée (date, secret, portée, opérateur, résultat)

### 9.3 En cas de compromission avérée

1. Couper l'accès (révoquer côté fournisseur) **avant** de discuter.
2. Rotation immédiate du secret concerné (procedures ci-dessus, sans
   fenêtre planifiée).
3. Étendre : quels autres secrets partagent la même valeur ? (jamais de
   valeur partagée entre clients, mais vérifier.)
4. Vérifier les journaux depuis la date de compromission supposée.
5. Incident déclaré → `docs/alerting-runbook.md` (P1 si données exposées),
   post-mortem dans les 48 h (`docs/postmortem-template.md`).

## 10. Références

- `docs/runbooks/rollback.md` — retour arrière si la rotation casse un service
- `docs/runbooks/backup-restore.md` — rotation `age`/S3 et tests de restauration
- `docs/runbooks/scaling.md` — secrets générés à chaque provisionnement client
- `docs/alerting-runbook.md`, `docs/on-call.md` — décision et escalade
- `.env.example` — inventaire complet des variables et de leur portée
