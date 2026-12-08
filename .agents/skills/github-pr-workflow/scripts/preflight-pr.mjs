#!/usr/bin/env node
// Preflight checks before committing or opening a DevStash PR. Zero dependencies.
// Usage: node .agents/skills/github-pr-workflow/scripts/preflight-pr.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

let failures = 0;
const ok = (m) => console.log(`[OK]   ${m}`);
const fail = (m) => {
  failures += 1;
  console.log(`[FAIL] ${m}`);
};
const skip = (m) => console.log(`[SKIP] ${m}`);

function findGitDir(start) {
  let dir = path.resolve(start);
  while (true) {
    const dotGit = path.join(dir, ".git");
    if (fs.existsSync(dotGit)) {
      if (fs.statSync(dotGit).isFile()) {
        const m = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotGit, "utf8"));
        return { root: dir, gitDir: m ? path.resolve(dir, m[1].trim()) : dotGit };
      }
      return { root: dir, gitDir: dotGit };
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function git(args, cwd) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

const found = findGitDir(process.cwd());
if (!found) {
  console.error("[FAIL] Not inside a git repository.");
  process.exit(1);
}

const head = fs.readFileSync(path.join(found.gitDir, "HEAD"), "utf8").trim();
const refMatch = /^ref:\s*refs\/heads\/(.+)$/.exec(head);
const branch = refMatch ? refMatch[1] : "";
if (!branch) fail("detached HEAD; check out a feature branch");
else if (branch === "main") fail("on 'main'; create a feature branch (git checkout -b <type>/<slug>)");
else ok(`on feature branch '${branch}'`);

if (fs.existsSync(path.join(found.root, ".github/pull_request_template.md"))) ok("PR template found");
else fail(".github/pull_request_template.md is missing");

let gitSubprocessWorks = true;
try {
  const status = git(["status", "--porcelain"], found.root).trim();
  if (status) {
    console.log(`[INFO] uncommitted changes:\n${status.split("\n").map((l) => `         ${l}`).join("\n")}`);
  } else {
    ok("working tree is clean");
  }
} catch {
  gitSubprocessWorks = false;
  skip("git status unavailable (subprocess blocked)");
}

if (!gitSubprocessWorks) {
  skip("git log unavailable (subprocess blocked)");
} else if (branch && branch !== "main") {
  try {
    const raw = git(["log", "main..HEAD", "--pretty=%B%x1e"], found.root);
    const commits = raw
      .split("\x1e")
      .map((c) => c.trim())
      .filter(Boolean);
    if (commits.length === 0) {
      console.log("[INFO] no commits ahead of 'main' yet (add Co-authored-by trailer when committing)");
    } else {
      const trailerRe =
        /^Co-authored-by: Gemini <200291788\+gemini-code-assist@users\.noreply\.github\.com>$/m;
      const missing = commits.filter((msg) => !trailerRe.test(msg)).length;
      if (missing === 0) {
        ok(`all ${commits.length} commit(s) ahead of 'main' have the Co-authored-by trailer`);
      } else {
        console.log(
          `[WARN] ${missing} of ${commits.length} commit(s) ahead of 'main' lack the Co-authored-by trailer`
        );
      }
    }
  } catch {
    console.log("[INFO] no commits ahead of 'main' yet (add Co-authored-by trailer when committing)");
  }
}

console.log(`
PR checklist (DevStash):
  - pnpm lint / typecheck / test (and build for UI changes) passed, output captured
  - gh pr create --assignee kcvdk3101 --project "DevStash Project" --label <existing label only>
  - Fill .github/pull_request_template.md; required check is "CI Gate"`);

process.exit(failures > 0 ? 1 : 0);
