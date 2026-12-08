import fs from "node:fs";
import path from "node:path";

/**
 * Print a hook decision object as single-line JSON and exit cleanly.
 * @param {Record<string, unknown>} payload
 */
function respond(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

/**
 * Resolve the current git branch by walking up to .git/HEAD without spawning subprocesses.
 * @param {string} cwd
 * @returns {string}
 */
function getGitBranch(cwd) {
  let dir = path.resolve(cwd);
  while (true) {
    const dotGit = path.join(dir, ".git");
    if (fs.existsSync(dotGit)) {
      try {
        let gitDir = dotGit;
        if (fs.statSync(dotGit).isFile()) {
          const match = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotGit, "utf8"));
          if (match) {
            gitDir = path.resolve(dir, match[1].trim());
          }
        }
        const head = fs.readFileSync(path.join(gitDir, "HEAD"), "utf8").trim();
        const refMatch = /^ref:\s*refs\/heads\/(.+)$/.exec(head);
        return refMatch ? refMatch[1] : "";
      } catch {
        return "";
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return "";
    }
    dir = parent;
  }
}

function main() {
  let input;
  try {
    const raw = fs.readFileSync(0, "utf8");
    input = JSON.parse(raw);
  } catch {
    respond({ decision: "allow" });
    return;
  }

  const cwd = input?.cwd || process.cwd();
  const cmd = String(input?.toolCall?.args?.CommandLine ?? "");
  if (!cmd) {
    respond({ decision: "allow" });
    return;
  }

  const branch = getGitBranch(cwd);

  // Deny rules: catastrophic filesystem, database, or git history commands.
  const destructiveRm =
    /\brm\s+-(?:[a-zA-Z]*r[a-zA-Z]*f|[a-zA-Z]*f[a-zA-Z]*r)[a-zA-Z]*\s+(?:\/|~|\$HOME|\*|\.(?:\/)?)(?:\s|$)/;
  if (destructiveRm.test(cmd)) {
    respond({
      decision: "deny",
      reason: "Blocked destructive 'rm -rf' command targeting a broad or critical path.",
    });
    return;
  }

  const destructivePrismaReset = /\bprisma\s+migrate\s+reset\b.*(?:\s|^)(?:--force|-f)(?:\s|$)/i;
  if (destructivePrismaReset.test(cmd)) {
    respond({
      decision: "deny",
      reason: "Blocked 'prisma migrate reset --force' to prevent accidental data loss.",
    });
    return;
  }

  const hasForcePush = /\bgit\s+push\b.*\s(?:--force(?:-with-lease)?|-f)(?:\s|$)/.test(cmd);
  if (hasForcePush && (branch === "main" || /\bmain\b/.test(cmd))) {
    respond({
      decision: "deny",
      reason: "Blocked force push targeting branch 'main'.",
    });
    return;
  }

  if (branch === "main" && /\bgit\s+reset\s+--hard\b/.test(cmd)) {
    respond({
      decision: "deny",
      reason: "Blocked 'git reset --hard' while on branch 'main'.",
    });
    return;
  }

  // Escalation rules: require explicit confirmation for commits/pushes on main.
  if (branch === "main" && /\bgit\s+(?:commit|push)\b/.test(cmd)) {
    respond({
      decision: "force_ask",
      reason: "Currently on branch 'main'. Confirm before committing or pushing directly to 'main'.",
    });
    return;
  }

  respond({ decision: "allow" });
}

main();
