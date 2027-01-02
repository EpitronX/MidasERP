# RSI12-C — Audit couverture fonctionnelle & qualité par module (MidasERP)

**Date** : 2027-01-02  
**Auteur** : sous-agent `explore` (mission RSI12-COVERAGE, lecture seule)  
**Périmètre écrit** : ce fichier + `docs/rsi-recherches/22-rsi12c-couverture.md` uniquement. Aucune modification code/DB/historique.  
**Contexte** : RSI10 a noté `loading.tsx` manquant (P3) et home placeholder. R22 = `docs/charte-ux-userflow.md`.

## 0) Protocole exécuté (preuve)

- `git fetch origin` exécuté en début d’audit (exit 0, aucune sortie) — dépôt `C:\projets\MidasERP`, branche de travail `main` (contexte AGENTS/R8).
- Inventaire croisé : `src/db/schema-metier.ts` (tables métier), `src/db/schema.ts` (registre), `src/db/schema-audit.ts`/`schema-webhooks.ts` (présence), `src/lib/autorisation.ts` (MATRICE deny-by-default), `src/lib/api-publique-scopes.ts`, `src/lib/validation.ts`, `src/lib/api.ts` (`supprimerParId` → 204/404/409), routes `src/app/api/**/route.ts`, pages `src/app/**/page.tsx`, composants partagés (`bouton-suppression.tsx`, `barre-navigation.tsx`).
- Greps de preuve : `loading.tsx` = 0 ; `error.tsx` = racine + global uniquement ; `not-found.tsx` = racine uniquement ; confirmations = `BoutonSuppression` (`window.confirm` + gestion 409/404) + quelques `window.confirm` ponctuels ; peu de `Rechercher/Filtrer/Exporter` ; `Chargement` quasi absent (mentions-notifications, export-fec local).

## 1) OBSERVE — Inventaire croisé (schéma ↔ API ↔ UI ↔ MATRICE)

Légende : ✅ présent / ⚠️ partiel / ❌ absent / n/a. « UI liste/détail/création/édition/suppression » = écran réel. « Conf. suppr » = confirmation avant suppression (`BoutonSuppression` ou équivalent). « Filtres/recherche/export » = options liste.

### A. Modules métier (conteneur client)

