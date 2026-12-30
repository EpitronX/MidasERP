# Runbook — Alerting & Procédures d'incident (P1 / P2 / P3)

> **Phase 7** — Référence unique pour traiter une alerte ou un signalement.
> **Public** : on-call (primary), COORD1 (escalade), communication (COORD1).
> Complète `monitoring/alerting-rules.yml` (les alertes pointent vers ce
> document) et s'appuie sur `docs/on-call.md` (rôles, contacts),
> `docs/runbooks/*` (actions), `docs/postmortem-template.md` (bilan).

## 1. Chaîne d'alerting

```
Prometheus (monitoring/alerting-rules.yml)
   ├─ for: 2–10 min (anti-bruit) → Alertmanager
   │     ├─ Slack #incident        (toutes sévérités, ack requis)
   │     ├─ SMS / appel            (critique = P1, hors heures ouvrées)
   │     └─ PagerDuty équivalent   (escalade automatique, cf. docs/on-call.md)
   ├─ Grafana (monitoring/grafana-dashboards.json) → diagnostic
   └─ Statuspage (status.<racine>) → communication externe
```

Déploiement optionnel : le stack n'est pas encore câblé dans
`infra/` — tant que `prometheus`/`grafana` ne tournent pas, les règles
sont la **référence des seuils** et les contrôles sont manuels
(`scripts/smoke-tests.sh`, `docker compose ps`, dashboards Traefik).

## 2. Gravité

| Niveau | Définition | Exemples | Ack | Escalade | Post-mortem |
|--------|-----------|----------|-----|----------|-------------|
| **P1** | Service indisponible ou données à risque, impact large immédiat | `/api/health` down, 5xx > 1 % soutenu, certificat TLS expiré, fuite de secret, paiements Stripe non reçus, perte de données | **< 5 min** | Immédiate → COORD1 + DBA + DevOps | **< 48 h** |
| **P2** | Dégradation substantielle, contournement possible | P95 > 500 ms, disque > 80 %, connexions DB > 80 %, cron en échec, sauvegarde absente > 25 h, test de restauration en retard | **< 30 min** | Si pas de progrès en 1 h → P1 | < 48 h si impact client |
| **P3** | Gêne limitée, pas d'impact utilisateur immédiat | quota Brevo atteint, flag Unleash indisponible (repli silencieux), certificat < 15 j, dette technique | **< 4 h** | Si récidive hebdo → P2 | Aucun (journal ops) |

Critères de **rollback** (décision COORD1 + DBA, sans débat prolongé) :
`docs/runbooks/rollback.md` §2 (R-1 → R-7).

## 3. Procédure P1 — immédiate

**Objectif :** rétablir le service, pas trouver la cause.

1. **Ack (< 5 min)** — réagir dans Slack `#incident` :
   `ACK P1 <alerte> — primary @<nom> — début diagnostic HH:MM`.
2. **Déclarer l'incident** — ouvrir un fil dédié, poster la ligne de statut :
   `INCIDENT EN COURS — <service> — gravité P1 — statut : diagnostic`.
3. **Diagnostic (< 10 min)** — dans cet ordre :
   ```bash
   curl -fsS https://<racine>/api/health                 # app vivante ?
   docker compose ps                                     # conteneur en échec ?
   docker compose logs --tail 200 app migrate cron       # dernière erreur ?
   scripts/smoke-tests.sh --registre                     # quel périmètre ?
   scripts/smoke-tests.sh --client <client>              # client touché ?
   ```
   Corréler avec Grafana (`monitoring/grafana-dashboards.json`) et la date du
   dernier déploiement.
4. **Stabiliser** — privilégier le retour à l'état connu :
   - cause = dernière mise en jour → **rollback** (`docs/runbooks/rollback.md`)
     ;
   - cause = base → snapshot + restauration, décision **COORD1 + DBA**
     (`docs/runbooks/rollback.md` §4) ;
   - cause = ressources (disque/RAM) → actions `docs/runbooks/scaling.md` §3.
5. **Escalade** — si pas de stabilisation en **15 min** : appeler le
   secondary puis COORD1 (`docs/on-call.md` §3).
6. **Communication** (dès la déclaration, puis toutes les 30 min) :
   - statuspage : « Investiguation en cours » → mis à jour ;
   - Slack `#incident` (interne) ;
   - clients touchés : e-mail/WhatsApp par COORD1 (modèle dans
     `docs/on-call.md` §4).
7. **Résolution** — critères cumulatifs : `/api/health` 200, 0 nouveau 5xx
   sur 5 min, smoke tests exit 0. Mettre la statuspage à « Résolu » avec
   l'heure, annoncer dans `#incident`.
8. **Bilan** — post-mortem blameless **< 48 h**
   (`docs/postmortem-template.md`), même pour un incident « simple ».

## 4. Procédure P2

1. **Ack < 30 min** : `ACK P2 <alerte> — primary @<nom>`.
2. **Diagnostic < 1 h** : dashboard concerné (Traefik / App / DB / Unleash),
   logs, `scripts/smoke-tests.sh`.
3. **Correction planifiée** sous 24 h (correctif, nettoyage disque,
   rotation de clé cf. `docs/runbooks/secret-rotation.md`, ou
   redimensionnement VPS).
4. Si impact utilisateur apparaît → **requalifier en P1** (procédure §3).
5. Si pas de résolution en **24 h** → escalade COORD1, entrée au comité ERP
   mensuel.
6. Consigner dans le journal ops ; post-mortem si impact client.

## 5. Procédure P3

1. **Ack < 4 h** (Slack `#incident` ou journal ops).
2. Traitement au cours de la semaine courante ; regrouper les corrections
   dans la prochaine release (`docs/upgrade-process.md`).
3. Récidive ≥ 2 fois/mois → requalification P2.

## 6. Checklists de sortie

### P1
- [ ] Ack < 5 min tracé (horodaté)
- [ ] Statuspage mise à jour à chaque étape
- [ ] `/api/health` 200 + smoke tests registre & client exit 0
- [ ] 0 nouveau 5xx sur 5 min après stabilisation
- [ ] Cause racine identifiée **ou** rollback appliqué et gel du déploiement
- [ ] Clients impactés notifiés (COORD1)
- [ ] Post-mortem ouvert < 48 h

### P2
- [ ] Ack < 30 min ; correction ou plan daté
- [ ] Régression surveillée 24 h (l'alerte ne rouvre pas)
- [ ] Journal ops mis à jour

### P3
- [ ] Ack < 4 h ; tâche créée avec owner + échéance

## 7. Références

- Règles : `monitoring/alerting-rules.yml` · Dashboards : `monitoring/grafana-dashboards.json`
- Rôles / contacts / escalade : `docs/on-call.md`
- Rollback : `docs/runbooks/rollback.md` · Sauvegardes : `docs/runbooks/backup-restore.md`
- Scaling : `docs/runbooks/scaling.md` · Secrets : `docs/runbooks/secret-rotation.md`
- Bilan : `docs/postmortem-template.md` · Mises à jour : `docs/upgrade-process.md`
