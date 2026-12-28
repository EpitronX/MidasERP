# Phase 1 – Protections de l’API

## 1. Proxy
- **Rôle** : Le proxy se situe en amont de toutes les routes API du registre central.
- **Fonctions** :
  - Redirige les requêtes vers le conteneur client correspondant (`REGISTRE_URL` + `CLIENT_ID`).
  - Applique le **`verifierDroit`** avant d’atteindre le backend.
  - Gère les réponses d’erreur (401/403) de façon transparente.
  - Cache les réponses non‑bloquantes (valeur par défaut, TTL configurable).

## 2. `verifierDroit`
- **Emplacement** : `src/lib/autorisation.ts`
- **Signature** : `const refus = verifierDroit(request, "<table>", "lecture" | "ecriture" | "suppression")`
- **Comportement** :
  - Consulte la **MATRICE** de droits (rôle × table × droit).
  - Retourne `refus` (401/403) si le droit n’est pas accordé.
  - Aucun traitement ad‑hoc du rôle ; la matrice doit être mise à jour explicitement pour chaque nouvelle table.

## 3. Exceptions publiques
| Type | Description | Endpoint concerné |
|------|-------------|-------------------|
| **Clé interne** | Utilisée par les services internes pour appeler l’API sans token Bearer. | Toutes les routes du registre (sauf `/api/public/*`). |
| **Bearer** | Authentification JWT/Ed25519 vérifiée localement. | `/api/public/*` et routes nécessitant un token valide. |
| **Webhook** | Secret partagé avec les webhooks (ex. Stripe, Brevo). | `/api/support/*`, `/api/brevo/reserver-envoi`. |
| **Dispatch** | Gestion du dispatch interne des messages asynchrones. | Routes `/api/dispatch/*`. |
| **Communauté** | Accès limité aux membres de la communauté (rôle `artiste` ou `pilotage`). | `/api/communaute/*`. |
| **Store** | Accès au store interne (clés API, tokens). | `/api/store/*`. |

- **Règle** : Si aucune de ces exceptions ne correspond, le `verifierDroit` refuse la requête.

## 4. Flux d’appel typique
1. **Proxy** reçoit la requête HTTP.
2. **`verifierDroit`** est invoqué avec le tableau de la table concernée et le droit attendu.
3. Si la vérification échoue → réponse `401`/`403` immédiatement.
4. Sinon, la requête est transférée au conteneur client via `REGISTRE_URL`.
5. Le client effectue la logique métier et renvoie la réponse.
6. Le proxy renvoie la réponse au client final, en conservant les en‑têtes de sécurité (ex. `X-Frame-Options`, `Content-Security-Policy`).

## 5. Sécurité additionnelle
- **En‑têtes de sécurité** (next.config.ts) :
  - `X-Frame-Options: DENY` partout sauf `/widget`.
  - Caméra autorisée uniquement sur `/billets/scan`.
- **Dégradation silencieuse** : si une variable optionnelle (ex. clé Brevo) est absente, le service ne lève pas d’erreur mais désactive la fonctionnalité concernée.

---

*Document généré le 28 déc. 2026 – à placer dans `docs/` pour référencement des protections API v1.*