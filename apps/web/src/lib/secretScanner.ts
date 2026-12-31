import { isSensitiveVariableName, MAX_VARIABLE_NAME_LENGTH, SENSITIVE_MASK } from "@/lib/template";

export type SecretTargetField = "content" | "notes";
export type SecretSeverity = "high" | "medium";

export type SecretRuleId =
  | "pem-private-key"
  | "aws-access-key"
  | "github-token"
  | "anthropic-api-key"
  | "openai-api-key"
  | "stripe-secret-key"
  | "slack-token"
  | "jwt-token"
  | "db-connection-uri"
  | "bearer-token"
  | "generic-assignment";

export interface SecretFinding {
  id: string;
  ruleId: SecretRuleId;
  ruleLabel: string;
  severity: SecretSeverity;
  field: SecretTargetField;
  start: number;
  end: number;
  line: number;
  maskedPreview: string;
  suggestedVarName: string;
  quickFixKind: "template" | "redact";
  replacement: string;
}

interface InternalCandidate {
  ruleId: SecretRuleId;
  ruleLabel: string;
  severity: SecretSeverity;
  priority: number;
  field: SecretTargetField;
  start: number;
  end: number;
  line: number;
  raw: string;
  baseVarName: string;
}

const PEM_BEGIN_MARKER = "-----BEGIN ";
const PEM_KEY_SUFFIX = "PRIVATE KEY-----";
const PEM_END_MARKER = "-----END ";
const PEM_MASKED_PREVIEW = `-----BEGIN ... PRIVATE KEY----- [${SENSITIVE_MASK}]`;

const DB_URI_SCHEME_RE = /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\//gi;

const PROVIDER_RULES: ReadonlyArray<{
  id: SecretRuleId;
  label: string;
  pattern: string;
  varName: string;
  severity: SecretSeverity;
  priority: number;
  skip?: (raw: string) => boolean;
}> = [
  {
    id: "anthropic-api-key",
    label: "Anthropic API Key",
    pattern: "\\bsk-ant-[A-Za-z0-9_-]{16,255}\\b",
    varName: "anthropic_api_key",
    severity: "high",
    priority: 3,
  },
  {
    id: "openai-api-key",
    label: "OpenAI API Key",
    pattern: "\\bsk-(?:proj-)?[A-Za-z0-9_-]{20,255}\\b",
    varName: "openai_api_key",
    severity: "high",
    priority: 2,
    skip: (raw) => raw.startsWith("sk-ant-"),
  },
  {
    id: "aws-access-key",
    label: "AWS Access Key ID",
    pattern: "\\b(?:AKIA|ASIA)[0-9A-Z]{16}\\b",
    varName: "aws_auth_key",
    severity: "high",
    priority: 2,
  },
  {
    id: "github-token",
    label: "GitHub Token",
    pattern: "\\b(?:gh[pousr]_[A-Za-z0-9_]{20,255}|github_pat_[A-Za-z0-9_]{22,255})\\b",
    varName: "github_token",
    severity: "high",
    priority: 2,
  },
  {
    id: "stripe-secret-key",
    label: "Stripe Secret Key",
    pattern: "\\b(?:sk|rk)_live_[A-Za-z0-9]{16,255}\\b",
    varName: "stripe_secret_key",
    severity: "high",
    priority: 2,
  },
  {
    id: "slack-token",
    label: "Slack Token",
    pattern: "\\bxox[bpar]-[A-Za-z0-9-]{12,255}\\b",
    varName: "slack_token",
    severity: "high",
    priority: 2,
  },
  {
    id: "jwt-token",
    label: "JWT Token",
    pattern: "\\beyJ[A-Za-z0-9_-]{8,512}\\.eyJ[A-Za-z0-9_-]{8,1024}\\.[A-Za-z0-9_-]{8,512}\\b",
    varName: "jwt_token",
    severity: "high",
    priority: 2,
  },
];

const BEARER_TOKEN_PATTERN = "\\b(Bearer[ \\t]+)([A-Za-z0-9._~+/=-]{16,512})";

const SENSITIVE_ASSIGNMENT_KEY_KEYWORDS = [
  "api_key",
  "apikey",
  "secret",
  "token",
  "password",
  "passwd",
  "private_key",
  "access_key",
  "auth_token",
  "client_secret",
] as const;

