import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/CodeBlock";
import { LANGUAGES } from "@/lib/snippets";
import { normalizeSyntaxLanguage } from "@/lib/syntax";
import { getTechColor } from "@/lib/techColors";

describe("Syntax highlighting in CodeBlockContent (AC-1, AC-2)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("normalizes common language aliases and returns null for unknown or plain languages", () => {
    expect(normalizeSyntaxLanguage("ts")).toBe("typescript");
    expect(normalizeSyntaxLanguage("  TypeScript ")).toBe("typescript");
    expect(normalizeSyntaxLanguage("js")).toBe("javascript");
    expect(normalizeSyntaxLanguage("py")).toBe("python");
    expect(normalizeSyntaxLanguage("sh")).toBe("bash");
    expect(normalizeSyntaxLanguage("zsh")).toBe("bash");
    expect(normalizeSyntaxLanguage("postgres")).toBe("sql");
    expect(normalizeSyntaxLanguage("yml")).toBe("yaml");
    expect(normalizeSyntaxLanguage("cs")).toBe("csharp");
    expect(normalizeSyntaxLanguage("c#")).toBe("csharp");
    expect(normalizeSyntaxLanguage("docker")).toBe("dockerfile");
    expect(normalizeSyntaxLanguage("c++")).toBe("cpp");
    expect(normalizeSyntaxLanguage("gql")).toBe("graphql");
    expect(normalizeSyntaxLanguage("plaintext")).toBeNull();
    expect(normalizeSyntaxLanguage("txt")).toBeNull();
    expect(normalizeSyntaxLanguage("customlang")).toBeNull();
    expect(normalizeSyntaxLanguage("")).toBeNull();
    expect(normalizeSyntaxLanguage(undefined)).toBeNull();
  });

  it.each([
    {
      label: "typescript",
      language: "typescript",
      code: "const greeting = 'hello';\n// comment",
    },
    {
      label: "bash",
      language: "bash",
      code: "docker system prune -f # clean up\necho \"$HOME\"",
    },
    {
      label: "sql",
      language: "sql",
      code: "SELECT id, title FROM snippets WHERE is_pinned = true;",
    },
    {
      label: "ts alias",
      language: "ts",
      code: "export const answer = 42;",
    },
    {
      label: "sh alias",
      language: "sh",
      code: "kubectl logs -f api-pod --tail=100",
    },
  ])("renders highlighted JSX token spans for $label without breaking line numbers", ({ language, code }) => {
    const { container } = render(<CodeBlockContent code={code} language={language} />);
    const codeEl = container.querySelector("code");

    expect(codeEl).toBeTruthy();
    const renderedLines = Array.from(codeEl?.children ?? [])
      .map((line) => line.textContent ?? "")
      .join("\n");
    expect(renderedLines).toBe(code);

    const styledTokens = codeEl?.querySelectorAll("span.token[style]");
    expect(styledTokens && styledTokens.length > 0).toBe(true);

    const expectedLines = code.split("\n").length;
    const gutter = container.querySelector('[aria-hidden="true"]');
    expect(gutter?.children.length).toBe(expectedLines);
  });

  it("falls back safely to plain text for unknown languages", () => {
    const code = "alpha beta\ngamma delta";
    const { container } = render(<CodeBlockContent code={code} language="customlang" />);
    const codeEl = container.querySelector("code");

    const renderedLines = Array.from(codeEl?.children ?? [])
      .map((line) => line.textContent ?? "")
      .join("\n");
    expect(renderedLines).toBe(code);
    expect(codeEl?.querySelectorAll("span.token").length).toBe(0);
  });

  it("renders XSS payloads strictly as literal text without injecting HTML elements", () => {
    const payload = '<script>alert(1)</script>\n<img src="x" onerror="alert(2)" />';
    const { container } = render(<CodeBlockContent code={payload} language="typescript" />);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    const codeEl = container.querySelector("code");
    const renderedLines = Array.from(codeEl?.children ?? [])
      .map((line) => line.textContent ?? "")
      .join("\n");
    expect(renderedLines).toBe(payload);
  });

  it("preserves copy action inside CodeBlock header alongside highlighted content", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const code = "const ok = true;";

    render(
      <CodeBlock>
        <CodeBlockHeader>
          <CodeBlockTitle language="typescript">ok.ts</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value={code} />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent code={code} language="typescript" />
      </CodeBlock>
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy code block" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(code);
      expect(screen.getByRole("button", { name: "Copied code block" })).toBeTruthy();
    });
  });

  it("skips empty Prism newline tokens on blank lines while preserving line count", () => {
    const code = "const a = 1;\n\nconst b = 2;";
    const { container } = render(<CodeBlockContent code={code} language="typescript" />);
    const codeEl = container.querySelector("code");
    const gutter = container.querySelector('[aria-hidden="true"]');

    expect(gutter?.children.length).toBe(3);
    expect(codeEl?.children.length).toBe(3);
    expect(codeEl?.children[1]?.querySelectorAll("span.token").length).toBe(0);
    expect(codeEl?.children[1]?.textContent).toBe("");
  });

  it("does not highlight bash $# variable as a comment", () => {
    const { container } = render(<CodeBlockContent code="echo $#" language="bash" />);
    const commentTokens = container.querySelectorAll("span.token.comment");
    const variableTokens = container.querySelectorAll("span.token.variable");

    expect(commentTokens.length).toBe(0);
    expect(variableTokens.length).toBe(1);
    expect(variableTokens[0]?.textContent).toBe("$#");
  });

  it("resolves and highlights all 18 supported languages including custom Java, C#, and Dockerfile grammars", () => {
    for (const lang of LANGUAGES) {
      expect(normalizeSyntaxLanguage(lang)).not.toBeNull();
    }

    const customSamples = [
      {
        language: "java",
        code: '@Override\npublic record User(String name) {} // note',
      },
      {
        language: "csharp",
        code: 'public async Task<string> FetchAsync() => @"ok";',
      },
      {
        language: "dockerfile",
        code: 'FROM node:22-alpine AS builder\nRUN pnpm install --frozen-lockfile # install',
      },
      {
        language: "go",
        code: 'func main() { fmt.Println("hi") }',
      },
      {
        language: "rust",
        code: 'pub fn add(a: i32, b: i32) -> i32 { a + b }',
      },
      {
        language: "graphql",
        code: 'query GetSnippet($id: ID!) { snippet(id: $id) { title } }',
      },
    ];

    for (const sample of customSamples) {
      const { container, unmount } = render(
        <CodeBlockContent code={sample.code} language={sample.language} />
      );
      const styledTokens = container.querySelectorAll("code span.token[style]");
      expect(styledTokens.length).toBeGreaterThan(0);
      if (sample.language === "dockerfile") {
        const keywordTexts = Array.from(container.querySelectorAll("code span.token.keyword")).map(
          (el) => el.textContent
        );
        expect(keywordTexts).toContain("FROM");
        expect(keywordTexts).toContain("AS");
      }
      unmount();
    }
    expect(getTechColor("gql")).toEqual(getTechColor("graphql"));
  });
});
