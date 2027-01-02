# RSI12b — Recherche navigation / menus / architecture de l'information (MidasERP)

**Date** : 2027-01-02  
**Auteur** : sous-agent `RSI12-NAV` (session dédiée, audit read-only)  
**Périmètre** : navigation ERP/SaaS, menus role-based, information architecture, empty states, patterns UI enterprise.  
**But** : étayer l'audit `docs/rsi-findings/rsi12b-navigation-menus-2027-01-02.md` (R19 — recherche en ligne obligatoire).

## Sources consultées (URLs)

1. **NN/g — Menu-Design Checklist: 17 UX Guidelines** (Page Laubheimer, 2024-06-07)  
   https://www.nngroup.com/articles/menu-design  
   Points clés : navigation visible sur grand écran (pas de hamburger desktop), menus aux emplacements attendus, couleur de lien contrastée, indicateur de localisation courante (« Where am I? »), libellés clairs/cohérents, regroupement logique, éviter la surcharge.

2. **NN/g — Designing Empty States in Complex Applications: 3 Guidelines** (Kim Flaherty, 2021-09-19)  
   https://www.nngroup.com/articles/empty-state-interface-design  
   Points clés : ne pas laisser un état vide totalement vide (confusion chargement/erreur) ; expliquer ce qui sera affiché et comment peupler la zone ; guider l'action suivante (CTA).

3. **NN/g — Empty States in Application Design: 3 Guidelines (vidéo)** (Kate Kaplan, 2022-10-14)  
   https://www.nngroup.com/videos/empty-states-in-application-design-guidelines  
   Points clés : états vides = opportunité d'apprentissage, de confiance et de démarrage de tâche.

4. **Oracle Fusion Applications — Navigation Guidelines (FusionGPS)**  
   https://www.oracle.com/ocom/groups/public/@otn/documents/webcontent/510492.htm  
   Points clés : modèle de navigation cohérent cross-système ; navigation basée sur tâches/objets métier (modèle mental utilisateur) ; minimiser items/niveaux ; supporter plusieurs chemins de navigation sans redondance confuse ; schéma de navigation par rôle (work areas, tâches, tableaux de bord transactionnels).

5. **Microsoft Learn — UI/UX design components for Power Apps model-driven apps** (2026-10-15)  
   https://learn.microsoft.com/en-us/dynamics365/guidance/develop/ui-ux-component-details-model-driven-apps  
   Points clés : prioriser les modules essentiels ; garder la barre simple (éviter surcharge) ; navigation role-based (ne montrer que ce qui est pertinent) ; groupement logique ; libellés clairs sans jargon/abréviations ; icônes + labels ; design adaptatif (mobile) ; cohérence entre zones.

6. **Microsoft Learn — Optimize the experience in Dynamics 365 (role-based workspaces)**  
   https://learn.microsoft.com/en-us/dynamics365/guidance/techtalks/implement-optimize-experience  
   Points clés : workspaces par rôle avec vues filtrées ; réduire le bruit (clutter) ; tâches clés regroupées pour éviter la chasse aux menus/écrans.

7. **Microsoft Learn — Navigation basics for Windows apps / Power Platform information architecture**  
   https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics  
   https://learn.microsoft.com/en-us/power-platform/well-architected/experience-optimization/information-architecture  
   Points clés : principes cohérence/simplicité/clarté ; labels cohérents et orientés utilisateur ; structure reflétant hiérarchie/relations ; emplacement courant perceptible.

8. **NG One — ERP navigation with 60 modules and two levels** (2026-06-18)  
   https://ngone.app/en/blog/navigacija-erp-a-sa-60-modula  
   Points clés : limiter à 2 niveaux (espace + 5–7 raccourcis par rôle) ; un 3e niveau est un symptôme (mauvais découpage) ; menu = « où je travaille », workspace = « quoi faire maintenant » ; rôle détermine visibilité ET contenu.

