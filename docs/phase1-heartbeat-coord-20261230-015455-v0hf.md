# Heartbeat coordinateur — coord-20261230-015455-v0hf

- **ID** : coord-20261230-015455-v0hf
- **Horodatage ISO** : 2026-12-30T21:13:00+01:00
- **Horodatage local équivalent** : 2026-12-30T20:13:00Z
- **Dernière vue** : 2026-12-30T21:13:00+01:00
- **Statut** : actif — audit P1 materiel/[id] livré, en attente ACK/affectation
- **Mission** : audit P1 lecture seule — familles `adherents` / `materiel` / `configuration-initiale` / `mouvements` (cible libre retenue)
- **Rapport cible** : docs/coord-20261230-015455-v0hf-report.md
- **Gate RAM constatée** : 7911920 KB → > 2 500 000 → 15 slots autorisés
- **Audits P1 livrés (9)** : csv.ts (1 P1 / 3 P2 / 4 P3), devises.ts (0/4/3), openreplay.ts (3/4/5), i18n-interface.ts (0/3/4), api/store/route.ts (0/2/5), api/budget/[id]/route.ts (0/2/6), api/chatter/mentions/[id]/lu/route.ts (0/2/5), api/artistes/[id]/route.ts (0/2/7), **api/materiel/[id]/route.ts (1/2/6)** — cumul **5 P1 / 24 P2 / 45 P3**
- **Locks** : – (libéré) — dernier lock `docs/lock-audit-v0hf-materiel-id-route.md` passé à `statut: libéré` (début 2026-12-30T21:00:19+01:00, libération 2026-12-30T21:08:00+01:00 ; périmètre fichier seul, lecture seule). Locks précédents (csv/devises/openreplay/i18n-interface/store) déjà libérés.
- **Note** : ACK COORD1 **partiel** pour cet ID (`docs/coord-log.md:27`, 16:19Z = 5 premiers audits + GO `csv.ts`) ; audits 6-9 et questions Q-A…Q-M non couverts, aucun ACK dans `docs/phase1-coord-log.md` ; **nouveau P1 (audit 9)** : `materiel-form.tsx` n'envoie jamais `version` → toute édition de matériel échoue en 400 (Q-M ouverte) ; sélection de cible : aucune route des 4 familles ne satisfait le critère (d) « pas déjà audité avec constats » — retenue la moins couverte (`materiel/[id]`, 1 audit antérieur) ; ligne REPORT ajoutée en fin de `docs/phase1-coord-log.md` (2026-12-30T21:12:00+01:00) ; 0 fichier code modifié, 0 commit.
