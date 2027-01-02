#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

function parseEnvExample(path) {
  const text = readFileSync(path, "utf-8");
  const vars = new Set();
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^([A-Z_][A-Z0-9_]*)=/);
    if (m) vars.add(m[1]);
  }
  return vars;
}

function parseCompose(path) {
  const text = readFileSync(path, "utf-8");
  const vars = new Set();
  // Match KEY: value lines under environment blocks
  const regex = /^\s*([A-Z_][A-Z0-9_]*)\s*:/gm;
  let m;
  while ((m = regex.exec(text)) !== null) {
    vars.add(m[1]);
  }
  return vars;
}

function parseProvisionner(path) {
  const text = readFileSync(path, "utf-8");
  const vars = new Set();
  // Match VAR= or VAR="${VAR:-}" etc at top of script (export-like assignments)
  const lines = text.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("#") || trimmed === "") continue;
    // Pattern: VAR="${VAR:-}" or VAR="..." or VAR=...
    const m = trimmed.match(/^([A-Z_][A-Z0-9_]*)=/);
    if (m) vars.add(m[1]);
  }
  return vars;
}

const envExample = parseEnvExample(join(__dirname, "../.env.example"));
const composeYml = parseCompose(join(__dirname, "../docker-compose.yml"));
const composeProd = parseCompose(join(__dirname, "../docker-compose.prod.yml"));
const provisionner = parseProvisionner(join(__dirname, "../scripts/provisionner-client.sh"));

const allCompose = new Set([...composeYml, ...composeProd]);

const missing = [...envExample].filter(
  (v) => !allCompose.has(v) && !provisionner.has(v)
);

if (missing.length === 0) {
  console.log("✅ Toutes les variables d'environnement de .env.example sont référencées dans docker-compose.yml, docker-compose.prod.yml et provisionner-client.sh");
} else {
  console.log("⚠️ Variables manquantes dans docker-compose ou provisionner :");
  for (const v of missing) console.log(`  - ${v}`);
}

process.exit(0);