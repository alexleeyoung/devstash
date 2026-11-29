export const DEMO_USER = {
  email: "demo@devstash.io",
  name: "Demo User",
  password: "12345678",
};

export const SYSTEM_ITEM_TYPES = [
  { name: "snippet", icon: "Code", color: "#3b82f6" },
  { name: "prompt", icon: "Sparkles", color: "#8b5cf6" },
  { name: "command", icon: "Terminal", color: "#f97316" },
  { name: "note", icon: "StickyNote", color: "#fde047" },
  { name: "file", icon: "File", color: "#6b7280" },
  { name: "image", icon: "Image", color: "#ec4899" },
  { name: "link", icon: "Link", color: "#10b981" },
];

export type SeedItemType = "snippet" | "prompt" | "command" | "link";

export interface SeedItem {
  type: SeedItemType;
  title: string;
  description: string;
  content?: string;
  language?: string;
  url?: string;
}

export interface SeedCollection {
  name: string;
  description: string;
  defaultType?: SeedItemType;
  items: SeedItem[];
}

const USE_DEBOUNCE = `import { useEffect, useState } from "react";

export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : initial;
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}`;

const COMPOUND_COMPONENT = `import { createContext, useContext, useState, type ReactNode } from "react";

interface TabsContextValue {
  active: string;
  setActive: (id: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error("Tabs.* must be used inside <Tabs>");
  return ctx;
}

export function Tabs({ initial, children }: { initial: string; children: ReactNode }) {
  const [active, setActive] = useState(initial);
  return <TabsContext.Provider value={{ active, setActive }}>{children}</TabsContext.Provider>;
}

Tabs.Trigger = function Trigger({ id, children }: { id: string; children: ReactNode }) {
  const { active, setActive } = useTabs();
  return (
    <button aria-selected={active === id} onClick={() => setActive(id)}>
      {children}
    </button>
  );
};

Tabs.Panel = function Panel({ id, children }: { id: string; children: ReactNode }) {
  const { active } = useTabs();
  return active === id ? <div>{children}</div> : null;
};`;

const UTILS = `export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function formatBytes(bytes: number, decimals = 1) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return \`\${(bytes / 1024 ** i).toFixed(decimals)} \${units[i]}\`;
}

export function groupBy<T, K extends PropertyKey>(list: T[], getKey: (item: T) => K) {
  return list.reduce(
    (acc, item) => {
      (acc[getKey(item)] ??= []).push(item);
      return acc;
    },
    {} as Record<K, T[]>,
  );
}`;

const CODE_REVIEW_PROMPT = `You are a senior software engineer doing a code review.

Review the code below and report:
1. Bugs and logic errors (with the line and a concrete failing case)
2. Security issues (input validation, auth checks, injection, secrets)
3. Performance problems (unnecessary work, N+1 queries, re-renders)
4. Readability and naming issues

Rank findings by severity. For each one, explain why it matters and suggest a fix.
Skip style nitpicks that a linter would catch.

Code:
{{code}}`;

const DOCS_PROMPT = `Write documentation for the following code.

Include:
- A one-paragraph summary of what it does and when to use it
- Parameters / props with types and defaults
- Return value
- A short, realistic usage example
- Edge cases and errors it can throw

Use Markdown. Keep it concise; don't restate what the types already make obvious.

Code:
{{code}}`;

const REFACTOR_PROMPT = `Refactor the code below without changing its behavior.

Goals:
- Smaller, single-purpose functions
- Clear names
- Remove duplication and dead code
- Keep the public API the same

First list the changes you plan and why, then give the full refactored code.
Point out anything that looks like a bug, but don't fix it silently.

Code:
{{code}}`;

const DOCKERFILE = `# Multi-stage build for a Next.js app
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]`;

const DEPLOY_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail

npm ci
npx prisma migrate deploy
npm run build
pm2 reload ecosystem.config.js --update-env`;

export const SEED_COLLECTIONS: SeedCollection[] = [
  {
    name: "React Patterns",
    description: "Reusable React patterns and hooks",
    defaultType: "snippet",
    items: [
      {
        type: "snippet",
        title: "useDebounce & useLocalStorage hooks",
        description: "Debounce a changing value and persist state to localStorage",
        language: "typescript",
        content: USE_DEBOUNCE,
      },
      {
        type: "snippet",
        title: "Compound Tabs component",
        description: "Compound component pattern backed by a context provider",
        language: "typescript",
        content: COMPOUND_COMPONENT,
      },
      {
        type: "snippet",
        title: "Utility functions",
        description: "cn class joiner, formatBytes and groupBy helpers",
        language: "typescript",
        content: UTILS,
      },
    ],
  },
  {
    name: "AI Workflows",
    description: "AI prompts and workflow automations",
    defaultType: "prompt",
    items: [
      {
        type: "prompt",
        title: "Code review prompt",
        description: "Severity-ranked review for bugs, security and performance",
        content: CODE_REVIEW_PROMPT,
      },
      {
        type: "prompt",
        title: "Documentation generator",
        description: "Generate concise Markdown docs for a function or component",
        content: DOCS_PROMPT,
      },
      {
        type: "prompt",
        title: "Refactoring assistant",
        description: "Behavior-preserving refactor with a plan first",
        content: REFACTOR_PROMPT,
      },
    ],
  },
  {
    name: "DevOps",
    description: "Infrastructure and deployment resources",
    items: [
      {
        type: "snippet",
        title: "Next.js multi-stage Dockerfile",
        description: "Small production image using standalone output",
        language: "dockerfile",
        content: DOCKERFILE,
      },
      {
        type: "command",
        title: "Deploy script",
        description: "Install, migrate, build and reload with PM2",
        language: "bash",
        content: DEPLOY_SCRIPT,
      },
      {
        type: "link",
        title: "Docker documentation",
        description: "Official Docker docs and reference",
        url: "https://docs.docker.com",
      },
      {
        type: "link",
        title: "GitHub Actions documentation",
        description: "Workflows, runners and CI/CD reference",
        url: "https://docs.github.com/en/actions",
      },
    ],
  },
  {
    name: "Terminal Commands",
    description: "Useful shell commands for everyday development",
    defaultType: "command",
    items: [
      {
        type: "command",
        title: "Undo last commit, keep changes",
        description: "Move HEAD back one commit and leave changes staged",
        language: "bash",
        content: "git reset --soft HEAD~1",
      },
      {
        type: "command",
        title: "Clean up Docker",
        description: "Remove stopped containers, unused images, networks and build cache",
        language: "bash",
        content: "docker system prune -af",
      },
      {
        type: "command",
        title: "Kill process on a port",
        description: "Free up a port held by a stuck dev server",
        language: "bash",
        content: "lsof -ti :3000 | xargs kill -9",
      },
      {
        type: "command",
        title: "Clean reinstall dependencies",
        description: "Delete node_modules and reinstall from the lockfile",
        language: "bash",
        content: "rm -rf node_modules && npm ci",
      },
    ],
  },
  {
    name: "Design Resources",
    description: "UI/UX resources and references",
    defaultType: "link",
    items: [
      {
        type: "link",
        title: "Tailwind CSS docs",
        description: "Utility classes and v4 theme configuration",
        url: "https://tailwindcss.com/docs",
      },
      {
        type: "link",
        title: "shadcn/ui",
        description: "Accessible components you copy into your project",
        url: "https://ui.shadcn.com",
      },
      {
        type: "link",
        title: "Material Design 3",
        description: "Google's open-source design system",
        url: "https://m3.material.io",
      },
      {
        type: "link",
        title: "Lucide icons",
        description: "Open-source icon library used by DevStash",
        url: "https://lucide.dev/icons",
      },
    ],
  },
];
