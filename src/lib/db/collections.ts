import { cache } from "react";
import { connection } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { isItemTypeName, type ItemTypeName } from "@/lib/constants/item-types";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";

const RECENT_COLLECTIONS_LIMIT = 6;
const SIDEBAR_RECENT_LIMIT = 5;

export interface CollectionSummary {
  id: string;
  name: string;
  description: string | null;
  isFavorite: boolean;
  itemCount: number;
  // Item types in the collection, most-used first.
  typeNames: ItemTypeName[];
  lastActivity: number;
}

export interface SidebarCollections {
  favorites: CollectionSummary[];
  recent: CollectionSummary[];
}

export interface CollectionStats {
  collections: number;
  favoriteCollections: number;
}

const COLLECTION_ITEM_SELECT = {
  item: {
    select: { updatedAt: true, itemType: { select: { name: true } } },
  },
} as const satisfies Prisma.ItemCollectionSelect;

type CollectionItemRow = Prisma.ItemCollectionGetPayload<{
  select: typeof COLLECTION_ITEM_SELECT;
}>;

// Item types in the collection, most-used first (unknown types skipped).
function summarizeTypes(rows: CollectionItemRow[]): ItemTypeName[] {
  const counts = new Map<ItemTypeName, number>();
  for (const { item } of rows) {
    const name = item.itemType.name;
    if (isItemTypeName(name)) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}

// All of a user's collections, newest item activity first. Wrapped in
// cache() so the dashboard grid and the sidebar share one query per request.
const getCollectionSummaries = cache(async function getCollectionSummaries(
  email: string,
): Promise<CollectionSummary[]> {
  // Read fresh data per request instead of during prerendering.
  await connection();
  const collections = await prisma.collection.findMany({
    where: { user: { email } },
    include: { items: { select: COLLECTION_ITEM_SELECT } },
  });

  return collections
    .map((collection) => ({
      id: collection.id,
      name: collection.name,
      description: collection.description,
      isFavorite: collection.isFavorite,
      itemCount: collection.items.length,
      typeNames: summarizeTypes(collection.items),
      lastActivity: collection.items.reduce(
        (latest, { item }) => Math.max(latest, item.updatedAt.getTime()),
        collection.updatedAt.getTime(),
      ),
    }))
    .sort((a, b) => b.lastActivity - a.lastActivity);
});

export async function getRecentCollections(
  email = DEMO_USER_EMAIL,
  limit = RECENT_COLLECTIONS_LIMIT,
): Promise<CollectionSummary[]> {
  const collections = await getCollectionSummaries(email);
  return collections.slice(0, limit);
}

// Sidebar list: every favorite, plus the most recently active non-favorites.
export async function getSidebarCollections(
  email = DEMO_USER_EMAIL,
  recentLimit = SIDEBAR_RECENT_LIMIT,
): Promise<SidebarCollections> {
  const collections = await getCollectionSummaries(email);
  return {
    favorites: collections.filter((c) => c.isFavorite),
    recent: collections.filter((c) => !c.isFavorite).slice(0, recentLimit),
  };
}

export async function getCollectionStats(
  email = DEMO_USER_EMAIL,
): Promise<CollectionStats> {
  await connection();
  const where = { user: { email } };
  const [collections, favoriteCollections] = await Promise.all([
    prisma.collection.count({ where }),
    prisma.collection.count({ where: { ...where, isFavorite: true } }),
  ]);
  return { collections, favoriteCollections };
}