const PLACEHOLDER_LITERALS = new Set<string>([
  "example",
  "changeme",
  "placeholder",
  "your_api_key",
  "your-token",
  "dummy",
  "fake",
  "test",
  "redacted",
  "[redacted]",
]);

const REPEATED_MASK_CHARS_RE = /^[x*•.\-_]+$/i;
const ASSIGNMENT_LINE_RE =
  /(^|[\s,{;])(["']?)([A-Za-z_][A-Za-z0-9_-]*)(\2)([ \t]*[:=][ \t]*)(?:"([^"\r\n]{1,512})"|'([^'\r\n]{1,512})'|([^\s"'`,;)}]{1,512}))/g;

function buildLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function getLineNumber(lineStarts: readonly number[], offset: number): number {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lineStarts[mid] <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return high + 1;
}

function isUriAuthorityTerminator(code: number): boolean {
  // Whitespace, quotes, backtick, '/', '?', '#', ')', ']', '>'
  return (
    code <= 32 ||
    code === 34 || // "
    code === 39 || // '
    code === 96 || // `
    code === 47 || // /
    code === 63 || // ?
    code === 35 || // #
    code === 41 || // )
    code === 93 || // ]
    code === 62 // >
  );
}

function isAllowlistedPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return true;
  }
  if (trimmed.includes("{{") && trimmed.includes("}}")) {
    return true;
  }
  if (trimmed.startsWith("$")) {
    return true;
  }
  if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
    return true;
  }
  if (PLACEHOLDER_LITERALS.has(trimmed.toLowerCase())) {
    return true;
  }
  if (REPEATED_MASK_CHARS_RE.test(trimmed)) {
    return true;
  }
  return false;
}

function isSensitiveAssignmentKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return SENSITIVE_ASSIGNMENT_KEY_KEYWORDS.some((kw) => normalized.includes(kw));
}

function isValidPemLabel(label: string): boolean {
  if (label.length === 0) {
    return true;
  }
  if (label.length > 64 || !label.endsWith(" ")) {
    return false;
  }
  for (let i = 0; i < label.length; i++) {
    const code = label.charCodeAt(i);
    const isUpper = code >= 65 && code <= 90;
    const isDigit = code >= 48 && code <= 57;
    const isSpace = code === 32;
    if (!isUpper && !isDigit && !isSpace) {
      return false;
    }
  }
  return true;
}

function normalizeSuggestedVarName(rawKey: string): string {
  let normalized = rawKey
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^[-_0-9]+|[-_]+$/g, "");

  if (normalized.length === 0) {
    return "api_secret";
  }

  // Enforce max length BEFORE checking sensitivity so a long key cannot silently lose its keyword.
  normalized = normalized.slice(0, MAX_VARIABLE_NAME_LENGTH).replace(/[-_]+$/g, "");
  if (normalized.length === 0) {
    return "api_secret";
  }

  if (!isSensitiveVariableName(normalized)) {
    const suffix = "_secret";
    const maxBase = MAX_VARIABLE_NAME_LENGTH - suffix.length;
    const trimmedBase = normalized.slice(0, maxBase).replace(/[-_]+$/g, "");
    normalized = trimmedBase.length > 0 ? `${trimmedBase}${suffix}` : "api_secret";
  }

  return normalized;
}

function maskSecretValue(raw: string, ruleId: SecretRuleId): string {
  if (ruleId === "pem-private-key") {
    return PEM_MASKED_PREVIEW;
  }
  if (raw.length >= 14) {
    return `${raw.slice(0, 4)}${SENSITIVE_MASK}${raw.slice(-4)}`;
  }
  return SENSITIVE_MASK;
}

