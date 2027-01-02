/**
 * eta-calcul.ts — Calculateur de fourchette ETA MidasERP (RSI9/RSI11)
 * Projet : MidasERP
 * Usage :
 *   npx.cmd tsx scripts/eta-calcul.ts --type <type> [--fichiers N] [--qa-globale] [--parallele M] [--risque-modele] [--rejet-push]
 *
 * SOURCE : docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX
 * Références : directive n°10 (master-directives.md) ; §11.14 (coord-protocol.md) ; règles E1-E8.
 *
 * Sortie : type, calcul détaillé, fourchette [optimale, probable] (minutes),
 * rappel E7 ("consigner ETA_decl/reel/écart à la fin").
 *
 * Conception :
 * - Table de base embarquée en constantes TS miroir de la matrice (pas de parsing markdown fragile).
 * - Coefficients appliqués explicitement et tracés dans la sortie.
 * - Type inconnu -> liste des types valides + exit 1.
 * - Aucune dépendance externe.
 */

type TypeId =
  | "audit-borne"
  | "audit-large"
  | "fix-chirurgical"
  | "fix-multi-qa"
  | "ops-git-sensibles"
  | "docs-gouvernance"
  | "integration-push"
  | "tutoriels-guides"
  | "rsi-revalidation"
  | "diagnostic-urgence";

interface TypeDef {
  id: TypeId;
  label: string;
  aliases: string[];
  baseOpt: number;
  baseProb: number;
  nObs: number;
  confiance: number;
  notes: string;
}

// SOURCE : docs/eta-matrice-calibration.md v1.0 — Tableau 1 (base par type)
const TYPES: TypeDef[] = [
  {
    id: "audit-borne",
    label: "Audit lecture-seule <=20 fichiers (borne)",
    aliases: ["audit borne", "audit-borne", "audit_borne", "audit"],
    baseOpt: 15,
    baseProb: 25,
    nObs: 3,
    confiance: 0.90,
    notes: "Réel observé 25-35 min (RSI6b ~25, RSI6c ~35, RSI7b ~30).",
  },
  {
    id: "audit-large",
    label: "Audit lecture-seule large multi-zones",
    aliases: ["audit large", "audit-large", "audit_large"],
    baseOpt: 25,
    baseProb: 40,
    nObs: 1,
    confiance: 0.70,
    notes: "Réel observé ~35 min (RSI6a). Provisoire (N=1).",
  },
  {
    id: "fix-chirurgical",
    label: "Fix chirurgical <=5 fichiers sans QA globale",
    aliases: ["fix chirurgical", "fix-chirurgical", "fix_chirurgical", "chirurgical"],
    baseOpt: 15,
    baseProb: 30,
    nObs: 1,
    confiance: 0.65,
    notes: "Réel observé ~25 min (hardening rsi-loop). Provisoire (N=1).",
  },
  {
    id: "fix-multi-qa",
    label: "Fix multi >5 fichiers avec QA globale",
    aliases: ["fix multi", "fix-multi", "fix_multi", "fix multi qa", "fix-multi-qa"],
    baseOpt: 45,
    baseProb: 70,
    nObs: 3,
    confiance: 0.75,
    notes: "Réel observé 45-55 min (FIX-UI ~45, FIX-INFRA ~50, FIX-CONFIG ~55).",
  },
  {
    id: "ops-git-sensibles",
    label: "Ops git sensibles (branches/stashes/refs/destructif)",
    aliases: ["ops git sensibles", "ops-git", "ops_git", "ops-git-sensibles", "git-sensibles", "ops git"],
    baseOpt: 40,
    baseProb: 60,
    nObs: 1,
    confiance: 0.70,
    notes: "Réel observé ~75 min (RSI7a, 2 rounds). Multiplicateur ×1.5-2.5 DÉJÀ intégré à la base ; ne pas double-compter sauf incident supplémentaire.",
  },
  {
    id: "docs-gouvernance",
    label: "Docs/gouvernance + R19",
    aliases: ["docs", "docs-gouvernance", "docs_gouvernance", "gouvernance", "docs/gouvernance"],
    baseOpt: 25,
    baseProb: 40,
    nObs: 1,
    confiance: 0.70,
    notes: "Réel observé ~30 min (RSI8). Provisoire (N=1).",
  },
  {
    id: "integration-push",
    label: "Intégration/push/alignement",
    aliases: ["integration", "integration-push", "integration_push", "push", "alignement", "intégration/push/alignement"],
    baseOpt: 20,
    baseProb: 30,
    nObs: 0,
    confiance: 0.50,
    notes: "Provisoire (N=0) — se calibrera aux premières mesures.",
  },
  {
    id: "tutoriels-guides",
    label: "Tutoriels/guides ops",
    aliases: ["tutoriels", "tutoriels-guides", "guides", "tuto", "tutoriels/guides ops"],
    baseOpt: 30,
    baseProb: 45,
    nObs: 0,
    confiance: 0.50,
    notes: "Provisoire (N=0).",
  },
  {
    id: "rsi-revalidation",
    label: "RSI re-validation",
    aliases: ["rsi", "rsi-revalidation", "rsi_revalidation", "revalidation", "rsi re-validation"],
    baseOpt: 30,
    baseProb: 40,
    nObs: 1,
    confiance: 0.60,
    notes: "Réel observé ~40 min (RSI5). Provisoire (N=1).",
  },
  {
    id: "diagnostic-urgence",
    label: "Diagnostic/réparation urgence",
    aliases: ["diagnostic", "urgence", "diagnostic-urgence", "diagnostic_urgence", "diagnostic/réparation urgence", "reparation urgence"],
    baseOpt: 15,
    baseProb: 30,
    nObs: 1,
    confiance: 0.65,
    notes: "Réel observé ~20 min (réparation UU). Provisoire (N=1).",
  },
];

