# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

DevStash — a Next.js 16 (App Router) app with React 19, TypeScript (strict) and Tailwind CSS v4. Currently a minimal starting point: `src/app/page.tsx` renders a single `<h1>devstash</h1>`.

## context files

read the following to get the full context of the project

- @context/project-overview.md
- @context/coding-standards.md
- @context/ai-interaction.md
- @context/current-feature.md

## Commands

- `npm run dev` — dev server at http://localhost:3000
- `npm run build` — production build (also type-checks)
- `npm run start` — serve the production build
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)

- `npm test` — Vitest in watch mode; `npm run test:run` runs once

Unit tests (Vitest, Node environment) cover only server actions (`src/actions/`) and utilities (`src/lib/`); components and pages aren't unit-tested. Tests are colocated as `*.test.ts` next to the source and mock `@/auth`, `@/lib/prisma`, Next APIs, email and rate limiting with `vi.mock`, so they never hit Neon, Upstash or Resend.

## Next.js version caveats

This Next.js version differs from older training data (see AGENTS.md). Before writing Next.js code, check the bundled docs in `node_modules/next/dist/docs/` (`01-app/` for the App Router). Notable things already in this repo:

- `next.config.ts` enables `cacheComponents` and `partialPrefetching` — data fetching and caching follow the Cache Components model, not the older `fetch`-cache / route segment config defaults.
- Layouts and pages use the global generated types `LayoutProps<"/">` / `PageProps<...>` (from `.next/types`) instead of hand-written prop types.

## Styling

- Tailwind v4 is wired through Turbopack: `next.config.ts` runs `*.css` through the `@tailwindcss/turbopack` loader. There is **no** `postcss.config` or `tailwind.config` file — don't add one; configure theme tokens in CSS with `@theme`.
- `src/app/globals.css` contains only `@import "tailwindcss";` (starter theme variables were removed).
- `src/app/layout.tsx` still loads Geist / Geist Mono via `next/font` and sets the default "Create Next App" metadata; the font CSS variables are no longer mapped into the Tailwind theme.

## Structure

- `src/app/` — App Router routes (`layout.tsx`, `page.tsx`, `globals.css`)
- `public/` — static assets (currently empty)
- Import alias: `@/*` → `src/*`

## Neon MCP

When using the Neon MCP server, always target the DevStash database unless I say otherwise:

- **Project:** `devstah` — id `lively-dust-56442844`
- **Branch:** `development` — id `br-old-fog-bdvej8gm`
- **Database:** `neondb`

Rules:

- Always pass `project_id: "lively-dust-56442844"` and `branch_id: "br-old-fog-bdvej8gm"` explicitly. Never omit `branch_id`, because omitting it targets the default `production` branch.
- Only touch the `production` branch (`br-withered-truth-bdb65buf`) when I explicitly ask for production.
- Read-only queries (SELECT, describe, list) are fine without asking.
- Ask before any write or destructive SQL (INSERT/UPDATE/DELETE/DROP/ALTER) or branch changes.
- Never change the schema through the MCP. Schema changes go through `npx prisma migrate dev` (see Database in coding-standards.md).