| Module (table) | MATRICE (droits) | API CRUD | UI liste | UI détail/édition | UI création | Suppression UI + confirm. | Filtres/recherche/export/pagination | États vide/erreur/loading | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| `evenements` | admin/gestionnaire écriture, mc/pilotage lecture | GET/POST + `[id]` GET/PATCH/DELETE + diffusion | ✅ `evenements/page.tsx` (garde rôle) | ✅ `[id]` | ✅ `nouveau` | ✅ via form (`BoutonSuppression`) | ⚠️ filtres archives+retard diffusion ; pas de recherche/tri/export/pagination | ✅ vide contextuel (4 messages) ; ❌ pas loading.tsx | **Bon noyau, options liste limitées** |
| `diffusion` (lignes) | calqué sur evenements | `/api/diffusion/[id]`, `/api/evenements/[id]/diffusion` | ⚠️ intégré fiche événement (pas de liste dédiée) | ⚠️ inline fiche | n/a (généré) | n/a | n/a | ⚠️ dépend fiche | Partiel (pas d’écran admin dédié, acceptable car sous-objet) |
| `diffusionPlateformes` | admin écriture, gestionnaire lecture | GET/POST + `[id]` PATCH/DELETE | ❌ aucune page | ❌ | ❌ | ❌ | ❌ | ❌ | **P0 couverture** (config API-only) |
| `lieux` | admin/gestionnaire écriture, mc lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ (pattern formulaire) | ❌ aucun filtre/recherche/export | ⚠️ à vérifier homogénéité | Correct mais nu |
| `artistes` | admin/gestionnaire (mc exclu) | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | Correct mais nu |
| `contacts` | admin/gestionnaire | GET/POST + `[id]` + import/export/anonymiser/recherche-entreprises | ✅ (garde rôle + RLS) | ✅ | ✅ | ✅ (confirmation anonymisation/suppression selon form) | ⚠️ export/import API existent ; ❌ pas de recherche/filtre UI liste | ✅ vide présent | **Bon fonctionnel**, UX liste pauvre |
| `billets` | admin/gestionnaire écriture, mc/pilotage lecture | GET/POST + `[id]` + annuler/entree | ✅ | ✅ | ✅ | ✅ + annulation confirmée (`window.confirm`) | ❌ pas filtre par événement/statut/scan | ⚠️ | Fonctionnel, manque filtres métier critiques |
| `paiements` | admin/gestionnaire, pilotage lecture | GET/POST + `[id]` | ✅ (garde rôle) | ✅ | ✅ | ✅ (`BoutonSuppression` présent) | ❌ aucun filtre (événement/artiste/période/facture) / export | ✅ vide | **P1** liste finance non exploitable à volume |
| `mouvements` | admin/gestionnaire, pilotage lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ pas filtre date/poste/sens/rapproché/export | ⚠️ | **P1** idem finance |
| `echeances` | admin/gestionnaire écriture, mc/pilotage lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ pas filtre actif/sens/échéance/récurrence | ⚠️ | P1 |
| `financements` | admin/gestionnaire, pilotage lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | P2 |
| `adherents` | admin/gestionnaire, pilotage lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | P2 |
| `cotisations` | admin/gestionnaire, pilotage lecture | GET/POST + `[id]` + paiement | ✅ | ✅ | ✅ | ✅ | ❌ (pas filtre année/payé) | ⚠️ | P1 (suivi cotisations) |
| `dons` | admin/gestionnaire, pilotage lecture (MATRICE) | GET/POST uniquement (`/api/dons/route.ts`) — **pas de `[id]` GET/PATCH/DELETE** | ✅ | ❌ pas de page `[id]` | ✅ | ❌ aucune suppression/édition UI ni API | ❌ | ⚠️ **aucun état vide** (tbody map sans message) | **P0/P1 couverture incomplète** |
| `relevesBancaires` (imports+lignes) | admin/gestionnaire, pilotage lecture | import POST + lignes `[id]` PATCH | ✅ page spécialisée | n/a (lignes inline) | import (form) | n/a | ❌ pas filtre statut/import/période, pas pagination | ❌ **pas d’état vide** quand 0 ligne ; pas loading | **P1** |
| `budget` | admin/gestionnaire écriture, mc/pilotage lecture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ pas filtre année/sens | ✅ vide | P2 |
| `materiel` | admin/gestionnaire/mc écriture | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | P2 |
| `echanges` | admin/gestionnaire | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | P2 |
| `consentements` | admin/gestionnaire | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | P2 (RGPD : filtrage par contact/type utile) |
| `documents` (GED) | admin/gestionnaire (pas mc/pilotage) | GET/POST + `[id]` + fichier + signature | ✅ | ✅ `[id]` | ✅ `nouveau` | ✅ retrait logique (confirmation) | ❌ pas filtre type/événement/artiste/date | ✅ vide | P2 |
| `questionnaires` | admin/gestionnaire écriture, mc/pilotage lecture | CRUD + questions + réponses + stats | ✅ | ✅ builder | ✅ | ✅ (`window.confirm` question + suppression questionnaire) | ❌ pas filtre statut/modèle | ⚠️ | P2 |
| `utilisateurs` | admin uniquement | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | Correct (petit volume) |
| `whatsappGroupes` | admin uniquement | GET/POST + `[id]` | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | Correct |
| `pagesPubliques` | admin/gestionnaire | CRUD + upload + renouveler | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | Correct |
| `vitrineInformations` | admin/gestionnaire | GET/PATCH | n/a (singleton) | ✅ page paramétrage | n/a | n/a | n/a | ⚠️ | OK |
| `prospection` (`campagnesProspection`/`messagesProspection`) | admin/gestionnaire écriture, pilotage lecture | campagnes/messages/connecteurs API | ✅ campagnes + détail + nouvelle | ✅ `[id]` | ✅ | ⚠️ suppression campagne à confirmer (form) | ❌ | ⚠️ | P2 |
| `connecteursProspection` | admin uniquement | GET/POST + `[canal]` | ✅ `parametres-prospection` | page réglages | n/a | ⚠️ déconnexion/suppression selon UI | n/a | ⚠️ message d’absence à vérifier visuellement | P2 (optionnel, sensible secrets) |
| `demandesAmelioration` | écriture tous rôles ; lecture/traitement éditeur | POST public + interne | ✅ `retours-utilisateurs` (éditeur) | liste | via bouton feedback/public API | n/a | ❌ | ⚠️ | OK périmètre |
| `erreursApplication` | écriture tous ; lecture éditeur | POST + GET/DELETE | ✅ `erreurs` (éditeur) | liste | automatique | ⚠️ purge globale | ❌ | ⚠️ | OK périmètre |
| `copiloteIa` / `journalIa` / `parametresIa` | copilote: admin/gestionnaire/pilotage lecture, admin écriture ; journal: admin/editeur lecture | `/api/copilote/question` | ⚠️ `AssistantMidas` composant ; **pas de page paramètres IA dédiée** | n/a | n/a | n/a | n/a | ⚠️ | **P2** (commutateur IA non exposé en UI dédiée) |
| `comptesComptables` / `ecrituresComptables` (+ lignes/prorata) | MATRICE présente (admin/gestionnaire/pilotage/editeur selon table) | `/api/comptabilite/comptes`, `/api/comptabilite/ecritures*` | ❌ aucune page UI | ❌ | ❌ | n/a (append-only) | ❌ | ❌ | **P0/P1** (fonctionnalité compta API-only, invisible métier) |
| `parametresEntite` / `tauxTva` / `importsSoldeOuverture` (setup wizard) | MATRICE admin | `/api/configuration-initiale/*` | ❌ aucune page UI | ❌ | ❌ | ❌ | n/a | ❌ | **P0** (onboarding D1 non accessible en UI) |
| `webhooksAbonnements` (métier) | admin uniquement | GET/POST + `[id]` PATCH/DELETE | ❌ aucune page UI | ❌ | ❌ | ❌ | ❌ | ❌ | **P1** (intégration sortante pilotable API-only) |
| `abonnementsPush` / `preferencesNotifications` | session utilisateur | `/api/push/*` | ✅ `/notifications` (préférences/mentions) | n/a | n/a | n/a | n/a | ⚠️ « Chargement. » minimal | P2 (optionnel, dépend VAPID) |
| `chatterMessages`/mentions/pièces | `chatterMentions` matrice + routes dédiées | `/api/chatter/*` | ⚠️ widget/composant sur fiches (à confirmer par fiche) | n/a | n/a | n/a | n/a | ⚠️ | P2 (couverture hétérogène selon fiches) |

