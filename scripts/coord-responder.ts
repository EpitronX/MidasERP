// coord-responder.ts — Répondeur automatique coordination
// Projet : MidasERP

import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export interface TaskResult {
  id: string;
  status: "ok" | "ko" | "pending";
  message?: string;
}

export function respond(taskId: string, status: TaskResult["status"], message?: string): TaskResult {
  return { id: taskId, status, message };
}

export function isHealthy(results: TaskResult[]): boolean {
  return results.every((r) => r.status === "ok");
}

function isMainModule(): boolean {
  const scriptPath = process.argv[1];
  if (!scriptPath) return false;
  return resolve(scriptPath) === resolve(fileURLToPath(import.meta.url));
}

if (isMainModule()) {
  const r = respond("demo", "ok", "Coordination opérationnelle");
  console.log(JSON.stringify(r));
}
