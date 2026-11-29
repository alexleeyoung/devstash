import { connection } from "next/server";

import type { ItemTypeName } from "@/lib/constants/item-types";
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

export async function getItemStats(email = DEMO_USER_EMAIL): Promise<ItemStats> {
  await connection();
  const where = { user: { email } };
  const [items, favoriteItems] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.count({ where: { ...where, isFavorite: true } }),
  ]);
  return { items, favoriteItems };
}
