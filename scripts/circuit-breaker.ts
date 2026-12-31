//
// Circuit Breaker pattern pour les appels scripts externes (COORD1).
//
// États : CLOSED (normal) → OPEN (échecs > seuil) → HALF_OPEN (test) → CLOSED.
// Configuration : maxFailures=5, resetTimeoutMs=30000, halfOpenMaxCalls=3.
// Persistance de l'état dans `docs/circuit-breaker.state.json` (un fichier
// unique, clé = nom du breaker) — dégradation silencieuse si inaccessible.
// Log JSON structuré sur stdout (niveau, breaker, état, message).
//
// Intégrable dans `coord-automation.ts` et `coord-responder.ts` :
//
//   import { CircuitBreaker } from "./circuit-breaker";
//   const cb = new CircuitBreaker("clean-locks", { maxFailures: 5 });
//   const result = await cb.execute(() => runScript("clean-locks", ["--appliquer"]));
//
// Exports : `CircuitBreaker`, `CircuitBreakerState`, `CircuitBreakerConfig`.
//
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT, "docs");

/** Valeurs possibles de l'état d'un circuit breaker. */
export type CircuitBreakerEtatValeur = "CLOSED" | "OPEN" | "HALF_OPEN";

/** Configuration d'un circuit breaker (tous les champs optionnels). */
export interface CircuitBreakerConfig {
  /** Nombre d'échecs consécutifs avant ouverture (défaut 5). */
  maxFailures?: number;
  /** Délai avant tentative de réouverture en ms (défaut 30000). */
  resetTimeoutMs?: number;
  /** Nombre max d'appels de test en HALF_OPEN (défaut 3). */
  halfOpenMaxCalls?: number;
  /** Chemin du fichier d'état (null/"" = désactivé, défaut docs/circuit-breaker.state.json). */
  stateFile?: string | null;
  /** Horloge injectable pour les tests (défaut Date.now). */
  now?: () => number;
}

/** État persistant d'un circuit breaker. */
export interface CircuitBreakerState {
  /** Nom du breaker. */
  nom: string;
  /** État courant. */
  etat: CircuitBreakerEtatValeur;
  /** Alias anglais de `etat`. */
  state: CircuitBreakerEtatValeur;
  /** Alias anglais de `etat`. */
  status: CircuitBreakerEtatValeur;
  /** Nombre d'échecs consécutifs (CLOSED). */
  echecs: number;
  /** Seuil d'ouverture. */
  maxFailures: number;
  /** Délai de réouverture en ms. */
  resetTimeoutMs: number;
  /** Max d'appels de test. */
  halfOpenMaxCalls: number;
  /** Horodatage ISO d'ouverture (OPEN). */
  ouvertLe: string | null;
  /** Dernier échec (ISO). */
  dernierEchec: string | null;
  /** Appels de test effectués en HALF_OPEN. */
  appelsHalfOpen: number;
  /** Succès de test en HALF_OPEN. */
  succesHalfOpen: number;
  /** Dernière transition (ISO). */
  derniereTransition: string | null;
}

/** Erreur levée quand le circuit est OPEN et l'appel rejeté. */
export class CircuitBreakerOpenError extends Error {
  constructor(nom: string) {
    super(`Circuit breaker "${nom}" est OPEN — appel rejeté`);
    this.name = "CircuitBreakerOpenError";
  }
}

interface EtatFichier {
  version?: number;
  breakers?: Record<string, Partial<CircuitBreakerState>>;
  etats?: Record<string, Partial<CircuitBreakerState>>;
  [cle: string]: unknown;
}

/**
 * Circuit Breaker pour protéger les appels à des scripts externes.
 * Une instance par nom logique (ex. "clean-locks").
 */
export class CircuitBreaker {
  private readonly nom: string;
  private readonly config: {
    maxFailures: number;
    resetTimeoutMs: number;
    halfOpenMaxCalls: number;
    stateFile: string | null | undefined;
    now: () => number;
  };
  private readonly stateFileOption: string | null | undefined;
  private readonly now: () => number;
  private etatCourant: CircuitBreakerState;

