# Runbook — Alerting & gestion d'incident

> **Phase 7** — Procédures d'incident P1/P2/P3. Public : on-call, Tech
> Lead, COORD1. Se nourrit de `monitoring/alerting-rules.yml` (seuils) et
> alimente `docs/on-call.md` (escalade) et `docs/postmortem-template.md`
> (retour d'expérience). S'appuie aussi sur `docs/runbooks/rollback.md`.

## 1. Sévérités — définitions

| Sévérité | Définition | Ack | Diagnostic | Communication | Exemples |
|---|---|---|---|---|---|
| **P1** | Service **inaccessible** ou **données menacées** : tous les clients touchés | **< 5 min** | immédiat, en continu | statuspage + clients dès l'ack | 5xx > 1 %, `/api/health` KO, perte de données, faille active |
| **P2** | Service **dégradé** : une fonction critique ne marche pas pour une partie des clients | **< 30 min** | sous 1 h | clients impactés, statuspage si > 30 min | registre KO (store/licence en repli), DB > 80 % connexions, sauvegarde absente, cron en échec |
| **P3** | **Inconfort** opérationnel, pas d'impact utilisateur direct | **< 4 h** | en heures ouvrables | interne uniquement | certificat < 30 j, Unleash KO (repli `false`), 4xx > 10 %, croissance disque |

Règle : **en cas de doute, on sur-classifie** (un P3 annoncé en P1 coûte
une heure ; un P1 géré en P3 coûte un client).

## 2. Cycle de vie d'un incident

```
Détection → Ack (< 5 min P1) → Stabilisation (stop the bleeding)
   → Diagnostic → Correction → Vérification → Communication → Post-mortem
```

### 2.1 Étape 1 — Ack (5 min max pour P1)

1. **Prendre l'incident** : réagir sur le canal `#alerts` avec
   `ACK <id> @moi` — ne jamais laisser deux personnes corriger en parallèle.
2. **Ouvrir un canal** dédié `#inc-<id>-<sujet>` + un fil de chronologie
   (heure, fait, décision) : c'est la matière du post-mortem.
3. **Annoncer** sur la statuspage : « Investiguation en cours » (dès l'ack
   pour P1, dès P2 confirmé).

### 2.2 Étape 2 — Diagnostic (check-list en 5 questions)

1. **Quoi ?** — quelle alerte, quelles métriques associées
   (`monitoring/grafana-dashboards.json` : Traefik / App / DB / Unleash).
2. **Depuis quand ?** — `time() - <métrique> offset` : coïncide-t-elle avec
   un déploiement, une rotation de secret, un cron, un pic de charge ?
3. **Qui ?** — tous les clients ou un seul ? registre, app, DB, ou socle
   (Traefik/DNS/ACME) ?
4. **Où ?** — `docker compose ps`, `docker compose logs --tail=100
   <service>`, `df -h`, `docker stats --no-stream`.
5. **Rien changé ?** — vérifier `git log --oneline -5`, `docker ps` (image
   récente ?), dernière exécution cron, dernière sauvegarde.

### 2.3 Étape 3 — Stabiliser avant de corriger

Ordre de priorité (jamais l'inverse) :

1. **Couper l'hémorragie** : `scripts/runbooks/rollback.md` (rollback
   infra < 5 min, DB < 20 min). En cas de doute : rollback d'abord.
2. **Ne jamais supprimer de données** ni de volume.
3. **Isoler** : arrêt d'un client (`scripts/arreter-client.sh`) plutôt que
   de laisser un projet dégradé affecter le VPS entier.
4. **Corriger la cause racine** seulement une fois le service stabilisé.

### 2.4 Étape 4 — Vérifier

- [ ] `/api/health` → `{"statut":"ok"}` (registre + clients impactés)
- [ ] `scripts/smoke-tests.sh --registre` puis `--client` : 0 échec
- [ ] Taux 5xx < 1 %, P95 < 200 ms pendant 5 min d'observation
- [ ] Métrique déclenchante revenue à la normale

### 2.5 Étape 5 — Communiquer

| Quand | Canal | Message |
|---|---|---|
| Ack P1 | statuspage + `#alerts` | « Incident en cours, investigation, prochaine mise à jour dans 15 min » |
| Toutes les 15 min (P1) | statuspage | avancée : cause connue / non, action en cours |
| Résolution | statuspage + clients | « Résolu à HH:MM, durée, cause, mesures correctives » |
| P2 > 30 min | clients impactés (email) | impact fonctionnel précis, workaround éventuel |
| P3 | `#alerts` / interne | note au prochain point |

Interlocuteurs : voir `docs/on-call.md` §4 (contacts, statut page,
communication clients).

### 2.6 Étape 6 — Post-mortem

- **P1 : obligatoire, rendu < 48 h** (`docs/postmortem-template.md`).
- **P2 : obligatoire si durée > 1 h ou cause inconnue**, < 5 jours.
- **P3 : optionnel**, note dans le journal d'incidents.

Aucun blâme : on cherche le **défaut de système** (procédure, garde-fou,
observabilité), jamais la personne.

## 3. Procédures par type d'alerte (aiguillage rapide)

| Alerte (cf. `alerting-rules.yml`) | Sév. | Première action |
|---|---|---|
| `HealthCheckIndisponible` | P1 | `docker compose ps` + logs app → rollback §2 si récent déploiement |
| `TauxErreur5xxEleve` | P1 | dashboard Traefik : service concerné → rollback ou isoler le client |
| `LatenceP95Elevee` | P1 | dashboard : DB (connexions) d'abord, puis CPU/RAM |
| `CertificatExpire` / `CertificatBientotExpire` | P1 / P2 | `dig +short <domaine>` → DNS résolu ? sinon ACME bloqué (cf. `infra/README.md`) |
| `MemoireCritique` / `DisqueCritique` | P1 | `docker stats` puis `docker system df` (jamais de purge de volumes) |
| `ConnexionsDbCritiques` | P1 | `pg_stat_activity` : requêtes longues ; `scaling.md` §2.3 |
| `SanteDegradee` | P2 | test base : `docker compose exec db pg_isready` |
| `RegistreIndisponible` | P2 | clients en repli cache (D13) ; relancer le projet registre |
| `ConnexionsDbElevees` | P2 | `scaling.md` §2.3 ; vérifier pics de cron |
| `SauvegardeAbsente` | P2 | `backup-restore.md` §3 : variables `SAUVEGARDE_*` présentes ? S3 joignable ? |
| `CronEchec` / `CronNonExecute` | P2 | `docker compose logs --since 48h cron` |
| `UnleashIndisponible` | P3 | flags en repli `false` : aucun impact user ; relancer `infra` |
| `GlitchTipIndisponible` | P3 | observabilité aveugle : relancer le projet `midaserp-observabilite` |
| `TauxErreur4xxEleve` | P3 | route/RBAC : `docs/constats-securite-routes-*` en cas de doute d'autorisation |
| `TailleBaseEnCroissance` | P3 | tables de logs / journaux immuables : rétention à définir |

## 4. Réglages d'Alertmanager (référence)

```yaml
# Extrait — notifications par sévérité
route:
  receiver: slack-par-defaut
  group_by: ['alertname', 'severity']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - match: { severity: p1 }
      receiver: slack-p1
      repeat_interval: 5m        # jamais silencieux sur un P1
      continue: true
    - match: { severity: p2 }
      receiver: slack-alerts
    - match: { severity: p3 }
      receiver: slack-alerts
      mute_time_intervals: heures-ouvrables   # P3 seulement en heures ouvrables
inhibit_rules:
  - source_match: { severity: p1 }
    target_match_re: { severity: p2|p3 }
    equal: ['instance']          # un P1 étouffe ses P2/P3 sur la même cible
```

## 5. Journal des incidents

Consigner chaque incident (même P3) dans un tableau daté :

| ID | Début | Fin | Sév. | Résumé | Cause racine | Actions | Post-mortem |
|---|---|---|---|---|---|---|---|
| INC-0001 | AAAA-MM-JJ HH:MM | | | | | | lien |

Ce journal alimente les tendances (alertes récurrentes = signal d'un
problème structurel, cf. `docs/upgrade-process.md`).
