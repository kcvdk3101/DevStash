#!/usr/bin/env node
// Static risk scan for the Prisma schema and migration SQL. Zero dependencies, no subprocesses.
// Usage: node .agents/skills/prisma-migration/scripts/check-prisma.mjs [--strict] [--all] [--prisma-dir <path>]
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const scanAll = args.includes("--all");
const dirFlagIdx = args.indexOf("--prisma-dir");
const prismaDirArg = dirFlagIdx !== -1 && args[dirFlagIdx + 1] ? args[dirFlagIdx + 1] : "apps/api/prisma";

const prismaDir = path.resolve(prismaDirArg);
const schemaPath = path.join(prismaDir, "schema.prisma");
const migrationsDir = path.join(prismaDir, "migrations");

let warnings = 0;
const ok = (msg) => console.log(`[OK]   ${msg}`);
const info = (msg) => console.log(`[INFO] ${msg}`);
const warn = (msg) => {
  warnings += 1;
  console.log(`[WARN] ${msg}`);
};

/**
 * Split a SQL statement by top-level commas (ignoring commas inside parentheses such as DECIMAL(10, 2)).
 * @param {string} stmt
 * @returns {string[]}
 */
function splitTopLevelCommas(stmt) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < stmt.length; i += 1) {
    const ch = stmt[i];
    if (ch === "(") depth += 1;
    else if (ch === ")" && depth > 0) depth -= 1;
    else if (ch === "," && depth === 0) {
      parts.push(stmt.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(stmt.slice(start));
  return parts;
}

if (!fs.existsSync(schemaPath)) {
  console.error(`[FAIL] Schema not found: ${schemaPath} (run from the repo root)`);
  process.exit(2);
}

const schema = fs.readFileSync(schemaPath, "utf8");

if (/provider\s*=\s*"postgresql"/.test(schema)) ok('datasource provider is "postgresql"');
else warn('datasource provider is not "postgresql"');

const models = [...schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)];
for (const [, name, body] of models) {
  const indexes = (body.match(/@@index|@@unique|@unique|@id/g) || []).length;
  ok(`model ${name}: ${indexes} index/key marker(s)`);
}

const leftoverDbs = fs.readdirSync(prismaDir).filter((f) => f.endsWith(".db"));
if (leftoverDbs.length > 0) info(`obsolete SQLite file(s) in prisma/: ${leftoverDbs.join(", ")}`);
else ok("no leftover SQLite .db files");

const risky = [
  { re: /\bDROP\s+TABLE\b/i, msg: "DROP TABLE" },
  { re: /\bDROP\s+COLUMN\b/i, msg: "DROP COLUMN" },
  { re: /\bTRUNCATE\b/i, msg: "TRUNCATE" },
  { re: /\bALTER\s+COLUMN\b[^;]*\bTYPE\b/i, msg: "ALTER COLUMN ... TYPE" },
];

if (!fs.existsSync(migrationsDir)) {
  warn("migrations directory not found");
} else {
  const folders = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  if (folders.length === 0) {
    warn("no migrations found");
  } else {
    const targetFolders = scanAll ? folders : [folders[folders.length - 1]];
    ok(`${folders.length} migration(s) found (scanning ${scanAll ? "all" : `latest: ${targetFolders[0]}`})`);

    for (const folder of targetFolders) {
      const sqlPath = path.join(migrationsDir, folder, "migration.sql");
      if (!fs.existsSync(sqlPath)) {
        warn(`${folder}: missing migration.sql`);
        continue;
      }
      const sql = fs.readFileSync(sqlPath, "utf8");
      for (const { re, msg } of risky) {
        if (re.test(sql)) warn(`${folder}: contains ${msg}`);
      }
      for (const stmt of sql.split(";")) {
        for (const clause of splitTopLevelCommas(stmt)) {
          if (/\bADD\s+COLUMN\b/i.test(clause) && /\bNOT\s+NULL\b/i.test(clause) && !/\bDEFAULT\b/i.test(clause)) {
            warn(`${folder}: ADD COLUMN ... NOT NULL without DEFAULT -> ${clause.trim().slice(0, 80)}`);
          }
        }
      }
    }
  }
}

console.log(warnings === 0 ? "\nResult: no issues found." : `\nResult: ${warnings} warning(s).`);
process.exit(strict && warnings > 0 ? 1 : 0);
