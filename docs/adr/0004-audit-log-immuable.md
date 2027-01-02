# ADR 0004 - Journal d'audit immuable et verrouillage optimiste

- **Date** : 2026-12-28
- **Statut** : accepte

## Contexte

Les écritures critiques des tables métier (création, modification,
suppression) doivent laisser une trace vérifiable, sans qu'aucun rôle
applicatif — ni même un accès SQL direct — ne puisse modifier ou effacer une
trace existante. Par ailleurs, plusieurs fiches sont éditées par des
utilisateurs différents (artistes, billetterie, comptabilité) : une mise à
jour concurrente ne doit pas écraser silencieusement le travail de l'autre.

## Décision

- Une table `audit_log` (migration `0031_ajoute_audit_log_et_versions.sql`)
  journalise chaque écriture critique : horodatage, utilisateur et rôle,
  action (`creation`, `modification`, `suppression`), table métier,
  identifiant d'entité, états `avant`/`apres` en jsonb, chemin HTTP et adresse
  IP. Index sur (`table_metier`, `entite_id`) et sur `horodatage`.
- **Append-only imposé par la base** : le trigger `audit_log_immuable`
  (`BEFORE UPDATE OR DELETE FOR EACH ROW`, fonction
  `interdire_modification_audit_log`) lève une exception sur toute
  modification ou suppression d'une ligne existante. Une correction se fait
  par une nouvelle ligne, jamais par retouche d'une ligne existante.
- L'audit est écrit par `consignerAudit` (`src/lib/audit.ts`) **dans la même
  transaction** que l'écriture elle-même, via les helpers
  `creerAvecAudit` / `modifierAvecAudit` / `supprimerAvecAudit`
  (`src/lib/ecriture-auditee.ts`) : une ligne d'audit existe si et seulement
  si l'écriture a réellement eu lieu.
- Colonne `version` (entier, défaut 1) ajoutée aux **15 tables métier**
  concernées (adherents, artistes, billets, budget, consentements, contacts,
  cotisations, echanges, echeances, evenements, financements, lieux,
  materiel, mouvements, paiements) pour le **verrouillage optimiste** : toute
  modification exige la version lue au chargement de la fiche ; en cas de
  divergence, l'API renvoie 409 plutôt que d'écraser la modification
  concurrente.

## Conséquences

- Traçabilité garanti même en cas de contournement de l'application : le
  trigger protège le journal au niveau Postgres, indépendamment du code.
- L'audit et l'écriture sont atomiques : pas de trace orpheline ni d'écriture
  silencieuse.
- Les écrasements concurrents deviennent des conflits explicites (409) que
  l'utilisateur doit resolre en rechargeant la fiche.

## Limites acceptées

- **TRUNCATE** : le trigger est `FOR EACH ROW` et ne couvre pas
  `TRUNCATE TABLE audit_log`, ni le `DROP` du trigger par un propriétaire de
  base. L'immunité contre un admin PostgreSQL reste une question
  d'infrastructure (droits du rôle applicatif), pas du schéma.
- **Clé étrangère** : `audit_log.utilisateur_id` référence
  `utilisateurs(id)` avec `ON DELETE NO ACTION` ; la suppression d'un
  utilisateur ayant généré des lignes d'audit est bloquée par la base. Le
  purgeur de données temporaires (`src/scripts/purger-donnees-temporaires.ts`)
  ne doit donc pas supprimer ces utilisateurs.

## Alternatives

- Audit applicatif seul (sans trigger) : écarté, un bug ou un accès SQL
  direct pourrait altérer le journal.
- Tables de versions séparées par entité (une table `_historique` par table
  métier) : écarté, explosion du schéma et requêtes d'historique
  re-dispersées ; un journal unique filtrable par (`table_metier`,
  `entite_id`) suffit.
- Verrouillage optimiste par horodatage (`updated_at`) : écarté, fragile en
  cas d'horloges identiques ; un entier `version` monotone est déterministe.