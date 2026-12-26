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
  cs: "csharp",
  "c#": "csharp",
  dotnet: "csharp",
  docker: "dockerfile",
  containerfile: "dockerfile",
  "c++": "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  gql: "graphql",
  md: "markdown",
  html: "markup",
  htm: "markup",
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
 * Register a lightweight, linear-time Java grammar on Prism when not bundled by default.
 */
if (typeof Prism.languages.java !== "object") {
  Prism.languages.java = {
    comment: [/\/\*[\s\S]*?\*\//, /\/\/.*/],
    string: {
      pattern: /"(?:\\.|[^"\\\r\n])*"/,
      greedy: true,
    },
    char: {
      pattern: /'(?:\\.|[^'\\\r\n])'/,
      greedy: true,
    },
    "class-name": /@[A-Za-z_]\w*/,
    keyword:
      /\b(?:abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|exports|extends|final|finally|float|for|if|implements|import|instanceof|int|interface|long|module|native|new|non-sealed|null|open|opens|package|permits|private|protected|provides|public|record|requires|return|sealed|short|static|strictfp|super|switch|synchronized|this|throw|throws|to|transient|transitive|try|uses|var|void|volatile|while|with|yield)\b/,
    boolean: /\b(?:true|false)\b/,
    function: /\b[a-zA-Z_]\w*(?=\s*\()/,
    number: /\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?[lLfFdD]?)\b/,
    operator: /->|::|[+\-*/%&|^~<>!=]=?/,
    punctuation: /[{}[\];(),.:]/,
  };
}

/**
 * Register a lightweight, linear-time C# grammar on Prism when not bundled by default.
 */
if (typeof Prism.languages.csharp !== "object") {
  Prism.languages.csharp = {
    comment: [/\/\*[\s\S]*?\*\//, /\/\/.*/],
    string: [
      {
        pattern: /@"(?:""|[^"])*"/,
        greedy: true,
      },
      {
        pattern: /\$?"(?:\\.|[^"\\\r\n])*"/,
        greedy: true,
      },
    ],
    char: {
      pattern: /'(?:\\.|[^'\\\r\n])'/,
      greedy: true,
    },
    keyword:
      /\b(?:abstract|as|async|await|base|bool|break|byte|case|catch|char|checked|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extern|finally|fixed|float|for|foreach|from|get|global|goto|if|implicit|in|init|int|interface|internal|is|join|let|lock|long|namespace|new|notnull|null|object|operator|orderby|out|override|params|partial|private|protected|public|readonly|record|ref|required|return|sbyte|sealed|select|set|short|sizeof|stackalloc|static|string|struct|switch|this|throw|try|typeof|uint|ulong|unchecked|unsafe|ushort|using|value|var|virtual|void|volatile|when|where|while|with|yield)\b/,
    boolean: /\b(?:true|false)\b/,
    function: /\b[a-zA-Z_]\w*(?=\s*\()/,
    number: /\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?[mMfFdDuUlL]?)\b/,
    operator: /=>|\?\?|\?\.|[+\-*/%&|^~<>!=]=?/,
    punctuation: /[{}[\];(),.:]/,
  };
}

/**
 * Register a lightweight, linear-time Dockerfile grammar on Prism when not bundled by default.
 */
if (typeof Prism.languages.dockerfile !== "object") {
  Prism.languages.dockerfile = {
    comment: {
      pattern: /(^|\s)#.*/,
      lookbehind: true,
    },
    string: [
      {
        pattern: /"(?:\\.|[^"\\\r\n])*"/,
        greedy: true,
      },
      {
        pattern: /'[^'\r\n]*'/,
        greedy: true,
      },
    ],
    keyword: [
      {
        pattern:
          /(^\s*)(?:ADD|ARG|CMD|COPY|ENTRYPOINT|ENV|EXPOSE|FROM|HEALTHCHECK|LABEL|MAINTAINER|ONBUILD|RUN|SHELL|STOPSIGNAL|USER|VOLUME|WORKDIR)\b/im,
        lookbehind: true,
      },
      /\bAS\b/i,
    ],
    variable: /\$\{[^}\r\n]+\}|\$[A-Za-z_]\w*/,
    "attr-name": {
      pattern: /(^|\s)--[a-zA-Z0-9][a-zA-Z0-9_-]*/,
      lookbehind: true,
    },
    number: /\b\d+\b/,
    operator: /&&|\|\||\\$|=/m,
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
