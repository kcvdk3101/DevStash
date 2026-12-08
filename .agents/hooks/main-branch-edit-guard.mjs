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
 * Resolve repository root and current branch by walking up to .git/HEAD without spawning subprocesses.
 * @param {string} cwd
 * @returns {{ repoRoot: string, branch: string }}
 */
function getGitContext(cwd) {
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
        return { repoRoot: dir, branch: refMatch ? refMatch[1] : "" };
      } catch {
        return { repoRoot: dir, branch: "" };
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return { repoRoot: cwd, branch: "" };
    }
    dir = parent;
  }
}

/**
 * Resolve symlinks even when the target path or its parent folders do not exist yet
 * (e.g., /tmp -> /private/tmp on macOS).
 * @param {string} targetPath
 * @returns {string}
 */
function resolveRealPath(targetPath) {
  const absolute = path.resolve(targetPath);
  const parts = [];
  let current = absolute;

  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) {
      return absolute;
    }
    parts.unshift(path.basename(current));
    current = parent;
  }

  return path.join(fs.realpathSync(current), ...parts);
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
  const targetPath = String(input?.toolCall?.args?.Path ?? input?.toolCall?.args?.path ?? "");
  if (!targetPath) {
    respond({ decision: "allow" });
    return;
  }

  const gitContext = getGitContext(cwd);
  const repoRoot = resolveRealPath(gitContext.repoRoot);
  const resolvedTarget = resolveRealPath(path.resolve(cwd, targetPath));
  const relPath = path.relative(repoRoot, resolvedTarget).split(path.sep).join("/");

  if (relPath.startsWith("apps/") && gitContext.branch === "main") {
    respond({
      decision: "deny",
      reason:
        "Blocked: cannot edit application code under apps/ directly on branch 'main'. Per .agents/build.md, create a dedicated feature branch first (e.g., git checkout -b feat/<slug>).",
    });
    return;
  }

  respond({ decision: "allow" });
}

main();
