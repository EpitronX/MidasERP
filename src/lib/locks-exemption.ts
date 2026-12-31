/**
 * T-054 — Logique pure d'exemption des locks (fail-closed, bug T-T049).
 *
 * Extrait de `scripts/clean-locks.ts` (commit 66d5a7a) afin de la rendre
 * testable par Vitest : **aucune I/O**, aucune dépendance Node — uniquement
 * des chaînes et des structures en mémoire. Le comportement est identique à
 * l'implémentation d'origine :
 *  - tâche `EN_COURS` ou `BLOQUE` → lock « exempté », jamais purgé ;
 *  - tâche `FAIT`/`ANNULE` uniquement → purge orpheline autorisée ;
 *  - toute autre situation (ligne absente, ID de tâche non déterminable,
 *    statut inconnu, `coord-tasks.md` absent/illisible) → « décision
 *    différée » (lock conservé).
 */

/** Statuts connus de `coord-tasks.md` (cf. section « Règles » du fichier). */
export const STATUTS_CONNUS = new Set([
  "a_faire",
  "en_cours",
  "bloque",
  "fait",
  "annule",
]);

/** Tâche vivante : son lock ne doit JAMAIS être purgé. */
export const STATUTS_ACTIFS = new Set(["en_cours", "bloque"]);

/** Seuls statuts ouvrant droit à la purge orpheline. */
export const STATUTS_CLOS = new Set(["fait", "annule"]);

/** Seuil d'inactivité (heartbeat ou lock) : 15 minutes, en millisecondes. */
export const SEUIL_INACTIVITE_MS = 15 * 60 * 1000;

/** Mention journalisée quand l'information est insuffisante : lock conservé. */
export const MENTION_DIFFEREE = "décision différée";

/** Statuts observés pour une tâche dans `coord-tasks.md` (normalisés). */
export type TableTaches = {
  /** Fichier présent et lu sans erreur ; sinon purge impossible (fail-closed). */
  present: boolean;
  statuts: Map<string, Set<string>>;
};

/**
 * Sous-ensemble des champs d'un lock nécessaires à la décision de purge.
 * `scripts/clean-locks.ts` fournit son type complet (`Lock`), qui satisfait
 * structurellement ce type (champs supplémentaires ignorés).
 */
export type DonneesLock = {
  /** Nom de fichier du lock (ex. `lock-t049-commandes-payee.md`). */
  fichier: string;
  /** Owner du lock (identifiant de coordinateur). */
  owner?: string;
  /** Statut normalisé (`locke`, `libere`, …) ; `undefined` = illisible. */
  statut?: string;
  /** Horodatage lisible dans le lock, le cas échéant. */
  horodatage?: Date;
  /** `mtimeMs` du fichier lock (dernière modification disque). */
  mtimeMs: number;
};

/** Sous-ensemble des champs d'un heartbeat nécessaire à la décision. */
export type DonneesHeartbeat = {
  /** Identifiant du coordinateur propriétaire. */
  id?: string;
  /** Statut normalisé (`actif…`, `inactif…`, …). */
  statut?: string;
  /** Dernière mise à jour du heartbeat. */
  derniereMaj: Date;
};

/** Verdict de purge d'un lock. */
export type Verdict = {
  liberer: boolean;
  raison: string;
  /** Vrai = information insuffisante → journalisé `suspect`, jamais purgé. */
  suspect?: boolean;
};

/** Verdict du croisement lock ↔ `coord-tasks.md`. */
export type VerdictTache = {
  /** Vrai seulement si la tâche est `FAIT`/`ANNULE`. */
  purger: boolean;
  /** Motif journalisé (« exempté … », « décision différée … »). */
  raison: string;
};

