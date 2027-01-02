# Backlog UI Phase 2

## Loading & Error par module
- Indicate loading spinner/skeleton pendant le fetch par module
- Afficher message d'erreur utilisateur friendly en cas d'échec
- Bouton de réessai ou retry automatique après timeout
- Persister l'état erreur across re-navigation si pertinent

## États vides
- Montrer illustration + CTA quand pas de données
- Texte explique pourquoi (première utilisation, filtre appliqué, pas d'accès)
- Bouton d'action principal dans l'état vide pour créer le premier élément
- Style d'état vide cohérent à travers tous les modules

## Accessibilité formulaires
- Labels associés à chaque input (for/id mapping)
- Messages d'erreur lisibles par lecteur d'écran (role="alert")
- Focus order logique sur les champs requis
- Contrast ≥ 4.5:1 sur les états actif/error
- Taille touche tactile ≥ 44px pour les inputs
- Validation ARIA en temps réel (polite/assertive)

## Pas de feature spéculative
- Uniquement corrections/améliorations identifiées ci-dessus
- Aucune nouvelle capacité métier hors scope phase 2

*Document court, à jour avant sprint planification.*