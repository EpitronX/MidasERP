# Runbook — Alerting & gestion d'incident

> Procédure unique de traitement des alertes Prometheus/Grafana
> (`monitoring/alerting-rules.yml`). Public : on-call, COORD1.
> Complété par `docs/on-call.md` (rôles, contacts, escalade),
> `docs/runbooks/rollback.md` (retour arrière), `docs/postmortem-template.md`.

## 1. Priorités

| Priorité | Définition | Ack | Diagnostic | Escalade | Post-mortem |
|---|---|---|---|---|---|
| **P1** | Service indisponible ou données menacées : health check KO > 2 min, 5xx > 3 %, base inaccessible, disque > 90 %, fuite/compromission, sauvegarde > 36 h sans succès | **< 5 min** | en continu, statut toutes les 10 min | COORD1 + DevOps immédiat ; DBA si base | **< 48 h** |
| **P2** | Dégradation marquée sans coupure : 5xx > 1 %, P95 > 200 ms soutenu, RAM > 85 %, connexions DB > 80 %, cron/webhooks en échec, TLS à risque | **< 30 min** | diagnostic sous 1 h | Tech Lead si non résolu en 1 h | < 48 h si impact client |
| **P3** | Anomalie sans impact utilisateur : replis D13 en fonction (registre, Unleash), redémarrage inattendu, requêtes lentes isolées, perte de métriques | **< 4 h** | au prochain créneau | Tech Lead si récurrent (> 2 en 7 j) | pas de post-mortem, note au journal ops |

Règle : **une alerte non ack en 5 min devient une alerte P1** (le silence est
le pire signal).

## 2. Premières minutes (toutes priorités)

1. **Ack** : noter dans le canal d'incident (Slack `#incident` ou
   `#go-live`) — « ack P1 sur *HealthCheckHorsLigne* instance X, je prends ».
   Le second de garde (`docs/on-call.md`) est pingué en même temps.
2. **Ouvrir** : dashboard Grafana correspondant (Traefik / App / DB /
   Unleash, `monitoring/grafana-dashboards.json`) + les logs :
   ```sh
   docker compose -p client-<sous-domaine> logs --tail=200 app
   docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml logs --tail=200 app
   ```
3. **Chronométrer** : heure de début d'incident notée dans le canal (sert
   au MTTR et au post-mortem).
4. **Isoler** : un seul conteneur ou tous ? registre ou client ? la base ou
   l'app ? (tableau §3).

## 3. Diagnostic guidé

### 3.1 `/api/health` KO (alerte `HealthCheckHorsLigne`)

```sh
curl -i https://<instance>/api/health          # 503 = statut "degrade" ou erreur DB
docker compose ... ps                           # état db / app / migrate
docker compose ... exec -T db pg_isready -U midaserp -d midaserp
```

| Réponse | Cause probable | Action |
|---|---|---|
| timeout | conteneur ou Traefik mort | `up -d --no-deps app`, sinon rollback infra (< 5 min) |
| 503 + `statut: "degrade"` | `select 1` en échec → base | §3.2 |
| 503 sans DB | service en cours de build/démarrage | attendre 1 healthcheck interval, puis logs |
| 200 en direct, alerte périmée | flush Prometheus | vérifier `probe_success` à l'instant T, clos l'alerte |

### 3.2 Base de données

```sh
docker compose ... exec -T db psql -U midaserp -d midaserp -c \
  "select pid, state, now()-query_start as duree, left(query,80) from pg_stat_activity where state<>'idle' order by duree desc limit 10;"
df -h /var/lib/docker        # disque plein = cause n°1 d'arrêt de PG
```

