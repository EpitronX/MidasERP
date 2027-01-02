# RSI ③a — Recherches (R19) : flux métier 1-4

Date : 2027-01-01  
Auteur : agent RSI ③a (iceman-free)  
Périmètre : billetterie/événements, paiements/Stripe/licence, comptabilité/Grand Livre/Prorata/SEPA, SAV/quota/registre.

## Axe 1 — Inaltérabilité comptable (NF525/ISCA) et immutabilité du Grand Livre

1. https://www.lne.fr/sites/default/files/bloc-telecharger/referentiel-certification-systemes-caisse-EN.pdf — LNE, « Certification standards for cashiering systems v1.8 » (exigence 8). Référence normative : l'inaltérabilité doit détecter toute modification/suppression de donnée de caisse ; mécanismes acceptables = chaînage/signature cryptographique, empreinte sur l'ensemble, ou contrôle d'écriture total + traçabilité équivalente.
2. https://scell.io/en/patterns/postgres-fiscal-log-immutability — Scell.io, « Fiscal log immutability in PostgreSQL ». Pattern défense en profondeur : garde applicative + trigger `BEFORE UPDATE OR DELETE` qui lève une exception sur ligne validée + révocation `UPDATE/DELETE` sur le rôle applicatif + journal d'audit critique.
3. https://www.activedirectory.info/piste-d-audit-fiable-prouver-au-fisc-que-votre-logiciel-est-infalsifiable/ — Active Directory Info (2024-03-15). Explique que triggers/journaux restent contournables par un admin DB ; recommande des architectures append-only (event sourcing / chaînage) pour une preuve d'intégrité opposable.
4. https://ekwo.ai/fr/docs/decisions/0017-an-append-only-audit-trail/ — Doc Ekwo, décision d'architecture audit trail append-only. Montre les limites réelles : les politiques RLS ne protègent pas le propriétaire de table / `service_role` ; l'append-only robuste repose sur triggers + absence de droits UPDATE/DELETE/TRUNCATE, et la purge doit être bornée et elle-même tracée.
5. https://infocert.org/en/nf525/ — INFOCERT/NF525. Rappel des 4 conditions ISCA (Inaltérabilité, Sécurité, Conservation, Archivage) exigées pour les logiciels de caisse/gestion encaissements.

**Synthèse :** Pour un Grand Livre opposable (NF525/ISCA), l'immutabilité doit être enforced en base (trigger BEFORE UPDATE/DELETE + révocation de droits), pas seulement par l'absence de routes API ; la validation comptable doit être la seule mutation autorisée, tracée (qui/quand), et les corrections passent par écritures de contrepassation, jamais par réécriture.

## Axe 2 — Idempotence des paiements/webhooks Stripe

1. https://docs.stripe.com/webhooks#best-practices — Stripe Docs, « Best practices for using webhooks ». Recommande de dédupliquer par `event.id` (et aussi par `data.object.id` + `event.type` quand des Event distincts peuvent représenter le même état), répondre 2xx rapidement, traiter en asynchrone, ne pas dépendre de l'ordre des événements.
2. https://stripe.dev/blog/building-solid-stripe-integrations-developers-guide-success — Stripe Dev Blog (2025-02-06). Prescrit de stocker les IDs d'événements traités avant/après traitement et de rendre les handlers idempotents ; séparer acquittement HTTP et traitement métier.
3. https://www.hooklistener.com/learn/stripe-webhooks-implementation — Hooklistener (2025-09-25). Montre le pattern atomique PostgreSQL `INSERT ... ON CONFLICT (event_id) DO NOTHING RETURNING` (claim avant side-effects) + suppression du claim si le traitement échoue pour permettre le retry ; alerte sur les doubles Event IDs pour un même objet.
4. https://www.hooktunnel.com/blog/stripe-webhook-duplicate-orders — HookTunnel (2025-07-13). Illustre le risque de race « check-then-insert » et la garde correcte : contrainte UNIQUE sur la clé d'idempotence + transaction (enregistrer l'event + effet métier ensemble) + traiter la violation unique comme « déjà traité ».
5. https://docs.stripe.com/checkout/fulfillment — Stripe Docs, « Fulfill orders ». Exige que le fulfillment soit déclenché par webhook (pas par la page de retour), idempotent par Checkout Session, et capable de gérer livraisons multiples/concurrentes ; vérifier `payment_status` avant fulfillment.

**Synthèse :** Un webhook Stripe doit être vérifié (signature), acquitté vite (2xx), et rendu idempotent atomiquement (clé unique event.id/objet en base, transaction métier+marqueur) car Stripe rejoue les événements et peut livrer des doublons/races ; sans garde, `invoice.paid`/`checkout.session.completed` créent des effets de bord dupliqués (revenu, billet, don).

## Axe 3 — SAV/quota/registre multi-tenant : fail-closed vs fail-open

1. https://docs.gebsecure.com/architecture/adr/0014-metering-billing.html — GebSecure ADR 0014. Sépare metering durable et gate de quota (Redis atomique) ; en panne Redis le gate fail-open est loggé (disponibilité), mais la comptabilisation durable reste source de vérité ; les hard limits sont enforced côté contrôle, pas contournables.
2. https://appmaster.io/blog/entitlements-model-plans-limits-flags — AppMaster (2025-12-31). Modélise entitlements (flags/limites/quotas) avec précédence explicite override > plan > défaut ; recommande le fail-closed quand la clé est inconnue/manquante pour un contrôle d'accès, et des règles de reset/quota explicites.
3. https://oleksiyp.github.io/buildsoftware-book/ch/7/ — « Building the SaaS Platform », ch.7.3. Distingue le mode d'échec par type d'entitlement : fail-open pour affichage non sensible, fail-closed pour opérations argent/données ; met en garde sur cache/staleness et sur la perte d'entitlement en vol.
4. https://docs.pipeline-builder.io/docs/quotas.html — Software Factories on AWS, « API Quotas ». Illustre un quota check avec cache borné/timeout court + fail-open compté/alerté pour la disponibilité, mais opérations critiques (stockage/push) fail-closed quand la vérification est impossible ; remboursement idempotent des réservations.
5. https://sluis.id/v1/concepts/audit/usage-quotas/ — Sluis, « Usage quotas ». Distingue quota (total période, tolère du lag, réconcilié depuis source de vérité) du rate-limit (autoritatif avant service) ; en cache froid, fail-open côté service mais décision tracée et réconciliation horaire.

**Synthèse :** En multi-tenant, le choix fail-open/fail-closed doit être explicite par capacité : fail-closed pour licence/accès sensible/argent quand l'état est connu-refusé, fail-open borné uniquement pour indisponibilité transitoire avec trace/réconciliation (SAV, métriques) ; les quotas/entitlements doivent avoir une source de vérité, une règle de reset claire et une propagation S2S authentifiée (pas de secret en clair, pas de décision locale infinie).