interface ParsedArgs {
  type?: string;
  fichiers?: number;
  qaGlobale: boolean;
  parallele?: number;
  risqueModele: boolean;
  rejetPush: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = { qaGlobale: false, risqueModele: false, rejetPush: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") { out.help = true; continue; }
    if (a === "--qa-globale" || a === "--qa_globale") { out.qaGlobale = true; continue; }
    if (a === "--risque-modele" || a === "--risque_modele" || a === "--risque-quota") { out.risqueModele = true; continue; }
    if (a === "--rejet-push" || a === "--rejet_push" || a === "--stop") { out.rejetPush = true; continue; }
    if (a === "--type") { out.type = argv[++i]; continue; }
    if (a.startsWith("--type=")) { out.type = a.slice("--type=".length); continue; }
    if (a === "--fichiers") { out.fichiers = Number(argv[++i]); continue; }
    if (a.startsWith("--fichiers=")) { out.fichiers = Number(a.slice("--fichiers=".length)); continue; }
    if (a === "--parallele") { out.parallele = Number(argv[++i]); continue; }
    if (a.startsWith("--parallele=")) { out.parallele = Number(a.slice("--parallele=".length)); continue; }
  }
  return out;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function resolveType(input: string): TypeDef | undefined {
  const n = normalize(input);
  for (const t of TYPES) {
    if (t.aliases.some((a) => normalize(a) === n)) return t;
  }
  for (const t of TYPES) {
    if (normalize(t.id) === n) return t;
  }
  const hits = TYPES.filter((t) =>
    t.aliases.some((a) => n.includes(normalize(a)) || normalize(a).includes(n)),
  );
  if (hits.length === 1) return hits[0];
  return undefined;
}

function fmtRange(opt: number, prob: number): string {
  return `[${opt}, ${prob}] min`;
}

function printUsage(): void {
  console.log("Usage: npx.cmd tsx scripts/eta-calcul.ts --type <type> [--fichiers N] [--qa-globale] [--parallele M] [--risque-modele] [--rejet-push]");
  console.log("");
  console.log("Types valides (id | aliases principaux):");
  for (const t of TYPES) {
    const prov = t.nObs === 0 ? " [PROVISOIRE N=0]" : t.nObs === 1 ? " [provisoire N=1]" : "";
    console.log(`  - ${t.id.padEnd(20)} ${fmtRange(t.baseOpt, t.baseProb).padEnd(14)} ${t.label}${prov}`);
  }
  console.log("");
  console.log("Coefficients (Tableau 2, matrice v1.0):");
  console.log("  --fichiers N      +5 min / 10 fichiers au-dela de 20 (sur prob ; +50% sur opt)");
  console.log("  --qa-globale      +10 min sur borne probable (QA globale 1600+ tests)");
  console.log("  --parallele M     wall-clock = base * [1.2,1.5] + [10,20] coordination (M membres, base=1 membre)");
  console.log("  --risque-modele   plafond x2-x3 en RISQUE uniquement (jamais nominal)");
  console.log("  --rejet-push      +[10,20] min par incident coordination/STOP/push rejeté (cumulable: répéter le flag = 1 incident)");
  console.log("");
  console.log("SOURCE: docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX.");
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.type) {
    printUsage();
    if (!args.type && !args.help) {
      console.error("\nErreur: --type est requis.");
      process.exit(1);
    }
    process.exit(0);
  }

  const typeDef = resolveType(args.type);
  if (!typeDef) {
    console.error(`Erreur: type inconnu: "${args.type}"`);
    console.error("");
    printUsage();
    process.exit(1);
  }

  // Base
  let opt = typeDef.baseOpt;
  let prob = typeDef.baseProb;
  const steps: string[] = [];
  steps.push(`Base (Tableau 1) "${typeDef.label}" : ${fmtRange(typeDef.baseOpt, typeDef.baseProb)} (N=${typeDef.nObs}, confiance=${typeDef.confiance.toFixed(2)})`);

