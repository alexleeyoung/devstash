import { connection } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import {
  ITEM_TYPE_NAMES,
  isItemTypeName,
  type ItemTypeName,
} from "@/lib/constants/item-types";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";

const RECENT_ITEMS_LIMIT = 10;

export interface ItemSummary {
  id: string;
  title: string;
  description: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  typeName: ItemTypeName;
  tags: string[];
  updatedAt: Date;
}

export interface ItemTypeWithCount {
  id: string;
  name: ItemTypeName;
  itemCount: number;
}

export interface ItemStats {
  items: number;
  favoriteItems: number;
}

const ITEM_SUMMARY_SELECT = {
  id: true,
  title: true,
  description: true,
  isPinned: true,
  isFavorite: true,
  updatedAt: true,
  itemType: { select: { name: true } },
  tags: { select: { name: true }, orderBy: { name: "asc" } },
} as const satisfies Prisma.ItemSelect;

type ItemRow = Prisma.ItemGetPayload<{ select: typeof ITEM_SUMMARY_SELECT }>;

// Returns null for items whose type isn't a known system type.
function toSummary({ itemType, tags, ...item }: ItemRow): ItemSummary | null {
  if (!isItemTypeName(itemType.name)) return null;
  return {
    ...item,
    typeName: itemType.name,
    tags: tags.map((tag) => tag.name),
  };
}

export async function getPinnedItems(
  email = DEMO_USER_EMAIL,
): Promise<ItemSummary[]> {
  // Read fresh data per request instead of during prerendering.
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email }, isPinned: true },
    orderBy: { updatedAt: "desc" },
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

export async function getRecentItems(
  email = DEMO_USER_EMAIL,
  limit = RECENT_ITEMS_LIMIT,
): Promise<ItemSummary[]> {
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

export async function getItemsByType(
  typeName: ItemTypeName,
  email = DEMO_USER_EMAIL,
): Promise<ItemSummary[]> {
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email }, itemType: { name: typeName, isSystem: true } },
    orderBy: { updatedAt: "desc" },
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

// System item types in display order, each with the user's item count
// (types with no items are included with a count of 0).
export async function getItemTypesWithCounts(
  email = DEMO_USER_EMAIL,
): Promise<ItemTypeWithCount[]> {
  await connection();
  const types = await prisma.itemType.findMany({
    where: { isSystem: true },
    select: {
      id: true,
      name: true,
      _count: { select: { items: { where: { user: { email } } } } },
    },
  });

  const order = (name: ItemTypeName) => ITEM_TYPE_NAMES.indexOf(name);
  return types
    .flatMap(({ id, name, _count }) =>
      isItemTypeName(name) ? [{ id, name, itemCount: _count.items }] : [],
    )
    .sort((a, b) => order(a.name) - order(b.name));
}

export async function getItemStats(email = DEMO_USER_EMAIL): Promise<ItemStats> {
  await connection();
  const where = { user: { email } };
  const [items, favoriteItems] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.count({ where: { ...where, isFavorite: true } }),
  ]);
  return { items, favoriteItems };
}
