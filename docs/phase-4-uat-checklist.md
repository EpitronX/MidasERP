# Phase 4 — T-018 : checklist UAT — validation utilisateur

Document d'exécution de l'UAT défini dans `docs/phase-4-uat-plan.md`.
Une ligne par critère ; cocher **Oui** / **Non** / **N/A** et commenter.

- Environnement : staging (clone + migrations à blanc) — **jamais la production**.
- Date de la session : ____ / ____ / ______
- Environnement / URL testée : ______________________________

---

## U-001 — Parcours administrateur (modération modules, revue, signalements)

### A. Modération et revue des modules

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 1 | Connexion administrateur réussie (session, navigation filtrée par rôle) | ☐ | ☐ | ☐ | |
| 2 | Soumission d'un module de test possible avec la charte de publication courante acceptée ; le module apparaît au statut `soumis` (jamais publié directement) | ☐ | ☐ | ☐ | |
| 3 | La revue est possible : approbation → statut `approuve` ; les capacités approuvées sont un sous-ensemble des capacités demandées | ☐ | ☐ | ☐ | |
| 4 | Le rejet est possible et le motif est enregistré ; statut `rejete` affiché à l'utilisateur | ☐ | ☐ | ☐ | |
| 5 | Seul le module `approuve` apparaît dans le catalogue public | ☐ | ☐ | ☐ | |

### B. Signalements

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 6 | Un signalement public (sans session) est créé au statut `ouvert` avec un motif | ☐ | ☐ | ☐ | |
| 7 | Le signalement passe à `en_cours` puis `resolu` (ou `rejete`) avec traçabilité (`traite_par`, `traite_le`) | ☐ | ☐ | ☐ | |
| 8 | Un signalement sans motif est refusé avec un message compréhensible | ☐ | ☐ | ☐ | |

### C. Traçabilité

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 9 | Les actions sensibles (soumission, revue, résolution) produisent une entrée `audit_log` visible/consultable | ☐ | ☐ | ☐ | |

---

## U-002 — Parcours client (découverte store, achat module, paiement)

### A. Découverte et activation gratuite

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 1 | Le catalogue public des modules approuvés est parcourable (filtres, fiches lisibles) | ☐ | ☐ | ☐ | |
| 2 | L'activation d'un module gratuit fonctionne ; l'abonnement apparaît comme actif (`mes-abonnements`) | ☐ | ☐ | ☐ | |
| 3 | Un module payant ne peut pas être activé sans passer par le panier (message explicite) | ☐ | ☐ | ☐ | |

### B. Achat et paiement

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 4 | Ajout au panier + passage de commande → commande au statut `en_attente` avec le bon montant total | ☐ | ☐ | ☐ | |
| 5 | Le paiement passe la commande à `payee` avec horodatage visible | ☐ | ☐ | ☐ | |
| 6 | Un panier vide ou des données invalides sont refusés avec un message clair (400) | ☐ | ☐ | ☐ | |
| 7 | La commande d'un autre compte est refusée (403) — vérification RBAC observable | ☐ | ☐ | ☐ | |

### C. Exécution côté conteneur client

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 8 | Le module activé s'exécute côté conteneur client (sandbox) | ☐ | ☐ | ☐ | |
| 9 | Le conteneur se dégrade silencieusement si le registre est absent (D13) : pas d'écran d'erreur cassé | ☐ | ☐ | ☐ | |

---

## U-003 — Parcours gestionnaire (gestion commandes, remboursement)

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 1 | Connexion gestionnaire réussie ; accès aux commandes sans accès aux paramètres d'administration | ☐ | ☐ | ☐ | |
| 2 | La liste des commandes est consultable avec les statuts visibles | ☐ | ☐ | ☐ | |
| 3 | Le détail d'une commande `payee` affiche les lignes et le montant total cohérent (somme des lignes) | ☐ | ☐ | ☐ | |
| 4 | Le remboursement d'une commande `payee` passe la commande à `remboursee` | ☐ | ☐ | ☐ | |
| 5 | Un remboursement sur commande `en_attente` ou déjà `remboursee` est refusé proprement (409) avec message compréhensible | ☐ | ☐ | ☐ | |
| 6 | La traçabilité `audit_log` est présente pour la création, le paiement et le remboursement | ☐ | ☐ | ☐ | |

---

## U-004 — Migration données (vérification intégrité après migration)

| # | Critère de validation | Oui | Non | N/A | Commentaires utilisateur |
|---|---|---|---|---|---|
| 1 | Les migrations sont appliquées intégralement sur le clone de staging (compteur `__drizzle_migrations` = journal), en 3 cycles à blanc | ☐ | ☐ | ☐ | |
| 2 | Aucune donnée existante n'a disparu ni été modifiée après migration (échantillonnage clients, événements, billets) | ☐ | ☐ | ☐ | |
| 3 | Intégrité référentielle : aucun orphelin dans lignes de commande, abonnements, versions de modules, signalements | ☐ | ☐ | ☐ | |
| 4 | L'application démarre sur la base migrée sans erreur | ☐ | ☐ | ☐ | |
| 5 | Les parcours U-001, U-002 et U-003 fonctionnent sur la base migrée (rejeu rapide) | ☐ | ☐ | ☐ | |

---

## Critères d'acceptation globaux

| # | Critère | Résultat attendu | Statut | Commentaires |
|---|---|---|---|---|
| G-1 | Tous les scénarios UAT passent (U-001…U-004 sans « Non » restant) | Conforme | ☐ Oui ☐ Non ☐ N/A | |
| G-2 | Pas de blocage utilisateur (aucune 5xx bloquante, aucun parcours impossible à terminer) | Conforme | ☐ Oui ☐ Non ☐ N/A | |
| G-3 | Performance acceptable (P95 < 200 ms routes critiques pendant les parcours, ressenti fluide) | Conforme | ☐ Oui ☐ Non ☐ N/A | |
| G-4 | Documentation utilisateur à jour (aide store/commandes, messages d'erreur, charte) | Conforme | ☐ Oui ☐ Non ☐ N/A | |

---

## Anomalies relevées

| # | Scénario | Description | Sévérité (bloquante / non bloquante) | Statut (ouvert / corrigé / rejoué) |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

---

## Signatures de validation

La recette est prononcée lorsque G-1 à G-4 sont conformes et qu'aucune
anomalie bloquante n'est ouverte.

| Nom | Rôle | Rôle applicatif | Scénarios validés | Date | Signature |
|---|---|---|---|---|---|
| | administrateur | `administrateur` | U-001 | ____ / ____ / ______ | |
| | gestionnaire | `gestionnaire` | U-003 | ____ / ____ / ______ | |
| | client (conteneur) | `mc` | U-002, U-004 | ____ / ____ / ______ | |
| | COORD1 (pilotage) | — | Consolidation + décision go/no-go | ____ / ____ / ______ | |

**Décision finale** : ☐ Go UAT — prêt pour le go-live
☐ No-go — anomalies bloquantes à corriger avant go-live

---

## Références

- `docs/phase-4-uat-plan.md` — plan UAT (objectifs, périmètre, critères, planning).
- `docs/phase-4-tests-integration-plan.md` — scénarios S-001…S-005.
- `docs/phase-4-tests-performance-plan.md` — cibles de performance.
- `docs/phase-4-migration-tests.md` — garde-fous go-live (3 cycles à blanc).
