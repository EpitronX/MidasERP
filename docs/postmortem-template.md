# Post-mortem — Template (blameless)

> Obligatoire pour tout incident **P1 ou P2** dans les **48 h** suivant la
> clôture (`docs/alerting-runbook.md` §6). Rédigé par le primary de l'incident,
> relu par COORD1. **Blameless** : on décrit le système et les conditions,
> jamais les personnes. On ne cherche pas un coupable, on cherche le défaut
> qui a rendu l'erreur possible.
>
> Remplir les sections **dans l'ordre**, avec des faits datés. Ce qui n'est
> pas encore compris est marqué `À CONFIRMER` — jamais deviné.

---

## 0. En-tête

| Champ | Valeur |
|---|---|
| Titre | `P<n> — <symptôme en une ligne> — <instance/clients>` |
| ID incident | `INC-AAAA-MM-NN` |
| Priorité | P1 / P2 |
| Date de début (UTC) | `AAAA-MM-JJ HH:MM` |
| Date de fin (UTC) | `AAAA-MM-JJ HH:MM` |
| Durée totale (MTTR) | `X h Y min` |
| Impact données | aucune / perte depuis `HH:MM` (snapshot `AAAA-MM-JJ`) / `À CONFIRMER` |
| Réducteur en premier | (nom du rôle : primary on-call) |
| Rédacteur / Relecteur | primary / COORD1 |
| Lien post-mortem | (document partagé, hors dépôt si confidentiel) |
| Statut | 🟡 en cours / 🟢 clos / 🔵 suivi des actions |

## 1. Que s'est-il passé ? (What happened)

**3 à 6 phrases, langue simple, accessible à quelqu'un du métier.**
Pas de sigles non expliqués. Exemple de structure :

> À `HH:MM`, les utilisateurs de `<instance>` ont commencé à recevoir des
> erreurs 500 sur `<parcours>`. La cause : `<fait vérifié>`. Le service a été
> rétabli à `HH:MM` par `<action>`. `<X>` utilisateurs / `<Y>` clients ont
> été impactés pendant `<durée>`.

**Ce qu'on sait avec certitude** (faits vérifiés) :

- …

**Ce qui reste à confirmer** (`À CONFIRMER`) :

- …

## 2. Chronologie (Timeline)

> Toutes les heures en UTC, heure locale entre parenthèses. Inclure le
> **début réel** du problème (souvent avant la première alerte).

| Heure | Événement | Source |
|---|---|---|
| `HH:MM` | `<début réel : dernier changement, requête fautive…>` | logs / déploiement |
| `HH:MM` | Alerte `<nom>` déclenchée (`monitoring/alerting-rules.yml`) | Prometheus |
| `HH:MM` | **Ack** par `<rôle>` — `docs/on-call.md` (cible : < 5 min) | Slack `#incident` |
| `HH:MM` | Diagnostic : `<hypothèse écartée>` puis `<hypothèse retenue>` | runbook §3 |
| `HH:MM` | Escalade : `<rôle>` informé (respect des délais §2) | Slack |
| `HH:MM` | Décision : `<rollback / correctif / attendre>` par `<COORD1/…>` | Slack |
| `HH:MM` | Action : `<commande ou correctif>` | logs |
| `HH:MM` | Service rétabli (health OK + `scripts/smoke-tests.sh` : 0 échec) | vérification |
| `HH:MM` | Communication clients / statuspage | statuspage |
| `HH:MM` | Incident clos | Slack |

**Délais à mesurer** (objectifs : ack < 5 min P1, MTTR, décision < 5 min) :

- Ack : `X min` ✅/❌
- Décision de rollback : `X min` ✅/❌
- MTTR : `X h Y min` ✅/❌

## 3. Cause racine (Root cause)

> Une vraie cause racine répond à **« pourquoi cela était-il possible ? »**
> et pas seulement « quelle requête a échoué ». Tester les 5 pourquoi,
> arrêter quand la réponse touche un **défaut de conception, de process ou
> de garde-fou** (pas une personne).

