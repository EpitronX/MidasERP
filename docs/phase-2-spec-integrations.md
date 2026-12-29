# Spécification — Intégrations tierces

## Intégrations supportées
| Intégration | Usage | Variable d'environnement | Dégradation silencieuse |
|-------------|-------|-------------------------|------------------------|
| Stripe | Paiements, webhooks abonnements | STRIPE_WEBHOOK_SECRET | Oui (cron sans action) |
| Brevo | Envoi emails, quota Essentiel | BREVO_QUOTA_CLE_INTERNE | Oui |
| DeepL | Traduction vitrine (cron 3h) | (optionnel) | Oui |
| VAPID | Web-push | (optionnel) | Oui |
| UniversalSign | Signature électronique | (optionnel) | Oui |
| WhatsApp | Messages prospection | (optionnel) | Oui |
| Extism/WASM | Modules store sandbox | (optionnel) | Oui |
| Registre central | Clients, abonnements, tarifs, clés API | REGISTRE_URL + CLIENT_ID | Oui (repli cache/défaut) |
| API publique | Jeton Bearer Ed25519 | API_PUBLIQUE_CLE_PRIVÉE | Oui |

## Règles
- Aucune variable optionnelle absente ne lève d'erreur.
- Secrets central-only : BREVO_QUOTA_CLE_INTERNE, API_PUBLIQUE_CLE_PRIVÉE, STRIPE_WEBHOOK_SECRET.
- Variables client : API_PUBLIQUE_CLE_PUBLIQUE (registre + conteneurs clients).
- Nouvelle variable → .env.example + docker-compose.prod.yml + scripts/provisionner-client.sh.

---
Statut : À faire