function scanPemBlocks(
  text: string,
  field: SecretTargetField,
  lineStarts: readonly number[],
  out: InternalCandidate[]
): void {
  let cursor = 0;
  let headerEnd = -1;
  const len = text.length;

  while (cursor < len) {
    const beginIdx = text.indexOf(PEM_BEGIN_MARKER, cursor);
    if (beginIdx === -1) {
      break;
    }

    const labelStart = beginIdx + PEM_BEGIN_MARKER.length;
    // Cached monotonic scan guarantees strictly O(n) runtime on repeated "-----BEGIN ".
    if (headerEnd < labelStart) {
      headerEnd = text.indexOf(PEM_KEY_SUFFIX, labelStart);
    }
    if (headerEnd === -1) {
      break;
    }

    const label = text.slice(labelStart, headerEnd);
    if (!isValidPemLabel(label)) {
      cursor = labelStart;
      continue;
    }

    const afterHeader = headerEnd + PEM_KEY_SUFFIX.length;
    const expectedFooter = `${PEM_END_MARKER}${label}${PEM_KEY_SUFFIX}`;
    const footerIdx = text.indexOf(expectedFooter, afterHeader);
    const blockEnd = footerIdx !== -1 ? footerIdx + expectedFooter.length : len;

    out.push({
      ruleId: "pem-private-key",
      ruleLabel: "PEM Private Key",
      severity: "high",
      priority: 3,
      field,
      start: beginIdx,
      end: blockEnd,
      line: getLineNumber(lineStarts, beginIdx),
      raw: text.slice(beginIdx, blockEnd),
      baseVarName: "private_key",
    });

    cursor = blockEnd;
  }
}

function scanProviderSignatures(
  text: string,
  field: SecretTargetField,
  lineStarts: readonly number[],
  out: InternalCandidate[]
): void {
  for (const rule of PROVIDER_RULES) {
    const regex = new RegExp(rule.pattern, "g");
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const raw = match[0];
      if (rule.skip?.(raw) || isAllowlistedPlaceholder(raw)) {
        continue;
      }
      out.push({
        ruleId: rule.id,
        ruleLabel: rule.label,
        severity: rule.severity,
        priority: rule.priority,
        field,
        start: match.index,
        end: match.index + raw.length,
        line: getLineNumber(lineStarts, match.index),
        raw,
        baseVarName: rule.varName,
      });
    }
  }
}

function scanDbConnectionUris(
  text: string,
  field: SecretTargetField,
  lineStarts: readonly number[],
  out: InternalCandidate[]
): void {
  const schemeRe = new RegExp(DB_URI_SCHEME_RE.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = schemeRe.exec(text)) !== null) {
    const schemeEnd = match.index + match[0].length;
    let authorityEnd = schemeEnd;
    while (authorityEnd < text.length && !isUriAuthorityTerminator(text.charCodeAt(authorityEnd))) {
      authorityEnd++;
    }

    const authority = text.slice(schemeEnd, authorityEnd);
    const atIdx = authority.lastIndexOf("@");
    if (atIdx === -1) {
      continue;
    }

    const userInfo = authority.slice(0, atIdx);
    const colonIdx = userInfo.indexOf(":");
    if (colonIdx === -1) {
      continue;
    }

    const passStart = schemeEnd + colonIdx + 1;
    const passEnd = schemeEnd + atIdx;
    const password = text.slice(passStart, passEnd);

    if (password.length === 0 || isAllowlistedPlaceholder(password)) {
      continue;
    }

    out.push({
      ruleId: "db-connection-uri",
      ruleLabel: "DB URI Password",
      severity: "high",
      priority: 2,
      field,
      start: passStart,
      end: passEnd,
      line: getLineNumber(lineStarts, passStart),
      raw: password,
      baseVarName: "db_password",
    });
  }
}

function scanBearerTokens(
  text: string,
  field: SecretTargetField,
  lineStarts: readonly number[],
  out: InternalCandidate[]
): void {
  const bearerRe = new RegExp(BEARER_TOKEN_PATTERN, "gi");
  let match: RegExpExecArray | null;

  while ((match = bearerRe.exec(text)) !== null) {
    const prefix = match[1];
    const token = match[2];
    if (isAllowlistedPlaceholder(token)) {
      continue;
    }
    const before = text.slice(Math.max(0, match.index - 32), match.index);
    const hasAuthHeaderPrefix = /authorization[ \t]*:[ \t]*$/i.test(before);
    const hasNonLetterChar = /[0-9._~+/=-]/.test(token);
    if (!hasAuthHeaderPrefix && !hasNonLetterChar) {
      continue;
    }
    const start = match.index + prefix.length;
    out.push({
      ruleId: "bearer-token",
      ruleLabel: "Bearer Token",
      severity: "medium",
      priority: 1,
      field,
      start,
      end: start + token.length,
      line: getLineNumber(lineStarts, start),
      raw: token,
      baseVarName: "bearer_token",
    });
  }
}

