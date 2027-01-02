# On-call — MidasERP

> Règles d'astreinte post go-live (Phase 7). Source de vérité pour les
> rôles, l'escalade et les contacts. Les procédures d'incident sont dans
> `docs/alerting-runbook.md` ; les contacts d'urgence complémentaires du
> déploiement sont dans `docs/runbook-deploiement-prod.md` §8.

## 1. Rôles

| Rôle | Qui | Dispo | Missions |
|---|---|---|---|
| **Primary (on-call)** | un ingénieur de garde, rotation **hebdomadaire** (lundi 9 h → lundi 9 h) | 24/7 pendant la garde | ack de **toutes** les alertes < 5 min, diagnostic, premier geste correctif, ouverture du canal d'incident |
| **Secondary** | l'autre ingénieur de garde (jamais les deux absents en même temps) | joignable | doublage primary, intervention si le primary ne répond pas en 5 min, gestion de seconde urgence en parallèle |
| **COORD1** | responsable de projet | joignable 24/7 en P1 | **décision** de rollback, de restauration DB et de communication client ; arbitrage des priorités |
| **DBA** | référent base de données | joignable (P1) | décisions base : restauration, annulation de requête, migration |
| **Tech Lead** | responsable technique | joignable (P1/P2) | escalade P2, revue technique, validation des correctifs |

- **Règle de doublon** : jamais deux rôles tenus par la même personne sur
  la même semaine ; jamais de primary sans secondary identifié.
- **Hand-over hebdomadaire** (lundi 9 h, 15 min) : alertes en cours,
  incidents ouverts, dette d'astreinte, changements de config prévus.
- La **première semaine post go-live** : astreinte renforcée (primary +
  secondary en journée, astreinte 24/7 la première nuit), puis cadence
  normale.

## 2. Escalade

| Priorité | Ack | Escalade si non résolu | Contact initial |
|---|---|---|---|
| **P1** (service down, données menacées) | **< 5 min** | t+5 min → COORD1 + DevOps ; t+15 min → DBA (base) / Sécurité (fuite) ; t+30 min → TOUS + statuspage | primary + secondary ensemble |
| **P2** (dégradation marquée) | **< 30 min** | t+1 h → Tech Lead ; t+4 h → COORD1 | primary seul |
| **P3** (anomalie sans impact) | **< 4 h** | t+4 h → Tech Lead ; si > 2 occurrences en 7 j → revue de config | primary seul |

- **Non-ack** : si la personne joignée ne répond pas en 5 min (P1) / 30 min
  (P2) → passage automatique au second contact du tableau ci-dessous, sans
  attendre.
- **Absence prévue** : le primary annonce son remplacement 48 h avant et
  met à jour le tableau de garde ; sans remplaçant, COORD1 est de garde.
- Les seuils et libellés d'alertes viennent de
  `monitoring/alerting-rules.yml` : **ne pas re-définir un seuil dans un
  runbook**, toujours le corriger dans les règles Prometheus.

## 3. Contacts

> ⚠️ Valeurs à compléter au démarrage de la garde (une seule fois, puis
> à jour à chaque changement d'équipe). Ne jamais les stocker dans git en
> clair si le dépôt est public.

| Rôle | Slack (canal) | Téléphone | Email |
|---|---|---|---|
| Primary on-call | `#incident` (mention `@oncall`) | `[à compléter]` | `[à compléter]` |
| Secondary | `#incident` | `[à compléter]` | `[à compléter]` |
| COORD1 | `#incident` + message privé | `[à compléter]` | `[à compléter]` |
| DBA | `#incident` | `[à compléter]` | `[à compléter]` |
| Tech Lead | `#incident` | `[à compléter]` | `[à compléter]` |
| Support clients | `#support` | — | support@`[domaine]` |

**Canaux**

- `#incident` : tout incident P1/P2, acks, décisions, chronomètre. Une
  seule conversation par incident (titre : `P1 — <symptôme> — <instance>`).
- `#go-live` : suivi du déploiement, maintenance planifiée.
- `#support` : demandes clients (jamais d'incident dedans).
- **Canal hors ligne de secours** (si Slack est la cause de l'incident) :
  téléphone en boucle sur le tableau ci-dessus, puis email de synthèse.

**Fournisseurs** (à renseigner) : hébergeur VPS `[à compléter]`,
Stripe Support `[à compléter]`, Brevo `[à compléter]`, stockage S3
`[à compléter]`.

## 4. Communication

| Quand | Canal | Rédacteur | Contenu |
|---|---|---|---|
| P1 confirmée (t+0) | `#incident` | primary | symptôme, instance, chronomètre, actions en cours |
| P1 > 15 min | **statuspage** | COORD1 | « Service dégradé » : périmètre, cause connue/provisoire, prochaine mise à jour |
| Résolution P1/P2 | statuspage + `#incident` | primary propose, COORD1 valide | « Opérationnel », cause, durée d'impact |
| Impact client P2 | email aux clients touchés | COORD1 | factuel, cause, mesures prises, pas de jargon |
| P3 | journal ops (ce fichier, section §6) | primary | note d'une ligne, aucune communication externe |
| Maintenance planifiée | `#go-live` + email J-3 | COORD1 | créneau, périmètre, rollback prévu |

Règles : **jamais** spéculer sur une cause non confirmée ; annoncer la
prochaine prise de décision (« réexamen à 15:00 ») ; en cas de doute sur
l'impact données, dire le doute explicitement et demander COORD1.

## 5. Check-list d'astreinte (ouverture de garde, 10 min)

- [ ] Tableau de garde à jour (primary, secondary, téléphones testés)
- [ ] Slack `#incident` accessible, notifications **activées** (pas de mute)
- [ ] Accès VPS + `docker compose` vérifiés (`docker ps` répond)
- [ ] Grafana ouvert, alertes actives (`promtool check rules` au dernier déploiement)
- [ ] Dernière sauvegarde OK (dashboard « App » → *Sauvegarde dernière OK*)
- [ ] Incidents ouverts en cours relus (et post-mortems en retard)
- [ ] `docs/runbooks/rollback.md` et `docs/alerting-runbook.md` en favoris

## 6. Journal d'astreinte

Format : `AAAA-MM-JJ — P<n> — <alerte> — <instance> — <action> — <résultat>`.
Une ligne par événement, y compris les faux positifs (c'est eux qui font
bouger les seuils). Ce journal alimente le post-mortem et la revue mensuelle.

## 7. Références

- `docs/alerting-runbook.md` — diagnostic, priorités, communication
- `docs/postmortem-template.md` — post-mortem < 48 h (P1/P2)
- `docs/upgrade-process.md` — fenêtres de maintenance (quand ne PAS déployer)
- `docs/runbooks/rollback.md` — geste de retour arrière
- `docs/runbooks/monitoring-deploiement.md` — déploiement/monitoring stack, test alertes
- `monitoring/alerting-rules.yml` — seuils exacts des alertes
