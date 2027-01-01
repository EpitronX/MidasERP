# Charte UX — Optimisation du User Flow (MidasERP)

**Date d'entrée en vigueur** : 2027-01-01  
**Directive opérateur (verbatim)** :  
> « Lorsque tu conçois ou modifies une interface, un composant ou une fonctionnalité de cet ERP, intègre systématiquement l'optimisation du chemin utilisateur (User Flow) selon les règles suivantes :
> 1. **Réduction des clics et des écrans** : Privilégie toujours le chemin le plus court (Happy Path) pour accomplir une tâche métier (ex. : modales d'édition rapide, actions groupées, raccourcis clavier, auto-complétion) afin d'éviter les changements de page inutiles.
> 2. **Évaluation de la complexité** : Avant de proposer le code d'un parcours, précise brièvement le nombre de clics et d'écrans requis pour finaliser l'action, et signale si une étape peut être fusionnée ou automatisée.
> 3. **Limitation de la charge cognitive (Loi de Hick)** : N'affiche à l'écran que les champs et boutons strictement nécessaires à l'étape en cours ; masque les options avancées ou secondaires dans des menus repliables.
> 4. **Prévention des impasses** : Gère les cas d'erreur en ligne (validation en temps réel des formulaires) sans réinitialiser la saisie ni forcer un retour en arrière. »

---

## 1. Guide d'application concret pour MidasERP

### 1.1 Formulaires ERP → Validation inline
- **Pattern** : Zod schema côté client (`src/lib/validation.ts`) + `onBlur`/`onChange` temps réel
- **Exemple** : Création événement (`src/app/evenements/nouveau/page.tsx`) — validation date, capacité, tarif avant soumission
- **Règle** : Aucun `submit` sans pré-validation ; message d'erreur sous le champ concerné, saisie conservée

### 1.2 Listes → Actions groupées + raccourcis (cf. `a-faire.txt` §42)
- **Raccourcis clavier** : `G` + touche (ex. `G+E` événements, `G+B` billets, `G+A` artistes) — implémentés via `useHotkeys` dans `src/components/barre-navigation.tsx`
- **Actions groupées** : Cases à cocher + barre d'actions flottante (supprimer, exporter, changer statut) — voir `src/components/table-actions.tsx`
- **Seuil** : ≤ 2 clics pour action groupée (sélection + confirmation)

### 1.3 Édition → Modales rapides
- **Pattern** : `<Dialog>` (Radix/Shadcn) déclenchée par icône crayon sur chaque ligne
- **Exemples** :
  - `src/app/billets/[id]/page.tsx` → modale « Modifier billet » (statut, place, note)
  - `src/app/artistes/[id]/page.tsx` → modale « Infos artiste » (bio, cachet, rider)
- **Règle** : Modale pré-remplie, validation inline, fermeture auto sur succès, pas de navigation

---

## 2. Métrique « Clics/Écrans par parcours »

| Parcours métier fréquent          | Clics cible | Écrans cible | Raisonnement                                                                    |
|-----------------------------------|-------------|--------------|---------------------------------------------------------------------------------|
| Créer un événement                | 3           | 1            | Modale unique : nom, date, lieu, capacité, tarif → validation inline → créer   |
| Scanner un billet                 | 1           | 1            | `/billets/scan` → caméra directe → résultat immédiat (succès/échec/invalide)   |
| Modifier un artiste               | 2           | 1            | Icône crayon → modale pré-remplie → sauvegarder                                |
| Exporter liste billets (CSV)      | 2           | 0            | Sélection groupe (ou tout) → bouton « Exporter » → téléchargement direct       |
| Changer statut événement          | 2           | 1            | Sélection ligne(s) → barre actions → « Publier / Annuler / Archiver »          |
| Ajouter un paiement manuel        | 3           | 1            | Bouton « + Paiement » → modale (montant, mode, référence) → valider            |

**Seuil cible** : **≤ 3 clics** pour les actions métier fréquentes (top 80 % usage).  
Au-delà → signaler dans la PR + proposer fusion/automatisation (ex. raccourci clavier, défauts intelligents).

---

## 3. Synergie avec roadmap `a-faire.txt`

| § Roadmap | Principe | Application dans cette charte |
|-----------|----------|-------------------------------|
| **§23 Psychologie Cognitive & UX Writing** | Réduire charge mentale, vocabulaire métier clair | Règle 3 (Loi de Hick) + labels formulaires = termes métier (pas techniques) |
| **§23 Poka-Yoke** | Empêcher l'erreur par design | Règle 4 (validation inline) + champs requis marqués, formats imposés (ex. `AAAA-MM-JJ`) |
| **§23 Progressive Disclosure** | Afficher l'essentiel, masquer le reste | Règle 3 : options avancées dans `<Details>`/`<Accordion>` (ex. « Options avancées » dans modale événement) |

---

## 4. Intégration RSI — Critère UX User Flow (couches R20)

| Couche R20 | Preuve exigée (à documenter dans le rapport RSI) |
|------------|--------------------------------------------------|
| **Fichier** | Nb clics/écrans noté en commentaire d'en-tête du composant/route ; conformité Hick (champs visibles = strictement nécessaires) ; validation inline présente (Zod + `onBlur`) |
| **Fonctionnalité** | Tableau « Clics/Écrans par parcours » mis à jour ; Happy Path documenté (schéma Mermaid ou liste steps) ; cas d'erreur gérés sans perte de saisie |
| **Module** | Audit UX module complet : top 5 parcours métriques ≤ 3 clics ; raccourcis `G+Touche` implémentés ; modales d'édition rapide sur toutes les entités éditables |
| **Global (MidasERP)** | Synthèse transversale : % parcours ≤ 3 clics ; couverture raccourcis/modales/validation inline ; régressions détectées (ex. nouvelle page = +1 écran sans justification) |

**Validation RSI** : Une couche n'est validée que si **100 %** des critères UX User Flow sont satisfaits (aligné R18 — validation 100 % uniquement).

---

## 5. Checklist développeurs (à coller dans la PR)

- [ ] Nb clics/écrans du Happy Path indiqué dans la description de la PR
- [ ] Validation inline (Zod temps réel) sur tous les champs du formulaire
- [ ] Aucune réinitialisation de saisie en cas d'erreur
- [ ] Options avancées masquées (`<Details>`/`<Accordion>`)
- [ ] Raccourci `G+Touche` si action fréquente (cf. `a-faire.txt` §42)
- [ ] Modale d'édition rapide si entité éditable en liste
- [ ] Test unitaire validation schema + cas d'erreur (fichier `.test.ts` tracké)