### B. Registre central / store / communauté / API publique

| Module (table) | MATRICE / auth | API | UI | Suppression/confirm | Filtres/recherche/export | États vide/loading | Verdict |
|---|---|---|---|---|---|---|---|
| `clients` / `abonnements` (registre) | `abonnements` dans MATRICE (admin/editeur écriture) | `/api/abonnements/[id]` (+ reactiver) ; pas de CRUD clients complet exposé | ❌ pas de page registre dédiée visible (hors support/sav) | n/a | ❌ | ❌ | **P1** (pilotage commercial registre très partiel) |
| `tickets` (SAV/support) | MATRICE tickets (admin/gestionnaire/editeur) | `/api/sav/*`, `/api/support/*` | ✅ `/sav`, `/sav/[id]`, `/support*` (selon conteneur) | n/a | ❌ | ⚠️ | OK de base |
| `clesApi` (registre) + proxy client | admin uniquement | `/api/cles-api/*`, `/api/parametres-api/cles*` | ✅ `/parametres-api` (+ nouvelle) | ✅ révocation confirmée (`window.confirm`) | ❌ | ⚠️ | OK minimal |
| `modules` (store catalogue) + versions/signalements | `modules`/`modulesSignalements` MATRICE | `/api/modules/*`, `/api/store/*`, `/api/admin/modules` | ✅ `/store/*`, `/modules` (modération registre), `/modules-actifs` | ⚠️ selon écran | ❌ | ⚠️ | Couverture large mais parcours fragmenté (store public / modération / actif client) |
| `commandesModules`/`lignesCommandeModules`/`abonnementsModules`/`revenusAuteursModules` | MATRICE abonnementsModules/lignesCommandeModules | `/api/store/commandes/*`, panier/commander, webhooks stripe | ⚠️ panier côté store ; **pas d’écran admin liste commandes/revenus** | n/a | ❌ | ❌ | **P1** (gestion back-office commande/revenu absente) |
| `communaute` (contributeurs/contributions/signalements) | auth communauté séparée + modération | `/api/communaute/*` | ✅ pages `/communaute/*` | ⚠️ | ❌ | ✅ message vide observé | OK |
| API publique `/api/public/*` | Bearer + scopes fermés (`api-publique-scopes.ts`) | v1 + legacy: evenements/lieux/billets/contacts/demandes-amelioration + billetterie checkout + dons checkout + docs | doc Swagger `/api/docs` + `/api/public/docs` | n/a | n/a | n/a | **P2** cohérence partielle (voir §3.g) |

### C. Hors CRUD métier (mais UX)

| Élément | Constat | Impact |
|---|---|---|
| `/` home (`src/app/page.tsx`) | Placeholder statique « Utilisez le menu ci-dessus… » (pas de tableau de bord, pas de CTA rôle) | P3 confirmé (RSI10) ; faible valeur d’atterrissage |
| `loading.tsx` | **Aucun** sous `src/app` | P3 confirmé : pas de squelette/suspense route-level ; feedback chargement absent sur navigations lentes |
| `error.tsx` / `not-found.tsx` | Uniquement racine (`error.tsx`, `global-error.tsx`, `not-found.tsx`) | P3 : pas de frontières d’erreur par module |
| Auth pages | `/login` présent ; pas d’inscription publique (conforme) | OK |
| Pages légales | `/confidentialite`, `/mentions-legales` présentes | OK |

## 2) ANALYZE — constats priorisés

### P0 — Bloquant / module inutilisable en UI (ou fonction critique non pilotable)

1. **Setup Wizard (onboarding D1) sans UI** — `src/db/schema-metier.ts:965-1042` (`parametresEntite`, `tauxTva`, `importsSoldeOuverture`) + API `src/app/api/configuration-initiale/entite/route.ts`, `taux-tva/route.ts`, `taux-tva/[id]/route.ts`, `import/route.ts` + MATRICE `parametresEntite/tauxTva/importsSoldeOuverture` (`src/lib/autorisation.ts:321-333`) ; **aucune page** `configuration-initiale`/setup. *Impact* : impossible de configurer l’entité/TVA/reprise de soldes sans appel API manuel. *Correctif (1 ligne logique)* : ajouter une entrée navigation + page `/configuration-initiale` (ou `/parametres-entite`) qui expose les 3 formulaires existants.

2. **Diffusion plateformes sans UI** — table `diffusionPlateformes` (`schema-metier.ts:180-187`), MATRICE `diffusionPlateformes` (`autorisation.ts:31-34`), API `src/app/api/diffusion-plateformes/route.ts` + `[id]/route.ts` ; **aucune page**. *Impact* : admin ne peut pas gérer la liste des plateformes de diffusion (ajout/retrait/ordre/obligatoire) via l’interface. *Correctif* : créer `src/app/diffusion-plateformes/page.tsx` (liste+CRUD minimal) et lien nav réservé admin.

