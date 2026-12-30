---
id: id-20261230-153132-hdz4
type: audit-securite
statut: locké
agent: subagent (audit P1 web-push)
date: 2026-12-30T15:31:32Z
---

# Lock audit — web-push (VAPID)

- statut: locké
- id: id-20261230-153132-hdz4
- périmètre exact (fichiers couverts, lecture seule + ce lock comme seul éditable) :
  - `src/lib/push.ts`
  - `src/app/api/push/preferences/route.ts`
  - `src/app/api/push/cle-publique/route.ts`
  - `src/app/api/push/abonnement/route.ts`
- type : audit de sécurité P1 (validation abonnements, clés VAPID en log/erreur, dégradation D13, PII dans le contenu des notifications, abonnements périmés, quota) puis P2/P3 (RBAC, ownership `session.userId`).
- exclus : aucune écriture hors ce lock ; aucun rapport `docs/` retourné en dehors de ce fichier ; aucune question utilisateur ; aucun commit/push.
- vérification préalable : aucun `docs/lock-*.md` actif ne couvrait `src/lib/push*.ts` ni `/api/push/*` au moment de la création.
