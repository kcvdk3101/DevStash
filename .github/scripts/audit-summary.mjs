import fs from "node:fs";

const [reportPath] = process.argv.slice(2);
const summaryPath = process.env.GITHUB_STEP_SUMMARY;

if (!reportPath || !fs.existsSync(reportPath)) {
  console.error("::error::pnpm audit JSON report was not generated.");
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
const counts = report.metadata?.vulnerabilities ?? {};
const critical = counts.critical ?? 0;
const high = counts.high ?? 0;
const moderate = counts.moderate ?? 0;

const advisories = Object.values(report.advisories ?? {}).filter((a) =>
  ["critical", "high", "moderate"].includes(a.severity),
);

for (const adv of advisories) {
  const paths = adv.findings?.flatMap((f) => f.paths).join(", ") || adv.module_name;
  const msg = `[${adv.severity.toUpperCase()}] ${adv.module_name} (${adv.vulnerable_versions}, patched: ${adv.patched_versions}) via ${paths} — ${adv.title} (${adv.url})`;
  if (adv.severity === "critical" || adv.severity === "high") {
    console.error(`::error::${msg}`);
  } else {
    console.warn(`::warning::${msg}`);
  }
}

if (summaryPath) {
  const passed = critical === 0 && high === 0;
  const lines = [
    `### ${passed ? "🛡️" : "🚨"} Production Dependency Security Audit`,
    `| Severity | Count | CI Policy |`,
    `| :--- | ---: | :--- |`,
    `| 🔴 Critical | **${critical}** | Fail CI (Hard Block) |`,
    `| 🟠 High | **${high}** | Fail CI (Hard Block) |`,
    `| 🟡 Moderate | **${moderate}** | Warn Only |`,
    "",
  ];

  if (advisories.length > 0) {
    lines.push("<details><summary>Advisory Details (Critical / High / Moderate)</summary>\n");
    for (const adv of advisories) {
      lines.push(
        `- **[${adv.severity.toUpperCase()}] \`${adv.module_name}\`** (${adv.patched_versions}) — [${adv.github_advisory_id}](${adv.url}): ${adv.title}`,
      );
    }
    lines.push("\n</details>\n");
  }

  fs.appendFileSync(summaryPath, `${lines.join("\n")}\n`);
}

if (critical > 0 || high > 0) {
  process.exit(1);
}
