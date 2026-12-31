import { describe, expect, it } from "vitest";
import {
  applyAllQuickFixes,
  applyQuickFix,
  buildFindingsFingerprint,
  scanSecrets,
} from "@/lib/secretScanner";
import { isSensitiveVariableName, MAX_VARIABLE_NAME_LENGTH } from "@/lib/template";

const VARIABLE_NAME_GRAMMAR = /^[A-Za-z_][A-Za-z0-9_-]*$/;

// All values below are synthetic test fixtures (not real credentials).
const FAKE_AWS_KEY = "AKIA" + "IOSFODNN7EXAMPLE";
const FAKE_AWS_TEMP_KEY = "ASIA" + "IOSFODNN7TEST123";
const FAKE_GITHUB_PAT = "ghp_" + "9xK2mP7qR4sT8vW1yZ3bN5cM6dF0hJ2kL4nQ";
const FAKE_GITHUB_FINE = "github_pat_" + "11AABBCCDD0123456789_abcdefghijklmnop";
const FAKE_OPENAI_KEY = "sk-proj-" + "fakeDemoKey9876543210abcdef123456";
const FAKE_ANTHROPIC_KEY = "sk-ant-" + "api03-fakeDemoKey9876543210abcdef";
const FAKE_STRIPE_KEY = "sk_live_" + "51FakeStripeKey0123456789abcdef";
const FAKE_STRIPE_RESTRICTED = "rk_live_" + "51FakeStripeKey0123456789abcdef";
const FAKE_SLACK_TOKEN = "xoxb-" + "123456789012-123456789012-FakeSlackTok";
const FAKE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldiJ9." +
  "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
const FAKE_PEM = [
  "-----BEGIN RSA PRIVATE KEY-----",
  "MIIEowIBAAKCAQEA0Z3VS5JJcds3xfn/ygWyF8PbnGy0AHB7MhgHcTz6sE2I2y8f",
  "-----END RSA PRIVATE KEY-----",
].join("\n");

