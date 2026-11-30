import {
  Code,
  File,
  Image,
  Link,
  Sparkles,
  StickyNote,
  Terminal,
  type LucideIcon,
} from "lucide-react";

export type ItemTypeName =
  | "snippet"
  | "prompt"
  | "command"
  | "note"
  | "file"
  | "image"
  | "link";

// Display order for the system types.
export const ITEM_TYPE_NAMES: readonly ItemTypeName[] = [
  "snippet",
  "prompt",
  "command",
  "note",
  "file",
  "image",
  "link",
];

export function isItemTypeName(name: string): name is ItemTypeName {
  return (ITEM_TYPE_NAMES as readonly string[]).includes(name);
}

// "snippet" -> "Snippets"
export function getItemTypeLabel(name: ItemTypeName) {
  return `${name[0].toUpperCase()}${name.slice(1)}s`;
}

// "snippet" -> "snippets", the `/items/[type]` URL segment.
export function getItemTypeSlug(name: ItemTypeName) {
  return `${name}s`;
}

// "snippets" -> "snippet"; null for anything that isn't a system type's slug.
export function getItemTypeFromSlug(slug: string): ItemTypeName | null {
  return ITEM_TYPE_NAMES.find((name) => getItemTypeSlug(name) === slug) ?? null;
}

export const ITEM_TYPE_ICONS: Record<ItemTypeName, LucideIcon> = {
  snippet: Code,
  prompt: Sparkles,
  command: Terminal,
  note: StickyNote,
  file: File,
  image: Image,
  link: Link,
};

export const ITEM_TYPE_TEXT_COLORS: Record<ItemTypeName, string> = {
  snippet: "text-snippet",
  prompt: "text-prompt",
  command: "text-command",
  note: "text-note",
  file: "text-file",
  image: "text-image",
  link: "text-link",
};

export const ITEM_TYPE_BG_COLORS: Record<ItemTypeName, string> = {
  snippet: "bg-snippet",
  prompt: "bg-prompt",
  command: "bg-command",
  note: "bg-note",
  file: "bg-file",
  image: "bg-image",
  link: "bg-link",
};

export const ITEM_TYPE_BORDER_COLORS: Record<ItemTypeName, string> = {
  snippet: "border-l-snippet",
  prompt: "border-l-prompt",
  command: "border-l-command",
  note: "border-l-note",
  file: "border-l-file",
  image: "border-l-image",
  link: "border-l-link",
};
