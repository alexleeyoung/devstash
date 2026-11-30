# Item Types

> DevStash's 7 system item types, as currently implemented. Checked against the code and the Neon `development` branch on 2026-11-30.

## Overview

Every item belongs to exactly one item type. There are 7 **system types**: rows in `item_types` with `isSystem = true` and `userId = null`, shared by all users. The schema also allows user-owned custom types (`userId` set), but custom types are a future Pro feature. Nothing creates them yet, and the app only shows types whose name is one of the 7 known names.

| # | Name      | Label     | Lucide icon  | Color     | Tailwind token  | ContentType | Main field(s)                     | Planned route     | Pro |
| - | --------- | --------- | ------------ | --------- | --------------- | ----------- | --------------------------------- | ----------------- | --- |
| 1 | `snippet` | Snippets  | `Code`       | `#3b82f6` | `snippet`       | `TEXT`      | `content`, `language`             | `/items/snippets` |     |
| 2 | `prompt`  | Prompts   | `Sparkles`   | `#8b5cf6` | `prompt`        | `TEXT`      | `content`                         | `/items/prompts`  |     |
| 3 | `command` | Commands  | `Terminal`   | `#f97316` | `command`       | `TEXT`      | `content`, `language`             | `/items/commands` |     |
| 4 | `note`    | Notes     | `StickyNote` | `#fde047` | `note`          | `TEXT`      | `content` (markdown)              | `/items/notes`    |     |
| 5 | `file`    | Files     | `File`       | `#6b7280` | `file`          | `FILE`      | `fileUrl`, `fileName`, `fileSize` | `/items/files`    | ✅  |
| 6 | `image`   | Images    | `Image`      | `#ec4899` | `image`         | `FILE`      | `fileUrl`, `fileName`, `fileSize` | `/items/images`   | ✅  |
| 7 | `link`    | Links     | `Link`       | `#10b981` | `link`          | `URL`       | `url`                             | `/items/links`    |     |

The table order is the display order (`ITEM_TYPE_NAMES`). The label is the name capitalized with an "s" added (`getItemTypeLabel`).

## Per-type purpose

- **Snippet**: reusable code (hooks, components, Dockerfiles). `language` drives the planned syntax highlighting. Seeded snippets use `typescript` and `dockerfile`.
- **Prompt**: AI prompts and system messages. The seed data doesn't set `language`.
- **Command**: shell one-liners and scripts. All seeded commands have `language = "bash"`.
- **Note**: free-form markdown notes. Not seeded; 0 items in the database.
- **File** (Pro): uploaded documents and config files, stored in Cloudflare R2. Uploads aren't built yet; 0 items.
- **Image** (Pro): screenshots, diagrams and design assets in R2. Uploads aren't built yet; 0 items.
- **Link**: bookmarks to docs, tools and articles, stored in `url`.

## ContentType

`Item.contentType` is a Prisma enum stored on the **item**, not on the type, so nothing in the database enforces the type ↔ content-type pairing.

| ContentType | Types                          | Storage                                  |
| ----------- | ------------------------------ | ---------------------------------------- |
| `TEXT`      | snippet, prompt, command, note | `content` (`@db.Text`), optional `language` |
| `FILE`      | file, image                    | `fileUrl` (R2), `fileName`, `fileSize` (bytes) |
| `URL`       | link                           | `url`                                    |

The seed picks the content type per item (`url ? "URL" : "TEXT"` in `prisma/seed.ts`). The app has no item create/edit code yet, so the pairing isn't validated anywhere.

## Where types are defined (sources of truth)

The same 7 types are defined in **three places**, and these must be kept in sync by hand:

1. **Database rows**: created by `seedSystemItemTypes()` in [prisma/seed.ts](../prisma/seed.ts) from `SYSTEM_ITEM_TYPES` in [prisma/seed-data.ts](../prisma/seed-data.ts) (`name`, `icon`, `color`). System types are looked up by name rather than upserted, because Postgres treats NULLs as distinct, so the `@@unique([name, userId])` constraint can't match `userId = null`.
2. **TypeScript constants**: [src/lib/constants/item-types.ts](../src/lib/constants/item-types.ts):
   - `ItemTypeName` union and `ITEM_TYPE_NAMES` (display order)
   - `isItemTypeName()` type guard; data helpers drop rows whose type isn't one of the 7
   - `getItemTypeLabel()`
   - `ITEM_TYPE_ICONS` (name → Lucide component)
   - `ITEM_TYPE_TEXT_COLORS` / `ITEM_TYPE_BG_COLORS` / `ITEM_TYPE_BORDER_COLORS` (name → Tailwind class: `text-snippet`, `bg-snippet`, `border-l-snippet`, …)
3. **CSS theme tokens**: `--color-snippet` … `--color-link` in `@theme inline` in [src/app/globals.css](../src/app/globals.css), which generate those Tailwind utilities.

The `icon` and `color` columns in the database are **not read by the app**. Queries only select `itemType.name`, and the UI gets the icon and color from the constants above. Changing a color in the database has no visible effect.

