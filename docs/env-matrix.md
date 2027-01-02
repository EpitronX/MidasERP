# Matrice d'environnement Phase 1

| Variables | Portée | Contexte de déploiement |
|---|---|---|
| DB_PASSWORD, SESSION_SECRET, DATABASE_URL | critique | compose / provisionner |
| BREVO_QUOTA_CLE_INTERNE, API_PUBLIQUE_CLE_PRIVEE | central-only | registre uniquement |
| CLES_API_CLE_INTERNE, API_PUBLIQUE_CLE_PUBLIQUE, REGISTRE_URL, CLIENT_ID, STRIPE_* | client | prod overlay / provisionner |
| WEBHOOKS_DISPATCH_SECRET | dispatch | manquant |
| SENTRY, OPENREPLAY, VAPID, MINIO, DEEPL, WHATSAPP, UNIVERSIGN | optionnels | dégradation silencieuse |