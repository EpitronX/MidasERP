# Lock — T-025 migration doublon 0022

- id: T-025
- owner: COORD1
- tâche: T-025 — statut BLOQUE dans la file (migration verrouillée, GO requis)
- fichiers cibles: `drizzle/0022_*.sql` + `drizzle/meta/_journal.json`
- horodatage: 2026-12-31T03:30:45Z (ISO UTC — renouvellement COORD1 ; valeur antérieure `2026-12-30T20:38:35Z` conservée ci-dessous)
- statut: locké
- renouvellement: renouvelé par COORD1 2026-12-31T03:30:45Z — tâche EN_COURS, TTL dépassé, jamais révoqué (valeur antérieure, conservée : `2026-12-30T20:38:35Z`) ; blocage GO A3 conservé, travail réel non committé
- renouvellement: renouvelé par COORD1 2026-12-30T20:38:35Z — tâche EN_COURS, TTL dépassé, jamais révoqué
- renouvellement: renouvelé par COORD1 2026-12-30T20:18:09Z — tâche EN_COURS, TTL dépassé, jamais révoqué (valeur antérieure, conservée)
- note: T-025 suspendue par COORD1 en attente GO migration 0032, lock maintenu
- note: reposé par COORD1 après incident clean-locks (purge involontaire, script sans dry-run)
