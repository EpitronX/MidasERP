# MIDAS ERP — plateforme éditeur

Repo de la future plateforme web (Next.js + TypeScript + Drizzle + Postgres),
qui remplace le classeur Google Sheets / Apps Script comme architecture cible,
suite à la décision d'abandonner Sheets au profit d'un dépôt GitHub.

## État actuel

Scaffold initial uniquement : structure Next.js, schéma Drizzle du registre
central (clients, abonnements, versions, tickets), endpoint de vérification de
licence, Docker/docker-compose, CI. Aucune des tables métier de MIDAS
(Événements, Lieux, Billets, Artistes, Contacts, Paiements, etc., cf.
documentation v2 du 24/12/2026) n'est encore migrée : c'est un chantier séparé.

## Architecture retenue

- **Application** : Next.js (TypeScript), un seul projet pour le serveur et
  l'interface.
- **Base de données** : Postgres, via Drizzle ORM.
- **Hébergement** :
  - Palier gratuit ("Découverte") : un serveur mutualisé (ou Vercel gratuit).
  - Clients payants (Essentiel, Pro, Custom) : un conteneur Docker dédié par
    client, avec Postgres auto-hébergé dans ce même conteneur (pas de projet
    Supabase payant par client, pour éviter un coût qui double par client).
  - Déploiement : Hetzner ou OVH (VPS), CI/CD via GitHub Actions.
- **Registre central** (Clients, Abonnements, Versions, Tickets) : conçu avec
  des colonnes typées simples, pensé pour Postgres dès le départ (D16).

## Décisions reflétées dans ce scaffold

- D12 : télémétrie d'erreurs anonyme (version, fonction en échec, horodatage
  uniquement, pas de données client).
- D13 : vérification de licence non bloquante (le client applicatif doit
  tolérer une absence de réponse du registre central).
- D16 : registre central à colonnes typées, compatible Postgres dès le départ.
- D18/D21/D22 : trois paliers (Essentiel, Pro, Custom), tarification
  différenciée association vs PME, avec un seuil de ~81 000 €/an de recettes
  faisant basculer une association vers la tarification PME.
- D19 : facturation mensuelle et annuelle (annuel réduit, ~10 mois facturés
  sur 12).
- D24/D25 : serveur mutualisé pour le gratuit, conteneur dédié par client
  payant, Postgres auto-hébergé dans ce conteneur.

## Reste à faire

- Migrer les tables métier de MIDAS (actuellement sur Google Sheets).
- Re-cadrer pour cette architecture : mise à jour automatique des clients
  (D15), GED (D10, à revoir hors Google Drive), signature électronique (D11),
  écran "Pilotage"/rappel hebdomadaire (cadrage fait pour Sheets, à adapter).
- Déploiement réel : un VPS de test a été commandé (Oracle Cloud Always
  Free), en attente de capacité disponible sur la forme Ampere A1.Flex à
  Paris ; repli possible sur VM.Standard.E2.1.Micro en attendant.

## Développement local

```bash
cp .env.example .env
docker compose up
npm run db:migrate
```

Les migrations SQL versionnées sont dans `drizzle/`, générées avec
`npm run db:generate` à chaque évolution du schéma (`src/db/schema.ts`,
`src/db/schema-metier.ts`) et appliquées avec `npm run db:migrate`. Une
migration déjà appliquée n'est jamais modifiée ; toute évolution ultérieure
du schéma donne lieu à une nouvelle migration (modifications additives,
sans suppression de données).