3. **Comptabilité (Grand Livre) sans UI** — `comptesComptables`/`ecrituresComptables`/`lignesEcriture`/`ecrituresProrata` (`schema-metier.ts:1089-1185`), MATRICE (`autorisation.ts:244-265`), API `src/app/api/comptabilite/*` (5 routes). *Impact* : fonctionnalité comptable annoncée par schéma/API mais inopérante pour utilisateur métier. *Correctif* : page `/comptabilite` lecture liste écritures + détail (lecture seule d’abord) branchée sur GET existants.

4. **Dons : CRUD incomplet (pas d’édition/suppression)** — table `dons` (`schema-metier.ts:374-381`), MATRICE `dons` donne suppression à admin (`autorisation.ts:308-313`), API **uniquement** `src/app/api/dons/route.ts` (pas de `[id]`), UI `src/app/dons/page.tsx` + `nouveau` sans `[id]` (`git ls-files src/app/dons` = 3 fichiers). *Impact* : un don saisi par erreur ne peut être ni corrigé ni supprimé (incohérence droits/API/UI). *Correctif* : ajouter `src/app/api/dons/[id]/route.ts` (GET/PATCH/DELETE via `supprimerParId`) + page `src/app/dons/[id]/page.tsx`.

5. **Réglage Copilote IA non pilotable en UI (commutateur serveur)** — table `parametresIa` (`schema-metier.ts:878-883`), MATRICE `copiloteIa` inclut écriture admin (`autorisation.ts:296-300`) mais **aucune route API paramètres IA** ni page de réglage (seulement `/api/copilote/question`). *Impact* : impossible d’activer/désactiver le copilote (promesse MATRICE) sans SQL. *Correctif* : ajouter `src/app/api/parametres-ia/route.ts` (GET/PATCH) + section dans page paramètres.

> Note : P0 = « inutilisable / trou fonctionnel réel ». (Le home placeholder est gênant mais non bloquant métier → P3.)

### P1 — Couverture partielle majeure / risque d’usage

6. **Webhooks abonnements sans UI** — `webhooksAbonnements` MATRICE admin (`autorisation.ts:223-227`), API `src/app/api/webhooks/abonnements/*`, aucune page. *Impact* : pas de gestion d’intégration n8n côté admin. *Correctif* : page `/parametres-webhooks` (liste/création/révocation, secret affiché une fois).

7. **Listes finance/gestion sans filtres/recherche/pagination/export** — constat sur `paiements/page.tsx` (aucun filtre), `mouvements/page.tsx`, `echeances`, `cotisations`, `releves-bancaires` (0 filtre, 0 pagination, 0 empty state — `src/app/releves-bancaires/page.tsx:84-110` map direct). *Impact* : inutilisable au volume (>100 lignes), erreurs de saisie difficiles à retrouver (Hick/charge cognitive). *Correctif* : ajouter filtre période + champ recherche texte sur chaque liste concernée (1 composant filtre réutilisable).

8. **`dons/page.tsx` sans état vide** — `src/app/dons/page.tsx:48-55` rend les lignes sans branche « Aucun don » (contrairement à `budget`, `evenements`, `contacts`). *Impact* : page ambiguë à vide. *Correctif* : ajouter la branche vide (pattern `budget/page.tsx:31`).

9. **`releves-bancaires/page.tsx` sans état vide** — `src/app/releves-bancaires/page.tsx:95-107` rend `<tbody>` vide sans message. *Impact* : écran vide sans guidage après import raté/aucun import. *Correctif* : message vide + CTA « Importer un relevé ».

10. **Back-office store (commandes/revenus/abonnements modules) sans UI admin** — API `src/app/api/store/commandes/*` (liste/detail/lignes/paiement/rembourser) + tables `commandesModules/lignesCommandeModules/abonnementsModules/revenusAuteursModules` (`schema.ts:399-470`) ; aucune page admin. *Impact* : suivi commercial/remboursement/revenus auteur impossible en UI. *Correctif* : page registre `/modules/commandes` (liste + statut + action remboursement).

11. **Abonnements registre (clients/paliers) sans écran de gestion dédié** — MATRICE `abonnements` (`autorisation.ts:234-242`), API `src/app/api/abonnements/[id]/route.ts` seulement. *Impact* : gestion palier/cycle/statut/dates/options non pilotable bout-en-bout en UI. *Correctif* : écran registre `/abonnements` (liste + édition).

12. **Module optionnel absent : signal UI souvent absent** (Stripe/Brevo/DeepL/VAPID/WhatsApp/UniversalSign/registre). API en dégradation silencieuse (conforme AGENTS), mais l’UI expose les actions (ex. WhatsApp groupes, scan push, envoi/prospection, signature, store paiement) sans garde « non configuré » uniforme. *Impact* : échec tardif/confus au clic. *Correctif* : bannière d’état « intégration non configurée » par module optionnel (pattern réutilisable, lecture d’un endpoint capability/status).

