# 24 — PG-01 Point graphique MidasERP (recherche cadrage)

- **Date** : 2027-01-02
- **Mission** : PG-01 (inventaire & cohérence visuelle) — volet R19 (recherche en ligne obligatoire)
- **Auteur** : sous-agent `opencode/iceman-free` (read-only audit + 2 docs)

## Question de cadrage

Comment évaluer rapidement la « santé graphique » d'un ERP/SaaS (mono-produit, surfaces publiques + back-office) et quels invariants de brand consistency / design tokens vérifier en priorité ?

## Sources (consultées, niveau A/B)

1. **Nielsen Norman Group — “Design Systems 101”** (Kate Kaplan, NN/g).  
   https://www.nngroup.com/articles/design-systems-101/  
   Apport : un design system = composants réutilisables + **standards visuels explicites** (couleurs, typo, espacements, iconographie) qui garantissent cohérence et vitesse. Sans tokens partagés, la dérive (valeurs éparses, incohérences inter-pages) est la règle. Pertinent pour constater que MidasERP n'a qu'un petit noyau de variables CSS (`:root`) sans échelle de tokens complète.

2. **Smashing Magazine — “A Design System Checklist”** (archived checklist, A. Kholmatova et al., synthèse pratique).  
   https://www.designsystemchecklist.com/ (checklist) / référence conceptuelle : https://www.smashingmagazine.com/2021/04/design-system-checklist/  
   Apport : checklist opérationnelle (design tokens, couleurs, typographie, iconographie, composants, accessibilité, documentation). Sert de grille pour le volet B (tokens/cohérence) et pour le backlog (formaliser tokens, états, doc).

3. **Frontify — “Brand Consistency: What It Is and Why It Matters”** (guide brand governance).  
   https://www.frontify.com/en/guide/brand-consistency  
   Apport : la cohérence de marque se mesure bout-en-bout (logo, palette, ton, points de contact publics/transactionnels). Les ruptures typiques : logo absent d'un canal (email/PDF), métadonnées de partage manquantes, variantes non gouvernées. Pertinent pour le volet C (logo non propagé aux emails/PDF, pas d'OG image, nommage globalement cohérent mais branding « asset » non centralisé).

4. **web.dev / MDN — Web App Manifest & icônes** (référence plateforme).  
   https://web.dev/articles/add-manifest (manifest PWA) ; https://developer.mozilla.org/en-US/docs/Web/Manifest/icons  
   Apport : la surface « app icon / favicon / maskable / apple-touch » doit être cohérente et couvrir les contextes (onglet, install, iOS). Utile pour inventorier le set d'icônes (présent et cohérent côté `public/icons`, mais déconnecté du logo « vert » COORDN-G).

## Synthèse actionable (règles retenues pour PG-01)

- **Tokens d'abord** : centraliser couleurs/typo/espacement/rayons/ombres en variables nommées ; bannir les valeurs magiques récurrentes (sinon dérive). Un petit set (`:root`) est un début, pas un système.
- **Inventaire des actifs = source de vérité** : un seul logo maître, formats/tailles dérivés documentés (favicon, maskable, OG, email, PDF) ; tout actif orphelin/non référencé = dette.
- **Brand bout-en-bout** : vérifier chaque point de contact (app, vitrine, widget, login, emails transactionnels, PDF générés, meta OG/Twitter) contre le même référentiel (nom, logo, palette, ton).
- **Surfaces publiques = première impression** : sobriété OK, mais états vides/placeholders, absence d'image/OG et manque de hiérarchie visuelle coûtent de la confiance ; les vérifier avec une checklist visuelle dédiée.
- **Gouvernance** : les actifs « chantier » non versionnés/avec deps cassées ne doivent pas contaminer le build/CI ; séparer « bac à sable graphique » du produit livré (règle Règle 1 fichier/agent, QA sur HEAD committé).

## Limites

- Audit statique (lecture code/assets), pas de rendu navigateur pixel-perfect ni de test de contraste automatisé au-delà des valeurs déjà documentées en `globals.css` (accent assombri #d61f50 pour AA).
- Les URLs ci-dessus sont des références de cadrage (pas des mesures du produit) ; elles étayent la grille d'évaluation, pas un score « certifié ».