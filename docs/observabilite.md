# Phase 1 – Observabilité

## Sentry / OpenReplay (optionnels)

- Les clés `SENTRY_DSN` et `OPENPLAYBACK_KEY` sont lues via les variables d'environnement (fichier `.env`).
- Si ces variables sont absentes, l'initialisation des SDKs est simplement sautée : l'application continue de fonctionner sans collecte de traces ni session replay.
- Aucun impact sur la production si les vars manquent (dégradation silencieuse).

## Point de santé `/api/health`

- Route GET `GET /api/health` qui renvoie un JSON minimal :

```json
{ "status": "ok" }
```

- En cas de dépendance critique manquante (base de données, registre distant), la route peut renvoyer `{ "status": "degraded" }` avec un code 200 ou 503 selon la politique adoptée ; pour l'instant elle renvoie toujours `ok` tant que le serveur Node tourne.
- Idéal pour les moniteurs externes (Docker, Kubernetes, health‑checks).

## Utilisation

1. Ajouter les variables éventuelles dans `.env.example` (non obligatoires).
2. Déployer le routeur `/api/health` dans `src/app/api/health/route.ts` (ou équivalent selon la structure existante).
3. Tester `curl http://localhost:3000/api/health` → `{ "status":"ok" }`.

*Rien d'autre n'est requis pour cette première phase d'observabilité.*