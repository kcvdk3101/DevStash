export type TemplateFieldKind = "text" | "select";

export interface TemplateField {
  name: string;
  kind: TemplateFieldKind;
  defaultValue: string;
  options: readonly string[];
  sensitive: boolean;
}

export type TemplateSegment =
  | { type: "text"; value: string }
  | { type: "token"; name: string; raw: string; isSystem: boolean };

export interface ParsedTemplate {
  segments: readonly TemplateSegment[];
  fields: readonly TemplateField[];
  hasDate: boolean;
  hasUuid: boolean;
  isParameterized: boolean;
}

export interface SystemTokenValues {
  date: string | null;
  uuid: string | null;
}

export interface InterpolateOptions {
  maskSecrets?: boolean;
}

export const SENSITIVE_VARIABLE_KEYWORDS = [
  "secret",
  "token",
  "password",
  "passwd",
  "api_key",
  "apikey",
  "private_key",
  "auth",
] as const;

export const MAX_VARIABLE_NAME_LENGTH = 64;
export const SENSITIVE_MASK = "••••";

const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*$/;

type ParsedBody =
  | { kind: "system"; name: "date" | "uuid" }
  | { kind: "text"; name: string; defaultValue: string }
  | { kind: "select"; name: string; defaultValue: string; options: readonly string[] };

function isValidVariableName(name: string): boolean {
  return name.length > 0 && name.length <= MAX_VARIABLE_NAME_LENGTH && VARIABLE_NAME_PATTERN.test(name);
}

/**
 * Create a prototype-free dictionary safe for arbitrary user-supplied variable names
 * such as "__proto__", "constructor", or "toString".
 */
export function createNullRecord<T>(
  entries?: ReadonlyArray<readonly [string, T]>
): Record<string, T> {
  const record = Object.create(null) as Record<string, T>;
  if (entries) {
    for (const [key, value] of entries) {
      record[key] = value;
    }
  }
  return record;
}

/**
 * Return a shallow prototype-free copy with a single key updated.
 */
export function setNullRecordKey<T>(
  source: Record<string, T>,
  key: string,
  value: T
): Record<string, T> {
  const next = Object.create(null) as Record<string, T>;
  for (const existingKey of Object.keys(source)) {
    next[existingKey] = source[existingKey];
  }
  next[key] = value;
  return next;
}

function parsePlaceholderBody(body: string): ParsedBody | null {
  if (body === "date" || body === "uuid") {
    return { kind: "system", name: body };
  }

  const eqIdx = body.indexOf("=");
  const colIdx = body.indexOf(":");

  if (eqIdx !== -1 && (colIdx === -1 || eqIdx < colIdx)) {
    const name = body.slice(0, eqIdx);
    if (!isValidVariableName(name)) {
      return null;
    }
    return {
      kind: "text",
      name,
      defaultValue: body.slice(eqIdx + 1),
    };
  }

  if (colIdx !== -1) {
    const name = body.slice(0, colIdx);
    if (!isValidVariableName(name)) {
      return null;
    }
    const rawOptions = body.slice(colIdx + 1).split("|");
    const trimmedOptions = rawOptions.map((opt) => opt.trim());
    if (trimmedOptions.some((opt) => opt.length === 0)) {
      return null;
    }
    const options = Array.from(new Set(trimmedOptions));
    if (options.length < 2) {
      return null;
    }
    return {
      kind: "select",
      name,
      defaultValue: options[0],
      options,
    };
  }

  if (!isValidVariableName(body)) {
    return null;
  }

  return {
    kind: "text",
    name: body,
    defaultValue: "",
  };
}

/**
 * Determine whether a variable name should trigger Secret Leak Guard (masked preview & password input).
 */
