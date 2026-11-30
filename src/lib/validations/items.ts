import { z } from "zod";

import type { ItemTypeName } from "@/lib/constants/item-types";

const TITLE_MAX = 200;
const TEXT_MAX = 2_000;
const CONTENT_MAX = 100_000;
const LANGUAGE_MAX = 50;
const URL_MAX = 2_048;
const TAG_MAX = 50;
const TAGS_MAX = 20;

// Which type-specific fields an item type can edit; the rest stay untouched on save.
export interface EditableItemFields {
  content: boolean;
  language: boolean;
  url: boolean;
}

const TEXT_TYPES: readonly ItemTypeName[] = ["snippet", "prompt", "command", "note"];
const LANGUAGE_TYPES: readonly ItemTypeName[] = ["snippet", "command"];

export function getEditableItemFields(typeName: ItemTypeName): EditableItemFields {
  return {
    content: TEXT_TYPES.includes(typeName),
    language: LANGUAGE_TYPES.includes(typeName),
    url: typeName === "link",
  };
}

// Splits the comma-separated tags input into unique, trimmed, non-empty names.
export function parseTags(input: string): string[] {
  const tags = input
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  return [...new Set(tags)];
}

// Optional text: trimmed, and empty or missing becomes null.
function optionalText(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max.toLocaleString("en-US")} characters`)
    .nullish()
    .transform((value) => value || null);
}

export const itemIdSchema = z.string().min(1).max(64);

export const updateItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(TITLE_MAX, `Title must be at most ${TITLE_MAX} characters`),
  description: optionalText(TEXT_MAX, "Description"),
  content: optionalText(CONTENT_MAX, "Content"),
  language: optionalText(LANGUAGE_MAX, "Language"),
  // Only http(s): the drawer renders the URL as a link, so `javascript:` must not pass.
  url: optionalText(URL_MAX, "URL").pipe(
    z.url({ protocol: /^https?$/, error: "Enter a valid http(s) URL" }).nullable(),
  ),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Tags can't be empty")
        .max(TAG_MAX, `Tags must be at most ${TAG_MAX} characters`),
    )
    .max(TAGS_MAX, `Use at most ${TAGS_MAX} tags`)
    .transform((tags) => [...new Set(tags)]),
});

export type UpdateItemInput = z.input<typeof updateItemSchema>;
export type UpdateItemData = z.output<typeof updateItemSchema>;

// Types that can be created from the New Item dialog (file and image need uploads).
export const CREATABLE_ITEM_TYPES = [
  "snippet",
  "prompt",
  "command",
  "note",
  "link",
] as const satisfies readonly ItemTypeName[];

export type CreatableItemType = (typeof CREATABLE_ITEM_TYPES)[number];

// Same field rules as editing, plus the type; links need a URL.
export const createItemSchema = updateItemSchema
  .extend({ type: z.enum(CREATABLE_ITEM_TYPES, { error: "Choose an item type" }) })
  .refine((data) => data.type !== "link" || data.url !== null, {
    message: "URL is required",
    path: ["url"],
  });

export type CreateItemInput = z.input<typeof createItemSchema>;
export type CreateItemData = z.output<typeof createItemSchema>;
