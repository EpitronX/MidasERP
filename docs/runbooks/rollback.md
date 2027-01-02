# Runbook — Rollback

> Cible : **< 5 min** en rollback infra (aucune migration appliquée),
> **< 20 min** avec restauration de base (perte de données possible).
> Décision : **COORD1 + DBA conjointement** (Tech Lead informé).
> Référence croisée : `docs/runbook-deploiement-prod.md` §7 (procédure détaillée
> du go-live), `docs/upgrade-process.md` (plan de rollback par release).

## 0. Déclenchement

| Élément | Règle |
|---|---|
| Qui déclenche | COORD1 **et** DBA ensemble (décision à 2, jamais seule) |
| Délai de décision | **< 5 min** après constat |
| Ce qui déclenche un rollback | smoke tests en échec, erreurs 5xx > 1 %, migration corrompue, perte d'intégrité, régression métier bloquante |
| Ce qui **ne** déclenche **pas** | bug cosmétique, alerte de performance seule, incident tiers (Stripe/Brevo) — voir `docs/alerting-runbook.md` |
| Canal | Slack/Teams `#go-live-<version>` + appel permanent |

Ordre strict : **stabiliser d'abord, communiquer ensuite, post-mortem après**.

## 1. Rollback infra — < 5 min (sans migration appliquée)

Aucune donnée touchée, aucun volume modifié.

1. **Stopper la montée en charge** : retirer le conteneur/instance fraîchement
   déployé du balancement Traefik (ou `docker compose down` sur le **nouveau**
   projet uniquement, jamais sur les volumes).
2. **Revenir au tag/image précédent** (tagué J-1 au déploiement) :
   - Registre central :
     ```sh
     docker compose -p midaserp-registre \
       -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
       pull app && docker compose ... up -d app
     ```
   - Conteneur client :
     ```sh
     scripts/provisionner-client.sh <sous-domaine> ... # sur l'image précédente
     # ou : docker compose -p client-<sub> ... up -d --no-build <ancienne-image>
     ```
   - Sans blue/green : redémarrage direct sur l'image J-1.
3. **Vérifier** (chronométré, budget cumulé 5 min) :
   ```sh
   curl -fsS https://<domaine>/api/health          # { "status": "ok" }
   bash scripts/smoke-tests.sh <domaine>           # extrait minimal
   ```
4. **Constater** : `__drizzle_migrations` inchangé → pas de migration à compenser.
5. **Communiquer** (voir §5).

## 2. Rollback avec DB — < 20 min (migration appliquée)

> ⚠️ **Perte de données depuis le snapshot.** Décision COORD1 + DBA **uniquement**.

### 2.1 Prérequis (déjà faits en début de fenêtre)

Snapshot pris **avant** toute migration :

```sh
docker compose -p midaserp-registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  exec -T db pg_dump -U midaserp -Fc midaserp \
  > /var/backups/midaserp/pre-release-$(date -u +%Y%m%d-%H%M%S).dump

# projet client (un par base dédiée) :
docker compose -p client-<sub> exec -T db pg_dump -U midaserp -Fc midaserp \
  > /var/backups/midaserp/client-<sub>-pre-release-<ts>.dump
```

Sans snapshot → **stop** : ne rien restaurer, escalader L3 (COORD1 + Direction).

### 2.2 Procédure (chronomètre : 20 min)

| # | Action | Budget |
|---|---|---|
| 1 | **Arrêt de l'app** (pas de `down` sur les volumes) : `docker compose ... stop app migrate` | 2 min |
| 2 | **Restauration** : `docker compose ... exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists < snapshot.dump` | 8 min |
| 3 | **Vérification intégrité** : `SELECT * FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 5;` doit correspondre au journal de la version restaurée ; comptages de lignes sur tables critiques (`evenements`, `billets`, `paiements`) | 3 min |
| 4 | **Redémarrage image J-1** + migration stoppée (le service `migrate` ne doit pas repartir : taguer/bloquer la version) | 2 min |
| 5 | **Health + smoke tests** (`/api/health`, `scripts/smoke-tests.sh`) | 3 min |
| 6 | **Communication** (§5) | 2 min |

### 2.3 Ce qui est perdu

- Toute écriture **depuis l'instant du snapshot** (journaux d'audit, commandes,
  factures, emails envoyés non encore traités…).
- Les fichiers `/app/public/uploads` écrits après le snapshot **restent** sur le
  volume : les ré-importer manuellement ou les purger (voir
  `scripts/sauvegarde-chiffree.sh`, purge orphelines).

## 3. Après un rollback

- [ ] Bloquer la version fautive (tag `bad` + note dans `docs/upgrade-process.md`).
- [ ] Aucune migration « compensatoire » improvisée : on restaure, on ne patche pas.
- [ ] Re-cycle complet QA (`npm run lint` → `npm test` → `npx tsc --noEmit` →
      `npm run build`) + `scripts/smoke-tests.sh` avant toute nouvelle montée.
- [ ] Post-mortem **< 48 h** : `docs/postmortem-template.md`.
- [ ] Mettre à jour ce runbook si la procédure a dévié (le runbook est la
      source de vérité opérationnelle).

## 4. Temps maximum autorisés

| Type | Budget max | Si dépassé |
|---|---|---|
| Infra (sans DB) | 5 min | Escalade L3 (COORD1 + Direction) |
| Avec DB | 20 min | Escalade L3 + notification clients (maintenance prolongée) |
| Décision | 5 min | Default = **rollback** (préférer la disponibilité) |

## 5. Communication

| Moment | Canal | Message type |
|---|---|---|
| Décision | `#go-live-<version>` | « Rollback déclenché — cause : `<symptôme>` — retour version `<N-1>` en cours » |
| +5 min (infra) | Statuspage | « Service rétabli sur la version précédente, cause en analyse » |
| +20 min (DB) | Statuspage + email clients | « Maintenance prolongée, retour version précédente, **données depuis `<HH:MM>` restaurées** » |
| < 48 h | Email + réunion | Post-mortem + actions correctives datées |

## 6. Références

- `docs/runbook-deploiement-prod.md` §7 — procédure de rollback go-live (détail)
- `docs/upgrade-process.md` — plan de rollback par release, blue/green
- `docs/alerting-runbook.md` — critères de déclenchement P1/P2/P3
- `docs/on-call.md` — rôles, escalade, contacts
- `scripts/smoke-tests.sh`, `scripts/provisionner-client.sh`, `scripts/deploy-registre.sh`
