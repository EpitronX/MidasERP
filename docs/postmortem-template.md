# Post-mortem (blameless) — modèle

> **Phase 7** — À remplir après **chaque P1 et chaque P2 à impact
> client ou données**, publication **< 48 h** après résolution
> (`docs/alerting-runbook.md` §7).
>
> **Règle blameless** : on analyse le système, les processus et les
> conditions — jamais la personne. Les questions « qui a faim ? » sont
> remplacées par « quelle faille du système a permis l'erreur ? ».
> Un incident n'est jamais imputable à un individu : si une action
> humaine a été possible, c'est que le garde-fou manquait.

---

## En-tête

| Champ | Valeur |
|---|---|
| **ID incident** | INC-YYYYMMDD-NN |
| **Titre** | <symptôme en une ligne> |
| **Priorité** | P1 / P2 / P3 |
| **Service touché** | registre central / client(s) / socle VPS |
| **Début** | AAAA-MM-JJ HH:MM (UTC) |
| **Fin (résolution)** | AAAA-MM-JJ HH:MM (UTC) |
| **Durée totale** | <h:mm> · **Durée de détection** : <mm> min · **MTTR** : <mm> min |
| **Auteur** | <nom> · **Relecteur** : <COORD1 ou Tech Lead> |
| **Date de publication** | <≤ 48 h après résolution> |
| **Incident lié** | alerte(s) `monitoring/alerting-rules.yml`, ticket(s), déploiement `v…` |

---

## 1. Que s'est-il passé ? (What happened)

*3 à 6 phrases, compréhensibles hors contexte technique : ce qui a été
observé, par qui, et ce que cela a empêché de faire.*

> Exemple : « À 02:14, l'alerte `TauxErreur5xxEleve` s'est déclenchée sur
> le registre. Les utilisateurs recevaient une page d'erreur 50% du temps
> pendant 18 minutes. Les clients conteneurs n'étaient pas impactés. »

- **Symptôme observé** :
- **Détection** : alerte / signalement client / constat manuel
- **Ce qui a marché** : (détection, runbook, communication…)

## 2. Chronologie (Timeline)

*Horodatage, fait, personne/équipe, décision. Aucun jugement.*

| HH:MM (UTC) | Événement | Qui / source |
|---|---|---|
| | Déclenchement de l'alerte `<nom>` | Prometheus |
| | Ack, ouverture `#incidents` | primary |
| | Diagnostic — première hypothèse | |
| | Décision (rollback / hotfix / contournement) | COORD1 + Tech Lead |
| | Action exécutée | |
| | Retour au vert | |
| | Résolution + statuspage *resolved* | |

*Durées clés à extraire : détection → ack → décision → exécution → retour
au vert.*

## 3. Impact

| Dimension | Constat |
|---|---|
| **Durée d'indisponibilité / dégradation** | |
| **Clients touchés** | aucun / liste (registre + N conteneurs) |
| **Utilisateurs touchés** | <nombre estimé> connexions / sessions échouées |
| **Fonctionnalités** | ex. connexion, paiements, envois d'e-mails, API publique |
| **Données** | intactes / perte estimée depuis HH:MM (RPO réel) — le cas échéant : liste et notification des clients |
| **Financier / contractuel** | impact abonnement, SLA, remboursements éventuels |
| **Sécurité / RGPD** | exposition, notification à effectuer (72 h si RGPD) |

## 4. Cause racine (Root cause)

*Analyse en 5 pourquoi (5 Whys), du symptôme jusqu'à la condition
systémique. Une cause racine n'est jamais « une erreur humaine » : on
remonte jusqu'au processus, au test, à l'outillage qui ont laissé passer.*

1. Pourquoi <symptôme> ? → …
2. Pourquoi … ? → …
3. Pourquoi … ? → …
4. Pourquoi … ? → …
5. Pourquoi … ? → …

**Cause racine unique (si plusieurs, en lister une principale et des
contributives)** :

- **Contributives** (facteurs aggravants) : détection tardive · runbook
  incomplet · manque de test · monitoring insuffisant · charge imprévue ·
  dépendance externe.

## 5. Ce qui a bien fonctionné

- Détection : <alerte, sonde, signalement> — délai <mm> min
- Exécution : runbook utilisé `<docs/…>` — respecté / à corriger
- Communication : statuspage, canaux, délais
- Travail d'équipe : coordination, escalade

## 6. Ce qui doit changer (Action items)

*Chaque action a un **propriétaire** et une **échéance** ; sans les deux,
ce n'est pas une action mais un vœu. Prioriser P1/P2/P3 et lier à la
release concernée.*

| # | Action | Type (correctif / préventif / détection / doc) | Priorité | Owner | Échéance | Statut |
|---|---|---|---|---|---|---|
| 1 | | | P1 | @nom | AAAA-MM-JJ | ☐ ouverte |
| 2 | | | P2 | @nom | AAAA-MM-JJ | ☐ ouverte |
| 3 | | | P3 | @nom | AAAA-MM-JJ | ☐ ouverte |

*Exemples de types d'actions attendus : test automatisé · règle
d'alerte · runbook mis à jour · garde-fou applicatif · amélioration de
l'observabilité · revue de processus.*

## 7. Mise à jour des artefacts

- [ ] `docs/alerting-runbook.md` — seuils ou procédure à ajuster ?
- [ ] `monitoring/alerting-rules.yml` — règle manquante ?
- [ ] Runbook concerné (`docs/runbooks/*`) — étape fautive ou absente ?
- [ ] `docs/upgrade-process.md` — le déploiement doit-il être renforcé ?
- [ ] Checklist de go-live / CI — item à ajouter ?

## 8. Leçons apprises (Lessor learnings)

*2 à 4 phrases, transmissibles à d'autres équipes ou projets.*

1.
2.

## 9. Sign-off

| Rôle | Nom | Date | Signature |
|---|---|---|---|
| Auteur (primary) | | | |
| Relecture Tech Lead / DBA | | | |
| Validation COORD1 | | | |

*Publication : `docs/postmortem-<ID>.md` + lien depuis le journal
d'incident (`docs/alerting-runbook.md` §8). Suivi des actions dans la
revue hebdomadaire jusqu'à clôture de la dernière ligne.*

---

### Rappels de rédaction

- **Blameless** : pas de nom porteur de faute dans le corps ; les rôles
  sont cités, les personnes ne sont pas jugées.
- **Faits horodatés** : se baser sur les logs et le canal `#incidents`,
  pas sur la mémoire.
- **Une cause racine ≠ liste de symptômes** : remonter jusqu'à la
  condition qui a rendu l'erreur possible.
- **Toutes les actions ont un owner et une échéance** — c'est le seul
  indicateur de la valeur du post-mortem.
- Délais : brouillon < 24 h, publication **< 48 h**
  (`docs/alerting-runbook.md` §7).