13. **Confirmations de suppression non uniformes** — `BoutonSuppression` fournit confirmation+409 (`src/components/bouton-suppression.tsx:28-57`), mais certaines suppressions/actions destructives utilisent `window.confirm` ad hoc (`billets/billet-form.tsx:46`, `questionnaires/[id]/questionnaire-builder.tsx:110,226`, `parametres-api/bouton-revocation-cle.tsx:9`, `contacts/[id]/contact-form.tsx:75`) et d’autres flux (retrait document = prop confirmation) divergent. *Impact* : incohérence UX, messages non homogènes. *Correctif* : généraliser `BoutonSuppression` / composant ConfirmDialog unique.

14. **Pas de protection « liste > volume »** — aucune pagination détectée sur les listes (toutes en `select()` complet). *Impact* : lenteur/rendu massif sur finance/contacts/billets. *Correctif* : pagination serveur (limit/offset) + total.

### P2 — Incohérences inter-modules / Hick / qualité

15. **Incohérence états vides** — `evenements` (4 messages contextuels, `evenements/page.tsx:69-77`) vs `contacts` (`"« Aucun contact pour le moment »"`, guillemets typographiques, `contacts/page.tsx:50`) vs `dons`/`releves-bancaires` sans vide. *Impact* : UX inégale, « bien conçu » non uniforme. *Correctif* : composant `EtatVide` (message + CTA).

16. **Incohérence garde de rôle / RLS en page** — `evenements/page.tsx` et `contacts/page.tsx` font garde + (contacts) RLS `clauseResponsable` ; d’autres pages s’appuient sur layout/middleware de façon moins explicite. *Impact* : défense en profondeur hétérogène. *Correctif* : helper garde page commun.

17. **Listes sans actions de ligne cohérentes** — certaines listent avec lien détail (`paiements`, `contacts`), d’autres non (`dons` n’a pas de détail). *Impact* : repère utilisateur cassé. *Correctif* : convention « clic ligne = détail ».

18. **Formulaires longs non segmentés** — `paiement-form.tsx` (nombreux champs), `mouvement-form.tsx` (champs FEC), `contact-form.tsx` (identité + tiers). *Impact* : charge cognitive (Hick). *Correctif* : sections repliables « Options avancées / Comptabilité / Facturation ».

19. **API publique : périmètre étroit mais cohérent, avec angles morts doc/contrat** — scopes limités à `evenements/lieux/billets/contacts` (`src/lib/api-publique-scopes.ts:7-14`). OpenAPI documente ces ressources + `demandes-amelioration` + webhooks (`src/app/api/public/docs/route.ts`). Mais routes publiques réelles incluent aussi `billetterie/[evenementId]/checkout` et `dons/checkout` (paiement public) non décrites dans le même contrat de scopes/OpenAPI « ressources métier ». *Impact* : contrat API public hétérogène (checkout vs CRUD scopé). *Correctif* : documenter explicitement les endpoints publics “checkout” (sans scope CRUD) dans OpenAPI.

20. **`/api/public/v1/lieux` GET seulement** (pas de POST) alors que evenements/billets ont POST v1 — asymétrie volontaire mais à expliciter. *Impact* : attente intégrateur. *Correctif* : note “lecture seule v1” dans doc.

21. **Recherche/tri absent sur toutes les listes** (sauf filtres événements). *Impact* : productivité. *Correctif* : SearchParams `q` + tri colonne.

22. **Aucune action groupée / export** (sauf contacts import/export API ; export-fec dédié). *Impact* : opérations de masse impossibles. *Correctif* : export CSV par module finance/contacts.

23. **`dons` sans lien de détail depuis la liste** (`src/app/dons/page.tsx:48-54` affiche montant/date/donateur, pas de `<Link>`). *Impact* : lecture seule forcée. *Correctif* : lien vers détail une fois `[id]` créé.

24. **MATRICE expose `dons:suppression` admin mais aucune implémentation** (`autorisation.ts:309-313` vs API/UI absentes). *Impact* : droit mort / trompeur. *Correctif* : aligner en implémentant suppression ou retirer droit (préférer implémenter).

25. **Composant `AssistantMidas` / copilote** : présence nav/feature non évidente, dépend Ollama/config ; pas de message d’indisponibilité uniforme côté UI. *Impact* : optionnel opaque. *Correctif* : état “IA non configurée”.

26. **i18n/accents** : échantillon UTF-8 vérifié sur pages/forms (ex. `Événements`, `Paramètres financiers`, `Relevés bancaires`, `généré`, `Création`, `barre-navigation.tsx`). **Aucun mojibake détecté** sur l’échantillon (cohérent RSI10). *Impact* : nul constaté. *Correctif* : conserver contrôle byte-check CI.

### P3 — Polish / dette connue

27. **`loading.tsx` absent globalement** (0 fichier). *Impact* : pas de feedback chargement route-level. *Correctif* : `src/app/loading.tsx` squelette minimal.

28. **Home placeholder** — `src/app/page.tsx:1-12` contenu statique. *Impact* : onboarding faible. *Correctif* : redirection rôle ou dashboard résumé.

29. **Pas de `error.tsx` par segment** (uniquement racine). *Impact* : erreur d’un module remonte globalement. *Correctif* : error boundaries ciblées sur modules sensibles (finance/import).

30. **`not-found.tsx` unique racine**. *Impact* : contexte perdu. *Correctif* : not-found par segment si utile.

