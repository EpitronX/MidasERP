/**
 * Saga Coordinator — orchestration multi-étapes avec checkpoint et compensation.
 *
 * Permet d'exécuter une séquence d'étapes (migrations, déploiements, tâches
 * critiques) de manière robuste : chaque étape est suivie d'un checkpoint
 * persisté sur disque, et en cas d'échec il est possible de compenser
 * (rollback) les étapes déjà réalisées, dans l'ordre inverse.
 *
 * L'état de la saga est persisté dans `docs/saga-<id>.state.json`.
 * Les journaux sont émis sous forme de lignes JSON structurées (stdout).
 *
 * @example
 * ```ts
 * const saga = new SagaCoordinator("migration-0033");
 * saga.step("generate", () => runScript("db:generate"), () => runScript("db:generate:revert"));
 * saga.step("migrate", () => runScript("db:migrate"), () => runScript("db:rollback"));
 * saga.step("verify", () => runScript("qa"), () => runScript("cleanup"));
 * await saga.execute();
 * ```
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------
// Types publics
// ---------------------------------------------------------------------------

export type SagaStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "compensating"
  | "compensated"
  | "skipped";

export interface SagaStep {
  name: string;
  status: SagaStepStatus;
  startedAt?: string;
  completedAt?: string;
  failedAt?: string;
  compensatedAt?: string;
  error?: string;
}

export interface Checkpoint {
  stepName: string;
  index: number;
  timestamp: string;
  status: "completed";
}

export type SagaStatus =
  | "idle"
  | "running"
  | "completed"
  | "failed"
  | "compensating"
  | "compensated";

export interface SagaState {
  id: string;
  status: SagaStatus;
  steps: SagaStep[];
  checkpoints: Checkpoint[];
  currentStepIndex: number;
  startedAt?: string;
  completedAt?: string;
  failedAt?: string;
  lastError?: string;
}

// ---------------------------------------------------------------------------
// Types internes
// ---------------------------------------------------------------------------

type StepFn = () => void | Promise<void>;

interface InternalStep {
  name: string;
  execute: StepFn;
  compensate: StepFn;
  state: SagaStep;
}

// ---------------------------------------------------------------------------
// SagaCoordinator
// ---------------------------------------------------------------------------

export class SagaCoordinator {
  private readonly id: string;
  private readonly stateDir: string;
  private readonly statePath: string;
  private readonly steps: InternalStep[] = [];
  private readonly state: SagaState;
  private loadedState: SagaState | null = null;

  constructor(id: string, options?: { stateDir?: string }) {
    this.id = id;

    // Racine du projet = parent du dossier scripts/
    const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    this.stateDir = options?.stateDir
      ? path.resolve(options.stateDir)
      : path.resolve(projectRoot, "docs");

    const safeId = id.replace(/[^a-zA-Z0-9._-]/g, "_");
    this.statePath = path.join(this.stateDir, `saga-${safeId}.state.json`);

    this.state = {
      id,
      status: "idle",
      steps: [],
      checkpoints: [],
      currentStepIndex: 0,
    };
  }

  // -----------------------------------------------------------------------
  // API publique
  // -----------------------------------------------------------------------

  /** Enregistre une étape de la saga. */
  step(name: string, executeFn: StepFn, compensateFn: StepFn): this {
    const stepState: SagaStep = { name, status: "pending" };
    this.steps.push({ name, execute: executeFn, compensate: compensateFn, state: stepState });
    this.state.steps.push(stepState);
    this.log("info", `Étape enregistrée : ${name}`, { step: name });
    return this;
  }

  /** Lance l'exécution séquentielle des étapes avec checkpoint après chacune. */
  async execute(): Promise<void> {
    this.loadPersisted();
    this.reconcileFromPersisted();

    this.state.status = "running";
    if (!this.state.startedAt) this.state.startedAt = now();
    this.persist();

    this.log("info", "Démarrage de la saga", { totalSteps: this.steps.length });

    // Index de départ : reprendre après les étapes déjà complétées
    let i = this.state.currentStepIndex ?? 0;
    while (i < this.steps.length && this.steps[i].state.status === "completed") i++;
    this.state.currentStepIndex = i;

    for (; i < this.steps.length; i++) {
      const internal = this.steps[i];
      this.state.currentStepIndex = i;

      internal.state.status = "running";
      internal.state.startedAt = now();
      this.persist();

      this.log("info", `Exécution de l'étape « ${internal.name} »`, {
        step: internal.name,
        index: i,
      });

      try {
        await internal.execute();
        internal.state.status = "completed";
        internal.state.completedAt = now();

        const checkpoint: Checkpoint = {
          stepName: internal.name,
          index: i,
          timestamp: now(),
          status: "completed",
        };
        this.state.checkpoints.push(checkpoint);

        this.persist();
        this.log("info", `Étape « ${internal.name} » terminée`, {
          step: internal.name,
          index: i,
        });
      } catch (error) {
        internal.state.status = "failed";
        internal.state.failedAt = now();
        internal.state.error = toMessage(error);

        this.state.status = "failed";
        this.state.failedAt = now();
        this.state.lastError = internal.state.error;

        this.persist();
        this.log("error", `Échec de l'étape « ${internal.name} »`, {
          step: internal.name,
          index: i,
          error: internal.state.error,
        });
        throw error;
      }
    }

    this.state.status = "completed";
    this.state.completedAt = now();
    this.state.currentStepIndex = this.steps.length;
    this.persist();

    this.log("info", "Saga terminée avec succès", {
      totalSteps: this.steps.length,
      checkpoints: this.state.checkpoints.length,
    });
  }

  /**
   * Compense (rollback) les étapes déjà réalisées, dans l'ordre inverse.
   * @param fromStep Index numérique ou nom de l'étape à partir de laquelle
   *                 compenser (inclus). Par défaut : dernière étape complétée.
   */
  async compensate(fromStep?: number | string): Promise<void> {
    this.loadPersisted();
    this.reconcileFromPersisted();

    this.state.status = "compensating";
    this.persist();

    this.log("info", "Démarrage de la compensation", { fromStep });

    // Détermination de l'index de départ
    let startIndex: number;
    if (fromStep === undefined) {
      startIndex = this.steps.length - 1;
      while (startIndex >= 0 && this.steps[startIndex].state.status !== "completed") {
        startIndex--;
      }
    } else if (typeof fromStep === "number") {
      startIndex = fromStep;
    } else {
      const idx = this.steps.findIndex((s) => s.name === fromStep);
      if (idx === -1) {
        throw new Error(`Étape inconnue pour la compensation : ${fromStep}`);
      }
      startIndex = idx;
    }

    if (startIndex < 0 || startIndex >= this.steps.length) {
      this.log("warn", "Aucune étape à compenser", { startIndex });
      this.state.status = "compensated";
      this.persist();
      return;
    }

    startIndex = Math.min(startIndex, this.steps.length - 1);

    for (let i = startIndex; i >= 0; i--) {
      const internal = this.steps[i];

      // On ne compense que les étapes complétées (pas déjà compensées)
      if (internal.state.status !== "completed") {
        this.log("info", `Étape « ${internal.name} » ignorée (statut ${internal.state.status})`, {
          step: internal.name,
          index: i,
        });
        continue;
      }

      internal.state.status = "compensating";
      this.persist();

      this.log("info", `Compensation de l'étape « ${internal.name} »`, {
        step: internal.name,
        index: i,
      });

      try {
        await internal.compensate();
        internal.state.status = "compensated";
        internal.state.compensatedAt = now();
        this.persist();
        this.log("info", `Étape « ${internal.name} » compensée`, {
          step: internal.name,
          index: i,
        });
      } catch (error) {
        internal.state.status = "failed";
        internal.state.error = toMessage(error);
        this.state.status = "failed";
        this.state.lastError = internal.state.error;
        this.persist();
        this.log("error", `Échec de la compensation de « ${internal.name} »`, {
          step: internal.name,
          index: i,
          error: internal.state.error,
        });
        throw error;
      }
    }

    this.state.status = "compensated";
    this.state.completedAt = now();
    this.persist();

    this.log("info", "Compensation terminée", {
      totalSteps: this.steps.length,
    });
  }

  /** Supprime le fichier d'état persisté et réinitialise l'état en mémoire. */
  reset(): void {
    try {
      if (fs.existsSync(this.statePath)) {
        fs.unlinkSync(this.statePath);
      }
    } catch (error) {
      this.log("warn", "Impossible de supprimer le fichier d'état", {
        error: toMessage(error),
      });
    }
    this.state.status = "idle";
    this.state.steps = this.steps.map((s) => {
      s.state = { name: s.name, status: "pending" };
      return s.state;
    });
    this.state.checkpoints = [];
    this.state.currentStepIndex = 0;
    this.state.startedAt = undefined;
    this.state.completedAt = undefined;
    this.state.failedAt = undefined;
    this.state.lastError = undefined;
    this.loadedState = null;
    this.log("info", "Saga réinitialisée");
  }

  /** Retourne une copie de l'état courant. */
  getState(): SagaState {
    this.persist();
    return JSON.parse(JSON.stringify(this.state)) as SagaState;
  }

  // -----------------------------------------------------------------------
  // Persistance
  // -----------------------------------------------------------------------

  private loadPersisted(): void {
    try {
      if (fs.existsSync(this.statePath)) {
        const raw = fs.readFileSync(this.statePath, "utf8");
        const parsed = JSON.parse(raw) as SagaState;
        this.loadedState = parsed;
        this.log("info", "État persisté chargé", { path: this.statePath });
      }
    } catch (error) {
      this.log("warn", "Impossible de charger l'état persisté", {
        path: this.statePath,
        error: toMessage(error),
      });
      this.loadedState = null;
    }
  }

  private reconcileFromPersisted(): void {
    const persisted = this.loadedState;
    if (!persisted) return;

    // Statuts par étape
    for (const internal of this.steps) {
      const persistedStep = persisted.steps?.find((s) => s.name === internal.name);
      if (persistedStep) {
        internal.state = { ...persistedStep };
        // Remplacer dans state.steps
      }
    }
    // Reconstruire state.steps à partir des internes pour garder la référence
    this.state.steps = this.steps.map((s) => s.state);

    if (Array.isArray(persisted.checkpoints)) {
      this.state.checkpoints = [...persisted.checkpoints];
    }
    if (typeof persisted.currentStepIndex === "number") {
      this.state.currentStepIndex = persisted.currentStepIndex;
    }
    if (persisted.startedAt) this.state.startedAt = persisted.startedAt;
    if (persisted.status && persisted.status !== "idle") {
      // Ne pas écraser un statut terminal déjà atteint côté disque
      this.state.status = persisted.status;
    }
  }

  private persist(): void {
    try {
      fs.mkdirSync(this.stateDir, { recursive: true });
      // Synchroniser les étapes avant écriture
      this.state.steps = this.steps.map((s) => s.state);
      this.state.checkpoints = this.state.checkpoints ?? [];
      fs.writeFileSync(this.statePath, JSON.stringify(this.state, null, 2), "utf8");
    } catch (error) {
      this.log("error", "Échec de la persistance de l'état", {
        path: this.statePath,
        error: toMessage(error),
      });
    }
  }

  // -----------------------------------------------------------------------
  // Journalisation
  // -----------------------------------------------------------------------

  private log(level: "info" | "warn" | "error", message: string, extra?: Record<string, unknown>): void {
    const entry = {
      timestamp: now(),
      level,
      saga: this.id,
      message,
      ...extra,
    };
    console.log(JSON.stringify(entry));
  }
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

function now(): string {
  return new Date().toISOString();
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};