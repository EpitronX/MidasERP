# On-call — MidasERP

> Document opérationnel de garde. Se lit avec `docs/alerting-runbook.md`
> (procédure d'incident) et `docs/on-call.md` → runbooks de référence (§5).
> Ce fichier fixe **qui**, **quand**, **vers qui on monte**, et **comment on
> communique**.

## 1. Rôles

| Rôle | Missions | Temps de réponse attendu |
|---|---|---|
| **Primary** (on-call en cours) | Ack des alertes `page`, diagnostic initial, stabilisation, premier niveau d'escalade, communication statuspage | **< 5 min** (P1), < 30 min (P2), < 4 h (P3) |
| **Secondary** (astreinte) | Couvre les pauses du primary, prend le relais si le primary est injoignable 10 min, valide les rollback | < 15 min |
| **L2 — Tech Lead + DevOps** | Diagnostic approfondi, décision rollback, changements d'infra | < 15 min (P1), < 2 h (P2) |
| **L3 — COORD1 + Direction** | Décision de restauration DB, communication clients, arbitrage budget | < 30 min (P1) |
| **DBA** | Snapshot, restauration, intégrité (`docs/runbooks/backup-restore.md`) | Sur appel L2/L3 |

Règles de garde :
- Toujours **une** primary et **une** secondary identifiées (jamais les deux en même temps sur le même créneau).
- Le primary ne fait jamais seul une restauration DB ni une rotation de secret en cas de fuite : il escalade.
- Changer de garde = mise à jour du tableau ci-dessous **et** passage de relais actif (message `#incidents` : « garde prise par @X »).

## 2. Tableau de garde (à maintenir)

| Semaine | Primary | Secondary | Disponibilité |
|---|---|---|---|
| S+0 | _(à affecter)_ | _(à affecter)_ | 24/7 |
| S+1 | _(à affecter)_ | _(à affecter)_ | 24/7 |

- Astreinte : 24/7 pendant les 2 premières semaines post-go-live (hypercare),
  puis 7/7 en P1 et ouvré 8h–20h en P2/P3 (`docs/phase-7-hypercare-veille-mise-a-jour.md`).
- Périodes de congé : déclarer ≥ 7 j à l'avance, la secondary couvre.

## 3. Escalade

| Niveau | Déclencheur | Délai | Contact |
|---|---|---|---|
| **P1** | Ack immédiat | **5 min** | primary → L2 si non stabilisé à 15 min → L3 à 30 min |
| **P2** | Ack | **30 min** | primary → L2 à 2 h |
| **P3** | Ack | **4 h** | primary, sinon file hebdomadaire |

Procédure d'escalade :
1. Annoncer dans `#incidents` avant de réveiller le niveau supérieur (nom, gravité, symptôme, ce qui a déjà été tenté).
2. Si **aucune réponse du primary en 10 min** : la secondary prend le relais automatiquement.
3. P1 non résolu à 30 min : appel téléphonique L3 (jamais seulement Slack), ouverture de bridge vidéo.

## 4. Contacts

| Canal | Usage | Identifiant |
|---|---|---|
| Slack/Teams `#incidents` | Toute alerte, ack, journal en direct | _(à renseigner)_ |
| Slack/Teams `#go-live-<version>` | Fenêtres de déploiement et rollback | _(à renseigner)_ |
| Téléphone primary | Escalade P1, injoignabilité Slack | _(à renseigner)_ |
| Téléphone L3 (COORD1) | Restauration DB, fuite de secret, décision publique | _(à renseigner)_ |
| Email `support@…` | Tickets clients, résumés post-incident | _(à renseigner)_ |
| Hébergeur VPS (contrat H24) | Panne machine, réseau, snapshot disque | _(à renseigner)_ |
| Fournisseurs : Stripe / Brevo / DeepL / S3 | Incident tiers | Statut pages respectives |

> ⚠️ Renseigner les identifiants réels **hors git** (gestionnaire de secrets) :
> ce document ne contient que les emplacements.

## 5. Communication

| Situation | Canal | Qui écrit | Quand |
|---|---|---|---|
| Ack d'une alerte `page` | `#incidents` | Primary | < 5 min |
| Mise à jour d'incident P1 | Statuspage | Primary | Dès l'ack, puis toutes les 30 min |
| Impact client avéré | Email clients + statuspage | COORD1 | Dès confirmation |
| Résolution | `#incidents` + statuspage | Primary | Immédiat |
| Post-mortem P1/P2 | `docs/postmortem-template.md` + partage | Enquêteur désigné L2 | **< 48 h** |
| Bilan hebdomadaire | `#incidents` | Primary sortante | Fin de garde |

Messages : factuels (symptôme, impact, action, ETA), **aucune donnée client**,
aucune cause spéculée.

## 6. Runbooks de référence (à garder ouverts pendant la garde)

| Situation | Runbook |
|---|---|
| Service down / régression release | `docs/runbooks/rollback.md` |
| Disque, RAM, CPU, ajout de client, Traefik | `docs/runbooks/scaling.md` |
| Backup manquant, restauration, test mensuel | `docs/runbooks/backup-restore.md` |
| Fuite ou rotation de secret | `docs/runbooks/secret-rotation.md` |
| Incident et gravité | `docs/alerting-runbook.md` |
| Mise en production d'une version | `docs/upgrade-process.md` |
| Post-mortem | `docs/postmortem-template.md` |

## 7. Check-list de prise de garde

- [ ] Tableau §2 à jour (nom, téléphone testé)
- [ ] Accès vérifiés : Slack, VPN/SSH VPS, Grafana, GlitchTip, dashboard hébergeur
- [ ] Clé de restauration/rotation (coffre) joignable
- [ ] Dernière sauvegarde OK (`docs/runbooks/backup-restore.md` §4)
- [ ] Dernière release connue + état des actions correctives ouvertes
- [ ] Fenêtres de maintenance prévues dans la semaine identifiées

## 8. Références

- `docs/alerting-runbook.md` — procédure P1/P2/P3
- `monitoring/alerting-rules.yml` — seuils qui déclenchent cette garde
- `docs/runbook-deploiement-prod.md` §8 — contacts d'urgence de la fenêtre go-live
- `docs/phase-7-hypercare-veille-mise-a-jour.md` — périmètre de la phase 7
