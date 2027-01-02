# 29 — RSI 14-F2 : audit UI page-par-page vs maquette (recherche R19)

- Date : 2027-01-02
- Mission : RSI 14-F2 (passe 2/3 « RSI TRIPLE granularité fine », directive opérateur 2027-01-02)
- Agent : `opencode/iceman-free` (audit lecture seule, aucune modification de code)
- Base auditée : `origin/main` @ `5aa0193e0eac72f974629088ed23e96bb401548a` (lecture via `git show origin/main:<fichier>`)
- Périmètre : conformité UI de **chaque** `src/app/**/page.tsx` (117 pages sur `origin/main`) vs maquette `docs/maquettes/vitrine-creative/index.html` et fiche design system `docs/rsi-findings/ma1-audit-maquette-2027-01-02.md`.

## Question de recherche

Comment auditer de façon reproductible la conformité visuelle page-par-page d'une application web multi-pages face à une maquette / un design system (tokens, typographie, composants, accessibilité, motion), et comment prioriser les écarts ?

## Synthèse (points actionnables pour MidasERP)

1. **Audit par inventaire + comparaison côte-à-côte.** Une revue de consistance visuelle fiable part d'un inventaire explicite des pages/écrans (un exemplaire par type) puis compare, catégorie par catégorie, les éléments récurrents (typo, couleurs, boutons, formulaires, espacements, navigation, états). Les écarts sont notés page par page et priorisés par fréquence + impact utilisateur. (Bushe 2025 ; Venkatesan / Design Systems).
2. **Catégories minimales à vérifier.** Les checklists convergent : typographie (famille/taille/poids/hiérarchie), couleur/contraste (tokens, pas de hardcode, AA), composants/états (bouton/input/panel/statut/focus/disabled/loading/error), spacing/layout (échelle cohérente), navigation cohérente entre pages, motion (réduite sous `prefers-reduced-motion`). (Desisle checklist ; DesignQA ; web.dev/A11yPath/WCAG).
3. **Détection de dérive tokens = signal clé.** Le drift (couleurs/valeurs codées en dur hors tokens, composants « presque pareils ») est le défaut le plus courant en audit multi-pages ; la règle de décision est « si le design system change, cette page casse-t-elle en silence ? » (Unicorn Club 2025). Pour MidasERP, le grep de couleurs hardcodées par page est un proxy mécanique direct.
4. **Motion : préférer réduction, pas suppression du sens.** `prefers-reduced-motion: reduce` doit retirer les grands mouvements (parallax/slide/scale) mais conserver le feedback essentiel (opacité/couleur). Un garde-fou global CSS + absence de motion page-level est une posture conforme. (WCAG 2.3.3 / technique C39, MDN, Simon Vilain checklist).
5. **Accessibilité et AA non régressables.** Contraste texte AA (4.5:1 corps), focus visible, ordre logique, cibles tactiles, pas de couleur seule comme signal ; la conformité AA prime sur la fidélité esthétique maquette (point déjà acté V-MAQ-1 pour l'accent). (A11yPath pre-dev ; Desisle ; WCAG 2.2 QuickRef).
6. **Priorisation.** Corriger d'abord les surfaces les plus visibles/utilisées (pages publiques, dashboard, parcours cœur) puis les listes internes, puis les formulaires/détails ; grouper par cause racine (token/composant) plutôt que par micro-occurrence. (Unicorn Club ; Venkatesan).

## Implications pour le rapport RSI 14-F2

- Dimensions retenues (imposées par la mission, alignées recherche) : (a) tokens/couleurs hardcodées, (b) primitives V-MAQ-6 (Panel/KpiCard/StatusPill/Button), (c) display Bebas/`--disp`/`.aff` sur titres/KPI, (d) coins coupés/`cut`, (e) AA tokens (`--ink`/`--ink-soft`/`--accent-lien`, ratios V-MAQ-1), (f) motion sobre / `prefers-reduced-motion`.
- Verdict par page : CONFORME / PARTIEL / ÉCART / NON MIGRÉE.
- Priorité : surfaces publiques (vitrine/widget/repondre/confidentialite/mentions-legales/login) traitées en premier (P0-public), dashboard ensuite (P1), reste interne (P2).
- Limite assumée : audit statique du markup TSX (git show) + signaux CSS globaux ; pas de rendu navigateur/Playwright dans cette passe (constat documenté). La couche CSS globale (`globals.css` : tokens, focus-visible, prefers-reduced-motion, .cut/.kpi-display/.btn-primary) fournit une conformité de base même aux pages « NON MIGRÉE ».

## Sources (R19)

1. Patrick Bushe — *How to Analyze Visual Consistency Across a Multi-Page Website* (2025-04-11). Méthode d'audit multi-pages : sélection de pages représentatives, vérif typo/couleurs/composants/spacing, comparaison côte-à-côte, scoring/priorisation. https://bushe.co/blog/how-to-analyze-visual-consistency-across-a-multi-page-website/
2. R. Venkatesan — *Performing a Visual Audit: Finding Where Your Interface Repeats and Differs* (Design Systems). Inventaire d'interface (Brad Frost), catégorisation, comptage des variantes, rapport priorisé (critique/majeur/mineur). https://designervenkat.online/learn/design-systems/performing-a-visual-audit
3. Unicorn Club Editorial — *How to Run a Design Audit That Actually Changes Something* (2025-02-17). Cadrage par surface, drift tokens/hardcode, états manquants, priorisation par conséquence + propriétaire + action. https://unicornclub.dev/articles/2025-02-17-how-to-conduct-a-design-audit-that-actually-improves-your-product/
4. Desisle — *The UI Design Checklist* (mis à jour 2026). Checklist cohérence composants/boutons/inputs/états, contraste WCAG AA, focus clavier, motion `prefers-reduced-motion`. https://www.desisle.com/resources/ui-design-checklist
5. A11yPath — *Design Review Accessibility Checklist (Pre-Dev)*. Contraste AA, non-couleur seule, focus visible, cibles, ordre logique, reflow 320px/400% zoom, motion réduite. https://a11ypath.com/checklists/design-review/
6. W3C / WCAG 2.2 Quick Reference + MDN — `prefers-reduced-motion` / C39. Critères 2.3.3 (Animation from Interactions), 1.4.3 contraste, 2.4.7 focus visible ; réduction de mouvement en remplaçant grands déplacements par fondu/alternatives douces. https://www.w3.org/WAI/WCAG22/quickref/ · https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
7. Simon Vilain — *Motion accessibility checklist* (2026-10-01). État reduced-motion par composant, pas de mouvement essentiel-only supprimé, pause/contrôle, tests OS+clavier+SR. https://simonvilstech.com/resources/motion-accessibility-checklist/
