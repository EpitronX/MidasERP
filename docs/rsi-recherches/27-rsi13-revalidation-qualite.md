# 27 — RSI13 : Re-validation qualité & accessibilité (sources R19)

- **Date** : 2027-01-02
- **Mission** : RSI 13 — re-validation « Qualité & Accessibilité » avant tag v1.0.3
- **Base validée** : `origin/main@a079b41c2a1ebf810cc9b15a0c14ae5f8459d735`
- **Règle** : R19 (recherche en ligne obligatoire) — 3 sources citées, axes demandés couverts.

## Sources (2-3) et apport à la re-validation

### S1 — Re-validation qualité logicielle / accessibilité (W3C WAI)
- **URL** : https://www.w3.org/WAI/test-evaluate/
- **Titre** : W3C WAI — *Evaluating Web Accessibility Overview*
- **Apport à RSI13** :
  - Cadre la **re-vérification** (pas seulement un audit initial) : vérifier les correctifs sur la base livrée, combiner contrôles automatisés (scan de motifs/présence) et revue manuelle ciblée.
  - Justifie les contrôles effectués : skip-link/focus visible (`:focus-visible`), messages d'erreur associés aux champs (`role="alert"`, `aria-describedby`/`aria-invalid`), labels/fieldset/legend sur formulaires, navigation clavier/mobile, états vides explicites.
  - Soutient le format « constat probant par P0 + résidu priorisé » plutôt qu'une déclaration globale.

### S2 — Audit design tokens / système (Design Tokens Community Group)
- **URL** : https://www.designtokens.org/TR/2025.10/format/
- **Titre** : Design Tokens Community Group — *Design Tokens Format Module 2025.10*
- **Apport à RSI13** :
  - Référence pour l'audit de la fondation V-MAQ-1/2 : tokens nommés et définis centralement, thèmes (dark/light) comme jeux de valeurs cohérents, absence de références cassées.
  - Justifie le contrôle « variables CSS référencées définies » (`var(--*)` utilisées ⊆ variables déclarées) et la vérification des deux surfaces de thème (`:root` dark + `[data-theme="light"]`).
  - Confirme l'intérêt d'utilitaires réutilisables (`.btn-primary`, `.status-pill`, `.kpi-display`, etc.) adossés aux tokens plutôt qu'à des valeurs inline dispersées (résidu PWA inline styles noté).

### S3 — Release gates / go-no-go (Google SRE)
- **URL** : https://sre.google/sre-book/release-engineering/
- **Titre** : Google SRE Book — *Chapter 8: Release Engineering*
- **Apport à RSI13** :
  - Étaye le **verdict binaire GO/NO-GO conditionnel** adossé à des preuves : build/CI verte sur la base candidate, artefact identifié (SHA/tag/release), critères explicites et traçables.
  - Justifie la règle « 0 P0 non résolu sur base + CI verte citée » comme porte de release minimale, et la distinction entre bloquant prouvé vs. inconnu/non constatable (HOSTNAME/k6/RSI-TO absent sur base) traité en conditions explicites.
  - Soutient la traçabilité (run CI 53246899189, tag/release v1.0.2, SHA de base) plutôt qu'un GO déclaratif.

## Synthèse
- Les 3 sources couvrent les axes demandés : **re-validation qualité logicielle/accessibilité** (S1), **design tokens/system audit** (S2), **release gates** (S3).
- Application concrète dans `docs/rsi-findings/rsi13-revalidation-qualite-2027-01-02.md` : tableau de preuves par P0/UX/fondation/gouvernance, score /100, backlog priorisé, verdict GO v1.0.3 conditionnel avec conditions C1/C2.