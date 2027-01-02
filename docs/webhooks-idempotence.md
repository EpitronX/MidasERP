# Phase 1 — Webhooks sortants : signature, dispatch et idempotence

Note factuelle sur l'état actuel des webhooks sortants (Phase 1, P1.11) et les recommandations associées.

## État actuel

### Signature HMAC (`src/lib/webhooks.ts`)

- Chaque abonnement (`webhooks_abonnements`, `src/db/schema-webhooks.ts`) possède un **secret dédié** généré par `genererSecretWebhook()` (32 octets aléatoires, hex). Le secret ne quitte jamais le serveur après sa création (`sansSecret`).
- Chaque livraison est signée en **HMAC-SHA256** (`signerCharge`) sur l'enveloppe JSON exacte `{"evenement": "...", "donnees": {...}}` (`corpsLivraison`), envoyée telle quelle comme corps HTTP.
- La signature est transmise dans l'en-tête `x-midas-signature` (hex) ; l'événement est également exposé via `x-midas-evenement`. Timeout HTTP : 10 s.
- Le consommateur doit recalculer le HMAC sur le corps brut reçu avec son secret et comparer (comparaison à temps constant recommandée côté client).

### Dispatch

- `declencherWebhook(evenement, charge)` **met en file** : une ligne par abonnement actif concerné dans `webhooks_livraisons`, sans aucun appel HTTP dans le flux de la requête utilisateur. Toute erreur de mise en file est journalisée et n'échoue jamais l'écriture métier appelante.
- Le traitement effectif est assuré par `traiterLivraisonsWebhook` via :
  - le script cron `src/scripts/dispatcher-webhooks.ts` (planifié chaque minute dans la cible Docker `cron`, accès direct en base) ;
  - ou `POST /api/webhooks/dispatch` (route publique sans session, pour un cron externe), authentifiée par le **secret partagé `WEBHOOKS_DISPATCH_SECRET`** comparé à temps constant via l'en-tête `x-webhooks-dispatch-secret` (503 si non configuré, 401 si invalide).
- Par défaut, 50 livraisons sont traitées par appel, triées par `prochaine_tentative`.

### File de réessai (`webhooks_livraisons`)

- Statuts (`statut_livraison_webhook`) : `en_attente`, `succes`, `echec_definitif`.
- Colonnes de suivi : `tentatives`, `prochaine_tentative`, `dernier_code_reponse`, `derniere_erreur`.
- **Backoff exponentiel plafonné** entre deux tentatives : 1 min, 5 min, 30 min, 2 h, 6 h, 12 h, 24 h, 24 h.
- Abandon après **8 tentatives** (`TENTATIVES_MAX_WEBHOOK`) → `echec_definitif`. Un abonnement inactif ou supprimé bascule aussi en `echec_definitif`.

## Limites actuelles (à connaître)

- L'enveloppe signée **ne contient pas d'identifiant d'événement stable** (ni UUID de livraison, ni clé d'idempotence) : le consommateur ne peut pas dédupliquer sur une clé fournie par MIDAS.
- La sémantique de livraison est **at-least-once** : une livraison peut être reçue plusieurs fois (ex. réponse reçue puis échec de l'écriture du statut, nouvelle tentative déclenchée).
- Il n'existe pas aujourd'hui d'endpoint de rejouabilité : rejouer un `echec_definitif` suppose de réinsérer une ligne dans `webhooks_livraisons`, ce qui crée une **nouvelle livraison** (doublon probable côté consommateur).

## Recommandations

1. **Idempotence côté consommateur (obligatoire)** : tout endpoint recevant nos webhooks doit être idempotent. À défaut de clé fournie par l'enveloppe, dédupliquer sur la clé naturelle de la charge (`donnees`) combinée à l'événement (`x-midas-evenement`). Traiter chaque livraison en 2xx rapidement (acquittement) et le traitement lourd de façon asynchrone.
2. **Vérification systématique du HMAC** : recalculer la signature sur le corps brut avant tout traitement ; rejeter (401/403) toute livraison non signée ou dont la signature ne correspond pas.
3. **Rejouabilité via le dispatch** : la file par ligne de `webhooks_livraisons` permet de rejouer un événement en réinsérant une livraison (même `abonnement_id`, `evenement`, `charge`) ; le dispatch la reprendra avec le même mécanisme de backoff. Cette rejouabilité n'étant possible qu'en créant un doublon, elle doit rester l'exception, jamais le mode normal de reprise après incident.
4. **Évolution suggérée (hors périmètre de cette note)** : ajouter un identifiant d'événement stable dans l'enveloppe signée et un endpoint de rejeu contrôlé des `echec_definitif`, pour permettre une idempotence côté consommateur fondée sur une clé explicite.