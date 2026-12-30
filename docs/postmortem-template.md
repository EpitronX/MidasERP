# Post-mortem — INC-____ : <titre en une phrase>

> **Template blameless** (Phase 7). Règle : on analyse un **système**, pas
> une personne. Aucune faute individuelle n'est écrite ici : si une action
> humaine a contribué, on cherche pourquoi le système la rendait possible
> (formation, garde-fou, automatisation).
>
> **Délai : publication du brouillon < 48 h** après résolution (P1/P2).
> **Décision finale : 7 jours** (COORD1 + équipe).
> Références : `docs/alerting-runbook.md` §5, `docs/on-call.md` §2.

---

## 1. En-tête

| Champ | Valeur |
|---|---|
| ID incident | `INC-YYYYMMDD-NN` |
| Sévérité | P1 / P2 / P3 |
| Début (UTC) | |
| Détection (UTC) | _(alerte ou humain — si humain, c'est un signal d'amélioration)_ |
| Résolution (UTC) | |
| Durée d'impact | |
| Auteur du post-mortem | |
| Reviewers | |
| Statut | brouillon / en revue / publié / actions clôturées |

## 2. Résumé (5 phrases maximum)

> Pourquoi c'est lu par toute l'équipe : ce paragraphe seul suffit à
> comprendre ce qui s'est passé, ce que ça a coûté, et ce qu'on change.

- Quoi : …
- Quand : …
- Impact : …
- Cause racine (provisoire) : …
- Correctif appliqué : …

## 3. Chronologie (UTC, minute par minute)

| Heure | Événement | Auteur / système | Source |
|---|---|---|---|
| HH:MM | _(ex. déclenchement de la déploiement vX.Y.Z)_ | | CI/CD |
| HH:MM | _(ex. alerte `TauxErreur5xxEleve`)_ | Prometheus | alerte |
| HH:MM | _(ex. ack primary)_ | | |
| HH:MM | _(ex. escalade secondary + COORD1)_ | | |
| HH:MM | _(ex. rollback déclenché)_ | | |
| HH:MM | _(ex. `resolved` + 15 min d'observation)_ | | |

> Règle : ne jamais reconstruire la chronologie « de mémoire » une fois
> les 48 h passées — extraire logs, alertes et messages du canal pendant
> la fenêtre fraîche.

## 4. Impact

| Dimension | Mesure |
|---|---|
| Disponibilité | durée d'indisponibilité / dégradation, % requêtes affectées |
| Données | perte (oui/non), périmètre exact, RPO réel vs cible 24 h |
| Clients | nombre de clients impactés, notifications envoyées |
| Utilisateurs | actions bloquées (paiement, scan billets, envoi email…) |
| Équipe | heures passées (primary, secondary, COORD1, DBA) |
| Financier | coût estimé (si applicable) |

## 5. Cause racine (5 Pourquoi)

1. Pourquoi l'incident a-t-il eu lieu ? → …
2. Pourquoi cela existait ? → …
3. Pourquoi cela n'a pas été détecté avant ? → …
4. Pourquoi nos garde-fous ne l'ont pas arrêté ? → …
5. Pourquoi notre process a permis que cela arrive ? → …

**Cause racine** : <une phrase, mécanique, vérifiable>

Facteurs contributifs (liste) :
- technique : …
- organisationnel : …
- détection : _(trop tard / alerte absente / seuil mal calibré)_ …

> À ne pas écrire : « erreur de ××× », « manque d'attention ». À écrire :
> « la procédure n'avait pas d'étape de vérification », « le seuil était
> à 1 % alors que la panne se voit à 0,3 % ».

## 6. Ce qui a bien marché

- _(ex. ack en 3 min, rollback < 5 min, communication statuspage)_

## 7. Action items

> **Chaque item a un owner unique et une date.** Un item sans owner ni
> due date n'existe pas. Priorité : P0 = avant la prochaine mise à
> production.

| # | Action | Type (prévention / détection / correction) | Owner | Due date | Statut |
|---|---|---|---|---|---|
| 1 | | | | AAAA-MM-JJ | ouvert |
| 2 | | | | AAAA-MM-JJ | ouvert |
| 3 | | | | AAAA-MM-JJ | ouvert |

Exemples de formulation utile :
- « Ajouter la règle d'alerte `<X>` à `monitoring/alerting-rules.yml` » (détection)
- « Ajouter l'étape de smoke test `<Y>` dans `scripts/smoke-tests.sh` » (prévention)
- « Écrire le runbook `<Z>` dans `docs/runbooks/` » (prévention)
- « Corriger `<fichier>` + test unitaire dédié » (correction)

## 8. Sign-off

| Rôle | Nom | Date | Commentaire |
|---|---|---|---|
| Auteur | | | |
| Primary de garde | | | |
| COORD1 | | | |
| DBA (si données concernées) | | | |

## 9. Archivage

- Document : `docs/postmortems/INC-YYYYMMDD-NN-<slug>.md`
- Index : `docs/postmortems/README.md` (une ligne : ID, date, sévérité, lien)
- Reliés : alertes correspondantes dans `monitoring/alerting-rules.yml`,
  items ajoutés au suivi, et `docs/upgrade-process.md` si l'incident vient
  d'un déploiement.
