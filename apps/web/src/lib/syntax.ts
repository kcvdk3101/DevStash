import { Prism, type PrismTheme } from "prism-react-renderer";

const PLAIN_LANGUAGES = new Set(["plain", "plaintext", "text", "txt"]);

const LANGUAGE_ALIASES: Record<string, string> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  cli: "bash",
  linux: "bash",
  terminal: "bash",
  yml: "yaml",
  postgres: "sql",
  postgresql: "sql",
  golang: "go",
  md: "markdown",
  html: "markup",
  xml: "markup",
};

/**
 * Register a lightweight, linear-time bash grammar on Prism when not bundled by default.
 */
if (typeof Prism.languages.bash !== "object") {
  Prism.languages.bash = {
    comment: {
      pattern: /(^|\s)#.*/,
      lookbehind: true,
    },
    string: [
      {
        pattern: /"(?:\\.|[^"\\])*"/,
        greedy: true,
      },
      {
        pattern: /'[^']*'/,
        greedy: true,
      },
    ],
    variable: /\$\{[^}]+\}|\$[A-Za-z_]\w*|\$[0-9?@*#!-]/,
    keyword:
      /\b(?:if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|export|local|readonly|set|unset|exit|source)\b/,
    builtin:
      /\b(?:echo|cd|pwd|ls|cat|grep|awk|sed|curl|wget|git|docker|kubectl|pnpm|npm|yarn|npx|node|python|psql|pg_dump|ssh|scp|chmod|chown|mkdir|rm|cp|mv|tar|gzip|xargs|sudo|find|head|tail|sort|uniq|wc|tr|tee|env)\b/,
    boolean: /\b(?:true|false)\b/,
    "attr-name": {
      pattern: /(^|\s)--?[a-zA-Z0-9][a-zA-Z0-9_-]*/,
      lookbehind: true,
    },
    number: /\b\d+\b/,
    operator: /&&|\|\||>>|[|&;<>]=?|=/,
  };
}

/**
 * Normalize a snippet language or alias to a supported Prism grammar key, or null to render plain text.
 */
export function normalizeSyntaxLanguage(language?: string): string | null {
  if (!language) {
    return null;
  }
  const normalized = language.trim().toLowerCase();
  if (!normalized || PLAIN_LANGUAGES.has(normalized)) {
    return null;
  }
  const resolved = LANGUAGE_ALIASES[normalized] ?? normalized;
  return typeof Prism.languages[resolved] === "object" ? resolved : null;
}

/**
 * Restrained dark syntax theme aligned with DESIGN.md surfaces and --color-tech-* accents.
 */
export const DEVSTASH_PRISM_THEME: PrismTheme = {
  plain: {
    color: "#ffffff",
    backgroundColor: "transparent",
  },
  styles: [
    {
      types: ["comment", "prolog", "doctype", "cdata"],
      style: {
        color: "#7d8187",
        fontStyle: "italic",
      },
    },
    {
      types: ["keyword", "builtin", "selector", "atrule", "important"],
      style: {
        color: "#c4b5fd",
      },
    },
    {
      types: ["string", "char", "attr-value", "regex", "inserted"],
      style: {
        color: "#4ade80",
      },
    },
    {
      types: ["number", "boolean", "constant", "symbol", "variable"],
      style: {
        color: "#fbbf24",
      },
    },
    {
      types: ["function", "class-name", "attr-name", "property", "tag"],
      style: {
        color: "#38bdf8",
      },
    },
    {
      types: ["operator", "punctuation", "entity", "url"],
      style: {
        color: "#dadbdf",
      },
    },
    {
      types: ["deleted"],
      style: {
        color: "#fb7185",
      },
    },
  ],
};