31. **Colonnes listes minimales** (ex. paiements sans date/statut source visible ; billets sans statut/scan dans liste). *Impact* : scan visuel insuffisant. *Correctif* : colonnes métier clés.

32. **Accessibilité/labels** non auditée en profondeur (hors périmètre statique rapide) ; formulaires globalement labelisés. *Impact* : à vérifier en RSI UX dédiée.

## 3) Vérifications ciblées demandées

- **(a) CRUD complet exposé en UI ?** Non pour : `dons` (pas edit/delete), `diffusionPlateformes` (aucune UI), `comptesComptables/ecrituresComptables` (aucune UI), `parametresEntite/tauxTva/importsSoldeOuverture` (aucune UI), `webhooksAbonnements` (aucune UI), `abonnements` registre (partiel). Oui pour le noyau CRUD standard (événements→consentements, utilisateurs, questionnaires, documents, WhatsApp, pages publiques, prospection).
- **(b) API sans UI / UI sans droits ?** API sans UI : diffusion-plateformes, comptabilite, configuration-initiale, webhooks abonnements, store commandes admin, abonnements registre (partiel). Droit sans implémentation : `dons` suppression accordée en MATRICE mais pas d’API/ UI. UI « store/moderation » dépend du déploiement (registre vs client) — la nav le traite (`barre-navigation.tsx:93-111`).
- **(c) Champs saisis vs affichés** : mouvements expose des champs FEC (compteNum/Lib/journal/pieceDate) en schéma (`validation.ts:169-178`) — richesse saisie ; à confirmer affichage liste/détail (risque champs capturés peu visibles). Dons n’affiche pas `commentaire` en liste (`dons/page.tsx:40-54`) alors qu’il existe (`schema-metier.ts:379`).
- **(d) Options bien pensées** : filtres/recherche/export quasi absents hors événements (archives/retard). Confirmations : présentes via `BoutonSuppression` (bon point, gère 409 FK) mais non uniformes. Pas d’actions groupées. Formulaires longs non segmentés.
- **(e) États vides/erreur/loading** : vides hétérogènes ; pas de `loading.tsx` ; error boundary racine seulement. `releves-bancaires` et `dons` sans état vide.
- **(f) Incohérences inter-modules** : patterns liste différents (liens/colonnes/vides/gardes) ; confirmation mix `window.confirm` vs composant.
- **(g) API publique vs OpenAPI** : scopes = 6 entrées (lecture/écriture evenements, lecture lieux, lecture/écriture billets, lecture contacts) (`api-publique-scopes.ts:7-14`) — cohérent avec routes v1 CRUD. OpenAPI (`api/public/docs/route.ts`) couvre ces ressources + demandes-amelioration + webhooks. **Écarts mineurs** : endpoints checkout publics (`/api/public/billetterie/[evenementId]/checkout`, `/api/public/dons/checkout`) hors contrat CRUD scopé/non décrits comme opérations OpenAPI ; `lieux` sans POST (cohérent scope). Globalement cohérent sur le périmètre CRUD v1.
- **(h) Modules optionnels absents** : dégradation API prévue (AGENTS). UI non uniformément gardée (pas de « capability banner »). Risque = erreur brute/confusion plutôt que silent fail côté serveur.
- **(i) i18n/encodage** : échantillon contrôlé sur navigation, pages listes/formulaires (`Événements`, `Paramètres`, `Réservé`, `généré`, `Création`, `À rapprocher`). **0 mojibake observé** dans l’échantillon lu (fichiers UTF-8). Seuls artefacts = guillemets typographiques dans une chaîne (`contacts/page.tsx:50`) — choix de style, pas un bug d’encodage.

## 4) Score « couverture large » (par module)

Barème (indicatif, /100 par module) : CRUD API 25 + UI liste/détail/form 30 + options liste (filtre/recherche/export/pagination) 20 + états/confirmations/gardes 15 + cohérence métier (champs/droits) 10.

