# Astreinte (on-call) — MidasERP

> **Phase 7** — Qui décrit quoi, qui appelle qui, et comment on parle aux
> clients pendant un incident. Procédure détaillée : `docs/alerting-runbook.md`.
> Code et commentaires en français (`AGENTS.md`).

## 1. Rôles

### Primary (d'astreinte principal)

- Premier **ack** de toutes les alertes (seuils : `docs/alerting-runbook.md` §1).
- Mène le diagnostic, décide du contournement/rollback dans son périmètre,
  tient la timeline du canal `#inc-…`.
- Point de contact **unique** pour la communication (statuspage, clients,
  interne). Une seule voix = moins d'informations contradictoisses.
- Ne dort pas avec une alerte P1 non ack : c'est la règle absolue.

### Secondary (d'astreinte de soutien)

- Joignable en continu, intervient dès que le primary l'appelle ou que le
  délai d'ack est dépassé.
- Prend la main si le primary est indisponible > 15 min (P1) ou > 1 h (P2).
- Rédige le **post-mortem** (relu par le primary) et assigne les action items.
- Couvre la rotation pendant les congés / absences du primary.

### Réserves d'expertise (hors rotation)

| Sujet | Rôle | Sujet | Rôle |
|---|---|---|---|
| Base de données, migrations | **DBA** (COORD1 + DBA pour toute décision DB) | Infrastructure, Traefik, VPS | Tech lead infra |
| Paiements Stripe, webhooks | Référent paiement | Sécurité, secrets, CVE | Référent sécu |
| Décision au-dessus des budgets | **COORD1** | Client impacté | Support |

## 2. Escalade

| Niveau | Déclencheur | Délai |
|---|---|---|
| **P1** → primary | alerte critique | ack **< 5 min** |
| **P1** → secondary | pas d'ack à 5 min, ou diagnostic bloqué 15 min | immédiat |
| **P1** → COORD1 + expert | > 30 min sans rétablissement, impact multi-clients, décision DB/rollback | immédiat |
| **P2** → primary | alerte majeure | ack **< 30 min** |
| **P2** → secondary | pas d'ack à 30 min, ou > 1 h sans rétablissement | immédiat |
| **P3** → primary | alerte mineure | ack **< 4 h** (revue du matin si hors heures ouvrées) |

Escalade **toujours horodatée** dans le canal (`ESCALADE P1 → secondary à
14:07`). Une escalade non suivie en 5 min s'escalade à nouveau d'un niveau.

## 3. Contacts

> À compléter avec les valeurs réelles à la mise en production (placeholders
> ci-dessous). Ne jamais coller un secret dans un canal : uniquement des
> références (`docs/runbooks/secret-rotation.md`).

| Canal | Usage | Valeur |
|---|---|---|
| Slack `#incidents` | ack et coordination de tous les incidents | `#incidents` |
| Slack `#go-live` | visibilité direction, incidents majeurs | `#go-live` |
| Slack `#securite` | fuite de secret, CVE, rotation | `#securite` |
| Téléphone primary | P1 et escalade immédiate | `<numéro primary>` |
| Téléphone secondary | P1, primary injoignable | `<numéro secondary>` |
| Email équipe | post-mortems, rapports, non urgent | `equipe@midaserp.example` |
| Email clients | communication officielle d'incident | via le registre (liste de diffusion) |
| Fournisseur VPS | panne matérielle/réseau | `<support OVH/Scaleway>` |
| Fournisseur S3/MinIO | indisponibilité des backups | `<support>` |

Heures de couverture : **P1 24/7** ; P2/P3 heures ouvrées, sauf fenêtre de
déploiement (toujours un primary + secondary joignables pendant une fenêtre).

## 4. Communication

### 4.1 Statuspage (P1, et P2 si impact visible)

- **Détection** : publier sous 10 min — « Incident en cours, investigation ».
- **Mises à jour** : toutes les 30 min (« cause identifiée / en cours de
  correction / monitoring »).
- **Résolution** : sous 15 min après rétablissement — cause, périmètre
  exact, mesures correctives.
- Rédigé en français, factuel, **sans cause racine spéculée**.

### 4.2 Clients impactés (P1, P2 durable)

- Un seul envoi à la résolution (+ rappel si incident > 4 h) : qui était
  impacté, depuis quand, ce qui est perdu éventuellement (cf. pertes de
  données du rollback), quoi faire.
- Un incident **avec perte de données** doit le dire explicitement et
  proposer le point de contact support.

### 4.3 Interne

- Canal `#inc-<date>-<sujet>` : timeline au fil de l'eau (heure, action,
  auteur), décisions consignées avec leur horodatage.
- Brief de fin d'incident : 5 points (symptôme, durée, cause, impact, suite).

## 5. Runbooks de référence

| Besoin | Runbook |
|---|---|
| Rollback urgent | `docs/runbooks/rollback.md` |
| Ajouter/suspendre un client, ressources VPS | `docs/runbooks/scaling.md` |
| Backup / restauration / RPO-RTO | `docs/runbooks/backup-restore.md` |
| Rotation de secret ou suspicion de fuite | `docs/runbooks/secret-rotation.md` |
| Procédure d'incident complète | `docs/alerting-runbook.md` |
| Compte rendu d'incident | `docs/postmortem-template.md` |
| Mise à jour de version | `docs/upgrade-process.md` |

## 6. Hygiène de l'astreinte

- Rotation hebdomadaire primary/secondary (changement lundi matin).
- Chaque changement de garde : revoir les alertes ouvertes, les P2 en cours
  et les action items non assignés (`docs/coord-tasks.md`).
- Revue mensuelle des alertes : seuils trop bruyants → calibrer
  `monitoring/alerting-rules.yml` ; runbooks jamais consultés → réécrire.
- Formation : tout nouvel arrivant fait une astreinte supervisée (2 semaines,
  cf. `docs/phase-5-formation-go-live.md`).