/** Minuscules + sans accent, pour comparer `Statut`/`statut`, `locké`/`locke`… */
export function normaliser(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Première statut connu (`A_FAIRE`, `EN_COURS`, `BLOQUE`, `FAIT`, `ANNULE`)
 * en tête de cellule, sinon `undefined` (ex. « BLOQUE (fix absent…) » → `bloque`).
 * Attention : `nettoyerValeur` retirerait aussi `_` (`EN_COURS` → `ENCOURS`) :
 * on ne strippe que les décorations markdown. */
function premierStatutConnu(cellule: string): string | undefined {
  const propre = cellule.replace(/[`*"]/g, "").trim();
  const premiere = normaliser(propre).split(/[ (]/)[0];
  return STATUTS_CONNUS.has(premiere) ? premiere : undefined;
}

/**
 * Extrait l'ID de tâche d'un nom de fichier lock
 * (`lock-t049-commandes-payee.md` → `T-049`, `lock-t048b-x.md` → `T-048B`).
 *
 * Fail-closed (bug T-T049, regex imposée COORD1) : si le nom ne suit pas
 * exactement le motif `lock-t<n>[lettre]?(-|.)`, aucun ID n'est dérivé et
 * l'appelant doit différer la purge — jamais de supposition.
 *
 * @param nomFichier Nom de fichier du lock (pas de chemin).
 * @returns `T-XXX` en majuscules, ou `undefined` si non déterminable.
 */
export function extraireIdTache(nomFichier: string): string | undefined {
  const m = /^lock-t(\d+[a-z]?)(?:-|\.)/i.exec(nomFichier);
  if (!m) return undefined;
  return `T-${m[1].toUpperCase()}`;
}

/** Table vide « fichier absent/illisible » : purge impossible (fail-closed). */
export function tableTachesAbsente(): TableTaches {
  return { present: false, statuts: new Map<string, Set<string>>() };
}

/**
 * Analyse le contenu de `docs/coord-tasks.md` (pur, sans I/O) : pour chaque
 * ID de tâche, l'ensemble des statuts observés. Un même ID peut apparaître
 * plusieurs fois (sections historiques, conflits de merge non résolus) : on
 * conserve TOUS les statuts — c'est ce regroupement qui rend le test
 * fail-closed (un seul `EN_COURS`/`BLOQUE` suffit à exempter le lock).
 *
 * @param contenu Texte brut du fichier markdown.
 * @returns `{ present: true, statuts }` (le fichier est réputé lisible ;
 *          l'absence/erreur de lecture est gérée par l'appelant I/O).
 */
export function lireStatutsTaches(contenu: string): TableTaches {
  const statuts = new Map<string, Set<string>>();
  for (const ligne of contenu.split(/\r?\n/)) {
    if (!ligne.includes("|")) continue;
    // Nettoyage léger : `nettoyerValeur` supprimerait `_` (`EN_COURS`).
    const cellules = ligne.split("|").map((c) => c.replace(/[`*"]/g, "").trim());
    // Cellules[0]/dernière vides de part et d'autre des `|` (tableau markdown).
    const index = cellules.findIndex((c) => /^t-\d+[a-z]?$/i.test(c));
    if (index === -1) continue;
    const id = cellules[index].toUpperCase(); // ex. `T-048b` → `T-048B`
    // Disposition des tableaux : `| ID | Priorité | Statut | …`.
    const celluleStatut = cellules[index + 2] ?? "";
    const statut = premierStatutConnu(celluleStatut) ?? "inconnu";
    const ensemble = statuts.get(id) ?? new Set<string>();
    ensemble.add(statut);
    statuts.set(id, ensemble);
  }
  return { present: true, statuts };
}

/**
 * Croisement fail-closed avec `coord-tasks.md` (T-054) : un lock n'est
 * purgeable que si SA tâche est `FAIT`/`ANNULE`. Toute autre situation
 * conserve le lock :
 *  - tâche `EN_COURS`/`BLOQUE` → « exempté » (jamais purgé) ;
 *  - ligne absente, ID non déterminable (bug T-T049, regex imposée COORD1) ou
 *    fichier illisible → « décision différée ».
 */
export function evaluerTache(
  lock: DonneesLock,
  taches: TableTaches,
): VerdictTache {
  if (!taches.present) {
    return {
      purger: false,
      raison: `${MENTION_DIFFEREE} — coord-tasks.md illisible ou absent (fail-closed)`,
    };
  }
  const id = extraireIdTache(lock.fichier);
  if (!id) {
    return {
      purger: false,
      raison: `${MENTION_DIFFEREE} — id de tâche non déterminable depuis le nom de lock (fail-closed T-T049)`,
    };
  }
  const statuts = taches.statuts.get(id);
  if (!statuts || statuts.size === 0) {
    return {
      purger: false,
      raison: `${MENTION_DIFFEREE} — tâche ${id} absente de coord-tasks.md (fail-closed)`,
    };
  }
  const liste = [...statuts].join("/");
  if ([...statuts].some((s) => STATUTS_ACTIFS.has(s))) {
    return {
      purger: false,
      raison: `exempté — tâche ${id} ${liste} (EN_COURS/BLOQUE : jamais purgé)`,
    };
  }
  if ([...statuts].every((s) => STATUTS_CLOS.has(s))) {
    return { purger: true, raison: `tâche ${id} ${liste}` };
  }
  return {
    purger: false,
    raison: `${MENTION_DIFFEREE} — tâche ${id} ${liste} non FAIT/ANNULE (fail-closed)`,
  };
}

/** Un heartbeat est « actif » si son statut vaut `actif…` et qu'il est à jour. */
function heartbeatActif(hb: DonneesHeartbeat, maintenant: number): boolean {
  if (!hb.statut || !hb.statut.startsWith("actif")) return false;
  return maintenant - hb.derniereMaj.getTime() <= SEUIL_INACTIVITE_MS;
}

/**
 * Décide si un lock `locké` doit être libéré (fonction pure : tout est
 * passé en paramètres, aucune lecture disque, aucune écriture).
 * Étapes : statut lisible → exemption tâche (T-054, fail-closed) →
 * (a) owner sans heartbeat actif < 15 min, OU (b) lock inactif > 15 min.
 *
 * @param lock Données du lock à évaluer.
 * @param taches Table des statuts de tâches issue de `coord-tasks.md`.
 * @param heartbeats Heartbeats connus (pour le critère owner à jour).
 * @param maintenant Horodatage courant (ms epoch) — injecté pour rester pur.
 */
export function evaluerLock(
  lock: DonneesLock,
  taches: TableTaches,
  heartbeats: DonneesHeartbeat[],
  maintenant: number,
): Verdict {
  // (0) Statut absent/illisible : suspect, jamais purgé (fail-closed).
  if (!lock.statut) {
    return {
      liberer: false,
      suspect: true,
      raison: "ligne de statut absente ou illisible",
    };
  }
  if (!lock.statut.startsWith("locke")) {
    return { liberer: false, raison: "déjà libéré ou statut non locké" };
  }

  // (1) Exemption tâche : purge autorisée uniquement si FAIT/ANNULE.
  const verdictTache = evaluerTache(lock, taches);
  if (!verdictTache.purger) {
    return { liberer: false, raison: verdictTache.raison };
  }

  // (2) owner sans heartbeat actif correspondant mis à jour < 15 min.
  const owner = lock.owner;
  const hbActif = owner
    ? heartbeats.some((hb) => hb.id === owner && heartbeatActif(hb, maintenant))
    : false;
  if (!hbActif) {
    return {
      liberer: true,
      raison: owner
        ? `${verdictTache.raison} — owner ${owner} sans heartbeat actif < ${SEUIL_INACTIVITE_MS / 60000} min`
        : `${verdictTache.raison} — owner inconnu, sans heartbeat actif`,
    };
  }

  // (3) lock inactif (mtime / horodatage) depuis > 15 min.
  const derniereActivite = Math.max(
    lock.mtimeMs,
    lock.horodatage ? lock.horodatage.getTime() : 0,
  );
  const ageMs = maintenant - derniereActivite;
  if (ageMs > SEUIL_INACTIVITE_MS) {
    return {
      liberer: true,
      raison: `${verdictTache.raison} — lock inactif depuis ${Math.round(ageMs / 60000)} min (mtime/horodatage)`,
    };
  }

  return {
    liberer: false,
    raison: "owner avec heartbeat actif et lock récent",
  };
}
