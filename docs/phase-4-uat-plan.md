# Phase 4 — T-018 : plan UAT (User Acceptance Testing)

## Objectif

Valider l'acceptabilité utilisateur finale avant go-live : s'assurer que les
fonctionnalités livrées en Phase 3 (store de modules, commandes, modules
d'administration) répondent aux besoins réels des utilisateurs cibles, sans
blocage, avec des performances acceptables et une documentation à jour.

L'UAT est la **dernière porte avant la mise en production** : il complète les
tests d'intégration (T-016, `docs/phase-4-tests-integration-plan.md`) et les
tests de performance (T-017, `docs/phase-4-tests-performance-plan.md`) en les
rejouant du point de vue de l'utilisateur final, via l'interface réelle.

## Périmètre

Toutes les fonctionnalités Phase 3, côté registre central et conteneur client :

| Domaine | Périmètre couvert |
|---|---|
| Store | Catalogue modules (public/approuvé), fiche module, activation module gratuit, abonnement |
| Commandes | Panier → commande → paiement → remboursement, lignes de commande, audit |
| Administration modules | Soumission communautaire, revue (approbation/rejet), modération des signalements |
| Conteneur client | Exécution de modules, dégradation silencieuse si registre absent (D13) |
| Migration | Vérification d'intégrité des données après migration (T-015) |

Hors périmètre : réécriture des tests automatisés existants (Vitest,
`scripts/test-integration.ts`, `scripts/test-performance.ts`) — l'UAT les
rejoue manuellement via l'UI, il ne les remplace pas.

## Utilisateurs cibles

| Profil | Rôle applicatif | Parcours |
|---|---|---|
| Administrateur | `administrateur` | Modération des modules, revue des soumissions, traitement des signalements |
| Gestionnaire | `gestionnaire` | Gestion des commandes, paiements, remboursements |
| Client (conteneur) | `mc` / utilisateur du conteneur client | Découverte du store, achat/activation d'un module, paiement |

Un utilisateur clé par profil minimum est requis pour la session UAT.

## Scénarios UAT

### U-001 — Parcours administrateur (modération modules, revue, signalements)

Rejoue S-003 et S-004 du plan d'intégration via l'UI :

1. Se connecter en tant qu'administrateur.
2. Soumettre un module de test (charte de publication acceptée) → statut `soumis`.
3. Effectuer la revue du module → approbation (capacités approuvées = sous-ensemble
   des capacités demandées) ou rejet ; vérifier que seul le module `approuve`
   apparaît dans le catalogue public.
4. Traiter un signalement de module : `ouvert` → `en_cours` → `resolu` (ou `rejete`),
   avec traçabilité (`traite_par`, `traite_le`).
5. Vérifier l'entrée `audit_log` de chaque action sensible.

### U-002 — Parcours client (découverte store, achat module, paiement)

Rejoue S-001 et S-002 via l'UI :

1. Parcourir le catalogue public des modules approuvés.
2. Activer un module gratuit → abonnement actif.
3. Ajouter un module payant au panier, passer commande, vérifier l'état
   `en_attente` puis le paiement → `payee` avec horodatage.
4. Vérifier l'affichage des abonnements actifs (`mes-abonnements`) et
   l'exécution du module côté conteneur client.
5. Vérifier les garde-fous observables : commande d'un autre compte refusée
   (403), module payant impossible à activer sans passer par le panier.

### U-003 — Parcours gestionnaire (gestion commandes, remboursement)

1. Se connecter en tant que gestionnaire.
2. Consulter la liste des commandes et le détail d'une commande `payee`.
3. Exécuter un remboursement → statut `remboursee`.
4. Tenter un remboursement sur une commande déjà remboursée ou non payée →
   refus propre (409) avec message compréhensible.
5. Vérifier la cohérence des montants (`montant_total_centimes` = somme des
   lignes) et la traçabilité `audit_log`.

### U-004 — Migration données (vérification intégrité après migration)

Complète S-005 et `scripts/test-migration.ts` côté utilisateur :

1. Sur un clone de staging (jamais la production), appliquer les migrations
   (3 cycles à blanc conformes à `docs/phase-4-migration-tests.md`).
2. Vérifier qu'aucune donnée existante n'a disparu ni été modifiée
   (échantillonnage clients, événements, billets, compteurs).
3. Vérifier l'intégrité référentielle après migration (pas d'orphelins dans
   lignes de commande, abonnements, versions de modules, signalements).
4. Vérifier que l'application démarre et que les parcours U-001…U-003 fonctionnent
   sur la base migrée.

## Critères d'acceptation

1. **Tous les scénarios UAT passent** (U-001…U-004) : chaque ligne de la
   checklist `docs/phase-4-uat-checklist.md` est validée ou marquée N/A
   justifié, sans « Non » restant.
2. **Pas de blocage utilisateur** : aucun scénario ne peut être interrompu par
   une erreur bloquante (5xx, page injoignable, impossible de terminer le
   parcours). Les anomalies non bloquantes sont listées et planifiées.
3. **Performance acceptable** : P95 < 200 ms sur les routes critiques pendant
   les parcours UAT (cohérent avec la cible T-017), ressenti utilisateur fluide
   (pas de gel perçu, retours visuels présents).
4. **Documentation utilisateur à jour** : aide store/commandes accessible,
   messages d'erreur compréhensibles par un non-technicien, charte de
   publication à jour, README en cohérence avec les parcours livrés.

Tous les critères réunis = **go UAT donné**. Au moins un « Non » bloquant =
retour au développement avant go-live.

## Planning

- **1 semaine avant le go-live** : fenêtre UAT complète (préparation J-7 à
  validation finale J-1), sur environnement de staging (clone + migrations à
  blanc), jamais la production.
- J-7 : préparation de l'environnement (données de test réalistes, comptes des
  trois profils, base clone).
- J-6 à J-3 : exécution des scénarios U-001…U-004 par les utilisateurs clés.
- J-2 : consolidation des anomalies, tri bloquant / non bloquant.
- J-1 : revue finale, signature du PV de recette (cf.
  `docs/phase-4-migration-tests.md`), décision go / no-go.

## Responsables

| Rôle | Responsabilité |
|---|---|
| COORD1 (pilotage) | Planification, animation des sessions, suivi des anomalies, décision go/no-go finale |
| Utilisateurs clés (3 profils) | Exécution des scénarios UAT via l'UI, validation des critères, commentaires |
| Équipe technique (support) | Préparation de l'environnement, corrections des anomalies bloquantes, rejouabilité |

## Références

- `docs/phase-4-plan.md` — périmètre Phase 4 (T-018).
- `docs/phase-4-tests-integration-plan.md` — scénarios S-001…S-005 (prérequis).
- `docs/phase-4-tests-performance-plan.md` — cibles de performance (prérequis).
- `docs/phase-4-migration-plan.md` / `docs/phase-4-migration-tests.md` —
  stratégie et garde-fous de migration (3 cycles à blanc).
- `docs/phase-4-uat-checklist.md` — checklist détaillée de validation
  utilisateur (Oui / Non / N/A + signatures).