function scanGenericAssignments(
  text: string,
  field: SecretTargetField,
  lineStarts: readonly number[],
  out: InternalCandidate[]
): void {
  for (let lineIdx = 0; lineIdx < lineStarts.length; lineIdx++) {
    const lineStart = lineStarts[lineIdx];
    const rawLineEnd = lineIdx + 1 < lineStarts.length ? lineStarts[lineIdx + 1] : text.length;
    const lineText = text.slice(lineStart, rawLineEnd);

    const regex = new RegExp(ASSIGNMENT_LINE_RE.source, "g");
    let match: RegExpExecArray | null;
    while ((match = regex.exec(lineText)) !== null) {
      const lead = match[1];
      const openQuote = match[2];
      const keyName = match[3];
      const closeQuote = match[4];
      const sep = match[5];
      const doubleQuotedVal = match[6];
      const singleQuotedVal = match[7];
      const unquotedVal = match[8];

      if (!isSensitiveAssignmentKey(keyName)) {
        continue;
      }

      const rawValue = doubleQuotedVal ?? singleQuotedVal ?? unquotedVal ?? "";
      if (rawValue.length < 8 || isAllowlistedPlaceholder(rawValue)) {
        continue;
      }

      const quoteOffset = doubleQuotedVal !== undefined || singleQuotedVal !== undefined ? 1 : 0;
      const valStartInLine =
        match.index +
        lead.length +
        openQuote.length +
        keyName.length +
        closeQuote.length +
        sep.length +
        quoteOffset;
      const templateOpenIdx = unquotedVal !== undefined ? rawValue.indexOf("{{") : -1;
      const isUnquotedTemplateExpr =
        templateOpenIdx !== -1 &&
        lineText.indexOf("}}", valStartInLine + templateOpenIdx + 2) !== -1;
      if (isUnquotedTemplateExpr) {
        continue;
      }
      const start = lineStart + valStartInLine;

      out.push({
        ruleId: "generic-assignment",
        ruleLabel: "Hardcoded Assignment",
        severity: "medium",
        priority: 1,
        field,
        start,
        end: start + rawValue.length,
        line: lineIdx + 1,
        raw: rawValue,
        baseVarName: normalizeSuggestedVarName(keyName),
      });
    }
  }
}

function findInsertionIndex(sorted: readonly InternalCandidate[], start: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid].start < start) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

function deduplicateOverlaps(candidates: InternalCandidate[]): InternalCandidate[] {
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    const lenA = a.end - a.start;
    const lenB = b.end - b.start;
    if (lenA !== lenB) {
      return lenA - lenB;
    }
    return a.start - b.start;
  });

  const accepted: InternalCandidate[] = [];
  for (const candidate of candidates) {
    const idx = findInsertionIndex(accepted, candidate.start);
    const prev = idx > 0 ? accepted[idx - 1] : null;
    const next = idx < accepted.length ? accepted[idx] : null;
    const overlapsPrev = prev !== null && candidate.start < prev.end;
    const overlapsNext = next !== null && candidate.end > next.start;
    if (!overlapsPrev && !overlapsNext) {
      accepted.splice(idx, 0, candidate);
    }
  }

  return accepted;
}

function scanSingleField(text: string, field: SecretTargetField): InternalCandidate[] {
  if (text.length === 0) {
    return [];
  }
  const lineStarts = buildLineStarts(text);
  const candidates: InternalCandidate[] = [];

  scanPemBlocks(text, field, lineStarts, candidates);
  scanProviderSignatures(text, field, lineStarts, candidates);
  scanDbConnectionUris(text, field, lineStarts, candidates);
  scanBearerTokens(text, field, lineStarts, candidates);
  scanGenericAssignments(text, field, lineStarts, candidates);

  return deduplicateOverlaps(candidates);
}

