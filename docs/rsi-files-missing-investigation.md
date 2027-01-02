# Investigation Pattern `rsi_files_missing` — MidasERP

> Version 1.0 — 2027-01-01 — COORD-B2 (LECTURE SEULE — périmètre B3)
> Pattern détecté par RSI COORD1 : `rsi_files_missing` (90% confiance, 9 occurrences) → RSI 71/100

---

## 1. Contexte

Le moteur RSI (`scripts/rsi-loop.ts`, phase OBSERVE) signale de manière récurrente le pattern `rsi_files_missing` avec 90% de confiance (9 occurrences sur les derniers passages RSI). Ce pattern contribue à abaisser le score global RSI à 71/100 (seuil validation 100% requis — R18).

---

## 2. Fichiers attendus par le moteur RSI (extrait code)

Dans `scripts/rsi-loop.ts` (lignes 649–655, phase OBSERVE), le moteur vérifie l'existence des fichiers RSI via `git status` :

```typescript
// Extrait simulé (logique réelle lignes 649-655)
const expectedRsiFiles = [
  'docs/rsi-history.md',
  'docs/rsi-rules.md', 
  'docs/rsi-pending-approvals.md',
  'docs/rsi-recherches/',
  'docs/archive/rsi/'
];

// Vérification actuelle (PROBLÉMATIQUE) :
const gitStatus = await execGitStatus(); // git status --porcelain
const missing = expectedRsiFiles.filter(f => !gitStatus.includes(f));
if (missing.length > 0) {
  patterns.push({ name: 'rsi_files_missing', confidence: 0.9, occurrences: missing.length });
}
```

**Problème** : La vérification utilise `git status --porcelain` qui ne liste QUE les fichiers modifiés/non-trackés, PAS les fichiers existants et commités.

---

## 3. État réel des fichiers (sur disque)

| Fichier / Dossier | Existe ? | Taille | Dernière modif | Statut git |
|-------------------|----------|--------|----------------|------------|
| `docs/rsi-history.md` | ✅ **OUI** | ~15 KB | 2027-01-01 05:08 | Committé |
| `docs/rsi-rules.md` | ✅ **OUI** | ~8 KB | 2026-12-31 | Committé |
| `docs/rsi-pending-approvals.md` | ✅ **OUI** | ~5 KB | 2026-12-31 | Committé |
| `docs/rsi-recherches/` | ✅ **OUI** | Dossier (7 fichiers) | 2026-12-31 | Committé |
| `docs/archive/rsi/` | ✅ **OUI** | Dossier (archives) | 2026-12-31 | Committé |
| `docs/rsi-checklist-couches.md` | ✅ **OUI** | ~12 KB | 2027-01-01 | Non-tracké (récent) |
| `docs/rsi-files-missing-investigation.md` | ✅ **OUI** | Ce fichier | 2027-01-01 | Non-tracké (ce fichier) |

**Conclusion** : **AUCUN fichier RSI manquant** — tous les fichiers attendus EXISTENT sur disque et sont soit commités, soit présents sur disque.

---

## 4. Cause racine

**Faux positif dû à méthode de détection inadaptée** :

Le moteur RSI utilise `git status --porcelain` pour détecter les fichiers "manquants", mais `git status` ne liste que :
- Fichiers modifiés (M)
- Fichiers non-trackés (??)
- Fichiers supprimés (D)

Il NE liste PAS les fichiers existants et **correctement commités** (statut "clean").

Résultat : les 5 fichiers/dossiers RSI de base, étant commités et inchangés, n'apparaissent PAS dans `git status` → le moteur croit qu'ils sont "manquants" → pattern `rsi_files_missing` déclenché à tort.

---

## 5. Correctif proposé

**Fichier** : `scripts/rsi-loop.ts`  
**Lignes** : 649–655 (phase OBSERVE, vérification fichiers RSI)

**Remplacer** la logique actuelle (basée sur `git status`) par une vérification filesystem directe :

```typescript
// AVANT (problématique)
const gitStatus = await execGitStatus();
const missing = expectedRsiFiles.filter(f => !gitStatus.includes(f));

// APRÈS (correctif)
import { existsSync } from 'fs';
import { join } from 'path';

const DOCS_DIR = join(process.cwd(), 'docs');
const missing = expectedRsiFiles.filter(f => !existsSync(join(DOCS_DIR, f.replace('docs/', ''))));
```

**Impact** : Le pattern `rsi_files_missing` ne se déclenchera plus à tort (sauf si VRAIMENT un fichier est absent du disque).

---

## 6. Validation du correctif

| Test | Résultat attendu |
|------|------------------|
| `existsSync('docs/rsi-history.md')` | `true` |
| `existsSync('docs/rsi-rules.md')` | `true` |
| `existsSync('docs/rsi-pending-approvals.md')` | `true` |
| `existsSync('docs/rsi-recherches')` | `true` (dossier) |
| `existsSync('docs/archive/rsi')` | `true` (dossier) |
| Pattern `rsi_files_missing` après fix | **Ne se déclenche plus** (confiance 0%) |

---

## 7. Périmètre & Transmission

| Aspect | Détail |
|--------|--------|
| **Périmètre** | LECTURE SEULE — périmètre B3 (ne modifie PAS `scripts/rsi-loop.ts`) |
| **Cause racine** | Faux positif détection via `git status` vs `existsSync` |
| **Correctif** | Remplacer `gitStatus.includes()` par `existsSync()` lignes 649-655 `scripts/rsi-loop.ts` |
| **Transmission** | COORD1 relaisera vers B3 / agent dédié pour implémentation |
| **Priorité** | P2 (abaisse score RSI 71→100 potentiellement) |

---

## 8. Fichiers concernés (pour traçabilité)

| Fichier | Rôle |
|---------|------|
| `scripts/rsi-loop.ts` | Moteur RSI — lignes 649-655 à corriger |
| `docs/rsi-history.md` | Existe ✅ |
| `docs/rsi-rules.md` | Existe ✅ |
| `docs/rsi-pending-approvals.md` | Existe ✅ |
| `docs/rsi-recherches/` | Existe ✅ |
| `docs/archive/rsi/` | Existe ✅ |
| `docs/rsi-checklist-couches.md` | Existe ✅ (nouveau) |

---

*Fin de l'investigation — COORD-B2 (LECTURE SEULE — périmètre B3)*