- Disque > 90 % → §3.4 immédiatement (PG refuse l'écriture).
- Requête bloquée > 60 s → `pg_cancel_backend(<pid>)` (jamais `pg_terminate`
  sans avis DBA).
- **Perte ou corruption suspectée → STOP.** Décision **COORD1 + DBA**,
  `docs/runbooks/rollback.md` §3 (restauration < 20 min, perte depuis le
  snapshot).

### 3.3 Taux 5xx / latence

1. Reproduire : `scripts/smoke-tests.sh https://<racine> --registre` puis
   `--client <sous-domaine>`.
2. Corréler avec le dernier déploiement (heure exacte) : si dans les 30 min
   → **rollback candidate** (`docs/runbooks/rollback.md` §1).
3. Sinon : requêtes lentes (dashboard « DB »), RAM chassée, dépendance
   tierce (Stripe/Brevo/registre — replis D13 non bloquants, donc rarement
   la cause d'une 5xx).

### 3.4 Ressources hôte (disque, RAM, CPU)

```sh
docker system df
du -sh /var/lib/docker/volumes/* | sort -h | tail
# dumps oubliés, uploads, logs applicatifs
npm run hygiene:purger        # exports temporaires, orphelins, logs expirés
```
Ordre d'agrandissement si besoin : disque → RAM → CPU
(`docs/runbooks/scaling.md` §2.2).

### 3.5 Cron / sauvegarde

```sh
docker compose logs --since 48h cron        # traduction 3h, purge dim. 4h, webhooks
docker compose logs --since 48h sauvegarde  # backup 2h
docker compose run --rm sauvegarde          # déclenchement manuel (backup-restore.md §2)
```

- Intégration optionnelle absente (clé Brevo/DeepL manquante) = dégradation
  **silencieuse normalisée**, ne pas ouvrir d'incident pour ça.
- Sauvegarde en échec > 36 h = **P1** (`docs/runbooks/backup-restore.md` §7).

### 3.6 Perte de métriques (`up == 0` partout)

Exporter Prometheus ou le node_exporter est mort → P3, pas d'incident
applicatif. Vérifier avec un health check manuel avant de conclure.

## 4. Escalade

| Étape | P1 | P2 | P3 |
|---|---|---|---|
| t + 0 | on-call primary ack | on-call primary ack | on-call primary ack |
| t + 5 min non résolu | **COORD1 + DevOps** dans le canal | — | — |
| t + 15 min | + DBA si base / Sécurité si fuite | Tech Lead | — |
| t + 30 min | TOUS + ouverture statuspage | **Tech Lead** | — |
| t + 1 h | communication clients | escalade COORD1 | — |
| t + 4 h | revue de crise horaire | — | Tech Lead si récurrent |

Les coordonnées et canaux exacts sont dans `docs/on-call.md` (ne pas les
dupliquer ici : une seule source de vérité).

## 5. Communication

| Moment | Qui | Quoi |
|---|---|---|
| Dès P1 confirmée | interne | canal d'incident : contexte, chronomètre, impact supposé |
| P1 > 15 min | clients | statuspage « Service dégradé », périmètre (registre / quels clients) |
| Résolution | clients | statuspage « Opérationnel » + cause provisoire |
| P2 avec impact client | clients concernés | email après résolution (pas pendant) |
| P3 | interne | note au journal ops, rien aux clients |

Templates : phrases courtes, cause en une ligne, prochaine mise à jour
annoncée (« prochaine info à 14:30 »), **jamais de spéculation** sur la
cause. Rédaction en français, ton factuel.

## 6. Clôture

- [ ] Alertes revenues au vert sur le dashboard (5 min d'observation)
- [ ] `/api/health` `ok` + `scripts/smoke-tests.sh` : 0 échec
- [ ] Statut à jour (statuspage + canal interne)
- [ ] Si P1/P2 : **post-mortem < 48 h** (`docs/postmortem-template.md`)
- [ ] Si rollback : snapshot frais pris sur l'état stable
      (`docs/runbooks/rollback.md` §3)
- [ ] Seuils d'alerte revus si l'alerte était un faux positif
      (`monitoring/alerting-rules.yml` — règle : seuils d'abord, runbooks ensuite)

## 7. Références

- `monitoring/alerting-rules.yml` — seuils et expr exacts
- `monitoring/grafana-dashboards.json` — dashboard Overview (racine)
- `monitoring/grafana-provisioning/dashboards/` — dashboards Traefik / App / DB / Unleash (provisionnés)
- `docs/on-call.md` — rôles, contacts, escalade
- `docs/runbooks/rollback.md`, `backup-restore.md`, `scaling.md`
- `docs/runbooks/monitoring-deploiement.md` — déploiement, vérification, test alertes, maintenance
- `docs/runbook-deploiement-prod.md` §1.5 (monitoring) et §8 (contacts d'urgence)
- `docs/postmortem-template.md` — template post-mortem
- `docs/webhooks-idempotence.md` — idempotence webhooks
