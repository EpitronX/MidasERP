# OpenReplay auto-hébergé

Analyse UX (Data-Driven Design) : replay de session, détection automatique
des rage clicks et dead clicks, et quelques événements métiers à fort
enjeu (voir `src/lib/openreplay.ts` pour le Tracking Plan complet).

Un seul projet OpenReplay pour toute la plateforme (tous les clients
MIDAS ERP), segmenté côté tracker par rôle (`setMetadata("role", ...)`)
et par sous-domaine (`setMetadata("tenant", ...)`), jamais par une donnée
personnelle. Adapté du compose officiel v2.0.0
(`openreplay/openreplay`, `scripts/docker-compose/docker-compose.yaml`) :
mêmes images et versions, routé via le Traefik déjà en place
(`../docker-compose.yml`) plutôt que par le Caddy embarqué dans la stack
d'origine. Voir les commentaires en tête de `docker-compose.yml` pour le
détail des changements.

## Installation (une fois, sur le VPS)

Prérequis : le Traefik partagé déjà démarré (`../docker-compose.yml`),
et un enregistrement DNS pour le sous-domaine choisi (ex.
`replay.midaserp.com`), **avant** de lancer ce qui suit (Let's Encrypt
refuse sinon le certificat).

```bash
cd infra/openreplay
cp common.env.example .env
# Éditer .env : renseigner COMMON_DOMAIN_NAME (ex. replay.midaserp.com)
./generer-secrets.sh        # remplace les "change_me_*" restants, sans toucher le reste
docker compose --profile migration up --force-recreate -d
docker compose up -d        # démarre les services applicatifs
```

Puis ouvrir `https://<COMMON_DOMAIN_NAME>/signup` pour créer le premier
compte administrateur OpenReplay, créer un projet, et récupérer sa clé
(Préférences > Projets > clé de projet).

Reporter cette clé dans le `.env` **racine du dépôt** (pas celui-ci) :

```
NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY=<clé copiée>
NEXT_PUBLIC_OPENREPLAY_INGEST_POINT=https://<COMMON_DOMAIN_NAME>
```

Ces deux variables sont des arguments de build Docker (voir `Dockerfile`
et `docker-compose.yml` à la racine) : tout conteneur client reconstruit
après ce réglage embarque le tracker. Tant qu'elles sont absentes, le
tracker ne démarre jamais (fonctionnalité optionnelle, voir
`src/lib/openreplay.ts`).

## Mise à jour

Changer les `*_VERSION` dans `.env`, puis :

```bash
docker compose pull
docker compose up -d
```

## Lacune connue (dépôt officiel v2.0.0)

`docker-envs/otel-collector.env`, `docker-envs/otlp.env` et
`docker-envs/tasks.env` sont absents du dépôt officiel à cette version
(vérifié en clonant `github.com/openreplay/openreplay` au tag `v2.0.0` le
2026-12-27), alors que `docker-compose.yaml` officiel y fait référence.

Les trois fichiers présents sous ces noms dans ce dépôt ont été
reconstitués par nos soins, à partir du schéma commun aux autres services
(connexion Postgres/Redis), non confirmés auprès d'OpenReplay :

- `tasks.env` : service toujours actif (`tasks-openreplay`), nécessaire
  au démarrage normal de la stack. À surveiller en priorité si ce
  service se comporte anormalement.
- `otel-collector.env` et `otlp.env` : services optionnels (ingestion
  OpenTelemetry additionnelle, pas requise pour le replay, les
  rage/dead clicks ni les alertes), désactivés par défaut ici (profil
  `otel`). À vérifier avant d'activer `docker compose --profile otel up -d`.

## Alertes automatiques

Voir `provisionner-alertes.mjs` (à lancer une fois le projet créé et sa
clé obtenue). Il crée les alertes "pic d'erreurs JavaScript" et "pic
d'erreurs backend" directement (métriques prédéfinies par OpenReplay).

Pour une alerte sur un pic de **rage clicks**, OpenReplay exige d'abord
une Métrique personnalisée (Cards > Nouvelle métrique > Problèmes >
"Click Rage", dans le tableau de bord) : la créer une fois à la main, puis
passer son identifiant de série en `OPENREPLAY_SERIE_RAGE_CLICKS` au
script. Ce n'est pas automatisable sans cette étape manuelle : l'API de
création de ces métriques personnalisées n'a pas pu être confirmée avec
certitude dans le temps disponible (voir les commentaires en tête du
script) ; signalé ici plutôt que deviné.

```bash
OPENREPLAY_URL=https://replay.midaserp.com \
OPENREPLAY_EMAIL=admin@midaserp.com \
OPENREPLAY_MOT_DE_PASSE=... \
OPENREPLAY_PROJECT_ID=1 \
OPENREPLAY_WEBHOOK_URL=https://... \
node infra/openreplay/provisionner-alertes.mjs
```
