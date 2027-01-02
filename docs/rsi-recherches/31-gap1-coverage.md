# 31 — GAP-1 couverture fonctionnelle (R19) — 2027-01-02

## Objet
Recherche R19 étayant l’audit **GAP-1** (« qu’est-ce qui manque à MidasERP pour la version suivante ? », angle fonctionnel). Objectif : comparer les capacités constatées dans le code (schémas/API/UI/MATRICE) aux attentes marché 2026 pour un ERP/gestion événementielle associatif/non-profit, puis dériver une méthode de gap/feature-parity.

## Sources (4–6, consultées 2027-01-02)

1. **inEvent — “Event Management Software Features: 40 Must-Haves Tested at 42,000-Person Events (2026)”**  
   https://inevent.com/blog/events/event-management-software-features.html  
   Points utiles : inscription/registration (types de billets, waitlist avec promotion automatique, invitation-only/access control, confirmation+reminders), collecte de dons/fundraising intégrée, check-in, reporting.

2. **Awi Digital — “Event Management Software: The Feature Checklist (Ticketing, Check-In, Vendors, Reporting)”**  
   https://awidigital.com/blog/event-management-software-features-checklist.html  
   Points utiles : checklist par domaine (communication confirmation/reminders/updates, reporting ventes/présence/revenus, exports comptables, suivi vendeurs/dues).

3. **Daxko — “Event management software for nonprofits: complete buyer's guide 2026”**  
   https://daxko.com/insights/event-management-software-for-nonprofits-complete-buyers-guide-2026  
   Points utiles : pour non-profits, le logiciel doit lier inscription/billetterie, waitlist automatique, suivi de présence, reporting post-événement alimentant finance/adhésion sans export manuel.

4. **Eventgroove — “12 Features to Look For in Event Ticketing Software”**  
   https://eventgroove.com/blog/event-ticketing-software-features-checklist  
   Points utiles : fundraising lié au ticketing (don à la caisse/checkout), paliers de prix/tiers, codes promo/discount, multi-événements, remboursements/transferts (selon politique).

5. **FeatsClub — “Fundraising event software: 9 features you need”**  
   https://featsclub.com/blog/fundraising-event-software  
   Points utiles : tickets gratuits + payants dans le même événement, codes promo (%/montant fixe), prix membres, gestion des places/sièges.

6. **Spyglass CI — “SaaS Feature Gap Analysis: A Framework for Indie Founders”**  
   https://spyglassci.com/blog/saas-feature-gap-analysis  
   Points utiles (méthode) : lister les capacités par domaine (core vs adjacent), comparer à 3–5 références/attentes, classer l’écart en “manquant / partiel / différenciant”, prioriser par impact client × effort.

7. **CompetitorScan — “SaaS Feature Gap Analysis for PMF”** (complément méthode)  
   https://blog.competitorscan.io/feature-gap-analysis-for-saas-pmf  
   Points utiles : ne pas construire un écart qui ne matche pas le cas d’usage/stratégie ; distinguer gap produit réel vs messaging/service/prix.

8. **David is Creative — “Staying Relevant: Running a Competitor Feature Parity Audit”** (complément méthode)  
   https://davidiscreative.com/staying-relevant-running-a-competitor-feature-parity-audit  
   Points utiles : matrice structurée (delta besoins utilisateurs vs concurrence), éviter la checklist naïve.

## Synthèse « attentes marché » (par domaine MidasERP)

| Domaine | Attendu marché (2026, sources 1-5) | Implication pour audit MidasERP |
|---|---|---|
| Billetterie/inscription | Types de billets/tarifs multiples, quantité, codes promo/remises, waitlist auto, confirmation/reminder email, check-in/scan, remboursement/transfert | Vérifier modèle `billets` (prix libre ?), checkout public, anti-surbooking, notifications, remboursements |
| Dons/fundraising | Don à la caisse, campagnes/objectifs, reçus/attestations, export | Vérifier `dons` (campagne ? reçu ?), checkout don, lien compta |
| Adhésion/membres | Renouvellement, relances, statut à jour, historique cotisations | Vérifier `adherents/cotisations` (relance auto ? renouvellement ?) |
| Finance/compta | Écritures validées, rapprochement, export FEC, prorata, remboursements traçables | Vérifier grand livre, UI saisie/validation, FEC, remboursements billets/dons |
| Communication | Confirmation, rappels J-1, notifications multi-canal, préférences | Vérifier Brevo/WhatsApp/push couverture par événement métier |
| CRM/prospection | Pipeline, relances, statuts, intégrations | Vérifier campagnes/messages prospection, connecteurs |
| Pilotage/reporting | KPI ventes/présence/revenus/adhésion, exports | Vérifier `/pilotage` et stats |
| API/intégrations | Scopes clairs, webhooks, docs, idempotence | Vérifier scopes publics vs besoins connecteurs |
| Qualité produit (méthode 6-8) | Gap classé impact×effort, preuve par capacité existante | Produire matrice domaine×(API/UI/gap) + top 15 |

## Méthode appliquée (GAP-1)
- **Inventaire factuel** (code) : tables `schema.ts`/`schema-metier.ts`/`schema-audit.ts` + routes `src/app/api/**` + MATRICE `src/lib/autorisation.ts` + pages `src/app/**/page.tsx` + constats RSI12c.
- **Classification** : `API+UI` / `API seule` / `UI seule` (rare) / `absent` ; puis écart fonctionnel (logique métier absente, flux incomplet, UX manquante).
- **Priorisation** : Impact métier (H/M/L) × Effort (S/M/L) selon `docs/eta-matrice-calibration.md` (S = petit/1-2j agent, M = 3-5j, L = chantier). Quick wins = S avec impact H/M.

## Limites
- Audit statique code (pas d’exécution runtime, pas de DB réelle). 
- Les « attentes marché » sont un référentiel générique ; la pertinence dépend du positionnement associatif/MIDAS (filtré par AGENTS/README).
- Les URLs sont des sources publiques web ; le contenu peut évoluer.
