/**
 * Dead Letter Queue (DLQ) — messages non traités après N tentatives.
 *
 * Stockage : `docs/dlq.md` (append-only, format JSONL — une entrée JSON par ligne).
 *
 * API :
 *   - `push(message, reason, attempts)` : ajoute un message en DLQ
 *   - `reprocess(index?)`               : relance/re retire un (ou tous) message(s)
 *   - `list()`                         : liste les entrées
 *   - `clear()`                        : vide la DLQ
 *
 * Retry max : 3 tentatives par défaut (configurable).
 *
 * Champs d'une entrée DLQ :
 *   timestamp, originalMessage, reason, attempts, lastError, correlationId
 *
 * Journalisation : JSON structuré sur stdout.
 *
 * Intégrable dans automation, responder, polling :
 *
 *   import { DLQ } from "./dlq";
 *   const dlq = new DLQ();
 *   dlq.push({ type: "TASK", ... }, "timeout", 3);
 */
import * as fs from "node:fs";
import * as path from "node:path";

/** Nombre max de tentatives par défaut avant passage en DLQ. */
export const DLQ_MAX_ATTEMPTS = 3;
export const DEFAULT_MAX_ATTEMPTS = DLQ_MAX_ATTEMPTS;

/** Entrée stockée dans la DLQ. */
export interface DLQEntry {
  timestamp: string;
  originalMessage: unknown;
  reason: string;
  attempts: number;
  lastError?: string;
  correlationId?: string;
}

/** Options de push (4e argument possible). */
export interface DLQPushOptions {
  lastError?: string;
  error?: string;
  lastErrorMessage?: string;
  correlationId?: string;
  correlationID?: string;
  id?: string;
}

/** Options du constructeur. */
export interface DLQOptions {
  filePath?: string;
  file?: string;
  path?: string;
  maxAttempts?: number;
  maxRetries?: number;
  retryMax?: number;
  now?: () => string | number;
}

export type DLQProcessor = (message: unknown) => boolean | Promise<boolean>;

/**
 * Dead Letter Queue persistée en JSONL.
 */
export class DLQ {
  private readonly filePath: string;
  private readonly maxAttempts: number;
  private readonly nowFn: () => string;

  constructor(config?: string | DLQOptions) {
    if (typeof config === "string") {
      this.filePath = path.isAbsolute(config)
        ? config
        : path.resolve(process.cwd(), config);
      this.maxAttempts = DLQ_MAX_ATTEMPTS;
      this.nowFn = () => new Date().toISOString();
    } else {
      const c = config ?? {};
      const brut =
        c.filePath ?? c.file ?? c.path ??
        process.env.DLQ_FILE ?? process.env.DLQ_PATH ??
        path.join("docs", "dlq.md");
      this.filePath = path.isAbsolute(brut)
        ? brut
        : path.resolve(process.cwd(), brut);
      this.maxAttempts =
        c.maxAttempts ?? c.maxRetries ?? c.retryMax ?? DLQ_MAX_ATTEMPTS;
      const nowOpt = c.now;
      this.nowFn =
        typeof nowOpt === "function"
          ? () => {
              const v = nowOpt();
              return typeof v === "number" ? new Date(v).toISOString() : String(v);
            }
          : () => new Date().toISOString();
    }
  }

  /** Chemin absolu du fichier de stockage. */
  get fichier(): string {
    return this.filePath;
  }

  /** Nombre max de tentatives configuré. */
  get tentativesMax(): number {
    return this.maxAttempts;
  }

  /* ---------------- Utilitaires internes ---------------- */

  private now(): string {
    return this.nowFn();
  }

