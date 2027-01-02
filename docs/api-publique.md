# Phase 1 – API Publique

## Périmètre

- **Version** : `v1` (`/api/public/v1`)
- **Authentification** : Bearer token signé Ed25519 (clé privée centrale, clé publique par conteneur client)
- **Scopes** : Liste fermée `table:droit` (`evenements:lecture`, `evenements:ecriture`, `lieux:lecture`, `billets:lecture`, `billets:ecriture`, `contacts:lecture`)
- **Contrôle clientId** : chaque token porte un `clientId` vérifié à la validation

## Format des réponses

- **Succès** : JSON classique (pagination curseur, tris, champs)
- **Erreurs** : RFC 7807 `application/problem+json` (status, title, detail, type)

## Points clés

1. **Token** : `{ clientId, scopes [], expiresAt }` encodé base64url + signature Ed25519
2. **Validation** : vérification locale de la signature (clé publique), expiration, puis contrôle des scopes
3. **Aucune base DB** : logique pure, pagination, tri, sélection de champs — les schemas zod existants sont réutilisés
4. **Scopes strictement fermés** : seules les tables listées ci-dessus sont exposées ; aucune table supplémentaire n'est accessible

---

*Document généré le 28 déc. 2026 — Phase 1, minimale et fermée.*