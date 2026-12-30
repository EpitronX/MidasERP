# Runbook — Alerting & gestion des incidents

> **Phase 7** — Procédures d'incident P1/P2/P3, à lire en conjonction avec
> `monitoring/alerting-rules.yml` (détection) et `docs/on-call.md` (astreinte,
> contacts, escalade).
>
> **Public** : on-call primary/secondary, Tech Lead, COORD1.
> Code, commentaires et UI en français (cf. `AGENTS.md`).

## 1. Sévérités

| Prio | Définition | Exemples (alertes `monitoring/alerting-rules.yml`) | ACK | Diagnostic | Escalade auto |
|---|---|---|---|---|---|
| **P1** | Service indisponible, perte de données, brèche | `HealthCheckDown`, `TauxErreur5xxEleve` (>1 %), `LatenceP95Critique` (>500 ms), `DBIndisponible`, `SauvegardeEchouee` (>48 h), `WebhooksStripeEnErreur`, `ApiPubliqueEnErreur` | **< 5 min** | < 15 min | → COORD1 si pas de résolution à 30 min |
| **P2** | Dégradation forte, risque de P1 | `DisqueEleve` (>80 %), `MemoireElevee` (>85 %), `SwapActif`, `ConnexionsDBElevees` (>80 %), `CertificatTLSBientotExpire`, `UnleashIndisponible`, 2 sauvegardes en échec | **< 30 min** | < 2 h | → Tech Lead à 4 h |
| **P3** | Anomalie sans impact utilisateur immédiat | `LatenceP95Elevee` (200–500 ms), `DisqueEleveWarning`, `CpuEleveWarning`, `CronTraductionEchec`, `TauxRefusAuthEleve`, `InstanceDown` hors prod | **< 4 h** | 1 jour ouvré | → Tech Lead à 2 jours |

