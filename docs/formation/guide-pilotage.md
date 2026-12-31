# Guide de formation — Rôle Pilotage (Tableaux de bord & KPI)

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE : `pilotage` = **lecture seule** sur 20+ tables), `src/components/barre-navigation.tsx` (navigation filtrée), `README.md` (§ Pilotage). Ce guide décrit l'expérience **lecture seule** d'un utilisateur Pilotage — décideur, trésorier, président, commissaire aux comptes.

---

## 1. Vous êtes Pilotage — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `pilotage` (valeur exacte en base `utilisateurs.role`) |
| **Périmètre** | **Lecture seule (L)** sur **20+ tables** : tableau de bord, événements, diffusion, billets, paiements, mouvements, échéances, financements, adhérents, cotisations, commandes, budget, paramètres financiers, questionnaires, chatter mentions, modules signalements, abonnements modules, lignes commande modules, campagnes prospection, messages prospection, dons, relevés bancaires. **Écriture (E)** uniquement sur `erreursApplication` et `demandesAmelioration` (signalement). **Aucune suppression**. |
| **Navigation** | Barre **large mais lecture seule** : toutes les sections où `pilotage` a `lecture` dans la MATRICE → `Tableau de bord`, `Événements`, `Billets`, `Paiements`, `Mouvements`, `Export FEC`, `Échéances`, `Financements`, `Adhérents`, `Cotisations`, `Budget`, `Paramètres financiers`, `Questionnaires`, `Dons`, `Relevés bancaires`, `Prospection`, `Support` (vos tickets), `Modules actifs`, `API publique` (lecture clés). **Pas de** : Lieux, Artistes, Contacts, Matériel, Échanges, Consentements, Utilisateurs, Pages publiques, Paramètres vitrine, Documents, WhatsApp Groupes, Comptes prospection, Erreurs, Retours utilisateurs, Store modération. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion bouton bas barre latérale. |
| **Création** | Par un administrateur via `/utilisateurs/nouveau` → rôle `pilotage`. |

> **Positionnement** : Vous êtes **observateur décideur** — accès transverse à toutes les données financières, billetterie, adhérents, questionnaires pour piloter l'association. Pas d'action opérationnelle (création/édition/suppression).

---

## 2. Connexion et première prise en main

1. Ouvrez `https://<sous-domaine>.midaserp.com`.
2. Page `/login` : e-mail + mot de passe fournis par l'administrateur.
3. Arrivée sur `/pilotage` (tableau de bord) — **votre page d'accueil naturelle**.
4. **Barre de navigation** : 18 onglets accessibles (voir tableau §3). Palette ⌘K / Ctrl+K pour navigation rapide.
5. **Notifications** (cloche) : centre + mentions `@vous` (Chatter) — push direct non désactivable.
6. **Déconnexion** : bouton bas de barre latérale.

> **Astuce** : La palette ⌘K n'affiche que **vos** pages (filtrée par `estAutorise(role, table, "lecture")`).

---

## 3. Vos modules accessibles (lecture seule — actions = consultation, export, analyse)

> **Légende** : 📋 Liste | 🔍 Détail / Fiche | 📊 Stats / Graphiques | 📥 Export | ⚠️ Alertes

