# Post-mortem — Template (blameless)

> **Phase 7** — Modèle de retour d'expérience **sans attribution de faute**.
> Obligatoire pour tout incident **P1 (< 48 h après résolution)**, conseillé
> pour P2 récurrents (`docs/alerting-runbook.md` §8).
>
> **Principe** : on analyse *ce qui a permis la défaillance* (système,
> procédure, outil), jamais *qui a fauté*. Aucun nom dans la section « cause ».
> Copier ce fichier : `docs/postmortems/AAAA-MM-DD-<titre>.md`.

---

## En-tête

| Champ | Valeur |
|---|---|
| **Titre** | |
| **Date de l'incident** | AAAA-MM-JJ (HH:MM → HH:MM, fuseau) |
| **Prio** | P1 / P2 / P3 |
| **Durée d'incidence (MTTR)** | |
| **Rédacteur du post-mortem** | |
| **Participants** | (rôle : Tech Lead, DBA, DevOps, on-call…) |
| **Date du rétrospective** | < 48 h après résolution (P1) |
| **Statut** | ☐ Brouillon ☐ Revu ☐ Validé (COORD1) ☐ Actions suivies |

---

## 1. What happened — Qu'est-ce qui s'est passé ?

> 3 à 6 phrases, compréhensible par un non-technicien.

- Service concerné :
- Symptôme constaté :
- Impact utilisateur **réel** (pas théorique) :
- Qui a détecté (alerte, client, observation) :

## 2. Timeline — Chronologie (minute par minute)

| Heure | Événement | Qui (rôle) | Note |
|---|---|---|---|
| HH:MM | Première anomalie / alerte | monitoring | |
| HH:MM | ACK de l'on-call | primary | < 5 min ? |
| HH:MM | Diagnostic établi | | |
| HH:MM | Décision (rollback, hotfix…) | | |
| HH:MM | Résolution, alertes au silence | | |
| HH:MM | Communication clients | | |

*Colonnes à compléter : délai de détection, délai d'ACK, délai de décision,
délai de résolution.*

## 3. Root cause — Cause racine

> **Blameless** : décrire les conditions qui ont rendu la défaillance possible.

- **Cause immédiate** :
- **Cause profonde (5 Pourquoi)** :
  1. Pourquoi ? …
  2. Pourquoi ? …
  3. Pourquoi ? …
  4. Pourquoi ? …
  5. Pourquoi ? …
- **Facteurs contributifs** (détection, procédure, doc, charge, dépendance tierce) :
- **Ce qui a bien fonctionné** (ce qu'il faut préserver) :

## 4. Impact — Impact mesuré

| Axe | Mesure |
|---|---|
| Durée d'indisponibilité / dégradation | |
| Requêtes en erreur (nombre, %) | |
| Clients impactés (noms / nombre) | |
| Données perdues ou corrompues (RPO) | ☐ aucune ☐ estimées : `____` |
| Revenus / paiements impactés | |
| Équipes mobilisées (heures) | |
| Communication effectuée (statuspage, email) | |

*Si perte de données : joindre le récapitulatif de réconciliation
(paiements, billets, factures) et la décision COORD1 + DBA.*

## 5. Action items — Actions correctives

| # | Action | Type (corriger / atténuer / détecter) | Owner (rôle) | Due date | Statut |
|---|---|---|---|---|---|
| 1 | | | | AAAA-MM-JJ | ☐ à faire ☐ en cours ☐ fait ☐ rejetté (motif) |
| 2 | | | | | |
| 3 | | | | | |

**Règles** :
- chaque action a **un owner unique** et **une date** (sinon elle n'existe pas) ;
- prioriser : *détecter* > *atténuer* > *corriger* pour les causes
  structurelles ;
- lier l'action au ticket / à la release concernée (`docs/upgrade-process.md`) ;
- une action « formation / doc » doit préciser **quel document** est mis à jour.

## 6. Ce que nous changeons dans les runbooks

- [ ] `docs/alerting-runbook.md` — règle d'alerte ajoutée/corrigée ?
- [ ] `docs/runbooks/*.md` — procédure réelle a-t-elle dévié du runbook ?
- [ ] `docs/on-call.md` — escalade ou contacts à ajuster ?
- [ ] `monitoring/alerting-rules.yml` / `grafana-dashboards.json` — nouveau
      seuil ou panneau pour détecter plus tôt ?

## 7. Sign-offs

| Rôle | Nom | Date | Commentaire |
|---|---|---|---|
| Rédacteur | | | |
| Tech Lead | | | |
| COORD1 (validation) | | | |

---

### Rappels de méthode

- **Blameless** : « comment le système l'a-t-il permis ? » — jamais « pourquoi
  X a-t-il fait ça ? ».
- **Complet** : un post-mortem sans action datée et nommée n'est pas validé.
- **Court** : une page si possible ; la timeline et les actions priment.
- **Diffusé** : partagé à l'équipe entière, pas seulement aux acteurs.
- **Suivi** : les action items sont relus au point hebdo jusqu'à clôture
  (`docs/on-call.md` §7).
