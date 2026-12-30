import { describe, expect, it, vi } from "vitest";
import {
  countTemplateTokens,
  createDefaultTemplateValues,
  generateClientUuid,
  getLocalIsoDate,
  interpolateTemplate,
  isSensitiveVariableName,
  MAX_VARIABLE_NAME_LENGTH,
  parseTemplate,
  SENSITIVE_MASK,
  SENSITIVE_VARIABLE_KEYWORDS,
} from "@/lib/template";

describe("template parser and interpolation (AC-1, AC-2, AC-4, AC-8)", () => {
  it("parses {{var}}, {{var=default}}, {{var=a=b}}, {{var=}}, {{env:opt1|opt2}}, {{date}}, and {{uuid}}", () => {
    const content = [
      "host={{host}}",
      "service={{service=api-gateway}}",
      "query={{query=a=b}}",
      "empty={{optional=}}",
      "url={{endpoint=https://example.com:8443}}",
      "env={{env:staging|prod|dev}}",
      "date={{date}}",
      "id={{uuid}}",
    ].join("\n");

    const parsed = parseTemplate(content);
    expect(parsed.isParameterized).toBe(true);
    expect(parsed.hasDate).toBe(true);
    expect(parsed.hasUuid).toBe(true);
    expect(countTemplateTokens(parsed)).toBe(8);

    expect(parsed.fields).toEqual([
      { name: "host", kind: "text", defaultValue: "", options: [], sensitive: false },
      { name: "service", kind: "text", defaultValue: "api-gateway", options: [], sensitive: false },
      { name: "query", kind: "text", defaultValue: "a=b", options: [], sensitive: false },
      { name: "optional", kind: "text", defaultValue: "", options: [], sensitive: false },
      { name: "endpoint", kind: "text", defaultValue: "https://example.com:8443", options: [], sensitive: false },
      { name: "env", kind: "select", defaultValue: "staging", options: ["staging", "prod", "dev"], sensitive: false },
    ]);

    expect(createDefaultTemplateValues(parsed)).toEqual({
      host: "",
      service: "api-gateway",
      query: "a=b",
      optional: "",
      endpoint: "https://example.com:8443",
      env: "staging",
    });
  });

  it("ignores foreign template syntax, malformed enums, spaces, invalid names, unclosed, and nested braces", () => {
    const longName = "a".repeat(MAX_VARIABLE_NAME_LENGTH + 1);
    const content = [
      "gh=${{ secrets.DEPLOY_KEY }}",
      "helm={{ .Values.image.tag }}",
      "jsx=<div style={{ color: 'red' }} />",
      "padded={{ padded }}",
      "empty={{}}",
      "badEnum1={{env:}}",
      "badEnum2={{env:onlyone}}",
      "badEnum3={{env:a|}}",
      "badEnum4={{env:|b}}",
      "badName={{1invalid}}",
      "dotPath={{foo.bar}}",
      `tooLong={{${longName}}}`,
      "nested={{outer={{inner}}}}",
      "unclosed={{dangling",
    ].join("\n");

    const parsed = parseTemplate(content);
    expect(parsed.hasDate).toBe(false);
    expect(parsed.hasUuid).toBe(false);
    // Only the inner {{inner}} inside nested braces should parse cleanly
    expect(parsed.fields).toEqual([
      { name: "inner", kind: "text", defaultValue: "", options: [], sensitive: false },
    ]);

    const rendered = interpolateTemplate(
      parsed,
      { inner: "resolved" },
      { date: "2026-12-29", uuid: "u-1" }
    );
    expect(rendered).toContain("gh=${{ secrets.DEPLOY_KEY }}");
    expect(rendered).toContain("helm={{ .Values.image.tag }}");
    expect(rendered).toContain("jsx=<div style={{ color: 'red' }} />");
    expect(rendered).toContain("padded={{ padded }}");
    expect(rendered).toContain("empty={{}}");
    expect(rendered).toContain("badEnum1={{env:}}");
    expect(rendered).toContain("badEnum2={{env:onlyone}}");
    expect(rendered).toContain("badEnum3={{env:a|}}");
    expect(rendered).toContain("badEnum4={{env:|b}}");
    expect(rendered).toContain("badName={{1invalid}}");
    expect(rendered).toContain("dotPath={{foo.bar}}");
    expect(rendered).toContain(`tooLong={{${longName}}}`);
    expect(rendered).toContain("nested={{outer=resolved}}");
    expect(rendered).toContain("unclosed={{dangling");
  });

  it("deduplicates repeated variables using the first occurrence definition", () => {
    const content = "kubectl --context={{env:staging|prod}} -n {{env}} --tag={{env=dev}}";
    const parsed = parseTemplate(content);

    expect(parsed.fields).toHaveLength(1);
    expect(parsed.fields[0]).toEqual({
      name: "env",
      kind: "select",
      defaultValue: "staging",
      options: ["staging", "prod"],
      sensitive: false,
    });

    const output = interpolateTemplate(
      parsed,
      { env: "prod" },
      { date: null, uuid: null }
    );
    expect(output).toBe("kubectl --context=prod -n prod --tag=prod");
  });

  it("allows explicit user-variable override for date and uuid when using = or :", () => {
    const parsed = parseTemplate("from={{date=2026-01-01}} tier={{uuid:a|b}} bare={{date}}");
    expect(parsed.hasDate).toBe(true);
    expect(parsed.hasUuid).toBe(false);
    expect(parsed.fields).toEqual([
      { name: "date", kind: "text", defaultValue: "2026-01-01", options: [], sensitive: false },
      { name: "uuid", kind: "select", defaultValue: "a", options: ["a", "b"], sensitive: false },
    ]);

    const output = interpolateTemplate(
      parsed,
      { date: "2025-12-31", uuid: "b" },
      { date: "2026-12-29", uuid: null }
    );
    expect(output).toBe("from=2025-12-31 tier=b bare=2026-12-29");
  });

  it("accepts names exactly 64 characters long and rejects 65 characters", () => {
    const exact64 = "v".repeat(MAX_VARIABLE_NAME_LENGTH);
    const over65 = "v".repeat(MAX_VARIABLE_NAME_LENGTH + 1);
    const parsed = parseTemplate(`{{${exact64}}} {{${over65}}}`);
    expect(parsed.fields).toHaveLength(1);
    expect(parsed.fields[0].name).toBe(exact64);
  });

  it("detects all 8 sensitive keywords case-insensitively and ignores non-sensitive names", () => {
    for (const kw of SENSITIVE_VARIABLE_KEYWORDS) {
      expect(isSensitiveVariableName(`my_${kw.toUpperCase()}_val`)).toBe(true);
    }
    expect(isSensitiveVariableName("service")).toBe(false);
    expect(isSensitiveVariableName("namespace")).toBe(false);
    expect(isSensitiveVariableName("image_tag")).toBe(false);
  });

  it("keeps unfilled variables literal, masks sensitive preview values, and outputs real values when unmasked", () => {
    const parsed = parseTemplate(
      "curl -H 'Authorization: Bearer {{api_token}}' https://{{host}}/{{date}}/{{uuid}}"
    );

    const values = { api_token: "sk-live-123", host: "" };
    const systemTokens = { date: "2026-12-29", uuid: "11111111-2222-4333-8444-555555555555" };

    expect(
      interpolateTemplate(parsed, values, systemTokens, { maskSecrets: true })
    ).toBe(
      `curl -H 'Authorization: Bearer ${SENSITIVE_MASK}' https://{{host}}/2026-12-29/11111111-2222-4333-8444-555555555555`
    );

    expect(
      interpolateTemplate(parsed, values, systemTokens, { maskSecrets: false })
    ).toBe(
      "curl -H 'Authorization: Bearer sk-live-123' https://{{host}}/2026-12-29/11111111-2222-4333-8444-555555555555"
    );

    // Unfilled sensitive variable remains literal (not masked)
    expect(
      interpolateTemplate(parsed, { api_token: "", host: "api.local" }, systemTokens, {
        maskSecrets: true,
      })
    ).toContain("Bearer {{api_token}}");

    // Unhydrated system tokens stay literal until client effect resolves them
    expect(
      interpolateTemplate(parsed, { api_token: "", host: "api.local" }, { date: null, uuid: null })
    ).toContain("/{{date}}/{{uuid}}");
  });

  it("formats local ISO dates and generates valid UUIDv4 values", () => {
    expect(getLocalIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(getLocalIsoDate(new Date(2026, 11, 29))).toBe("2026-12-29");

    const uuid = generateClientUuid();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    // Fallback when randomUUID is absent
    const originalCrypto = globalThis.crypto;
    const mockGetRandomValues = vi.fn((arr: Uint8Array) => {
      arr.fill(0xab);
      return arr;
    });
    vi.stubGlobal("crypto", { getRandomValues: mockGetRandomValues });
    try {
      const fallback = generateClientUuid();
      expect(mockGetRandomValues).toHaveBeenCalledTimes(1);
      expect(fallback).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    } finally {
      vi.stubGlobal("crypto", originalCrypto);
    }
  });

  it("scans large strings with repeated unmatched {{ markers in linear time", () => {
    const huge = "{{".repeat(40_000) + "{{ok}}";
    const start = performance.now();
    const parsed = parseTemplate(huge);
    const elapsedMs = performance.now() - start;

    expect(parsed.fields).toEqual([
      { name: "ok", kind: "text", defaultValue: "", options: [], sensitive: false },
    ]);
    expect(elapsedMs).toBeLessThan(100);
  });

  it("handles prototype-related variable names safely without Object.prototype corruption", () => {
    const parsed = parseTemplate("a={{__proto__}} b={{__proto__=custom}} c={{constructor}} d={{toString}}");
    const defaults = createDefaultTemplateValues(parsed);

    expect(Object.getPrototypeOf(defaults)).toBeNull();
    expect(Object.hasOwn(defaults, "__proto__")).toBe(true);
    expect(defaults["__proto__"]).toBe("");
    expect(defaults["constructor"]).toBe("");
    expect(defaults["toString"]).toBe("");

    const unfilled = interpolateTemplate(parsed, defaults, { date: null, uuid: null });
    expect(unfilled).toBe("a={{__proto__}} b={{__proto__=custom}} c={{constructor}} d={{toString}}");

    defaults["__proto__"] = "safe_val";
    defaults["constructor"] = "ctor_val";
    defaults["toString"] = "str_val";
    const filled = interpolateTemplate(parsed, defaults, { date: null, uuid: null });
    expect(filled).toBe("a=safe_val b=safe_val c=ctor_val d=str_val");
    expect(filled).not.toContain("[object Object]");
  });

  it("deduplicates repeated enum options and trims option whitespace", () => {
    const parsed = parseTemplate("{{dup:a|a}} {{mixed:staging | prod | staging}}");
    expect(parsed.fields).toEqual([
      {
        name: "mixed",
        kind: "select",
        defaultValue: "staging",
        options: ["staging", "prod"],
        sensitive: false,
      },
    ]);
    const out = interpolateTemplate(parsed, { mixed: "prod" }, { date: null, uuid: null });
    expect(out).toBe("{{dup:a|a}} prod");
  });
});
