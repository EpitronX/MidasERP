# Astreinte (on-call) — MidasERP

> **Phase 7** — Qui répond, quand, et comment. Complète
> `docs/alerting-runbook.md` (procédures P1/P2/P3) et les runbooks
> `docs/runbooks/*`. Code, commentaires et UI en français (cf. `AGENTS.md`).

## 1. Rôles

| Rôle | Qui | Mission |
|---|---|---|
| **Primary** (L1) | 1 personne / créneau | Premier à recevoir les alertes. Ack < 5 min (P1), diagnostic initial, exécute les runbooks, ouvre `#incident`, nomme l'IC. **Ne décide jamais seul d'un rollback DB.** |
| **Secondary** (L2) | 1 personne / créneau | Backup du primary : prend le relais si pas d'ack dans les délais, ou si le primary est dépassé. Tech Lead + DevOps. |
| **Incident Commander** (IC) | nommé à l'ouverture de chaque P1 | Décide, priorise, gère la communication. Exécution déléguée. En P1, c'est le primary qui le devient par défaut, puis L2 si escalation. |
| **COORD1 / DBA / Sécurité** | permanents | L3 : décision rollback (COORD1 + Tech Lead), restauration DB (COORD1 + DBA), faille sécu (Sécurité + juridique RGPD). |
| **Relève** | hebdo | Vendredi 17 h : handoff primary/secondary (cf. §5). |

**Règles** :
- Primary et secondary ne sont **jamais les deux sur la même astreinte**
  longue : si la même personne cumule, documenter le risque et renforcer
  l'escalade automatique.
- L'astreinte est **joignable H24** sur le créneau (téléphone + Slack).
- Aucune action destructive sans second avis (DB, secrets, purge).

## 2. Escalade (délais stricts)

| Niveau | P1 | P2 | P3 |
|---|---|---|---|
| **Primary (L1)** | ack **< 5 min** | ack < 30 min | ack < 4 h |
| **Secondary (L2)** | à **5 min** sans ack, ou dès que le primary est dépassé | à **30 min** sans ack | à **4 h** sans ack |
| **COORD1 + Tech Lead (L3)** | à **15 min** (décision rollback, go/no-go) | à 1 h si toujours bloqué | au bilan hebdo |
| **COORD1 + DBA** | restauration DB uniquement | — | — |
| **Sécurité + RGPD (L4)** | faille avérée ou secret fuité, immédiat | suspicion | — |

Chemins d'escalade :
1. Slack `#ops` (mention `@on-call`) → 2. Téléphone primary → secondary →
3. Téléphone L3 (COORD1). Chaque palier franchi est **noté dans
l'incident** avec l'heure.

## 3. Contacts

> À remplir par l'équipe (valeurs ci-dessous = structure attendue) ; ne
> jamais committer de numéros personnels non consentis.

| Rôle | Slack | Téléphone | Email |
|---|---|---|---|
| Primary on-call | `@on-call` / `#ops` | _à renseigner_ | oncall@midaserp.com |
| Secondary on-call | `@on-call-2` / `#ops` | _à renseigner_ | oncall@midaserp.com |
| COORD1 | `@coord1` | _à renseigner_ | coord1@midaserp.com |
| Tech Lead | `@tech-lead` | _à renseigner_ | tech@midaserp.com |
| DBA | `@dba` | _à renseigner_ | dba@midaserp.com |
| Sécurité | `@securite` | _à renseigner_ | securite@midaserp.com |
| Support clients | `#support` | — | support@midaserp.com |
| Hébergeur (VPS) | — | _portail + hotline_ | ticket hébergeur |

Canaux :
- **`#ops`** — vie courante, P2/P3, alertes silencieuses.
- **`#incident`** — créé par P1, fermé à la clôture.
- **`#go-live`** — déploiements et rollbacks planifiés.
- **Statuspage** — communication externe (`status.<racine>`).
- **Email clients** — notifications officielles (via Brevo).

## 4. Communication

| Événement | Public | Délai | Contenu | Owner |
|---|---|---|---|---|
| P1 confirmé | statuspage + clients | < 10 min | impact, investigation, ETA | IC |
| Mise à jour P1 | statuspage | toutes les 30 min | avancement | IC |
| Résolution P1 | statuspage + email | < 30 min après fix | cause, durée, suites | COORD1 |
| P2 visible > 30 min | statuspage | dès confirmation | impact + workaround | primary |
| Maintenance planifiée | email + Slack (J-7, J-1) | cf. go-live | fenêtre 02:00–04:00 UTC | COORD1 |
| Post-mortem P1 | équipe (+ clients si impact externe) | < 48 h | template blameless | IC |
| Bilan hebdo | `#ops` + direction | chaque lundi | alertes, P2/P3, actions ouvertes | Tech Lead |

Message interne type : cf. `docs/alerting-runbook.md` §6.

## 5. Handoff hebdo (vendredi 17 h)

Checklist du primary sortant → entrant :
- [ ] Aucun incident ouvert ; sinon : état, ETA, propriétaire.
- [ ] Alertes en cours de maintenance (silencieuses ?) et pourquoi.
- [ ] Déploiements en cours de fenêtre (version, rollback prévu).
- [ ] Dette connue : disque, certs (< 14 j), sauvegarde en retard.
- [ ] Contacts à jour (`docs/on-call.md` §3).
- [ ] Confirmation écrite du relais dans `#ops`.

## 6. Références

- `docs/alerting-runbook.md` — procédures P1/P2/P3, ack, communication.
- `docs/runbooks/rollback.md` — rollback < 5 min / < 20 min.
- `docs/runbooks/backup-restore.md` — restauration & RPO/RTO.
- `docs/runbooks/scaling.md` — ressources VPS.
- `docs/runbooks/secret-rotation.md` — révocation en cas de fuite.
- `docs/postmortem-template.md` — analyse après incident.
- `docs/runbook-deploiement-prod.md` — déploiements planifiés (§8 contacts
  d'urgence, §9 communication).