**Règle** : en cas de doute sur la priorité, **prendre la plus haute** et
rétrograder ensuite (jamais l'inverse).

## 2. Démarche commune (toutes priorités)

```
1. RECEVOIR    → alerte Slack #incident (ou page)
2. ACK         → réagir ✅ / 👀 sur le message et poster « ACK <nom> »
3. DIAGNOSTIQUER → §3 (checklist 10 min)
4. STABILISER  → rollback / redémarrage / mode maintenance (docs/runbooks/rollback.md)
5. COMMUNIQUER → §5 (selon priorité)
6. RÉSOLUTION  → alertes revenues au silence, validation §7
7. POST-MORTEM → P1 < 48 h (docs/postmortem-template.md), P2 sur demande
```

## 3. Diagnostic — checklist 10 minutes

```bash
# 1) L'app répond-elle ?
curl -fsS https://registre.<racine>/api/health
./scripts/smoke-tests.sh https://registre.<racine> --registre
./scripts/smoke-tests.sh https://<racine> --client <sub>

# 2) État des conteneurs et derniers logs
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml ps
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml logs --since 30m --tail 200 app migrate
docker compose ls

# 3) Ressources hôte
df -h ; free -h ; docker stats --no-stream

# 4) Base
docker compose … exec -T db psql -U midaserp -d midaserp -c \
  "select count(*) from pg_stat_activity;"

# 5) Dernier déploiement / changement ? (release, rotation, DNS, certificat)
git log --oneline -5 ; docker compose … images | head
```

**Arbre de décision rapide** :

| Symptôme | Cause probable | Action |
|---|---|---|
| `up == 0`, conteneur restart en boucle | Migration échouée au démarrage | `logs migrate`, `__drizzle_migrations` vs journal → `docs/runbooks/rollback.md` |
| 5xx > 1 %, app healthy | Régression code / dépendance tierce | Rollback image précédente (§7.2) |
| 5xx sur `/api/public/*` | `CLES_API_CLE_INTERNE` ou paire Ed25519 écart | `docs/runbooks/secret-rotation.md` |
| 5xx sur `/api/stripe/webhook` | `STRIPE_WEBHOOK_SECRET` manquant après rotation | idem |
| 401 massifs | `SESSION_SECRET` non propagé à tous les conteneurs | Propager + redémarrer |
| P95 > 200 ms, DB OK | Build Docker concurrent | Décaler les builds |
| P95 > 200 ms, connexions DB > 80 % | Fuite de connexions / requête lente | `docs/runbooks/scaling.md §2.5` |
| Disque > 80 % | Build cache, archives, logs | `docker system prune --filter until=168h`, § `scaling.md` |
| Certificat expiré | DNS / port 80 / ACME | `infra/README.md`, vérifier `acme.json` (600) |
| Aucune sauvegarde > 48 h | Service `sauvegarde` échoue (age ou S3) | `docs/runbooks/backup-restore.md §2` |

## 4. Déclenchement des procédures lourdes

| Situation | Procédure | Décision |
|---|---|---|
| Régéressions fonctionnelles / 5xx persistants | `docs/runbooks/rollback.md` §2 (< 5 min) | COORD1 + Tech Lead |
| Migration échouée, données à restaurer | `docs/runbooks/rollback.md` §3 (< 20 min) | **COORD1 + DBA** |
| Secret exposé | `docs/runbooks/secret-rotation.md` §5 | COORD1 + Sécurité |
| Sauvegarde indisponible / perte | `docs/runbooks/backup-restore.md` §7 (RPO) | COORD1 + DBA |
| Capasité saturée (disque/RAM/CPU) | `docs/runbooks/scaling.md` §2 | DevOps |
| Mise en prod requise pour corriger | `docs/upgrade-process.md` (QA complet obligatoire) | Tech Lead |

**Jamais** : restaurer une base, tourner un secret impactant, ou déployer
hors QA complet (`npm run lint` → `npm test` → `npx tsc --noEmit` →
`npm run build`) sans décision explicite consignée.

## 5. Communication

| Prio | Interne | Clients / externe | Délai |
|---|---|---|---|
| P1 | `#incident` : nom, prio, impact, action en cours, prochaine mise à jour | Statuspage « Investigating » + email aux clients impactés | Interne immédiat (ACK), externe < 15 min |
| P2 | `#incident` : identique | Statuspage si impact visible ; email sinon à la résolution | Interne < 30 min |
| P3 | `#incident` ou ticket | — | Résumé dans le point hebdo |

- **Mises à jour** : P1 toutes les 15 min, P2 toutes les h, jusqu'à résolution.
- **Modèle de message** :
  `[P1] <service> — <symptôme> — impact: <qui> — cause: <connue/à déterminer> — action: <…> — prochaine MAJ: <hh:mm>`
- **Résolution** : même canal, cause, durée, lien du post-mortem à venir.

## 6. Escalade

```
Primary on-call (P1 : si pas de ACK en 5 min → page le secondary)
   └─→ Secondary on-call (P2 : 30 min sans résolution)
         └─→ Tech Lead / DevOps (P1 : 30 min ; P2 : 4 h ; P3 : 2 j)
               └─→ COORD1 (toute décision rollback / restauration / secret)
                     └─→ Direction (perte de données, brèche, client majeur impacté)
```

Détails, contacts et disponibilités : `docs/on-call.md`.

## 7. Critères de résolution

- [ ] Alertes correspondantes revenues au silence pendant **15 min**.
- [ ] `scripts/smoke-tests.sh` → exit 0 (registre + client concerné).
- [ ] `GET /api/health` → `{"statut":"ok"}`.
- [ ] Aucun conteneur en boucle de restart (`docker compose ps`).
- [ ] Statuspage mis à jour (« Resolved ») si communiqué.
- [ ] Durée d'incidence notée (MTTR) et stockée pour le point hebdo.

## 8. Post-incident

- [ ] **P1** : post-mortem blameless **< 48 h** → `docs/postmortem-template.md`.
- [ ] **P2** : post-mortem si action corrective structurante ou 2e occurrence
      en 30 jours.
- [ ] **P3** : entrée au backlog avec le détail de l'alerte.
- [ ] Ajouter/corriger une règle d'alerte si la détection a été trop lente
      ou trop bruyante (boucle d'amélioration : `monitoring/alerting-rules.yml`).
- [ ] Mettre à jour ce runbook si la procédure réelle a dévié.

## 9. Références

- `monitoring/alerting-rules.yml` — règles Prometheus et libellés `prio`
- `monitoring/grafana-dashboards.json` — dashboards Traefik / App / DB / Unleash
- `docs/on-call.md` — rôles, contacts, communication
- `docs/postmortem-template.md` — modèle blameless < 48 h
- `docs/runbooks/*.md` — exécution technique (rollback, backup, scaling, secrets)
- `scripts/smoke-tests.sh` — validation de résolution (exit 0 exigé)
