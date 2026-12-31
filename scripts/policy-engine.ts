//
// Policy Engine — gouvernance runtime (Policy-as-Code).
//
// Lit les politiques YAML depuis `docs/policies/*.yaml`, les évalue à
// l'exécution et renvoie une décision parmi :
//   - `allow`             : action autorisée ;
//   - `deny`              : action refusée ;
//   - `require_approval`  : action soumise à approbation humaine.
//
// Utilisable dans le daemon d'automation, le responder, les scripts CI/CD.
// Dégradation silencieuse si le dossier de politiques est absent (aucune
// politique → `allow` par défaut).
//
// Structure YAML supportée :
//   id: policy-id
//   name: "Description"
//   condition: "expression"   # CEL-like / match simple, truthy → politique applicable
//   effect: allow | deny | require_approval
//   priority: 100
//   # champs libres (max, require, deny, …) injectés dans le contexte d'évaluation
//

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type Decision = "allow" | "deny" | "require_approval";

export interface Policy {
  /** Identifiant unique de la politique. */
  id: string;
  /** Libellé humain. */
  name: string;
  /** Expression évaluée contre le contexte (+ champs de la politique). */
  condition?: string;
  /** Effet appliqué si la condition est vraie. */
  effect: Decision;
  /** Priorité (plus haut = plus important). */
  priority: number;
  /** Champs libres injectés dans le contexte d'évaluation. */
  [cle: string]: unknown;
}

export interface ResultatEvaluation {
  /** Décision finale. */
  decision: Decision;
  /** Raison (nom de la politique déclenchante ou message par défaut). */
  reason: string;
  /** Identifiants des politiques applicables (triées par priorité décroissante). */
  policies: string[];
}

/* ------------------------------------------------------------------ */
/* Parsing YAML minimal (sous-ensemble plat key: value)                */
/* ------------------------------------------------------------------ */