  private assurerDossier(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    } catch {
      // dégradation silencieuse
    }
  }

  private log(action: string, details: Record<string, unknown> = {}): void {
    const entree = {
      timestamp: new Date().toISOString(),
      level: "info",
      component: "dlq",
      action,
      filePath: this.filePath,
      ...details,
    };
    try {
      console.log(JSON.stringify(entree));
    } catch {
      // ignore
    }
  }

  /* ---------------- API publique ---------------- */

  /**
   * Ajoute un message en DLQ.
   *
   * @param message  message original non traité
   * @param reason   raison de l'échec (ex. "timeout")
   * @param attempts nombre de tentatives effectuées (défaut = max)
   */
  push(
    message: unknown,
    reason: string = "unknown",
    attempts: number = this.maxAttempts,
    lastErrorOrOptions?: string | DLQPushOptions,
    correlationId?: string,
  ): DLQEntry {
    let lastError: string | undefined;
    let corr: string | undefined;

    if (typeof lastErrorOrOptions === "string") {
      lastError = lastErrorOrOptions;
      corr = correlationId;
    } else if (lastErrorOrOptions && typeof lastErrorOrOptions === "object") {
      const o = lastErrorOrOptions;
      lastError = o.lastError ?? o.error ?? o.lastErrorMessage;
      corr = o.correlationId ?? o.correlationID ?? o.id ?? correlationId;
    }

    if (corr === undefined) {
      const m = message as Record<string, unknown> | null;
      if (m && typeof m === "object") {
        const candidat =
          m.correlationId ?? m.correlationID ?? m.correlation_id ?? m.id;
        if (typeof candidat === "string") corr = candidat;
      }
    }

    const entry: DLQEntry = {
      timestamp: this.now(),
      originalMessage: message,
      reason,
      attempts,
    };
    if (lastError !== undefined) entry.lastError = lastError;
    if (corr !== undefined) entry.correlationId = corr;

    this.assurerDossier();
    try {
      fs.appendFileSync(this.filePath, JSON.stringify(entry) + "\n", "utf-8");
    } catch {
      // dégradation silencieuse
    }

    this.log("push", {
      reason,
      attempts,
      correlationId: corr ?? null,
    });

    return entry;
  }

  /** Liste toutes les entrées de la DLQ (ignore les lignes corrompues). */
  list(): DLQEntry[] {
    if (!fs.existsSync(this.filePath)) return [];
    let brut = "";
    try {
      brut = fs.readFileSync(this.filePath, "utf-8");
    } catch {
      return [];
    }
    const entrees: DLQEntry[] = [];
    for (const ligne of brut.split(/\r?\n/)) {
      if (!ligne.trim()) continue;
      try {
        const parse = JSON.parse(ligne) as DLQEntry;
        if (parse && typeof parse === "object") entrees.push(parse);
      } catch {
        // ligne corrompue : ignorée
      }
    }
    return entrees;
  }

  /**
   * Relance/retraite une entrée.
   *
   * - Sans index : retraite toutes les entrées (vide la DLQ) et les renvoie.
   * - Avec index : retire et renvoie l'entrée à cet index.
   */
  reprocess(index?: number): DLQEntry | DLQEntry[] | undefined {
    const entrees = this.list();

    if (index === undefined) {
      this.clear();
      this.log("reprocess", { count: entrees.length, mode: "all" });
      return entrees;
    }

    if (
      typeof index !== "number" ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= entrees.length
    ) {
      this.log("reprocess", { index, erreur: "index invalide" });
      return undefined;
    }

    const retiree = entrees[index];
    const restantes = entrees.filter((_, i) => i !== index);

    this.assurerDossier();
    try {
      const contenu =
        restantes.length > 0
          ? restantes.map((e) => JSON.stringify(e)).join("\n") + "\n"
          : "";
      fs.writeFileSync(this.filePath, contenu, "utf-8");
    } catch {
      // dégradation silencieuse
    }

    this.log("reprocess", {
      index,
      correlationId: retiree.correlationId ?? null,
      mode: "single",
    });

    return retiree;
  }

  /** Vide complètement la DLQ. */
  clear(): void {
    this.assurerDossier();
    try {
      fs.writeFileSync(this.filePath, "", "utf-8");
    } catch {
      // dégradation silencieuse
    }
    this.log("clear", {});
  }
}

/** Instance par défaut (confort). */
export const dlq = new DLQ();

export default DLQ;