export function isSensitiveVariableName(name: string): boolean {
  const normalized = name.toLowerCase();
  return SENSITIVE_VARIABLE_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

/**
 * Parse a snippet string for DevStash {{variable}} placeholders in a single O(n) pass.
 * Avoids nested/quantified regexes (ReDoS-safe) and skips foreign syntax such as ${{ ... }},
 * Go/Helm {{ .Values.foo }}, and JSX {{ color: 'red' }}.
 */
export function parseTemplate(content: string): ParsedTemplate {
  const segments: TemplateSegment[] = [];
  const fields: TemplateField[] = [];
  const seenFields = new Set<string>();
  let hasDate = false;
  let hasUuid = false;

  let cursor = 0;
  let nextCloseIdx = -1;
  let nextOpenAfter = -1;
  const len = content.length;

  while (cursor < len) {
    const openIdx = content.indexOf("{{", cursor);
    if (openIdx === -1) {
      segments.push({ type: "text", value: content.slice(cursor) });
      break;
    }

    if (openIdx > cursor) {
      segments.push({ type: "text", value: content.slice(cursor, openIdx) });
    }

    // Ignore GitHub Actions expressions like ${{ secrets.API_KEY }}
    if (openIdx > 0 && content[openIdx - 1] === "$") {
      segments.push({ type: "text", value: "{{" });
      cursor = openIdx + 2;
      continue;
    }

    // Cached monotonic scans guarantee strictly O(n) runtime even on repeated unmatched "{{".
    if (nextCloseIdx < openIdx + 2) {
      nextCloseIdx = content.indexOf("}}", openIdx + 2);
    }
    if (nextCloseIdx === -1) {
      segments.push({ type: "text", value: content.slice(openIdx) });
      break;
    }

    if (nextOpenAfter < openIdx + 2) {
      nextOpenAfter = content.indexOf("{{", openIdx + 2);
    }

    // Discard outer start marker when another {{ appears before }} (prevents nesting)
    if (nextOpenAfter !== -1 && nextOpenAfter < nextCloseIdx) {
      segments.push({ type: "text", value: content.slice(openIdx, nextOpenAfter) });
      cursor = nextOpenAfter;
      continue;
    }

    const closeIdx = nextCloseIdx;
    const raw = content.slice(openIdx, closeIdx + 2);
    const body = content.slice(openIdx + 2, closeIdx);

    if (body.length === 0 || body.trim() !== body) {
      segments.push({ type: "text", value: raw });
      cursor = closeIdx + 2;
      continue;
    }

    const parsedBody = parsePlaceholderBody(body);
    if (!parsedBody) {
      segments.push({ type: "text", value: raw });
      cursor = closeIdx + 2;
      continue;
    }

    if (parsedBody.kind === "system") {
      if (parsedBody.name === "date") {
        hasDate = true;
      } else {
        hasUuid = true;
      }
      segments.push({
        type: "token",
        name: parsedBody.name,
        raw,
        isSystem: true,
      });
    } else {
      if (!seenFields.has(parsedBody.name)) {
        seenFields.add(parsedBody.name);
        fields.push({
          name: parsedBody.name,
          kind: parsedBody.kind,
          defaultValue: parsedBody.defaultValue,
          options: parsedBody.kind === "select" ? parsedBody.options : [],
          sensitive: isSensitiveVariableName(parsedBody.name),
        });
      }
      segments.push({
        type: "token",
        name: parsedBody.name,
        raw,
        isSystem: false,
      });
    }

    cursor = closeIdx + 2;
  }

  return {
    segments,
    fields,
    hasDate,
    hasUuid,
    isParameterized: fields.length > 0 || hasDate || hasUuid,
  };
}

/**
 * Build initial prototype-safe form values from a parsed template's default values.
 */
export function createDefaultTemplateValues(parsed: ParsedTemplate): Record<string, string> {
  const defaults = createNullRecord<string>();
  for (const field of parsed.fields) {
    defaults[field.name] = field.defaultValue;
  }
  return defaults;
}

/**
 * Interpolate a parsed template using user values and client-generated system tokens.
 * Unfilled variables keep their original {{raw}} literal for shell safety.
 */
export function interpolateTemplate(
  parsed: ParsedTemplate,
  values: Record<string, string>,
  systemTokens: SystemTokenValues,
  options?: InterpolateOptions
): string {
  const maskSecrets = Boolean(options?.maskSecrets);
  const sensitiveNames = new Set<string>();
  for (const field of parsed.fields) {
    if (field.sensitive) {
      sensitiveNames.add(field.name);
    }
  }

  const parts: string[] = [];
  for (const seg of parsed.segments) {
    if (seg.type === "text") {
      parts.push(seg.value);
      continue;
    }

    if (seg.isSystem) {
      const resolved = seg.name === "date" ? systemTokens.date : systemTokens.uuid;
      parts.push(resolved ?? seg.raw);
      continue;
    }

    const value = Object.hasOwn(values, seg.name) ? values[seg.name] : "";
    if (value.length === 0) {
      parts.push(seg.raw);
      continue;
    }

    if (maskSecrets && sensitiveNames.has(seg.name)) {
      parts.push(SENSITIVE_MASK);
      continue;
    }

    parts.push(value);
  }

  return parts.join("");
}

/**
 * Count user fields plus active system tokens for compact badge displays.
 */
export function countTemplateTokens(parsed: ParsedTemplate): number {
  return parsed.fields.length + (parsed.hasDate ? 1 : 0) + (parsed.hasUuid ? 1 : 0);
}

/**
 * Format a Date in local time as YYYY-MM-DD (call only on the client to avoid SSR mismatch).
 */
export function getLocalIsoDate(now: Date = new Date()): string {
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Generate a UUIDv4 on the client using Web Crypto with a getRandomValues fallback.
 */
export function generateClientUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  throw new Error("Secure random UUID generation is unavailable in this environment.");
}
