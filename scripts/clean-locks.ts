/**
 * T-026 — Nettoyage automatique des locks orphelins dans `docs/`.
 *
 * Règles :
 *  - Scanner `docs/lock-*.md`, extraire owner + horodatage + statut.
 *  - Exemption fail-closed (T-054) : croiser chaque lock avec la ligne de
 *    tâche correspondante dans `docs/coord-tasks.md` AVANT toute libération —
 *      * tâche `EN_COURS` ou `BLOQUE` → jamais purgé (exemption) ;
 *      * tâche `FAIT`/`ANNULE` uniquement → éligible à la purge orpheline ;
 *      * ligne absente, ID de tâche non déterminable (bug T-T049) ou
 *        `coord-tasks.md` illisible → « décision différée » (lock conservé).
 *  - Un lock `locké` FAIT/ANNULE est orphelin si :
 *      (a) son owner n'a aucun heartbeat actif mis à jour depuis < 15 min, ou
 *      (b) le lock est inactif (mtime / horodatage) depuis > 15 min.
 *  - Lock illisible ou sans ligne de statut exploitable → marqué « suspect »
 *    en journal, jamais purgé (fail-closed).
 *  - Jamais de suppression : on marque `statut: libéré (nettoyé automatiquement,
 *    lock orphelin …)` en réécrivant uniquement la ligne de statut.
 *  - Les heartbeats orphelins (owner sans lock ni ligne registry active) sont
 *    simplement signalés en sortie, jamais modifiés.
 *  - Mode dry-run par défaut ; `--appliquer` autorise l'écriture.
 *  - Code retour : 0 si aucune erreur, 1 sinon.
 *
 * Conventions alignées sur `scripts/rotate-coord-log.ts` (constantes racine,
 * lecture/écriture utf-8, messages préfixés `[clean-locks]`).
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DOCS_DIR = join(ROOT, "docs");
const REGISTRY_PATH = join(DOCS_DIR, "coord-registry.md");
const TASKS_PATH = join(DOCS_DIR, "coord-tasks.md");
const SEUIL_INACTIVITE_MS = 15 * 60 * 1000;
const MENTION_NETTOYAGE = "nettoyé automatiquement, lock orphelin";
/** Mention journalisée quand l'information est insuffisante : lock conservé. */
const MENTION_DIFFEREE = "décision différée";
/** Statuts connus de `coord-tasks.md` (cf. section « Règles » du fichier). */
const STATUTS_CONNUS = new Set([
  "a_faire",
  "en_cours",
  "bloque",
  "fait",
  "annule",
]);
/** Tâche vivante : son lock ne doit JAMAIS être purgé. */
const STATUTS_ACTIFS = new Set(["en_cours", "bloque"]);
/** Seuls statuts ouvrant droit à la purge orpheline. */
const STATUTS_CLOS = new Set(["fait", "annule"]);

/** Une ligne « bullet + clé + séparateur + valeur » repérée dans un fichier markdown. */
type LigneChamp = {
  /** Index de la ligne dans le fichier (pour réécriture ciblée). */
  index: number;
  /** Contenu exact de la ligne. */
  texte: string;
  /** Groupes de capture permettant de reconstruire la ligne à l'identique. */
  prefixe: string;
  grasAvant: string;
  libelle: string;
  grasApres: string;
  separateur: string;
  valeur: string;
};

type Lock = {
  fichier: string;
  chemin: string;
  contenu: string;
  owner?: string;
  statut?: string;
  horodatage?: Date;
  mtimeMs: number;
  ligneStatut?: LigneChamp;
};

type Heartbeat = {
  fichier: string;
  id?: string;
  statut?: string;
  derniereMaj: Date;
};

type Resultat = {
  locksNettoyes: number;
  locksEcrits: number;
  heartbeatsOrphelins: number;
  erreurs: string[];
};