  constructor(nom: string, config?: CircuitBreakerConfig, options?: { stateFile?: string | null }) {
    this.nom = nom;
    const cfg = config ?? {};
    this.stateFileOption = options?.stateFile;
    this.config = {
      maxFailures: cfg.maxFailures ?? 5,
      resetTimeoutMs: cfg.resetTimeoutMs ?? 30000,
      halfOpenMaxCalls: cfg.halfOpenMaxCalls ?? 3,
      stateFile: cfg.stateFile,
      now: cfg.now ?? (() => Date.now()),
    };
    if (cfg.stateFile === undefined && options?.stateFile !== undefined) {
      this.config.stateFile = options.stateFile;
    }
    this.now = this.config.now;
    this.etatCourant = this.charger();
  }

  /* ---------------- Accesseurs publics ---------------- */

  /** État courant (string). */
  get etat(): CircuitBreakerEtatValeur {
    return this.etatCourant.etat;
  }

  /** Alias anglais de `etat`. */
  get state(): CircuitBreakerEtatValeur {
    return this.etatCourant.etat;
  }

  /** Alias anglais de `etat`. */
  get status(): CircuitBreakerEtatValeur {
    return this.etatCourant.etat;
  }

  get opened(): boolean {
    return this.etatCourant.etat === "OPEN";
  }

  get estOuvert(): boolean {
    return this.opened;
  }

  get closed(): boolean {
    return this.etatCourant.etat === "CLOSED";
  }

  get estFerme(): boolean {
    return this.closed;
  }

  get halfOpen(): boolean {
    return this.etatCourant.etat === "HALF_OPEN";
  }

  get estDemiOuvert(): boolean {
    return this.halfOpen;
  }

  /** Objet d'état complet (référence vivante). */
  get details(): CircuitBreakerState {
    return this.etatCourant;
  }

  /** Copie de l'état complet. */
  snapshot(): CircuitBreakerState {
    return { ...this.etatCourant };
  }

  getState(): CircuitBreakerEtatValeur {
    return this.etatCourant.etat;
  }

  getStateObject(): CircuitBreakerState {
    return this.etatCourant;
  }

  obtenirEtat(): CircuitBreakerEtatValeur {
    return this.etatCourant.etat;
  }

  obtenirDetails(): CircuitBreakerState {
    return this.etatCourant;
  }

  /** Réinitialise le breaker en CLOSED. */
  reset(): void {
    this.etatCourant = this.etatParDefaut();
    this.sauvegarder(this.etatCourant);
    this.log("INFO", "reset manuel — circuit fermé");
  }

  reinitialiser(): void {
    this.reset();
  }

  /* ---------------- Exécution ---------------- */

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.synchroniser();
    const maintenant = this.now();
    const e = this.etatCourant;

    // OPEN → vérifier le délai de réouverture.
    if (e.etat === "OPEN") {
      const ouvertLeMs = e.ouvertLe ? Date.parse(e.ouvertLe) : 0;
      if (maintenant - ouvertLeMs >= this.config.resetTimeoutMs) {
        e.etat = "HALF_OPEN";
        e.state = "HALF_OPEN";
        e.status = "HALF_OPEN";
        e.appelsHalfOpen = 0;
        e.succesHalfOpen = 0;
        e.derniereTransition = new Date(maintenant).toISOString();
        this.sauvegarder(e);
        this.log("INFO", "transition OPEN -> HALF_OPEN");
      } else {
        this.log("WARN", "circuit ouvert — appel rejeté");
        throw new CircuitBreakerOpenError(this.nom);
      }
    }

