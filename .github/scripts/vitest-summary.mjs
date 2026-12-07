import fs from "node:fs";
import path from "node:path";

const [suiteName = "Tests", reportPath] = process.argv.slice(2);
const summaryPath = process.env.GITHUB_STEP_SUMMARY;

if (!summaryPath) process.exit(0);

if (!reportPath || !fs.existsSync(reportPath)) {
  fs.appendFileSync(
    summaryPath,
    `### ⚠️ ${suiteName}\nNo JSON test report found (runner may have exited before test completion).\n\n`,
  );
  process.exit(0);
}

const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
const icon = report.success ? "✅" : "❌";
const fileCount = Array.isArray(report.testResults) ? report.testResults.length : 0;

const lines = [
  `### ${icon} ${suiteName}`,
  `| Metric | Count |`,
  `| :--- | ---: |`,
  `| Test Files | ${fileCount} |`,
  `| Passed Tests | ${report.numPassedTests} / ${report.numTotalTests} |`,
  `| Failed Tests | ${report.numFailedTests} |`,
  "",
];

if (!report.success && Array.isArray(report.testResults)) {
  lines.push("<details><summary>Failed assertions</summary>\n");
  for (const file of report.testResults) {
    const relFile = path.relative(process.cwd(), file.name);
    for (const assertion of file.assertionResults ?? []) {
      if (assertion.status === "failed") {
        lines.push(`- **\`${relFile}\`** — ${assertion.fullName}`);
      }
    }
  }
  lines.push("\n</details>\n");
}

fs.appendFileSync(summaryPath, `${lines.join("\n")}\n`);
