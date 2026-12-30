# Rapport d'analyse : src/app/api/store/modules/[slug]/route.ts

Fichier audité : `src/app/api/store/modules/[slug]/route.ts`
Date : 2026-12-30

---

## 1. RBAC (contrôle d'accès)

**Résultat : OK**  
La fonction `verifierDroit(request, "modules", "lecture")` est présente en ligne 11.  
La table `"modules"` est bien déclarée dans la **MATRICE** de `src/lib/autorisation.ts` (lignes 182-184) : seul le rôle `administrateur` dispose du droit `lecture`.  
Les autres rôles (`gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`) se verront répondre par un `403 "Non autorisé"`.  
C'est conforme au principe **deny-by-default** de la MATRICE : une table absente ou sans droit pour un rôle = accès refusé.

> Extrait : `const refus = verifierDroit(request, "modules", "lecture");` — ligne 11  
> Étendue MATRICE : `modules: { administrateur: ["lecture", "ecriture", "suppression"] }`

---

## 2. Scopage des données (qui voit quoi)

**Résultat : OK — pas de fuite utilisateur**  
Cette route ne retourne pas de données utilisateur (emails, noms). Elle sélectionne depuis la table centrale `modules` (ligne 18-21) et retourne un seul enregistrement de module (`module_`, ligne 28).  
Les champs de la table `modules` sont : `id`, `auteurId`, `nom`, `slug`, `description`, `categorie`, `prixMensuelCentimes`, `statut`, `versionGuidelineAcceptee`, `createdAt`, `soumisLe`, `valideLe`.  
Aucun email, téléphone ou hash de mot de passe n'est inclus.  
Contrairement aux routes `/api/moi/*` (qui n'ont **pas** de `verifierDroit` et restituent des données utilisateur sans scopage table-wide), cette route applique un filtrage RBAC strict (uniquement `administrateur` peut lire).

> Extrait : `.select().from(modules).where(eq(modules.slug, slug))` — lignes 18-21  
> La route ne restitue pas de champs `email` ou `telephone` ; elle retourne les seules colonnes de la table `modules`.

---

## 3. Validation des paramètres

**Résultat : PROBLÈME**  
Aucune validation formelle des paramètres n'est effectuée.  
Le `slug` est extrait des params URL (ligne 16 : `const { slug } = await params;`) sans schéma de validation (zod).  
Il n'y a pas d'appel à `validerCorps(schema, await request.json())` tel que requis par les conventions API (cf. `src/lib/validation.ts`).  
Seules les contraintes implicites de Next.js/URL s'appliquent (slug est une chaîne de caractères dans l'URL).

> Extrait : `const { slug } = await params;` — ligne 16  
> Absence d'appel à `validerCorps` ou schéma de validation zod.

---

## 4. Gestion des erreurs

**Résultat : PARTIEL — try/catch manquant**  
- En cas de refus d'accès (`verifierDroit`), réponse `{ error: "Non autorisé" }` en `403` — ligne 12‑14.  
- En cas de module introuvable, réponse `{ error: "Introuvable" }` en `404` — lignes 24‑26.  
- **En revanche, il n'y a pas de bloc `try/catch` autour de l'opération DB** (lignes 18‑22). Si la requête base de données lève une exception (connexion, erreur SQL), Next.js renverra une erreur 500 par défaut, **pas** le format `{ error: string }` attendu.  
- Les deux seuls cas d'erreur couverts sont le 403 et le 404 ; tous les autres défauts DB échappent au format JSON d'erreur structuré.

> Extrait : pas de `try { ... } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }) }` autour de la DB.  
> Les réponses d'erreur structurées `{ error: string }` ne concernent que le 404 et le 401/403 RBAC.

---

## 5. Fuite de données (champs retournés)

**Résultat : MAJEUR — exposition du champ `auteurId`**  
La route retourne l'intégralité de l'enregistrement `modules` (ligne 28 : `return NextResponse.json(module_)`).  
La table `modules` comporte les champs suivants (schema.ts lignes 304‑317) :  
`id`, `auteurId`, `nom`, `slug`, `description`, `categorie`, `prixMensuelCentimes`, `statut`, `versionGuidelineAcceptee`, `createdAt`, `soumisLe`, `valideLe`.  

**Champs potentiellement sensibles :**  
- `auteurId` → référence UUID vers `auteursModules` (contient `email` et `nom` ; voir schema.ts lignes 297‑302). Bien que l'adresse email ne soit pas incluse dans la sélection directe, la présence de `auteurId` peut permettre de lier le module à un auteur connu si on interroge la table `auteursModules` séparément.  
- `description` et `categorie` : contenu libre, risque faible.  
- Aucun mot de passe hash, aucun numéro de téléphone dans cette table.

> Extrait : `return NextResponse.json(module_);` — ligne 28  
> Le champ `auteurId` est exposé ; il fait référence à `auteursModules` qui stocke `email` et `nom` d'auteur.

---

## Synthèse des Priorités (P1)

| Point | Statut | Ligne(s) |
|------|--------|----------|
| RBAC | ✅ Conforme | 11 |
| Scopage données | ✅ Pas de fuite utilisateur | 18‑21, 28 |
| Validation paramètres | ⚠️ **Non validé** | 16 (absence de schema) |
| Gestion erreurs DB | ⚠️ **Pas de try/catch** | 18‑22 |
| Fuite `auteurId` | ⚠️ **Champ exposé** | 28, schema 304‑317 |

**P1 à traiter impérativement** :  
- Ajouter une gestion `try/catch` autour de la requête DB pour garantir le format `{ error: string }` en cas d'erreur inattendue.  
- Considérer si le champ `auteurId` devrait être masculé ou masqué selon le contexte (il lie à l'auteur du module qui a ses propres données sensibles dans `auteursModules`).

*Aucune modification n'a été apportée au fichier source. Ce rapport est strictement factuel.*