9. **ORKA — Roles, Forms and Navigation: UX Decisions That… ERP** (2026-08-30)  
   https://orka.hr/en/insights/uloge-obrasci-navigacija-ux-usvajanje-erp  
   Points clés : navigation alignée sur le processus métier (pas sur la structure orga du menu) ; catégories stables ; route visible vers actions fréquentes ; liens préservant le contexte (filtres/période) ; nom d'action décrivant la conséquence.

10. **Humbleteam — Restructure B2B SaaS navigation: audit, test, roll out** (2026-10-23)  
    https://humbleteam.com/blog/b2b-saas-navigation-information-architecture  
    Points clés : un seul arbre de navigation filtré par permission (pas des menus divergents) ; noms/positions top-level stables entre contextes ; personnalisation par rôle préférable à la personnalisation individuelle.

11. **ERP-W — Enterprise Web UI Patterns: Menus, Permissions, Heavy-Duty Tables** (2026-10-04)  
    https://erp-w.com/articles/enterprise-ui-patterns.html  
    Points clés : menu généré depuis les permissions (source backend), pas hard-codé ; cacher ce qui est interdit (mais le garde-fou reste la route/guard) ; favoris/récents côté client pour power users.

12. **ERP for Developers — Search and ERP UX Patterns**  
    https://arafatomer66.github.io/erp-for-developers/docs/08-architecture/09-search-and-ux-patterns.html  
    Points clés : home role-based (les 6 choses que ce rôle fait, pas 400 items) ; command palette / recherche globale ; worklists/inbox ; recently used ; deep links stables.

13. **Integritas — How to Simplify ERP Complexity with Smart UI/UX Design** (2025-03-28)  
    https://integritas.agency/blog/how-to-communicate-erp-complexity-through-simple-web-design  
    Points clés : architecture d'information d'abord ; progressive disclosure (ne pas tout montrer d'un coup) ; interfaces par rôle ; formulaires humains.

14. **Intuit Content Design System — Empty states**  
    http://contentdesign.intuit.com/product-and-ui/empty-states  
    Points clés : clarté, langage simple, expliquer quoi faire ensuite ; cas premier usage = expliquer quel contenu apparaîtra.

## Synthèse (implications pour MidasERP)

- **Surcharge menu** : la barre affiche ~30 entrées à plat pour l'admin (toutes les sections + scan + notifications). Contredit NN/g (regroupement, surcharge), Oracle (minimiser items/niveaux), Microsoft (prioriser, garder simple, 5-7 shortcuts), NG One (5-7 par rôle). Action : grouper par domaines métier (Programmation, Finance, Relations, Contenu, Admin, Support) + progressive disclosure.
- **Role-based mais non groupé** : le filtrage par `estAutorise` est correct (bon point, aligné Humbleteam/ERP-W « un arbre filtré par permission ») ; mais l'arbre reste un ruban plat sans hiérarchie ni repère de localisation courante.
- **Localisation courante absente** : aucun indicateur « où je suis » dans la nav (NN/g #5, Microsoft clarté/cohérence). Action : état actif sur le lien courant (`aria-current="page"` + style).
- **Empty states incohérents** : beaucoup de listes sans état vide explicite ; 0 `loading.tsx` ; erreur/not-found globales uniquement. Contredit NN/g/Intuit empty states.
- **Mobile** : pas de menu hamburger/drawer, juste `flex-wrap` ; inutilisable avec 30+ items. Contredit NN/g (hamburger approprié sur petit écran) et Microsoft (adaptatif).
- **Pages orphelines** : `/communaute` et `/store` riches en sous-pages mais sans entrée depuis la nav principale — découvrabilité nulle.
- **Profondeur globalement OK** (≤3 clics pour les parcours listés) mais certains parcours critiques manquent d'action directe (pas de raccourcis G+Touche, pas d'actions groupées observées dans les listes échantillonnées).