- **Déclencheur immédiat** : …
- **Cause racine** : …
- **Facteurs contributifs** (ce qui a aggravé ou retardé la résolution) :
  - …
- **Pourquoi les garde-fous n'ont pas évité** (tests, alertes, health checks,
  replis D13, CI) : …

> Si la cause racine est `À CONFIRMER` : l'incident reste **ouvert** et une
> date de conclusion est notée. Un post-mortem sans cause racine n'est pas
> clos.

## 4. Impact

| Dimension | Évaluation |
|---|---|
| Utilisateurs impactés | `X` (sur `Y` actifs) |
| Clients (conteneurs) impactés | liste ou « aucun » |
| Durée de service dégradé / indisponible | `…` |
| Données | perte depuis `HH:MM` / corruption / aucune — justifier |
| Chiffre d'affaires / paiements bloqués | `€` (Stripe : rejouable ? oui/non) |
| Confiance / RGPD | notification obligatoire ? (fuite avérée → oui) |
| Impact secondaire | (ex. sauvegarde manquée, cron en retard) |

## 5. Ce qui a bien marché

Lister aussi ce qui a **limité** la casse (sauvegarde chiffrée disponible,
health check, rollback < 5 min, smoke tests, repli D13, alerte en avance…).
Cela évite de « déshabiller » les dispositifs qui ont servi.

- …

## 6. Plan d'action (Action items)

> **Chaque action a un propriétaire ET une date d'échéance.** Une action
> sans propriétaire ni échéance ne figure pas ici. Prioriser : celles qui
> empêchent la **récurrence** passent avant celles qui améliorent le confort.

| # | Action | Type (prévenir / détecter / guérir) | Priorité | Owner | Échéance | Statut |
|---|---|---|---|---|---|---|
| A1 | `<ex. seuil d'alerte 5xx divisé par 2 ou règle manquante ajoutée>` | détecter | P1 | `<nom>` | `AAAA-MM-JJ` | ⬜ |
| A2 | `<ex. garde-fou test : smoke test sur le parcours touché>` | prévenir | P1 | `<nom>` | `AAAA-MM-JJ` | ⬜ |
| A3 | `<ex. runbook mis à jour avec le cas rencontré>` | guérir | P2 | `<nom>` | `AAAA-MM-JJ` | ⬜ |
| A4 | `<ex. revue du seuil ou de la rétention>` | prévenir | P3 | `<nom>` | `AAAA-MM-JJ` | ⬜ |

Statuts : ⬜ à faire · 🟡 en cours · ✅ fait · ❌ annulé (avec justification).

**Suivi** : revue des actions ouvertes à la revue hebdomadaire ; toute
action P1 en retard = point d'attention COORD1. Le post-mortem passe en
🟢 clos seulement quand A1 et A2 sont ✅.

## 7. Leçons (une par ligne, actionnables)

- « Nous avons appris que … » → doit pouvoir être relié à une action §6.

## 8. Sign-off

| Rôle | Nom | Date | Commentaire |
|---|---|---|---|
| Rédacteur (primary) | | | |
| Relecteur (COORD1) | | | |
| DBA (si base concernée) | | | |
| Tech Lead | | | |

---

### Rappels de rédaction

- **Blameless** : pas de « X a oublié de », mais « la procédure n'exigeait
  pas de vérifier » / « le déploiement ne bloquait pas sur ce contrôle ».
- Faits datés et sourcés (logs, dashboards, déploiements) ; tout le reste
  est `À CONFIRMER`.
- Durée de rédaction visée : **2 h** max, relecture sous 48 h.
- Les seuils modifiés vont dans `monitoring/alerting-rules.yml` (une seule
  source de vérité), les procédures dans le runbook concerné.

**Références** : `docs/alerting-runbook.md` (priorités, délais) ·
`docs/on-call.md` (rôles, contacts) · `docs/runbooks/rollback.md` ·
`docs/upgrade-process.md` (quand un déploiement peut causer l'incident).