describe("secretScanner", () => {
  it("detects every v1 provider/format signature as high severity", () => {
    const content = [
      FAKE_PEM,
      `aws=${FAKE_AWS_KEY}`,
      `awsTemp=${FAKE_AWS_TEMP_KEY}`,
      `gh=${FAKE_GITHUB_PAT}`,
      `ghFine=${FAKE_GITHUB_FINE}`,
      `openai=${FAKE_OPENAI_KEY}`,
      `anthropic=${FAKE_ANTHROPIC_KEY}`,
      `stripe=${FAKE_STRIPE_KEY}`,
      `stripeRk=${FAKE_STRIPE_RESTRICTED}`,
      `slack=${FAKE_SLACK_TOKEN}`,
      `jwt=${FAKE_JWT}`,
    ].join("\n");

    const findings = scanSecrets(content, "");
    const ruleIds = new Set(findings.map((f) => f.ruleId));

    expect(ruleIds).toContain("pem-private-key");
    expect(ruleIds).toContain("aws-access-key");
    expect(ruleIds).toContain("github-token");
    expect(ruleIds).toContain("openai-api-key");
    expect(ruleIds).toContain("anthropic-api-key");
    expect(ruleIds).toContain("stripe-secret-key");
    expect(ruleIds).toContain("slack-token");
    expect(ruleIds).toContain("jwt-token");
    expect(findings.every((f) => f.severity === "high")).toBe(true);

    // Ensure Anthropic key is not misclassified as OpenAI
    const anthropicFindings = findings.filter((f) => f.ruleId === "anthropic-api-key");
    expect(anthropicFindings).toHaveLength(1);
    const openaiFindings = findings.filter((f) => f.ruleId === "openai-api-key");
    expect(openaiFindings).toHaveLength(1);
  });

  it("detects PKCS#8 PEM private keys and rejects malformed PEM labels", () => {
    const pkcs8Pem = [
      "-----BEGIN PRIVATE KEY-----",
      "MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC",
      "-----END PRIVATE KEY-----",
    ].join("\n");
    const malformedPem = [
      "-----BEGIN RSAPRIVATE KEY-----",
      "MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC",
      "-----END RSAPRIVATE KEY-----",
    ].join("\n");

    const findings = scanSecrets(pkcs8Pem, "");
    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe("pem-private-key");
    expect(findings[0].severity).toBe("high");
    expect(findings[0].maskedPreview).not.toContain("MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC");

    expect(scanSecrets(malformedPem, "")).toEqual([]);
  });

  it("preserves Spec 015 sensitivity on >64-char keys and collisions", () => {
    const longKey = `${"a".repeat(60)}_secret`;
    const content = [
      `${longKey}="longSecretValueOne1111"`,
      `${longKey}="longSecretValueTwo2222"`,
    ].join("\n");

    const findings = scanSecrets(content, "");
    expect(findings).toHaveLength(2);
    for (const finding of findings) {
      expect(finding.suggestedVarName.length).toBeLessThanOrEqual(MAX_VARIABLE_NAME_LENGTH);
      expect(VARIABLE_NAME_GRAMMAR.test(finding.suggestedVarName)).toBe(true);
      expect(isSensitiveVariableName(finding.suggestedVarName)).toBe(true);
    }
    expect(findings[0].suggestedVarName).not.toBe(findings[1].suggestedVarName);
  });

  it("ignores embedded unquoted template expressions and plain English bearer prose", () => {
    const content = [
      "API_KEY=https://host/{{api_key}}",
      "API_KEY={{api_key=default}}",
    ].join("\n");
    const notes = "Remember the bearer responsibilities when rotating docs.";

    expect(scanSecrets(content, notes)).toEqual([]);

    const realBearerNotes = "Header example: Authorization: Bearer plainLettersOnlyToken";
    const bearerFindings = scanSecrets("", realBearerNotes);
    expect(bearerFindings).toHaveLength(1);
    expect(bearerFindings[0].ruleId).toBe("bearer-token");
  });

  it("detects truncated PEM private key blocks without a footer", () => {
    const truncatedPem = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjE=";
    const findings = scanSecrets(truncatedPem, "");
    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe("pem-private-key");
    expect(findings[0].maskedPreview).toContain("••••");
    expect(findings[0].maskedPreview).not.toContain("b3BlbnNzaC1rZXktdjE=");
  });

  it("extracts only the password segment of DB/auth URIs and preserves surrounding structure", () => {
    const content =
      'pg_dump "postgresql://admin:P@ssw0rd!@db.prod.internal:5432/prod?sslmode=require" > dump.sql';
    const findings = scanSecrets(content, "");
    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe("db-connection-uri");
    expect(findings[0].severity).toBe("high");
    expect(findings[0].suggestedVarName).toBe("db_password");
    expect(findings[0].maskedPreview).not.toContain("P@ssw0rd!");

    const fixed = applyQuickFix(content, findings[0]);
    expect(fixed).toBe(
      'pg_dump "postgresql://admin:{{db_password}}@db.prod.internal:5432/prod?sslmode=require" > dump.sql'
    );
  });

  it("supports multiple DB/auth URI schemes and ignores empty or parameterized passwords", () => {
    const content = [
      "mysql://root:myRealPass123@localhost:3306/app",
      "mongodb+srv://user:mongoPass99@cluster.example.net/db",
      "redis://default:redisSecret88@cache:6379/0",
      "amqps://mq:rabbitPass77@broker:5671/vhost",
      "postgres://admin:@localhost:5432/db",
      "postgres://admin:{{db_password}}@localhost:5432/db",
      "postgres://admin:$DB_PASS@localhost:5432/db",
    ].join("\n");

    const findings = scanSecrets(content, "");
    expect(findings).toHaveLength(4);
    expect(findings.every((f) => f.ruleId === "db-connection-uri")).toBe(true);
  });

  it("detects Bearer tokens and sensitive key-value assignments as medium severity", () => {
    const content = [
      'curl -H "Authorization: Bearer tok_demo_8842a1b9c3d4e5f6g7h8" https://api.example.com',
      'client_secret: "superSecretValue99"',
      '{"access_key": "myAccessKeyValue12"}',
      "export APP_PASSWORD=plainPassword123",
    ].join("\n");

    const findings = scanSecrets(content, "");
    expect(findings).toHaveLength(4);
    expect(findings.map((f) => f.ruleId)).toEqual([
      "bearer-token",
      "generic-assignment",
      "generic-assignment",
      "generic-assignment",
    ]);
    expect(findings.every((f) => f.severity === "medium")).toBe(true);
  });

  it("ignores allowlisted placeholders and dummy literals", () => {
    const content = [
      'API_KEY={{api_key}}',
      'GITHUB_TOKEN=${{ secrets.GITHUB_TOKEN }}',
      'SECRET=$MY_SECRET',
      'PASSWORD=${DB_PASSWORD}',
      'TOKEN=<placeholder>',
      'API_KEY="changeme"',
      'API_KEY="your_api_key"',
      'TOKEN="your-token"',
      'SECRET="placeholder"',
      'PASSWORD="example"',
      'PASSWORD="dummy"',
      'PASSWORD="fake"',
      'PASSWORD="test"',
      'TOKEN="redacted"',
      'TOKEN="[redacted]"',
      'API_KEY="xxxxxxxxxxxxxxxx"',
      'API_KEY="****************"',
      'API_KEY="••••••••••••••••"',
      "Authorization: Bearer {{bearer_token}}",
      "Authorization: Bearer $BEARER_TOKEN",
    ].join("\n");

    expect(scanSecrets(content, "")).toEqual([]);
  });

  it("deduplicates overlapping matches preferring higher-severity provider signatures", () => {
    const content = `export GITHUB_TOKEN="${FAKE_GITHUB_PAT}"`;
    const findings = scanSecrets(content, "");

    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe("github-token");
    expect(findings[0].severity).toBe("high");
    expect(applyQuickFix(content, findings[0])).toBe('export GITHUB_TOKEN="{{github_token}}"');
  });

  it("always produces Spec 015 compatible sensitive variable names and omits raw secret text", () => {
    const rawKey = "mySuperSensitiveValue987654";
    const content = [
      `access_key="${rawKey}"`,
      `__proto__secret="protoSafeValue1234"`,
      `constructor_token="constructorSafeVal1234"`,
    ].join("\n");

    const findings = scanSecrets(content, "");
    expect(findings).toHaveLength(3);

    for (const finding of findings) {
      expect(finding.suggestedVarName.length).toBeLessThanOrEqual(MAX_VARIABLE_NAME_LENGTH);
      expect(VARIABLE_NAME_GRAMMAR.test(finding.suggestedVarName)).toBe(true);
      expect(isSensitiveVariableName(finding.suggestedVarName)).toBe(true);
      expect("raw" in finding).toBe(false);
      expect(finding.maskedPreview).not.toContain(rawKey);
      expect(finding.maskedPreview).not.toContain("protoSafeValue1234");
      expect(finding.maskedPreview).not.toContain("constructorSafeVal1234");
    }
  });

  it("reuses variable names for identical values and suffixes distinct values with _2, _3", () => {
    const tokenA = "ghp_" + "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const tokenB = "ghp_" + "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
    const tokenC = "ghp_" + "CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
    const content = [
      `T1="${tokenA}"`,
      `T2="${tokenA}"`,
      `T3="${tokenB}"`,
      `T4="${tokenC}"`,
    ].join("\n");

    const findings = scanSecrets(content, "");
    expect(findings.map((f) => f.suggestedVarName)).toEqual([
      "github_token",
      "github_token",
      "github_token_2",
      "github_token_3",
    ]);
  });

  it("applies reverse-offset bulk quick fixes across content and notes independently", () => {
    const content = [
      `export GITHUB_TOKEN="${FAKE_GITHUB_PAT}"`,
      `pg_dump "postgres://admin:S3cr3tPass99@db.local:5432/app"`,
    ].join("\n");
    const notes = `Fallback key: OPENAI_API_KEY=${FAKE_OPENAI_KEY}`;

    const findings = scanSecrets(content, notes);
    const contentFindings = findings.filter((f) => f.field === "content");
    const notesFindings = findings.filter((f) => f.field === "notes");

    expect(contentFindings).toHaveLength(2);
    expect(notesFindings).toHaveLength(1);
    expect(notesFindings[0].quickFixKind).toBe("redact");
    expect(notesFindings[0].replacement).toBe("[REDACTED]");

    const fixedContent = applyAllQuickFixes(content, contentFindings);
    const fixedNotes = applyAllQuickFixes(notes, notesFindings);

    expect(fixedContent).toBe(
      ['export GITHUB_TOKEN="{{github_token}}"', 'pg_dump "postgres://admin:{{db_password}}@db.local:5432/app"'].join(
        "\n"
      )
    );
    expect(fixedNotes).toBe("Fallback key: OPENAI_API_KEY=[REDACTED]");
    expect(scanSecrets(fixedContent, fixedNotes)).toEqual([]);
  });

  it("builds stable fingerprints without exposing raw secrets", () => {
    const content = `export GITHUB_TOKEN="${FAKE_GITHUB_PAT}"`;
    const first = scanSecrets(content, "");
    const second = scanSecrets(content, "");
    const fp = buildFindingsFingerprint(first);

    expect(fp).toBe(buildFindingsFingerprint(second));
    expect(fp).not.toContain(FAKE_GITHUB_PAT);
  });

  it("scans a 100 KB repetitive input quickly in linear O(n) time", () => {
    const largeInput = "export SAFE_VAR=hello_world\n".repeat(3800) + "-----BEGIN ".repeat(400);
    expect(largeInput.length).toBeGreaterThan(100_000);

    const start = performance.now();
    const findings = scanSecrets(largeInput, "");
    const elapsedMs = performance.now() - start;

    expect(findings).toEqual([]);
    expect(elapsedMs).toBeLessThan(1000);
  });
});
