import { readdirSync, readFileSync, statSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API_DIR = join(ROOT, "src", "app", "api");
function walk(dir){ let out=[]; for(const e of readdirSync(dir,{withFileTypes:true})){ const p=join(dir,e.name); if(e.isDirectory()) out=out.concat(walk(p)); else if(e.name==="route.ts") out.push(p);} return out; }
const files = walk(API_DIR);
const bad=[];
for(const f of files){ const s=readFileSync(f,"utf8"); const hasMethod=/export\s+async\s+function\s+(POST|PATCH|PUT)\b/.test(s); const hasVal=s.includes("validerCorps"); if(hasMethod && !hasVal) bad.push(f.replace(ROOT+"\\","")); }
console.log("Scan routes POST/PATCH/PUT sans validerCorps");
console.log("Fichiers:", files.length);
for(const b of bad) console.log("WARN:", b);
console.log(bad.length?"FAIL":"PASS");
process.exit(0);