| Module | Score | Couverture CRUD UI | Qualité options/UX | Note |
|---|---:|---:|---:|---|
| Événements | 78 | 95% | 55% | filtres archives/retard, bon vide ; pas recherche/export/pagination |
| Diffusion plateformes | 20 | 0% UI (API 100%) | 0% | config API-only |
| Lieux | 62 | 90% | 25% | CRUD ok, liste nue |
| Artistes | 62 | 90% | 25% | idem |
| Contacts | 72 | 95% | 45% | import/export API, anonymisation, RLS ; liste sans recherche/filtre |
| Billets | 68 | 90% | 40% | annulation+scan ; pas filtres statut/événement |
| Paiements | 64 | 90% | 25% | CRUD ok ; aucune vue filtrable finance |
| Mouvements | 64 | 90% | 25% | idem + champs FEC peu exploitables en liste |
| Échéances | 62 | 90% | 25% | manque filtres actif/sens/date |
| Financements | 60 | 90% | 20% | nu |
| Adhérents | 60 | 90% | 20% | nu |
| Cotisations | 64 | 90% | 30% | action paiement ; pas filtre année/statut |
| Dons | 28 | 35% | 10% | pas détail/edit/delete, pas vide, commentaire non listé |
| Relevés bancaires | 55 | 70% | 30% | flux import utile ; pas vide/filtres/pagination |
| Budget | 62 | 90% | 25% | vide ok, pas filtre année |
| Matériel | 60 | 90% | 20% | nu |
| Échanges | 60 | 90% | 20% | nu |
| Consentements | 60 | 90% | 20% | nu, RGPD sans filtre |
| Documents GED | 70 | 90% | 40% | retrait logique+confirm ; pas filtres |
| Questionnaires | 72 | 95% | 40% | builder/stats ; pas filtre/export réponses |
| Utilisateurs | 72 | 90% | 45% | admin-only, volume faible |
| WhatsApp groupes | 60 | 90% | 20% | optionnel sans garde config uniforme |
| Pages publiques | 68 | 90% | 35% | upload/renouveler ; peu d’options liste |
| Vitrine informations | 75 | 100% (singleton) | 50% | simple |
| Prospection campagnes/messages | 66 | 90% | 35% | flow utile ; pas filtres |
| Connecteurs prospection | 58 | 80% | 30% | sensible secrets, UX état config à renforcer |
| Demandes amélioration (retours) | 65 | 80% | 35% | éditeur |
| Erreurs application | 65 | 80% | 35% | éditeur |
| Copilote IA / paramètres IA | 25 | 20% | 15% | API question seulement, pas de réglage UI |
| Comptabilité grand livre | 20 | 0% UI (API 80%) | 0% | API-only |
| Setup wizard (entité/TVA/import soldes) | 15 | 0% UI (API 90%) | 0% | onboarding bloqué UI |
| Webhooks abonnements | 20 | 0% UI (API 100%) | 0% | API-only |
| Notifications/push | 55 | 70% | 35% | optionnel (VAPID) |
| SAV/Support tickets | 62 | 85% | 30% | basique |
| Store/modération/actifs | 66 | 80% | 40% | fragmenté multi-surfaces |
| Commandes/revenus modules (admin) | 15 | 0% UI (API 80%) | 0% | back-office absent |
| Abonnements registre | 25 | 20% | 10% | très partiel |
| Communauté | 68 | 85% | 45% | parcours complet |
| API publique (contrat) | 70 | 75% (périmètre volontairement restreint) | 60% | OpenAPI cohérente v1 CRUD ; checkout hors doc |

### Score global couverture large : **58 / 100**

**Calcul (transparent)** : moyenne pondérée des familles — noyau CRUD métier (18 modules) ≈ 62/100 × 60% = 37,2 ; modules API-only / sans UI (diffusion-plateformes, compta, setup wizard, webhooks, commandes/revenus, abonnements registre, dons partiel, copilote param) ≈ 22/100 × 25% = 5,5 ; surfaces transverses (store/communaute/support/public API/notifications/home) ≈ 61/100 × 15% = 9,15 ; **total ≈ 51,9 arrondi 52**, bonus +6 pour présence réelle d’un large noyau CRUD + `BoutonSuppression` confirmé (409) + gardes rôle/RLS sur modules sensibles + OpenAPI v1 cohérente = **58/100**. (Le bonus reflète la base existante ; le plafond est tiré vers le bas par les modules API-only et l’absence quasi totale d’options liste.)

**Top modules troués (priorité couverture)** : 1) Setup wizard/config initiale (15), 2) Commandes/revenus store admin (15), 3) Comptabilité grand livre (20), 4) Webhooks abonnements (20), 5) Diffusion plateformes (20), 6) Copilote IA paramétrage (25), 7) Dons (28), 8) Abonnements registre (25).

## 5) Top 5 P0 (actionnable)

| # | P0 | Preuve (fichier:ligne) | Impact | Correctif 1 ligne (direction) |
|---|---|---|---|---|
| P0-1 | Onboarding/setup wizard sans UI | `src/db/schema-metier.ts:965` + `src/lib/autorisation.ts:321` + `src/app/api/configuration-initiale/entite/route.ts:1` (pas de `src/app/configuration-initiale/page.tsx`) | Entité/TVA/import soldes impossibles via UI | Créer `src/app/configuration-initiale/page.tsx` (Server Component) appelant les 3 endpoints existants. |
| P0-2 | Diffusion plateformes sans UI | `src/db/schema-metier.ts:180` + `src/lib/autorisation.ts:31` + `src/app/api/diffusion-plateformes/route.ts:1` | Impossible d’administrer les plateformes de diffusion | Créer `src/app/diffusion-plateformes/page.tsx` + lien nav admin. |
| P0-3 | Comptabilité grand livre sans UI | `src/db/schema-metier.ts:1096` + `src/lib/autorisation.ts:249` + `src/app/api/comptabilite/ecritures/route.ts:1` | Fonction comptable inutilisable métier | Créer `src/app/comptabilite/page.tsx` (liste lectures GET). |
| P0-4 | Dons CRUD incomplet (pas `[id]`) | `src/app/api/dons/route.ts:1` (seul fichier) ; `src/app/dons/page.tsx:48` (pas lien détail) ; MATRICE `dons` inclut suppression `src/lib/autorisation.ts:309` | Don erroné non corrigeable/supprimable | Ajouter `src/app/api/dons/[id]/route.ts` avec `supprimerParId` + `PATCH`. |
| P0-5 | Paramètre IA sans route/UI | `src/db/schema-metier.ts:878` + `src/lib/autorisation.ts:296` ; aucune route `/api/parametres-ia` | Commutateur copilote non pilotable (droit écriture mort) | Ajouter `src/app/api/parametres-ia/route.ts` (GET/PATCH `parametresIa`). |