## How types are displayed

All colors come from Tailwind classes; no inline styles are used.

| Place | File | What it shows |
| ----- | ---- | ------------- |
| Sidebar → Types | [SidebarContent.tsx](../src/components/layout/SidebarContent.tsx) | One row per type: colored icon (`ITEM_TYPE_TEXT_COLORS`), label, outline **PRO** badge for `file`/`image` (`PRO_TYPES`), item count. Links to `/items/{name}s`. Types with 0 items still show. |
| Sidebar → Collections (recent) | same | Dot colored with `ITEM_TYPE_BG_COLORS` for the collection's most-used type. |
| Item card | [ItemCard.tsx](../src/components/dashboard/ItemCard.tsx) | Left border in the type color (`ITEM_TYPE_BORDER_COLORS`), colored icon on a neutral `bg-muted` tile. |
| Collection card | [CollectionCard.tsx](../src/components/dashboard/CollectionCard.tsx) | Left border from the most-used type, plus one colored icon per type present (most-used first). |
| Profile → Usage | [ProfileContent.tsx](../src/components/profile/ProfileContent.tsx) | Per-type item counts for all 7 types, with icon and label. |

The PRO badge is only a label; nothing restricts Pro types yet.

## Data helpers

- `getItemTypesWithCounts(email)` in [src/lib/db/items.ts](../src/lib/db/items.ts) loads `isSystem` types with a filtered `_count` of the user's items in one query, then sorts them by `ITEM_TYPE_NAMES`. Used by the sidebar (demo user) and the profile page (session user).
- `ItemSummary.typeName` (items) and `CollectionSummary.typeNames` (collections, most-used first, via `summarizeTypes` in [src/lib/db/collections.ts](../src/lib/db/collections.ts)) carry the type to the UI.

## Schema

```prisma
model ItemType {
  id       String  @id @default(cuid())
  name     String
  icon     String
  color    String
  isSystem Boolean @default(false)
  userId   String?   // null for system types
  user     User?   @relation(fields: [userId], references: [id], onDelete: Cascade)
  items    Item[]
  defaultForCollections Collection[]

  @@unique([name, userId])
  @@index([userId])
  @@map("item_types")
}
```

Relation rules:

- `Item.itemType`: `onDelete: Restrict`, so a type can't be deleted while items use it.
- `Collection.defaultType`: `onDelete: SetNull`, so deleting a type clears it as a collection's default. In the seed, every collection except DevOps has a default type.
- A user-owned type is deleted along with its user (`Cascade`).

## Current database state (development branch)

| Type    | Items | Notes |
| ------- | ----: | ----- |
| snippet | 6     | 4 demo (`typescript` ×3, `dockerfile` ×1) + 2 test rows |
| prompt  | 3     | demo |
| command | 5     | demo, all `bash` |
| note    | 0     | |
| file    | 0     | |
| image   | 0     | |
| link    | 7     | 6 demo + 1 test row |

All 7 types exist with the seeded icon and color values, `isSystem = true` and `userId = null`. The seed creates 18 demo items. The 3 extra rows (snippets "A" and "B", link "C") belong to a non-demo user, were created on 2026-11-30, and have no `content` or `url`. They look like leftover test data, and they show that the database doesn't require the field that matches the content type.

## Gaps and notes

- **`/items/*` routes don't exist yet.** The sidebar links to them, so they currently 404.
- **No content-type enforcement.** Nothing makes a `link` have `URL` content and a `url`, or a `snippet` have `content`. Add this to the Zod schemas when item CRUD is built.
- **Three sources of truth.** When a type is added or changed, update the seed data, the constants and the CSS tokens together. The DB `icon`/`color` columns are currently decorative.
- **`language`** is free text (no fixed list). It's used for snippets and commands, though nothing renders it yet.
- **Pro gating** (`file`, `image`) is a badge only; File and Image items can't be created because uploads (R2) aren't built.
- **Custom types** are supported by the schema (`userId`, `@@unique([name, userId])`), but `isItemTypeName()` would hide them from every list until the UI handles names outside the 7 system types.

## Sources

- [prisma/schema.prisma](../prisma/schema.prisma)
- [prisma/seed.ts](../prisma/seed.ts), [prisma/seed-data.ts](../prisma/seed-data.ts)
- [src/lib/constants/item-types.ts](../src/lib/constants/item-types.ts)
- [src/app/globals.css](../src/app/globals.css)
- [src/lib/db/items.ts](../src/lib/db/items.ts), [src/lib/db/collections.ts](../src/lib/db/collections.ts)
- [src/components/layout/SidebarContent.tsx](../src/components/layout/SidebarContent.tsx), [src/components/dashboard/ItemCard.tsx](../src/components/dashboard/ItemCard.tsx), [src/components/dashboard/CollectionCard.tsx](../src/components/dashboard/CollectionCard.tsx), [src/components/profile/ProfileContent.tsx](../src/components/profile/ProfileContent.tsx)
- Neon `devstah` / `development` branch: read-only queries on `item_types` and `items`
