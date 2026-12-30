# Post-mortem — Template blameless

> **Phase 7** — À remplir **sous 48 h** après la clôture d'un incident P1
> (et P2 impliquant data loss, rollback ou récidive). Voir
> `docs/alerting-runbook.md` §7.
>
> **Règle blameless** : on analyse des **systèmes et des processus**, pas
> des personnes. Aucune action n'est de la forme « X aurait dû… » : on
> cherche le défaut de garde-fou qui a permis à l'erreur d'arriver jusqu'à
> la production.

---

## 1. En-tête

| Champ | Valeur |
|---|---|
| Titre incident | |
| Sévérité | P1 / P2 |
| Date début (UTC) | |
| Date fin (UTC) | |
| Durée totale | |
| Durée de détection | (alerte ou premier signalement → ack) |
| Durée de résolution | (ack → résolution confirmée) |
| Incident commander | |
| Participants | |
| Documents liés | canal `#incident`, alertes, dashboard, déploiement concerné |
| Clients impactés | (registre / liste de sous-domaines — **sans donnée nominative**) |

## 2. What happened — que s'est-il passé ?

> 3 à 6 phrases, un non-initié doit comprendre le problème.

*Exemple : « Après le déploiement de vX à 02:14, la route /api/evenements
a répondu 500 sur 12 % des requêtes pendant 22 min, faute d'une variable
d'env non propagée au conteneur. »*

## 3. Timeline — chronologie (heure UTC)

| Heure | Événement | Auteur / source |
|---|---|---|
| | Détection (alerte `X`) | Prometheus |
| | Ack | |
| | Diagnostic (hypothèse retenue) | |
| | Décision (rollback / fix) | |
| | Résolution confirmée (smoke tests exit 0) | |
| | Communication statuspage | |

> Inclure les **signaux faibles** antérieurs (alertes ignorées, bruit
> d'alerting, message support le J-1…).

## 4. Root cause — cause racine (5 pourquoi)

1. Pourquoi <symbole immédiat> ? →
2. Pourquoi <…> ? →
3. Pourquoi <…> ? →
4. Pourquoi <…> ? →
5. Pourquoi <…> ? → **cause racine :**

**Cause racine (une phrase) :**

**Facteurs contributifs** (optionnel) : charge, dépendance tierce,
fenêtre de nuit, connaissance du domaine…

## 5. Impact

| Dimension | Évaluation |
|---|---|
| Disponibilité | durée d'indisponibilité / dégradation |
| Fonctions touchées | (connexion, catalogue, commandes, API publique, push…) |
| Données | perte ? corruption ? aucun (à prouver : `pg_restore`/comptages) |
| Clients | nombre de sous-domaines impactés (sans données nominatives) |
| Financier | si applicable : montant, crédits à accorder |
| Confiance / RGPD | fuite de secret ? donnée personnelle exposée ? (L4 si oui) |
| Détection | auto-détecté par alerte ? sinon, pourquoi ? |

## 6. What went well / what didn't

| ✅ Ce qui a bien marché | ❌ Ce qui a mal marché |
|---|---|
| ex. alerte déclenchée en 30 s | ex. rollback non testé depuis 3 mois |
| ex. smoke tests fiables | ex. 25 min sans ack (téléphone non à jour) |
| ex. rollback DB en 12 min | ex. dashboard ne montrait pas le 5xx par service |

## 7. Action items

> Chaque action a un **owner** et une **due date**. Tant qu'une action est
> ouverte, l'incident reste « ouvert » au bilan hebdo.

| # | Action | Type (prévention / détection / correction) | Owner | Due date | Statut |
|---|---|---|---|---|---|
| 1 | | | | | ☐ ouverte |
| 2 | | | | | ☐ ouverte |
| 3 | | | | | ☐ ouverte |

Types attendus :
- **Prévention** : garde-fou empêchant la récidive (test, validation de
  schéma, checklist, feature flag).
- **Détection** : alerte ou dashboard manquant (`monitoring/alerting-rules.yml`).
- **Correction** : fix applicatif + test de non-régression colocalisé
  (`src/**/*.test.ts`, cf. `AGENTS.md`).

## 8. Leçons apprises

-

## 9. Suivi

| Étape | Deadline | Owner | Fait le |
|---|---|---|---|
| Post-mortem rédigé | **< 48 h** après clôture | IC | |
| Revue (on-call + Tech Lead) | < 72 h | Tech Lead | |
| Actions créées dans le backlog | < 48 h | IC | |
| Vérification des actions closes | prochain bilan hebdo | Tech Lead | |
| Mise à jour des runbooks si process défaillant | < 7 j | auteur du runbook | |

---

*Modèle : `docs/postmortem-template.md` — dupliquer ce fichier en
`docs/postmortems/AAAA-MM-DD-<symbole>.md` et ne jamais écraser le modèle.*
