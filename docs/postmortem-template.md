# Post-mortem — template (blameless)

> **Phase 7** — À utiliser pour tout incident **P1** et pour tout **P2**
> dur > 1 h (cf. `docs/alerting-runbook.md` §2 étape 6).
> **Délai de rédaction : < 48 h** après résolution. Owner : incident
> commander. Revue : COORD1.
>
> Principe **blameless** : on analyse le système, les processus et les
> conditions, jamais les personnes. Interdit : « untel aurait dû… » —
> remplacer par « le processus ne permettait pas de… ».

---

## Post-mortem : <titre de l'incident>

| Champ | Valeur |
|-------|--------|
| ID incident | INC-YYYYMMDD-NN |
| Sévérité | P1 / P2 / P3 |
| Début (UTC) | |
| Fin (UTC) | |
| Durée impact | |
| Auteur du post-mortem | |
| Revue par (COORD1) | |
| Date de revue | |
| Statut | Brouillon / En revue / Clôturé |

---

### 1. Résumé exécutif (5 lignes max)

> En langage simple : ce qui s'est passé, pour qui, combien de temps, ce
> qu'on en retient. Lisible par la direction.

### 2. What happened — que s'est-il passé ?

Description factuelle de la panne ou de la dégradation : symptômes observés,
composant touché (registre central, conteneur client X, DB, intégration
tierce), comment elle s'est manifestée pour l'utilisateur.

### 3. Timeline — chronologie (UTC)

| Heure | Événement | Source |
|-------|-----------|--------|
| | Première anomalie / alerte | alerte `...` |
| | Ack primary (< 5 min ?) | Slack `#incident` |
| | Diagnostic / hypothèse initiale | |
| | Escalade éventuelle (L2/L3/L4) | |
| | Mitigation / rollback engagé | `docs/runbooks/rollback.md` |
| | Service rétabli | smoke tests |
| | Vérifications post-résolution | |

> Inclure aussi les **temps de réponse réels vs cibles** (ack, diagnostic,
> résolution) — c'est un indicateur de garde (`docs/on-call.md`).

### 4. Root cause — cause racine

- **Cause directe** : le mécanisme exact (ex. migration non additive,
  variable absente, pool de connexions saturé, ACME bloqué par DNS).
- **Cause profonde** : pourquoi le système l'a permis (ex. pas de test de
  restore, seuil d'alerte trop haut, vérification CI contournable).
- **Facteurs contributifs** : charge, timing (fenêtre de nuit), dépendance
  tierce, dette technique connue.
- Outil conseillé : les 5 pourquoi, arrêté quand l'action corrective devient
  possible.

### 5. Impact

| Dimension | Mesure |
|-----------|--------|
| Clients affectés | n / total |
| Utilisateurs affectés (estimé) | |
| Durée de service dégradé / indisponible | |
| Données | aucune / perdues depuis <t> / corrigées |
| Revenu / facturation | |
| Réputation / communication | statuspage, email clients |
| Coût de l'incident (heures × personnes) | |

### 6. Ce qui a bien marché

- Alertes déclenchées dans les temps ? runbooks utilisables ? escalade
  efficace ? rollback < 5 min ? → capitaliser (ne pas seulement lister ce
  qui a échoué).

### 7. Action items

| # | Action | Type (corrective / préventive) | Owner | Due date | Statut |
|---|--------|-------------------------------|-------|----------|--------|
| 1 | | corrective | | YYYY-MM-DD | À faire |
| 2 | | préventive | | YYYY-MM-DD | À faire |
| 3 | | préventive (doc/runbook si écart) | | YYYY-MM-DD | À faire |

Règles des action items :

- [ ] Chaque action a **un owner unique** et une **due date**.
- [ ] Une action sans owner n'est pas une action : elle est écartée ou
      requalifiée.
- [ ] Les items « documenter le runbook » sont traités comme toute autre
      action (sinon l'écart se reproduit).
- [ ] Revue des items ouverts à chaque point hebdomadaire jusqu'à clôture.

### 8. Leçons apprises

Ce qu'on change dans nos pratiques (pas seulement dans le code) : checklist,
tests, seuils d'alerte, rotation on-call, revue de migration…

### 9. Clôture

| Champ | Valeur |
|-------|--------|
| Action items ouverts | |
| Prochaine revue | |
| Clôturé par / le | |

---

**Diffusion** : équipe (Slack `#incident`), COORD1 ; résumé 10 lignes en
newsletter interne si P1. Conserver au dépôt `docs/` avec le nom
`postmortem-YYYYMMDD-<slug>.md`.