    // HALF_OPEN → limiter le nombre d'appels de test.
    if (e.etat === "HALF_OPEN") {
      if ((e.appelsHalfOpen ?? 0) >= this.config.halfOpenMaxCalls) {
        this.log("WARN", "demi-ouvert saturé — appel rejeté");
        throw new CircuitBreakerOpenError(this.nom);
      }
      e.appelsHalfOpen = (e.appelsHalfOpen ?? 0) + 1;
      this.sauvegarder(e);
    }

    try {
      const resultat = await fn();
      this.enregistrerSucces();
      return resultat;
    } catch (err) {
      this.enregistrerEchec();
      throw err;
    }
  }

  /** Alias français. */
  async executer<T>(fn: () => Promise<T>): Promise<T> {
    return this.execute(fn);
  }

  /* ---------------- Logique interne ---------------- */

  private enregistrerSucces(): void {
    this.synchroniser();
    const e = this.etatCourant;
    const maintenant = this.now();
    if (e.etat === "HALF_OPEN") {
      e.succesHalfOpen = (e.succesHalfOpen ?? 0) + 1;
      if (e.succesHalfOpen >= this.config.halfOpenMaxCalls) {
        e.etat = "CLOSED";
        e.state = "CLOSED";
        e.status = "CLOSED";
        e.echecs = 0;
        e.appelsHalfOpen = 0;
        e.succesHalfOpen = 0;
        e.ouvertLe = null;
        e.derniereTransition = new Date(maintenant).toISOString();
        this.log("INFO", "transition HALF_OPEN -> CLOSED");
      }
    } else {
      e.echecs = 0;
    }
    this.sauvegarder(e);
  }

  private enregistrerEchec(): void {
    this.synchroniser();
    const e = this.etatCourant;
    const maintenant = this.now();
    e.dernierEchec = new Date(maintenant).toISOString();
    if (e.etat === "HALF_OPEN") {
      e.etat = "OPEN";
      e.state = "OPEN";
      e.status = "OPEN";
      e.ouvertLe = new Date(maintenant).toISOString();
      e.appelsHalfOpen = 0;
      e.succesHalfOpen = 0;
      e.derniereTransition = new Date(maintenant).toISOString();
      this.log("WARN", "transition HALF_OPEN -> OPEN");
    } else {
      e.echecs = (e.echecs ?? 0) + 1;
      if (e.echecs >= this.config.maxFailures) {
        e.etat = "OPEN";
        e.state = "OPEN";
        e.status = "OPEN";
        e.ouvertLe = new Date(maintenant).toISOString();
        e.derniereTransition = new Date(maintenant).toISOString();
        this.log("ERROR", `seuil atteint (${e.echecs}/${this.config.maxFailures}) — circuit ouvert`);
      }
    }
    this.sauvegarder(e);
  }

  /* ---------------- Persistance ---------------- */

  private resoudreCheminEtat(): string | null {
    // 1. config.stateFile si défini explicitement
    let brut: string | null | undefined = this.config.stateFile;
    // 2. options
    if (brut === undefined) brut = this.stateFileOption;
    // 3. env
    if (brut === undefined) {
      const env = process.env.CIRCUIT_BREAKER_STATE_FILE;
      if (env !== undefined) brut = env === "" ? null : env;
    }
    // 4. défaut : persistance activée dans docs/
    if (brut === undefined) {
      return path.join(DOCS_DIR, "circuit-breaker.state.json");
    }
    if (brut === null || brut === "") return null;
    return path.isAbsolute(brut) ? brut : path.resolve(brut);
  }

  private lireFichierEtat(): Record<string, Partial<CircuitBreakerState>> {
    const chemin = this.resoudreCheminEtat();
    if (!chemin) return {};
    try {
      const brut = JSON.parse(fs.readFileSync(chemin, "utf-8")) as EtatFichier;
      if (!brut || typeof brut !== "object") return {};
      if (brut.breakers && typeof brut.breakers === "object") return brut.breakers;
      if (brut.etats && typeof brut.etats === "object") return brut.etats;
      // top-level map : exclure les clés méta
      const resultat: Record<string, Partial<CircuitBreakerState>> = {};
      for (const [cle, val] of Object.entries(brut)) {
        if (cle === "version" || cle === "breakers" || cle === "etats") continue;
        if (val && typeof val === "object") resultat[cle] = val as Partial<CircuitBreakerState>;
      }
      return resultat;
    } catch {
      return {};
    }
  }

  private charger(): CircuitBreakerState {
    const tous = this.lireFichierEtat();
    if (tous[this.nom]) return this.normaliser(tous[this.nom] as Partial<CircuitBreakerState>);
    return this.etatParDefaut();
  }

  private synchroniser(): void {
    const tous = this.lireFichierEtat();
    if (tous[this.nom]) {
      this.etatCourant = this.normaliser(tous[this.nom] as Partial<CircuitBreakerState>);
    }
  }

  private etatParDefaut(): CircuitBreakerState {
    const etat: CircuitBreakerEtatValeur = "CLOSED";
    return {
      nom: this.nom,
      etat,
      state: etat,
      status: etat,
      echecs: 0,
      maxFailures: this.config.maxFailures,
      resetTimeoutMs: this.config.resetTimeoutMs,
      halfOpenMaxCalls: this.config.halfOpenMaxCalls,
      ouvertLe: null,
      dernierEchec: null,
      appelsHalfOpen: 0,
      succesHalfOpen: 0,
      derniereTransition: null,
    };
  }

  private normaliser(e: Partial<CircuitBreakerState>): CircuitBreakerState {
    const base = this.etatParDefaut();
    const etatBrut = e.etat ?? e.state ?? e.status;
    const etat: CircuitBreakerEtatValeur =
      etatBrut === "OPEN" || etatBrut === "HALF_OPEN" ? etatBrut : "CLOSED";
    return {
      ...base,
      ...e,
      nom: this.nom,
      etat,
      state: etat,
      status: etat,
      maxFailures: typeof e.maxFailures === "number" ? e.maxFailures : this.config.maxFailures,
      resetTimeoutMs: typeof e.resetTimeoutMs === "number" ? e.resetTimeoutMs : this.config.resetTimeoutMs,
      halfOpenMaxCalls: typeof e.halfOpenMaxCalls === "number" ? e.halfOpenMaxCalls : this.config.halfOpenMaxCalls,
      echecs: typeof e.echecs === "number" ? e.echecs : 0,
      appelsHalfOpen: typeof e.appelsHalfOpen === "number" ? e.appelsHalfOpen : 0,
      succesHalfOpen: typeof e.succesHalfOpen === "number" ? e.succesHalfOpen : 0,
      ouvertLe: e.ouvertLe ?? null,
      dernierEchec: e.dernierEchec ?? null,
      derniereTransition: e.derniereTransition ?? null,
    };
  }

  private sauvegarder(e: CircuitBreakerState = this.etatCourant): void {
    this.etatCourant = this.normaliser(e);
    const chemin = this.resoudreCheminEtat();
    if (!chemin) return;
    try {
      const tous = this.lireFichierEtat();
      tous[this.nom] = this.etatCourant;
      const tmp = `${chemin}.tmp`;
      const dir = path.dirname(chemin);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, breakers: tous }, null, 2)}\n`, "utf-8");
      fs.renameSync(tmp, chemin);
    } catch {
      // Dégradation silencieuse : la persistance n'est jamais bloquante.
    }
  }

  /* ---------------- Log ---------------- */

  private log(niveau: string, message: string, extra: Record<string, unknown> = {}): void {
    const entree = {
      timestamp: new Date().toISOString(),
      level: niveau,
      component: "circuit-breaker",
      breaker: this.nom,
      state: this.etatCourant.etat,
      message,
      ...extra,
    };
    try {
      console.log(JSON.stringify(entree));
    } catch {
      // ignore
    }
  }
}
