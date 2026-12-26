/**
 * Visual styling classes for a language badge, tag pill, status dot, and selected accent border.
 */
export interface TechColorStyle {
  badge: string;
  activeBadge: string;
  dot: string;
  accentBorder: string;
}

const TECH_TONES = {
  sky: {
    badge: "border-sky-400/40 bg-sky-400/10 text-sky-300",
    activeBadge: "border-sky-400/80 bg-sky-400/20 text-sky-200",
    dot: "bg-tech-ts",
    accentBorder: "border-l-tech-ts",
  },
  yellow: {
    badge: "border-yellow-400/40 bg-yellow-400/10 text-yellow-300",
    activeBadge: "border-yellow-400/80 bg-yellow-400/20 text-yellow-200",
    dot: "bg-tech-js",
    accentBorder: "border-l-tech-js",
  },
  blue: {
    badge: "border-blue-400/40 bg-blue-400/10 text-blue-300",
    activeBadge: "border-blue-400/80 bg-blue-400/20 text-blue-200",
    dot: "bg-tech-py",
    accentBorder: "border-l-tech-py",
  },
  green: {
    badge: "border-green-400/40 bg-green-400/10 text-green-300",
    activeBadge: "border-green-400/80 bg-green-400/20 text-green-200",
    dot: "bg-tech-bash",
    accentBorder: "border-l-tech-bash",
  },
  violet: {
    badge: "border-violet-400/40 bg-violet-400/10 text-violet-300",
    activeBadge: "border-violet-400/80 bg-violet-400/20 text-violet-200",
    dot: "bg-tech-sql",
    accentBorder: "border-l-tech-sql",
  },
  amber: {
    badge: "border-amber-400/40 bg-amber-400/10 text-amber-300",
    activeBadge: "border-amber-400/80 bg-amber-400/20 text-amber-200",
    dot: "bg-tech-json",
    accentBorder: "border-l-tech-json",
  },
  cyan: {
    badge: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
    activeBadge: "border-cyan-400/80 bg-cyan-400/20 text-cyan-200",
    dot: "bg-tech-docker",
    accentBorder: "border-l-tech-docker",
  },
  orange: {
    badge: "border-orange-400/40 bg-orange-400/10 text-orange-300",
    activeBadge: "border-orange-400/80 bg-orange-400/20 text-orange-200",
    dot: "bg-tech-orange",
    accentBorder: "border-l-tech-orange",
  },
  pink: {
    badge: "border-pink-400/40 bg-pink-400/10 text-pink-300",
    activeBadge: "border-pink-400/80 bg-pink-400/20 text-pink-200",
    dot: "bg-tech-pink",
    accentBorder: "border-l-tech-pink",
  },
  emerald: {
    badge: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
    activeBadge: "border-emerald-400/80 bg-emerald-400/20 text-emerald-200",
    dot: "bg-tech-emerald",
    accentBorder: "border-l-tech-emerald",
  },
} as const satisfies Record<string, TechColorStyle>;

type TechToneKey = keyof typeof TECH_TONES;

const TECH_MAP: Record<string, TechToneKey> = {
  typescript: "sky",
  ts: "sky",
  react: "sky",
  nextjs: "sky",
  next: "sky",
  frontend: "sky",
  tsx: "sky",
  markdown: "sky",
  md: "sky",
  javascript: "yellow",
  js: "yellow",
  jsx: "yellow",
  vite: "yellow",
  python: "blue",
  py: "blue",
  django: "blue",
  fastapi: "blue",
  ml: "blue",
  ai: "blue",
  cpp: "blue",
  "c++": "blue",
  c: "blue",
  bash: "green",
  sh: "green",
  shell: "green",
  cli: "green",
  linux: "green",
  zsh: "green",
  terminal: "green",
  sql: "violet",
  postgres: "violet",
  postgresql: "violet",
  db: "violet",
  database: "violet",
  prisma: "violet",
  graphql: "violet",
  gql: "violet",
  csharp: "violet",
  cs: "violet",
  "c#": "violet",
  dotnet: "violet",
  json: "amber",
  yaml: "amber",
  yml: "amber",
  env: "amber",
  config: "amber",
  toml: "amber",
  docker: "cyan",
  dockerfile: "cyan",
  k8s: "cyan",
  kubernetes: "cyan",
  devops: "cyan",
  ops: "cyan",
  ci: "cyan",
  nginx: "cyan",
  cloud: "cyan",
  git: "orange",
  rust: "orange",
  java: "orange",
  html: "orange",
  auth: "orange",
  security: "orange",
  aws: "orange",
  css: "pink",
  tailwind: "pink",
  ui: "pink",
  design: "pink",
  scss: "pink",
  node: "emerald",
  nodejs: "emerald",
  go: "emerald",
  golang: "emerald",
  api: "emerald",
  backend: "emerald",
  express: "emerald",
};

const FALLBACK_TONES: readonly TechToneKey[] = [
  "sky",
  "cyan",
  "emerald",
  "violet",
  "amber",
  "pink",
  "orange",
  "blue",
  "green",
  "yellow",
];

function hashTechName(normalized: string): number {
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Resolve a curated tech palette style for a language or tag name, with a deterministic
 * fallback tone for custom tags.
 */
export function getTechColor(name: string): TechColorStyle {
  const normalized = name.trim().replace(/^#/, "").toLowerCase();
  if (!normalized) {
    return TECH_TONES.sky;
  }
  const direct = TECH_MAP[normalized];
  if (direct) {
    return TECH_TONES[direct];
  }
  const fallbackKey = FALLBACK_TONES[hashTechName(normalized) % FALLBACK_TONES.length] ?? "sky";
  return TECH_TONES[fallbackKey];
}
