#!/usr/bin/env node
// check-docker-env.mjs
// Compare .env.example with docker-compose.yml and docker-compose.prod.yml
// and produce a report, then exit 0.

import { readFile } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Helper: parse a .env file, returning a Set of variable names (before '=')
async function parseEnvFile(filePath) {
  try {
    const content = await readFile(filePath, "utf-8");
    const keys = new Set();
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (key) keys.add(key);
    }
    return keys;
  } catch {
    return null; // file not found or error
  }
}

// Helper: parse docker-compose.yml (or prod) and extract environment variable names.
// We look for top-level 'environment:' sections that may contain:
//   - "KEY=VALUE" strings
//   - "KEY:" (yaml mapping)
//   - "- KEY=" (list item under environment)
// For simplicity, we scan lines for patterns KEY(:=|=) under an 'environment' block.
async function parseComposeEnv(filePath) {
  try {
    const content = await readFile(filePath, "utf-8");
    const vars = new Set();
    const lines = content.split(/\r?\n/);
    let inEnvironment = false;
    for (const line of lines) {
      const lowered = line.toLowerCase().trim();
      if (lowered.startsWith("environment:")) {
        inEnvironment = true;
        continue;
      }
      if (inEnvironment) {
        // Strip leading bullet list marker "- " if present, to allow matching KEY= or KEY:
        let workingLine = line;
        if (workingLine.startsWith("- ")) {
          workingLine = workingLine.slice(2);
        }
        // Match KEY=VALUE, KEY: or KEY: VALUE patterns (env vars only: UPPER_SNAKE_CASE)
        const match = workingLine.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)(?::|=)/);
        if (match && /^[A-Z][A-Z0-9_]+$/.test(match[1])) {
          vars.add(match[1]);
        }
        // stop if we hit a new top-level key (no leading whitespace, not a hyphen list, not a comment)
        if (!line.startsWith(" ") && !line.startsWith("\t") && !line.startsWith("-") && line && !line.startsWith("#")) {
          inEnvironment = false;
        }
      }
    }
    return vars;
  } catch {
    return null;
  }
}

// Main
async function main() {
  const envExamplePath = join(PROJECT_ROOT, ".env.example");
  const composePath = join(PROJECT_ROOT, "docker-compose.yml");
  const composeProdPath = join(PROJECT_ROOT, "docker-compose.prod.yml");

  const envExampleVars = await parseEnvFile(envExamplePath);
  const composeVars = await parseComposeEnv(composePath);
  const composeProdVars = await parseComposeEnv(composeProdPath);

  console.log("=== .env.example variables ===");
  if (envExampleVars === null) {
    console.log("(file not found or empty)");
  } else {
    for (const k of envExampleVars) {
      console.log(k);
    }
  }

  console.log("\n=== docker-compose.yml variables ===");
  if (composeVars === null) {
    console.log("(file not found or empty)");
  } else {
    for (const k of composeVars) {
      console.log(k);
    }
  }

  console.log("\n=== docker-compose.prod.yml variables ===");
  if (composeProdVars === null) {
    console.log("(file not found or empty)");
  } else {
    for (const k of composeProdVars) {
      console.log(k);
    }
  }

  // Compute differences
  const exampleSet = envExampleVars !== null ? new Set(envExampleVars) : new Set();
  const composeSet = composeVars !== null ? composeVars : new Set();
  const prodSet = composeProdVars !== null ? composeProdVars : new Set();

  console.log("\n--- Differences ---");
  // Variables in .env.example but missing from compose
  const missingFromCompose = [...exampleSet].filter(v => !composeSet.has(v));
  if (missingFromCompose.length) {
    console.log(`Missing in docker-compose.yml: ${missingFromCompose.join(", ")}`);
  } else {
    console.log("Missing in docker-compose.yml: none");
  }

  const missingFromProd = [...exampleSet].filter(v => !prodSet.has(v));
  if (missingFromProd.length) {
    console.log(`Missing in docker-compose.prod.yml: ${missingFromProd.join(", ")}`);
  } else {
    console.log("Missing in docker-compose.prod.yml: none");
  }

  // Variables in compose but not in .env.example
  const extraInCompose = [...composeSet].filter(v => !exampleSet.has(v));
  if (extraInCompose.length) {
    console.log(`Extra in docker-compose.yml: ${extraInCompose.join(", ")}`);
  } else {
    console.log("Extra in docker-compose.yml: none");
  }

  const extraInProd = [...prodSet].filter(v => !exampleSet.has(v));
  if (extraInProd.length) {
    console.log(`Extra in docker-compose.prod.yml: ${extraInProd.join(", ")}`);
  } else {
    console.log("Extra in docker-compose.prod.yml: none");
  }

  // Exit 0
  process.exit(0);
}

main().catch(err => {
  console.error("Error:", err);
  process.exit(0); // still exit 0 as requested
});