## 6) Backlog correctifs (1 fichier / 1 agent, atomique)

| ID | Priorité | Fichier cible (1) | Action atomique |
|---|---|---|---|
| B-01 | P0 | `src/app/configuration-initiale/page.tsx` (nouveau) | Page setup wizard (entité + TVA + import) branchée sur APIs existantes. |
| B-02 | P0 | `src/app/diffusion-plateformes/page.tsx` (nouveau) | CRUD UI plateformes diffusion. |
| B-03 | P0 | `src/app/comptabilite/page.tsx` (nouveau) | Liste/consultation écritures comptables. |
| B-04 | P0 | `src/app/api/dons/[id]/route.ts` (nouveau) | GET/PATCH/DELETE don (`verifierDroit`, `supprimerParId`). |
| B-05 | P0 | `src/app/dons/[id]/page.tsx` (nouveau) | Page détail/édition/suppression don. |
| B-06 | P0 | `src/app/api/parametres-ia/route.ts` (nouveau) | GET/PATCH paramètre copilote IA. |
| B-07 | P1 | `src/app/api/webhooks/abonnements/page.tsx` (nouveau, sous `src/app/parametres-webhooks/page.tsx`) | UI gestion webhooks sortants. |
| B-08 | P1 | `src/app/dons/page.tsx` | Ajouter état vide + lien détail. |
| B-09 | P1 | `src/app/releves-bancaires/page.tsx` | Ajouter état vide. |
| B-10 | P1 | `src/app/paiements/page.tsx` | Ajouter filtres période/événement (URL searchParams). |
| B-11 | P1 | `src/app/mouvements/page.tsx` | Ajouter filtres période/sens/rapproché. |
| B-12 | P1 | `src/app/cotisations/page.tsx` | Ajouter filtre année/payée. |
| B-13 | P1 | `src/app/modules/commandes/page.tsx` (nouveau) | Back-office commandes modules. |
| B-14 | P1 | `src/components/etat-vide.tsx` (nouveau) | Composant état vide réutilisable (message+CTA). |
| B-15 | P2 | `src/app/loading.tsx` (nouveau) | Squelette chargement global (P3 connu). |
| B-16 | P2 | `src/app/page.tsx` | Remplacer placeholder par redirection/dashboard rôle. |
| B-17 | P2 | `src/app/api/public/docs/route.ts` | Documenter endpoints checkout publics / note périmètre. |
| B-18 | P2 | `src/components/banniere-integration.tsx` (nouveau) | Bannière « intégration non configurée » (capability). |

*(Chaque item = 1 PR/agent, validation QA après.)*

## 7) Proposition de découpage en vagues (vague correctifs suivante)

- **Vague V1 (P0 débloquants, 1 jour)** : B-01, B-02, B-04, B-05, B-06 (setup + diffusion plateformes + dons CRUD + param IA). Critère sortie : 4 modules API-only deviennent pilotables ; dons éditable/supprimable.
- **Vague V2 (P0/P1 visibilité)** : B-03, B-07, B-13 (compta lecture, webhooks UI, commandes store admin). Critère : aucune fonction “API-only stratégique” sans écran.
- **Vague V3 (P1 qualité listes finance)** : B-08, B-09, B-10, B-11, B-12, B-14 (états vides + filtres listes à volume). Critère : listes finance utilisables à 100+ lignes.
- **Vague V4 (P2/P3 polish & cohérence)** : B-15, B-16, B-17, B-18 + harmonisation confirmations/empty states. Critère : R22/Hick + loading + home utile.

Ordre imposé : V1 → V2 → V3 → V4 (dépendance : B-14 avant généralisation vide ; B-04 avant B-05/B-08).

## 8) Limites de l’audit

- Audit statique (lecture code) : pas d’exécution navigateur, pas de capture écran, pas de test manuel des modules optionnels sans clés. Les constats « l’UI ne signale pas l’absence de config » sont déduits de l’absence de garde/capability visible dans le code parcouru, à confirmer par test manuel.
- Les formulaires non ouverts un par un (volume) : la confirmation de suppression est attestée par `BoutonSuppression` partagé + occurrences grep ; certains écrans peuvent avoir des variantes locales.
- `schema-audit.ts` / `schema-webhooks.ts` non analysés en détail (périmètre fonctionnel utilisateur priorisé).

## 9) Conclusion

MidasERP dispose d’un **noyau CRUD métier large et réel** (≈18 modules avec liste+form+détail+API+MATRICE+suppression confirmée), ce qui valide la base « ERP ». Le déficit de « couverture large, bien conçue » vient surtout de : **modules API-only sans UI** (setup wizard, compta, webhooks, diffusion plateformes, commandes/revenus, param IA), **listes nues** (quasi pas de recherche/filtre/export/pagination), **incohérences de finitions** (états vides/loading/confirmations) et **quelques trous CRUD** (dons). La correction est incrémentale et bien parallélisable (1 fichier/agent) selon les vagues V1→V4.