| Module (URL) | Table(s) MATRICE | Contenu affiché | Analyses types | Pièges fréquents |
|--------------|------------------|-----------------|----------------|-----------------|
| **Tableau de bord** (`/pilotage`) | `tableauBord` | **Votre page centrale** : KPI trésorerie (solde, encaissements/décaissements 30 j), diffusion (badge coloré, retards), questionnaires (taux réponse, NPS), prochaines dates (J-7/J+30) | Vue hélicoptère quotidienne ; repérer alertes (trésorerie basse, diffusion en retard, faible réponse questionnaires) | Rien — lecture pure. Actualisez (F5) pour données fraîches. |
| **Événements** (`/evenements`) | `evenements`, `diffusion` | Liste complète + fiches détail : dates, lieu, artistes, billetterie (tarifs, ventes), diffusion (plateformes, avancement, retards) | Suivi remplissage (taux billetterie), diffusion (plateformes en retard), cachets artistes | **Pas de filtre recherche/pagination** (limite connue) — liste complète. |
| **Billets** (`/billets`) | `billets` | Toutes les lignes billetterie : événement, tarif, acheteur, statut, date achat, mode paiement | Analyse ventes par événement / tarif / période ; repérer invendus | **Pas de scan** (nécessite `billets:ecriture` — vous ne l'avez pas). |
| **Paiements** (`/paiements`) | `paiements` | Tous les paiements : date, montant, libellé, statut, événement/adhérent/don lié, mode (espèces, chèque, virement, Stripe) | Rapprochement visuel ; suivre flux Stripe vs manuels ; détecter impayés | Stripe auto via webhook — délai quelques minutes. |
| **Mouvements** (`/mouvements`) | `mouvements` | Comptabilité trésorerie : recettes/dépenses, ventilation analytique (poste, événement, financement), lettrage | Suivi trésorerie réel ; analyse par poste / événement ; base FEC | **Pas d'édition** — lecture seule. |
| **Export FEC** (`/export-fec`) | `mouvements` | Génération FEC (Format d'Échange Comptable) pour expert-comptable | Export mensuel / trimestriel / annuel ; vérification cohérence avant envoi | Vérifier `ASSOCIATION_SIREN` dans `.env` (sinon FEC incomplet). |
| **Échéances** (`/echeances`) | `echeances` | Créances/dettes : échéancier locatif, subventions, cachets, échéances fournisseurs | Alertes J-30…J-0 (visibles sur `/pilotage`) ; suivi recouvrement / paiement fournisseurs | **Pas de relance auto** — lecture seule. |
| **Financements** (`/financements`) | `financements` | Subventions, mécénat, crowdfunding : montants accordés, versés, justificatifs, échéances | Taux de versement subventions ; conformité emplois/ressources | Liés aux mouvements pour trésorerie réelle. |
| **Adhérents** (`/adherents`) | `adherents` | Fiches adhérents : coordonnées, historique cotisations, statut, consentements | Taux de renouvellement ; adhérents actifs vs dormant ; liste AG | **Pas d'export mailing** (réservé gestionnaire/admin via Brevo). |
| **Cotisations** (`/cotisations`) | `cotisations` | Lignes de cotisation : adhérent, modèle, montant, échéance, statut, lien paiement | Recouvrement ; taux impayés ; prévision recettes adhésion | Lien paiement Stripe = page publique `/cotisations/[id]/payer`. |
| **Budget** (`/budget`) | `budget` | Budget prévisionnel vs réalisé par ligne (recettes/dépenses) | Écart prévisionnel/réel ; alertes trésorerie (seuils) ; révision budgétaire | Base des alertes `/pilotage` (seuils configurés par admin/gestionnaire). |
| **Paramètres financiers** (`/parametres-financiers`) | `parametresFinanciers` | Profil org (association/PME), SIRET, TVA, taux réserve URSSAF | Vérifier cohérence paramétrage comptable / fiscal | **Lecture seule** — modif réservé admin/gestionnaire. |
| **Questionnaires** (`/questionnaires`) | `questionnaires` | Liste + détails + **Statistiques** (`/questionnaires/[id]/statistiques`) : décomptes choix, réponses brutes texte | Satisfaction événements (modèle « Satisfaction ») ; pré-inscriptions ; taux réponse ; verbatims | **Jamais d'identité croisée** — réponses anonymes par défaut. |
| **Dons** (`/dons`) | `dons` | Dons reçus : donateur, montant, date, reçu fiscal (PDF), statut | Montant total dons ; reçus émis ; éligibilité fiscale | Même logique reçus que cotisations. |
| **Relevés bancaires** (`/releves-bancaires`) | `relevesBancaires` | Imports OFX/CSV + lignes rapprochement (auto/manuel) vs mouvements | Taux de rapprochement ; lignes non pointées ; écarts banque/compta | **Pas d'import** — lecture seule. MinIO requis pour fichiers. |
| **Prospection** (`/prospection`) | `campagnesProspection`, `messagesProspection` | Campagnes multi-canal : stats envoi/ouverture/clic/réponse ; messages détail | Efficacité canaux (mail/WhatsApp/Insta) ; conversion prospection → événement | Connecteurs secrets (admin only) — vous voyez résultats only. |
| **Support** (`/support`) | `tickets` | **Vos** tickets ouverts vers équipe MIDAS : statut, historique, réponses | Suivi vos demandes ; relance si bloquant | Côté conteneur = vos tickets only. |
| **API publique** (`/parametres-api`) | `clesApi` | **Lecture seule** : clés existantes, scopes, dernière utilisation, statut | Audit intégrations tierces (site web, Zapier, Make) | **Pas de création/révocation** (admin only). |
| **Modules actifs** (`/modules-actifs`) | — | Modules store souscrits : description, version, statut | Vérifier options actives (portfolio, billetterie avancée, etc.) | Repli non bloquant si registre injoignable. |

> **Modules invisibles (pas de `lecture`)** : Lieux, Artistes, Contacts, Matériel, Échanges, Consentements, Utilisateurs, Pages publiques, Paramètres vitrine, Documents, WhatsApp Groupes, Comptes prospection, Erreurs, Retours utilisateurs, Store modération.

---

## 4. Vos droits exacts (MATRICE simplifiée)

| Table / Domaine | Lecture | Écriture | Suppression | Commentaire |
|-----------------|---------|----------|-------------|-------------|
| `tableauBord` | ✅ | ❌ | ❌ | KPI agrégés |
| `evenements`, `diffusion` | ✅ | ❌ | ❌ | Cœur visible |
| `lieux`, `artistes`, `contacts` | ❌ | ❌ | ❌ | **Invisibles** |
| `billets` | ✅ | ❌ | ❌ | Pas scan (`ecriture` requis) |
| `paiements` | ✅ | ❌ | ❌ | Flux complet visible |
| `mouvements` | ✅ | ❌ | ❌ | Base FEC |
| `echeances` | ✅ | ❌ | ❌ | Alertes `/pilotage` |
| `financements` | ✅ | ❌ | ❌ | Subventions, mécénat |
| `adherents` | ✅ | ❌ | ❌ | Liste AG, taux renouvellement |
| `cotisations` | ✅ | ❌ | ❌ | Recouvrement visible |
| `commandes` | ✅ | ❌ | ❌ | (Table existante, peu utilisée) |
| `budget` | ✅ | ❌ | ❌ | Prévisionnel vs réalisé |
| `parametresFinanciers` | ✅ | ❌ | ❌ | **Visible** (contrairement à MC) |
| `materiel`, `echanges`, `consentements` | ❌ | ❌ | ❌ | **Invisibles** |
| `utilisateurs`, `whatsappGroupes`, `clesApi` (écriture), `webhooksAbonnements`, `connecteursProspection`, `parametresEntite`, `tauxTva`, `importsSoldeOuverture` | ❌ | ❌ | ❌ | **Réservé admin** |
| `pagesPubliques`, `vitrineInformations`, `documents` | ❌ | ❌ | ❌ | **Invisibles** |
| `questionnaires` | ✅ | ❌ | ❌ | Stats incluses (lecture) |
| `chatterMentions` | ✅ | ❌ | ❌ | Vos mentions only |
| `campagnesProspection`, `messagesProspection` | ✅ | ❌ | ❌ | Résultats prospection |
| `dons` | ✅ | ❌ | ❌ | Montants, reçus |
| `relevesBancaires` | ✅ | ❌ | ❌ | Rapprochement visible |
| `tickets` (Support) | ✅ | ✅ | ❌ | **Vos tickets** (L/E) |
| `modules`, `modulesSignalements`, `abonnementsModules`, `lignesCommandeModules` | ✅ | ❌ | ❌ | Store (registre central) |
| `erreursApplication`, `demandesAmelioration` | ❌ | ✅ | ❌ | **Signalement only** (bouton feedback) |

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Réunion mensuelle bureau / CA (votre rituel)
1. **Ouvrir `/pilotage`** : photo instantanée — trésorerie (solde, flux 30 j), diffusion (retards), questionnaires (dernier événement), prochaines dates.
2. **Échéances** (`/echeances`) → filtre « À venir (30 j) » : lister créances à relancer + dettes à payer → décider actions.
3. **Budget** (`/budget`) : comparer réalisé vs prévisionnel → repérer dérives (>10 %) → noter pour révision.
4. **Adhérents** (`/adherents`) → filtre « Cotisation impayée » : nombre, montant → décider relance / radiation.
5. **Questionnaires** : dernier événement → `/questionnaires/[id]/statistiques` : taux réponse, note moyenne, verbatims clés.
6. **Export FEC** : générer mensuel pour expert-comptable (vérifier `ASSOCIATION_SIREN`).

### 5.2 Suivi billetterie d'un événement clé
1. **Événements** → clic événement → onglet « Billetterie » : ventes par tarif, taux remplissage, recettes.
2. **Billets** (`/billets`) → filtre événement : détail acheteurs, modes paiement, dates achat.
3. **Paiements** → filtre événement : rapprocher recettes billetterie + paiements manuels + Stripe.
4. **Diffusion** (dans fiche événement) : voir plateformes en retard → alerter équipe com' si critique.

### 5.3 Analyse subventions / financements (trimestriel)
1. **Financements** : liste toutes subventions → montants accordés vs versés vs justifiés.
2. **Mouvements** → ventilation par financement : vérifier emplois conformes.
3. **Échéances** : prochains versements attendus (J-30 alertes) → trésorerie prévisionnelle.
4. **Budget** : ligne « Subventions » → réalisé vs prévisionnel.

### 5.4 Préparation Assemblée Générale
1. **Adhérents** : export liste à jour (CSV) → vérif quorum, pouvoir.
2. **Cotisations** : taux de renouvellement, montant total cotisations.
3. **Budget** : réalisé N-1 + prévisionnel N → présentation.
4. **Questionnaires** : synthèse satisfaction adhérents (modèle « Satisfaction » post-AG).
5. **Dons** : total reçu, reçus fiscaux émis.

### 5.5 Veille & signalement (comme tout utilisateur)
- **Erreur / bug** : bouton feedback → signalement `erreurs_application` (équipe MIDAS).
- **Idée amélioration** : bouton « Retour utilisateur » → `demandesAmelioration` (lu par `editeur`).
- **Mention Chatter** : si `@VotreNom` sur fiche financière → push + notif → répondre dans fil.

---

## 6. Questions fréquentes (FAQ Pilotage)

| Question | Réponse |
|----------|---------|
| **Pourquoi je ne vois pas les Lieux / Artistes / Contacts ?** | Ces tables ne sont **pas** dans votre périmètre `lecture` (MATRICE). Vous avez la vue **financière/billetterie/adhérents** — les données « référentielles » (lieux, artistes, contacts) sont réservées aux opérationnels (gestionnaire/admin). |
| **Puis-je exporter des listes (adhérents, paiements, mouvements) ?** | **Oui** : la plupart des pages liste ont un bouton « Exporter » (CSV). `/export-fec` génère le FEC complet. Pas d'export mailing direct (Brevo réservé gestionnaire/admin). |
| **Je veux corriger une échéance / un paiement / un mouvement.** | Impossible — vous n'avez **aucun droit d'écriture** sur les tables métier. Signalez à l'admin/gestionnaire (ticket `/support` ou mail). |
| **Le tableau de bord `/pilotage` ne se met pas à jour.** | C'est du **Server Component** (Next.js) — rafraîchissez la page (F5). Pas de temps réel (pas de WebSocket). Données = lecture base à l'affichage. |
| **Puis-je voir les documents (contrats, factures) ?** | Non — table `documents` exclue de votre `lecture` (données personnelles/financières). Seuls admin/gestionnaire y accèdent. |
| **Comment suivre mes tickets vers l'équipe MIDAS ?** | `/support` → liste vos tickets (créés par vous) → clic → détail + réponses. Vous pouvez **répondre** (écriture `tickets:ecriture`). |
| **Je vois des clés API dans `/parametres-api` — puis-je les utiliser ?** | **Lecture seule** — vous voyez les scopes, dernière utilisation. Pour **utiliser** une clé, il faut la recopier (secret affiché une seule fois à la création par l'admin). |
| **Est-ce que je reçois les alertes J-30/J-7 par mail ?** | **Non** — les alertes ne s'affichent que sur `/pilotage` (badge + bloc « Prochaines dates »). Pas d'envoi mail auto dans cette version (README.md § Décisions). |

---

## 7. Qui appeler en cas de problème ?

| Situation | Contact / Ressource |
|-----------|---------------------|
| **Donnée incohérente / erreur dans les chiffres** | Gestionnaire ou administrateur (seuls habilités à corriger) |
| **Besoin d'un export / analyse non dispo en UI** | Administrateur → ticket `/support` vers équipe MIDAS (développement requête custom) |
| **Problème technique (page blanche, erreur 500)** | Administrateur → ticket `/support` |
| **Question sur paramétrage (TVA, URSSAF, SIRET)** | Administrateur (seul habilité `/parametres-financiers` en écriture) |
| **Demande d'évolution tableau de bord / KPI** | Bouton « Retour utilisateur » (bas à droite) → lu par `editeur` |
| **Perte mot de passe** | Administrateur (réinitialisation via `/utilisateurs`) |

> **Références** : `README.md` (§ « Indicateur d'avancement de diffusion », « Pages publiques », « Limites connues »), `src/lib/autorisation.ts` (MATRICE complète), `src/components/barre-navigation.tsx` (navigation RBAC), `docs/guide-livraison-demo.md` (parcours « Dashboard Pilotage »).