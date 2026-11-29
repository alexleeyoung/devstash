import { connection } from "next/server";

import type { ItemTypeName } from "@/lib/constants/item-types";
import { prisma } from "@/lib/prisma";

// No auth yet: the dashboard shows the seeded demo user's data.
export const DEMO_USER_EMAIL = "demo@devstash.io";

const RECENT_COLLECTIONS_LIMIT = 6;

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

export interface CollectionStats {
  collections: number;
  favoriteCollections: number;
}

interface CollectionItemRow {
  item: { updatedAt: Date; itemType: { name: string } };
}

function summarizeTypes(rows: CollectionItemRow[]): ItemTypeName[] {
  const counts = new Map<string, number>();
  for (const { item } of rows) {
    counts.set(item.itemType.name, (counts.get(item.itemType.name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name as ItemTypeName);
}

// Collections ordered by their most recently updated item, newest first.
export async function getRecentCollections(
  email = DEMO_USER_EMAIL,
  limit = RECENT_COLLECTIONS_LIMIT,
): Promise<CollectionSummary[]> {
  // Read fresh data per request instead of during prerendering.
  await connection();
  const collections = await prisma.collection.findMany({
    where: { user: { email } },
    include: {
      items: {
        select: {
          item: {
            select: { updatedAt: true, itemType: { select: { name: true } } },
          },
        },
      },
    },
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
    .sort((a, b) => b.lastActivity - a.lastActivity)
    .slice(0, limit);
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