/** Parse un YAML plat (pas d'imbrication) en objet brut. */
function parserYamlPlat(texte: string): Record<string, unknown> {
  const resultat: Record<string, unknown> = {};
  for (const brut of texte.split(/\r?\n/)) {
    const ligne = brut.trim();
    if (ligne === "" || ligne.startsWith("#")) continue;
    // Support des listes simples "- item" : ignorées (non utilisées ici).
    if (ligne.startsWith("- ")) continue;
    const idx = ligne.indexOf(":");
    if (idx === -1) continue;
    const cle = ligne.slice(0, idx).trim();
    if (cle === "") continue;
    let valeur = ligne.slice(idx + 1).trim();
    // Commentaire en fin de ligne (hors chaînes entre guillemets).
    if (!valeur.startsWith('"') && !valeur.startsWith("'")) {
      const dièse = valeur.indexOf(" #");
      if (dièse !== -1) valeur = valeur.slice(0, dièse).trim();
    }
    if (valeur.startsWith('"') && valeur.endsWith('"') && valeur.length >= 2) {
      // YAML double-quoted : traiter les séquences d'échappement.
      valeur = valeur
        .slice(1, -1)
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\\\");
    } else if (valeur.startsWith("'") && valeur.endsWith("'") && valeur.length >= 2) {
      // YAML single-quoted : seul '' est un échappement.
      valeur = valeur.slice(1, -1).replace(/''/g, "'");
    }
    if (valeur === "true") resultat[cle] = true;
    else if (valeur === "false") resultat[cle] = false;
    else if (valeur === "null" || valeur === "~" || valeur === "") resultat[cle] = null;
    else if (/^-?\d+(\.\d+)?$/.test(valeur)) resultat[cle] = Number(valeur);
    else resultat[cle] = valeur;
  }
  return resultat;
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                      */
/* ------------------------------------------------------------------ */

function normaliserPolitique(brut: Record<string, unknown>): Policy | null {
  const id = typeof brut.id === "string" ? brut.id : "";
  if (id === "") return null;
  const nom = typeof brut.name === "string" ? brut.name : id;
  const priorite = typeof brut.priority === "number" ? brut.priority : 0;
  let effect: Decision = "allow";
  if (brut.effect === "deny" || brut.effect === "require_approval" || brut.effect === "allow") {
    effect = brut.effect as Decision;
  } else if (brut.deny === true) {
    effect = "deny";
  } else if (brut.require === true) {
    effect = "require_approval";
  }
  const condition = typeof brut.condition === "string" ? brut.condition : undefined;
  const politique: Policy = {
    id,
    name: nom,
    condition,
    effect,
    priority: priorite,
  };
  // Copie des champs libres (max, require, deny, …) pour l'évaluation.
  for (const [cle, val] of Object.entries(brut)) {
    if (cle === "id" || cle === "name" || cle === "condition" || cle === "effect" || cle === "priority") continue;
    politique[cle] = val;
  }
  return politique;
}

/* ------------------------------------------------------------------ */
/* Évaluation de condition (CEL-like / match simple)                 */
/* ------------------------------------------------------------------ */

function evaluerCondition(condition: string | undefined, portee: Record<string, unknown>): boolean {
  if (!condition || condition.trim() === "") return true;
  const clefs = Object.keys(portee);
  const valeurs = clefs.map((k) => portee[k]);
  try {
    const fn = new Function(...clefs, `"use strict"; return !!(${condition});`);
    return Boolean(fn(...valeurs));
  } catch {
    // Condition illisible → politique non applicable (dégradation silencieuse).
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Moteur                                                             */
/* ------------------------------------------------------------------ */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class PolicyEngine {
  private politiques: Policy[] = [];
  private charge = false;

  /** Dossier contenant les politiques YAML. */
  private dossierPolitiques(): string {
    const candidats = [
      path.resolve(process.cwd(), "docs", "policies"),
      path.resolve(__dirname, "..", "docs", "policies"),
    ];
    for (const c of candidats) {
      try {
        if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return c;
      } catch {
        /* ignore */
      }
    }
    return candidats[0];
  }

  /** (Re)charge les politiques depuis le disque. */
  recharger(): void {
    const dossier = this.dossierPolitiques();
    const chargees: Policy[] = [];
    let fichiers: string[] = [];
    try {
      fichiers = fs
        .readdirSync(dossier)
        .filter((f) => /\.ya?ml$/i.test(f))
        .sort();
    } catch {
      fichiers = [];
    }
    for (const fichier of fichiers) {
      try {
        const texte = fs.readFileSync(path.join(dossier, fichier), "utf-8");
        const brut = parserYamlPlat(texte);
        const politique = normaliserPolitique(brut);
        if (politique) chargees.push(politique);
      } catch {
        // Fichier illisible → ignoré (dégradation silencieuse).
      }
    }
    this.politiques = chargees;
    this.charge = true;
  }

  /** Liste les politiques chargées (lecture seule). */
  listerPolitiques(): readonly Policy[] {
    if (!this.charge) this.recharger();
    return this.politiques;
  }

  /**
   * Évalue une action dans un contexte donné.
   *
   * @param action  Nom de l'action (ex. "push", "write", "spawn-agent").
   * @param context Données contextuelles (variables utilisables dans les conditions).
   */
  evaluate(action: string, context: Record<string, unknown> = {}): ResultatEvaluation {
    if (!this.charge) this.recharger();
    const porteeBase: Record<string, unknown> = { action, ...context };

    const applicables: Policy[] = [];
    for (const politique of this.politiques) {
      const portee = { ...porteeBase, ...politique };
      if (evaluerCondition(politique.condition, portee)) {
        applicables.push(politique);
      }
    }
    // Tri par priorité décroissante (puis par id pour stabilité).
    applicables.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.id.localeCompare(b.id);
    });

    const ids = applicables.map((p) => p.id);

    if (applicables.length === 0) {
      return {
        decision: "allow",
        reason: "Aucune politique applicable — autorisé par défaut.",
        policies: [],
      };
    }

    // `deny` l'emporte, puis `require_approval`, puis `allow`.
    const denis = applicables.filter((p) => p.effect === "deny");
    if (denis.length > 0) {
      const declencheur = denis[0];
      return {
        decision: "deny",
        reason: declencheur.name || declencheur.id,
        policies: ids,
      };
    }
    const approbations = applicables.filter((p) => p.effect === "require_approval");
    if (approbations.length > 0) {
      const declencheur = approbations[0];
      return {
        decision: "require_approval",
        reason: declencheur.name || declencheur.id,
        policies: ids,
      };
    }
    const premier = applicables[0];
    return {
      decision: "allow",
      reason: premier.name || premier.id,
      policies: ids,
    };
  }
}

/** Instance partagée (singleton) pour l'ensemble du process. */
export const policyEngine = new PolicyEngine();

/* ------------------------------------------------------------------ */
/* CLI (test manuel)                                                  */
/* ------------------------------------------------------------------ */

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const action = args[0] ?? "push";
  const contexte: Record<string, unknown> = {};
  for (const arg of args.slice(1)) {
    const [k, v] = arg.split("=");
    if (k) {
      if (v === "true") contexte[k] = true;
      else if (v === "false") contexte[k] = false;
      else if (v !== undefined && /^-?\d+(\.\d+)?$/.test(v)) contexte[k] = Number(v);
      else if (v !== undefined) contexte[k] = v;
    }
  }
  const resultat = policyEngine.evaluate(action, contexte);
  console.log(JSON.stringify(resultat, null, 2));
}

const cheminModule = fileURLToPath(import.meta.url);
const cheminLance = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (cheminLance && cheminLance === cheminModule) {
  main().catch((e) => {
    console.error("[policy-engine] échec :", e);
    process.exit(1);
  });
}