/** Verdict de purge d'un lock. */
type Verdict = {
  liberer: boolean;
  raison: string;
  /** Vrai = information insuffisante → journalisé `suspect`, jamais purgé. */
  suspect?: boolean;
};

/** Statuts observés pour une tâche dans `coord-tasks.md` (normalisés). */
type TableTaches = {
  /** Fichier présent et lu sans erreur ; sinon purge impossible (fail-closed). */
  present: boolean;
  statuts: Map<string, Set<string>>;
};

/** Minuscules + sans accent, pour comparer `Statut`/`statut`, `locké`/`locke`… */
function normaliser(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Retire les décorations markdown (`**`, guillemets, accents graves) d'une valeur. */
function nettoyerValeur(valeur: string): string {
  return valeur.replace(/[`*_"]/g, "").trim();
}

/** Bullet éventuel + clé éventuellement en gras + séparateur `:` ou `=` + valeur. */
const REGEX_CHAMP =
  /^(\s*[-*]\s*)(\*{0,2})([^*:=]+?)(\*{0,2})(\s*[:=]\s*)(.*)$/;

/** Recherche la première ligne dont la clé normalisée appartient à `cles`.
 * `normaliser()` met la clé en minuscules sans accent : `- Début:`, `- debut:`
 * et `- start:` sont donc tous reconnus (insensibilité à la casse T-054). */
function trouverChamp(contenu: string, cles: string[]): LigneChamp | undefined {
  const lignes = contenu.split(/\r?\n/);
  const cibles = cles.map(normaliser);
  for (let index = 0; index < lignes.length; index++) {
    const m = lignes[index].match(REGEX_CHAMP);
    if (!m) continue;
    if (!cibles.includes(normaliser(m[3]))) continue;
    return {
      index,
      texte: lignes[index],
      prefixe: m[1],
      grasAvant: m[2],
      libelle: m[3],
      grasApres: m[4],
      separateur: m[5],
      valeur: m[6],
    };
  }
  return undefined;
}

/** Extrait la première date lisible d'un texte (ISO ou `AAAA-MM-JJ HH:MM:SS`). */
function lireDate(texte: string): Date | undefined {
  const m = texte.match(
    /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?/,
  );
  if (!m) return undefined;
  const date = new Date(m[0]);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Lit la première date parmi les clés candidate, dans l'ordre de priorité. */
function lireDateDuChamp(contenu: string, cles: string[]): Date | undefined {
  for (const cle of cles) {
    const champ = trouverChamp(contenu, [cle]);
    if (!champ) continue;
    const date = lireDate(champ.valeur);
    if (date) return date;
  }
  return undefined;
}

/**
 * Owner du lock : clé `owner` / `Identifiant de coordination`, à défaut `id`
 * mais uniquement s'il ressemble à un identifiant de coordinateur (`coord…`).
 */
function lireOwner(contenu: string): string | undefined {
  const owner = trouverChamp(contenu, ["owner", "identifiant de coordination"]);
  if (owner) {
    const valeur = nettoyerValeur(owner.valeur);
    if (valeur) return valeur;
  }
  const id = trouverChamp(contenu, ["id"]);
  if (id) {
    const valeur = nettoyerValeur(id.valeur);
    if (valeur.startsWith("coord")) return valeur;
  }
  return undefined;
}

/** Liste triée des fichiers markdown de `docs` correspondant au motif. */
function listerFichiers(motif: RegExp): string[] {
  return readdirSync(DOCS_DIR)
    .filter((nom) => motif.test(nom))
    .sort();
}

function lireLocks(erreurs: string[]): Lock[] {
  const locks: Lock[] = [];
  for (const fichier of listerFichiers(/^lock-.*\.md$/)) {
    const chemin = join(DOCS_DIR, fichier);
    try {
      const contenu = readFileSync(chemin, "utf-8");
      const ligneStatut = trouverChamp(contenu, ["statut"]);
      locks.push({
        fichier,
        chemin,
        contenu,
        owner: lireOwner(contenu),
        statut: ligneStatut
          ? normaliser(nettoyerValeur(ligneStatut.valeur))
          : undefined,
        horodatage: lireDateDuChamp(contenu, [
          "horodatage",
          "debut",
          "start",
          "date",
          "dernier update",
        ]),
        mtimeMs: statSync(chemin).mtimeMs,
        ligneStatut,
      });
    } catch (erreur) {
      erreurs.push(`${fichier}: ${(erreur as Error).message}`);
      // Lock illisible : jamais purgeable, signalé « suspect » (fail-closed).
      console.log(
        `[clean-locks] suspect: ${fichier} illisible — conservé, non purgeable (fail-closed)`,
      );
    }
  }
  return locks;
}

function lireHeartbeats(erreurs: string[]): Heartbeat[] {
  const heartbeats: Heartbeat[] = [];
  for (const fichier of listerFichiers(/^heartbeat-.*\.md$/)) {
    const chemin = join(DOCS_DIR, fichier);
    try {
      const contenu = readFileSync(chemin, "utf-8");
      const champId = trouverChamp(contenu, ["id"]);
      const statut = trouverChamp(contenu, ["statut"]);
      const derniereMaj =
        lireDateDuChamp(contenu, ["dernier update", "horodatage", "debut"]) ??
        new Date(statSync(chemin).mtimeMs);
      heartbeats.push({
        fichier,
        id: champId ? nettoyerValeur(champId.valeur) : lireOwner(contenu), // repli sur `owner` si le fichier n'a pas de `id=`
        statut: statut ? normaliser(nettoyerValeur(statut.valeur)) : undefined,
        derniereMaj,
      });
    } catch (erreur) {
      erreurs.push(`${fichier}: ${(erreur as Error).message}`);
    }
  }
  return heartbeats;
}

/** Identifiants de coordinateurs portant une ligne `actif` dans le registre. */
function lireRegistryActifs(erreurs: string[]): {
  actifs: Set<string>;
  present: boolean;
} {
  const actifs = new Set<string>();
  if (!existeRegistry()) return { actifs, present: false };
  try {
    const contenu = readFileSync(REGISTRY_PATH, "utf-8");
    for (const ligne of contenu.split(/\r?\n/)) {
      if (!ligne.trim().startsWith("|")) continue;
      const cellules = ligne.split("|").map((c) => c.trim());
      // cellules[0] et la dernière sont vides de part et d'autre des `|` :
      // [1]=ID, [2]=Horodatage, [3]=Statut, [4]=Mission, [5]=Dernier Update.
      const id = cellules[1] ?? "";
      const statut = normaliser(cellules[3] ?? "");
      if (!id || id === "ID" || /^-+$/.test(id)) continue;
      // `inactif` ne doit pas être confondu avec `actif`.
      if (statut.startsWith("actif")) actifs.add(id);
    }
    return { actifs, present: true };
  } catch (erreur) {
    erreurs.push(`coord-registry.md: ${(erreur as Error).message}`);
    return { actifs, present: false };
  }
}

function existeRegistry(): boolean {
  return existsSync(REGISTRY_PATH);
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
 * Lit `docs/coord-tasks.md` : pour chaque ID de tâche, l'ensemble des statuts
 * observés. Un même ID peut apparaître plusieurs fois (sections historiques,
 * conflits de merge non résolus) : on conserve TOUS les statuts — c'est ce
 * regroupement qui rend le test fail-closed (un seul `EN_COURS`/`BLOQUE`
 * suffit à exempter le lock).
 */
function lireTachesCoord(erreurs: string[]): TableTaches {
  const statuts = new Map<string, Set<string>>();
  if (!existsSync(TASKS_PATH)) return { present: false, statuts };
  try {
    const contenu = readFileSync(TASKS_PATH, "utf-8");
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
  } catch (erreur) {
    erreurs.push(`coord-tasks.md: ${(erreur as Error).message}`);
    return { present: false, statuts };
  }
}

/**
 * Croisement fail-closed avec `coord-tasks.md` (T-054) : un lock n'est
 * purgeable que si SA tâche est `FAIT`/`ANNULE`. Toute autre situation
 * conserve le lock :
 *  - tâche `EN_COURS`/`BLOQUE` → « exempté » (jamais purgé) ;
 *  - ligne absente, ID non déterminable (bug T-T049, regex imposée COORD1) ou
 *    fichier illisible → « décision différée ».
 */
function evaluerTache(
  lock: Lock,
  taches: TableTaches,
): { purger: boolean; raison: string } {
  if (!taches.present) {
    return {
      purger: false,
      raison: `${MENTION_DIFFEREE} — coord-tasks.md illisible ou absent (fail-closed)`,
    };
  }
  const m = /^lock-t(\d+[a-z]?)(?:-|\.)/i.exec(lock.fichier);
  if (!m) {
    return {
      purger: false,
      raison: `${MENTION_DIFFEREE} — id de tâche non déterminable depuis le nom de lock (fail-closed T-T049)`,
    };
  }
  const id = `T-${m[1].toUpperCase()}`;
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
function heartbeatActif(hb: Heartbeat, maintenant: number): boolean {
  if (!hb.statut || !hb.statut.startsWith("actif")) return false;
  return maintenant - hb.derniereMaj.getTime() <= SEUIL_INACTIVITE_MS;
}

/**
 * Décide si un lock `locké` doit être libéré.
 * Étapes : statut lisible → exemption tâche (T-054, fail-closed) →
 * (a) owner sans heartbeat actif < 15 min, OU (b) lock inactif > 15 min.
 */
function evaluerLock(
  lock: Lock,
  taches: TableTaches,
  heartbeats: Heartbeat[],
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

/** Réécrit uniquement la ligne de statut : `libéré (nettoyé automatiquement…)`. */
function marquerLibere(lock: Lock, raison: string): string {
  const ligne = lock.ligneStatut;
  if (!ligne) return lock.contenu; // défensif : jamais de réécriture à l'aveugle.
  const iso = new Date().toISOString();
  const nouvelleValeur = `libéré (${MENTION_NETTOYAGE} — ${raison} — ${iso})`;
  const reconstruite =
    ligne.prefixe +
    ligne.grasAvant +
    ligne.libelle +
    ligne.grasApres +
    ligne.separateur +
    nouvelleValeur;
  const lignes = lock.contenu.split(/\r?\n/);
  lignes[ligne.index] = reconstruite;
  return lignes.join("\n");
}

/** Heartbeats dont l'id ne correspond à aucun lock ni à aucune ligne registry active. */
function detecterHeartbeatsOrphelins(
  heartbeats: Heartbeat[],
  locks: Lock[],
  registryActifs: Set<string>,
): Heartbeat[] {
  const ownersDeLocks = new Set(
    locks.map((l) => l.owner).filter((o): o is string => Boolean(o)),
  );
  return heartbeats.filter((hb) => {
    if (!hb.id) return false;
    if (ownersDeLocks.has(hb.id)) return false;
    if (registryActifs.has(hb.id)) return false;
    return true;
  });
}

function main() {
  const appliquer = process.argv.slice(2).includes("--appliquer");
  const resultat: Resultat = {
    locksNettoyes: 0,
    locksEcrits: 0,
    heartbeatsOrphelins: 0,
    erreurs: [],
  };

  console.log(
    `[clean-locks] mode ${appliquer ? "APPLICATION (--appliquer)" : "dry-run (aucune écriture, passer --appliquer)"}` +
      ` — seuil d'inactivité ${SEUIL_INACTIVITE_MS / 60000} min`,
  );

  let fichiersLocks: string[] = [];
  let fichiersHeartbeats: string[] = [];
  try {
    fichiersLocks = listerFichiers(/^lock-.*\.md$/);
    fichiersHeartbeats = listerFichiers(/^heartbeat-.*\.md$/);
  } catch (erreur) {
    console.error(
      `[clean-locks] impossible de lister ${DOCS_DIR}: ${(erreur as Error).message}`,
    );
    console.error(
      `[clean-locks] RÉCAP: locks nettoyés=0, heartbeats orphelins=0, erreurs=1`,
    );
    process.exit(1);
  }

  const locks = lireLocks(resultat.erreurs);
  const heartbeats = lireHeartbeats(resultat.erreurs);
  const { actifs: registryActifs, present: registryPresent } =
    lireRegistryActifs(resultat.erreurs);
  const taches = lireTachesCoord(resultat.erreurs);
  const maintenant = Date.now();

  console.log(
    `[clean-locks] analysé: ${locks.length} lock(s), ${heartbeats.length} heartbeat(s), ` +
      `registry ${registryPresent ? "présent" : "absent"} (${registryActifs.size} coordonateur(s) actif(s)), ` +
      `coord-tasks ${taches.present ? `${taches.statuts.size} tâche(s)` : "absent/illisible (purges en fail-closed)"}`,
  );

  // 1. Locks orphelins -> marquage `libéré` (dry-run par défaut).
  for (const lock of locks) {
    try {
      const verdict = evaluerLock(lock, taches, heartbeats, maintenant);
      if (!verdict.liberer) {
        const prefixe = verdict.suspect ? "suspect" : "conservé";
        console.log(
          `[clean-locks] ${prefixe}: ${lock.fichier} (owner=${lock.owner ?? "?"} — ${verdict.raison})`,
        );
        continue;
      }
      resultat.locksNettoyes++;
      if (!appliquer) {
        console.log(
          `[clean-locks] DRY-RUN libération: ${lock.fichier} (owner=${lock.owner ?? "?"} — ${verdict.raison})`,
        );
        continue;
      }
      const nouveauContenu = marquerLibere(lock, verdict.raison);
      if (nouveauContenu === lock.contenu) {
        throw new Error(
          "ligne de statut introuvable, aucun changement appliqué",
        );
      }
      writeFileSync(lock.chemin, nouveauContenu, "utf-8");
      resultat.locksEcrits++;
      console.log(
        `[clean-locks] libéré: ${lock.fichier} (owner=${lock.owner ?? "?"} — ${verdict.raison})`,
      );
    } catch (erreur) {
      resultat.erreurs.push(`${lock.fichier}: ${(erreur as Error).message}`);
    }
  }

  // 2. Heartbeats orphelins : signalés uniquement, jamais modifiés.
  const orphelins = detecterHeartbeatsOrphelins(
    heartbeats,
    locks,
    registryActifs,
  );
  resultat.heartbeatsOrphelins = orphelins.length;
  for (const hb of orphelins) {
    console.log(
      `[clean-locks] heartbeat orphelin (non modifié): ${hb.fichier} ` +
        `(id=${hb.id ?? "?"}, statut=${hb.statut ?? "?"}, dernière maj=${hb.derniereMaj.toISOString()})`,
    );
  }

  // 3. Récapitulatif + code retour.
  console.log(
    `[clean-locks] RÉCAP: locks nettoyés=${resultat.locksNettoyes}` +
      ` (écrits=${resultat.locksEcrits}${appliquer ? "" : ", dry-run"})` +
      `, heartbeats orphelins=${resultat.heartbeatsOrphelins}` +
      `, erreurs=${resultat.erreurs.length}` +
      `, locks analysés=${fichiersLocks.length}` +
      `, heartbeats analysés=${fichiersHeartbeats.length}`,
  );
  for (const erreur of resultat.erreurs) {
    console.error(`[clean-locks] ERREUR: ${erreur}`);
  }

  process.exit(resultat.erreurs.length > 0 ? 1 : 0);
}

main();
