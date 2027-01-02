# RSI12-C — Couverture fonctionnelle & qualité par module (recherche R19)

**Date** : 2027-01-02  
**Périmètre** : audit couverture (CRUD/UI/API/MATRICE), options/listes, états UX, modules optionnels, cohérence OpenAPI.  
**Sources consultées (web, 2026-2027)** :

1. **Wyatt Fleming — “Database-to-UI Completeness Audit”** (prompt/audit pattern).  
   https://wyatt-fleming.com/prompts/139-db-ui-completeness-audit  
   Idée clé : croiser le schéma DB et les écrans pour détecter les tables/champs sans UI, les relations N-N sans écran de gestion, les écrans générés incomplets. Pertinent pour la matrice “table métier ↔ CRUD UI”.

2. **Seattle.dev — “Admin Panel Checklist / Feature Checklist”** (CRUD, bulk, audit trail, RBAC, inline edit, export).  
   https://seattle.dev/tools/admin-panel-checklist  
   https://seattle.dev/downloads/admin-panel-feature-checklist.pdf  
   Idée clé : un panneau admin mature couvre CRUD complet, actions de masse, export, piste d’audit, RBAC granulaire, états/erreurs explicites. Sert de grille “options bien pensées”.

3. **Nielsen Norman Group — Progressive Disclosure / réduire la charge cognitive des formulaires**.  
   https://www.nngroup.com/articles/progressive-disclosure/  
   https://www.nngroup.com/articles/4-principles-reduce-cognitive-load  
   Idée clé (Loi de Hick / progressive disclosure) : n’exposer d’abord que les champs/options nécessaires ; avancer les options rares derrière un second niveau ; validation inline claire sans perte de saisie. Base de la règle R22 “bien conçu”.

4. **Pencil & Paper — “Empty State UX Examples & Best Practices”** (2024) + patterns SaaS listes/filtres/bulk.  
   https://www.pencilandpaper.io/articles/empty-states  
   https://geex-arts.com/blog/filter-ui-design-saas/  
   https://www.saasui.design/blog/saas-bulk-actions-ux-patterns  
   Idée clé : chaque liste doit traiter l’état vide (explication + action suivante), le chargement, l’erreur, et proposer recherche/filtre/tri/actions de masse quand le volume le justifie ; la suppression destructive demande confirmation explicite.

5. **ERP audit / feature completeness (complément)**.  
   https://erp.io/blog/must-have-features-custom-erp-development  
   https://github.com/srstomp/pokayokay/blob/master/plugins/pokayokay/skills/feature-audit/references/completeness-criteria.md  
   Idée clé : une fonctionnalité n’est “complète” que si schéma + API + UI + validation + contrôle d’accès + états d’erreur sont présents ; une API sans UI ou une UI sans droit est une dette de couverture.

## Implications pour MidasERP (règles d’évaluation)

- **Couverture** = table schéma → API (lecture/écriture/suppression) → MATRICE → page liste → page détail/édition → création → suppression avec confirmation → garde de rôle → état vide.
- **Options bien pensées** (listes > ~20 lignes potentielles) : recherche, filtre, tri, pagination/export ; actions groupées quand pertinent ; pas de table nue sans contexte.
- **Bien conçu (R22/Hick)** : formulaire segmenté/progressif si long, champs strictement nécessaires, validation inline, pas d’impasse (409 FK expliqué — `BoutonSuppression` le fait), cohérence inter-modules.
- **Module optionnel absent** : l’UI doit signaler l’absence de configuration (clé manquante) plutôt qu’échouer silencieusement/brutalement (dégradation propre déjà côté API selon RSI10, à vérifier côté UI).
- **API publique / OpenAPI** : scopes, routes réelles et doc OpenAPI doivent décrire le même périmètre (sinon dette contrat).