  // Coeff: fichiers > 20 => +5 min / 10 fichiers au-dela de 20 sur prob ; +50% sur opt
  if (typeof args.fichiers === "number" && Number.isFinite(args.fichiers)) {
    const n = Math.max(0, Math.floor(args.fichiers));
    steps.push(`Volume fichiers : N=${n}`);
    if (n > 20) {
      const extraBlocks = Math.ceil((n - 20) / 10); // par tranche de 10 au-dela de 20
      const addProb = extraBlocks * 5;
      const addOpt = Math.ceil(addProb * 0.5);
      opt += addOpt;
      prob += addProb;
      steps.push(`  -> +${addOpt}/+${addProb} min (+5 min/10 fichiers au-dela de 20 ; opt=50% du prob) => ${fmtRange(opt, prob)}`);
    } else {
      steps.push(`  -> aucun surcoût volume (<=20 fichiers)`);
    }
  }

  // Coeff: QA globale +10 min sur borne probable
  if (args.qaGlobale) {
    prob += 10;
    steps.push(`QA globale 1600+ tests : +10 min sur borne probable => ${fmtRange(opt, prob)}`);
  }

  // Coeff: vague parallèle (M membres) => wall-clock = base * [1.2,1.5] + [10,20]
  if (typeof args.parallele === "number" && Number.isFinite(args.parallele) && args.parallele > 1) {
    const m = Math.floor(args.parallele);
    const optBefore = opt;
    const probBefore = prob;
    const optPar = Math.ceil(optBefore * 1.2 + 10);
    const probPar = Math.ceil(probBefore * 1.5 + 20);
    steps.push(`Vague parallèle M=${m} membres (base traitée comme max membre) : wall-clock = max(membres)*[1.2,1.5] + [10,20] coordination`);
    steps.push(`  -> opt: ceil(${optBefore}*1.2 + 10)=${optPar} ; prob: ceil(${probBefore}*1.5 + 20)=${probPar} => ${fmtRange(optPar, probPar)}`);
    steps.push(`  (JAMAIS la somme des membres ; fourchette wall-clock)`);
    opt = optPar;
    prob = probPar;
  } else if (typeof args.parallele === "number" && args.parallele <= 1) {
    steps.push(`Vague parallèle M=${args.parallele} : ignoré (<=1, pas de surcoût coordination).`);
  }

  // Coeff: rejet push / STOP +[10,20]
  if (args.rejetPush) {
    opt += 10;
    prob += 20;
    steps.push(`Incident coordination (STOP / push rejeté / rework) : +[10,20] min => ${fmtRange(opt, prob)}`);
  }

  // Coeff: risque modèle x2-x3 (RISQUE uniquement, jamais nominal)
  let riskOpt = opt;
  let riskProb = prob;
  if (args.risqueModele) {
    riskOpt = opt * 2;
    riskProb = prob * 3;
    steps.push(`Risque modèle/quota (429/timeout/provider) : plafond x2-x3 en RISQUE UNIQUEMENT => risque ${fmtRange(riskOpt, riskProb)} (nominal inchangé ${fmtRange(opt, prob)})`);
  }

  // Note ops git sensibles
  if (typeDef.id === "ops-git-sensibles") {
    steps.push(`Note : multiplicateur ×1.5-2.5 DÉJÀ intégré au type "Ops git sensibles" ; ne pas double-compter sauf incident supplémentaire.`);
  }

  // Output
  console.log("=== ETA CALCUL — MidasERP (RSI9/RSI11) ===");
  console.log(`Type        : ${typeDef.id} — ${typeDef.label}`);
  console.log(`SOURCE      : docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX`);
  console.log("");
  console.log("Calcul détaillé :");
  for (const s of steps) console.log(`  - ${s}`);
  console.log("");
  console.log(`ETA nominal : ${fmtRange(opt, prob)}`);
  if (args.risqueModele) {
    console.log(`ETA risque  : ${fmtRange(riskOpt, riskProb)} (plafond x2-x3, INCERTITUDE EXOGÈNE — ne pas utiliser comme nominal)`);
  }
  console.log("");
  console.log("Rappel E7 : consigner `ETA_decl=[optimale,probable] reel=R écart=%` à la fin de la mission (bus/finding).");
  console.log("Règle U4 : écart > ±50% (réel vs borne probable) => revue de matrice obligatoire.");
  console.log("");
  console.log(`ETA_decl=${fmtRange(opt, prob)} base=${typeDef.id}${args.fichiers ? ` fichiers=${args.fichiers}` : ""}${args.qaGlobale ? " +QA-globale" : ""}${args.parallele && args.parallele > 1 ? ` parallele=${args.parallele}` : ""}${args.rejetPush ? " +incident" : ""}${args.risqueModele ? " (risque x2-x3 annonce)" : ""}`);
}

main();