function resolveCollidingVarName(
  baseVarName: string,
  rawValue: string,
  valueMapByBase: Map<string, Map<string, string>>,
  countByBase: Map<string, number>
): string {
  let valueToName = valueMapByBase.get(baseVarName);
  if (!valueToName) {
    valueToName = new Map<string, string>();
    valueMapByBase.set(baseVarName, valueToName);
  }

  const existing = valueToName.get(rawValue);
  if (existing) {
    return existing;
  }

  const nextCount = (countByBase.get(baseVarName) ?? 0) + 1;
  countByBase.set(baseVarName, nextCount);

  let suggested: string;
  if (nextCount === 1) {
    suggested = baseVarName;
  } else {
    const suffix = `_${nextCount}`;
    const maxBaseLen = MAX_VARIABLE_NAME_LENGTH - suffix.length;
    const candidate = `${baseVarName.slice(0, maxBaseLen).replace(/[-_]+$/g, "")}${suffix}`;
    if (isSensitiveVariableName(candidate)) {
      suggested = candidate;
    } else {
      const secretSuffix = `_secret${suffix}`;
      const maxFallbackBase = MAX_VARIABLE_NAME_LENGTH - secretSuffix.length;
      const fallbackBase = baseVarName.slice(0, maxFallbackBase).replace(/[-_]+$/g, "") || "api";
      suggested = `${fallbackBase}${secretSuffix}`;
    }
  }

  valueToName.set(rawValue, suggested);
  return suggested;
}

/**
 * Scan snippet content and notes for hardcoded secrets in linear O(n) time without sending
 * data over the network. Raw secret values are used only internally for collision handling
 * and are omitted from returned findings.
 */
export function scanSecrets(content: string, notes: string): SecretFinding[] {
  const candidates = [
    ...scanSingleField(content, "content"),
    ...scanSingleField(notes, "notes"),
  ];

  if (candidates.length === 0) {
    return [];
  }

  const valueMapByBase = new Map<string, Map<string, string>>();
  const countByBase = new Map<string, number>();

  return candidates.map((candidate, index) => {
    const suggestedVarName = resolveCollidingVarName(
      candidate.baseVarName,
      candidate.raw,
      valueMapByBase,
      countByBase
    );
    const quickFixKind: "template" | "redact" =
      candidate.field === "content" ? "template" : "redact";
    const replacement =
      quickFixKind === "template" ? `{{${suggestedVarName}}}` : "[REDACTED]";

    return {
      id: `${candidate.field}:${candidate.ruleId}:${candidate.start}:${candidate.end}:${index}`,
      ruleId: candidate.ruleId,
      ruleLabel: candidate.ruleLabel,
      severity: candidate.severity,
      field: candidate.field,
      start: candidate.start,
      end: candidate.end,
      line: candidate.line,
      maskedPreview: maskSecretValue(candidate.raw, candidate.ruleId),
      suggestedVarName,
      quickFixKind,
      replacement,
    };
  });
}

/**
 * Apply a single quick-fix replacement to the matching target field text.
 */
export function applyQuickFix(text: string, finding: SecretFinding): string {
  if (finding.start < 0 || finding.end > text.length || finding.start > finding.end) {
    return text;
  }
  return `${text.slice(0, finding.start)}${finding.replacement}${text.slice(finding.end)}`;
}

/**
 * Apply multiple non-overlapping quick-fix replacements in reverse offset order so earlier
 * character offsets remain valid.
 */
export function applyAllQuickFixes(text: string, findings: readonly SecretFinding[]): string {
  if (findings.length === 0) {
    return text;
  }
  const ordered = [...findings].sort((a, b) => b.start - a.start);
  let next = text;
  for (const finding of ordered) {
    if (finding.start < 0 || finding.end > next.length || finding.start > finding.end) {
      continue;
    }
    next = `${next.slice(0, finding.start)}${finding.replacement}${next.slice(finding.end)}`;
  }
  return next;
}

/**
 * Build a deterministic fingerprint of the current findings set (without raw secret text)
 * so UI acknowledgement checkboxes automatically reset when findings change.
 */
export function buildFindingsFingerprint(findings: readonly SecretFinding[]): string {
  return findings
    .map(
      (f) => `${f.field}:${f.ruleId}:${f.start}:${f.end}:${f.maskedPreview}:${f.replacement}`
    )
    .join("|");
}
