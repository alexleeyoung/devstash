import { connection } from "next/server";

import { ITEM_TYPE_NAMES, type ItemTypeName } from "@/lib/constants/item-types";
import { DEMO_USER_EMAIL } from "@/lib/db/collections";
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
} as const;

type ItemRow = {
  id: string;
  title: string;
  description: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  updatedAt: Date;
  itemType: { name: string };
  tags: { name: string }[];
};

function toSummary({ itemType, tags, ...item }: ItemRow): ItemSummary {
  return {
    ...item,
    typeName: itemType.name as ItemTypeName,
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
  return items.map(toSummary);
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
  return items.map(toSummary);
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

  const order = (name: string) => ITEM_TYPE_NAMES.indexOf(name as ItemTypeName);
  return types
    .filter((type) => order(type.name) !== -1)
    .sort((a, b) => order(a.name) - order(b.name))
    .map((type) => ({
      id: type.id,
      name: type.name as ItemTypeName,
      itemCount: type._count.items,
    }));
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
