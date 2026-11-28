import type { ItemTypeName } from "@/lib/constants/item-types";
import { mockCollections, mockItems, mockItemTypes } from "@/lib/mock-data";

export type DashboardItem = (typeof mockItems)[number];
export type DashboardCollection = (typeof mockCollections)[number];

const RECENT_ITEMS_LIMIT = 10;
const RECENT_COLLECTIONS_LIMIT = 6;

export function getTypeName(typeId: string): ItemTypeName {
  const type = mockItemTypes.find((t) => t.id === typeId);
  return (type?.name ?? "note") as ItemTypeName;
}

export function getLastActivity(collectionId: string) {
  return mockItems
    .filter((item) => item.collectionIds.includes(collectionId))
    .reduce((latest, item) => Math.max(latest, Date.parse(item.updatedAt)), 0);
}

export function getDashboardStats() {
  return {
    items: mockItems.length,
    collections: mockCollections.length,
    favoriteItems: mockItems.filter((item) => item.isFavorite).length,
    favoriteCollections: mockCollections.filter((c) => c.isFavorite).length,
  };
}

export function getRecentCollections() {
  return [...mockCollections]
    .sort((a, b) => getLastActivity(b.id) - getLastActivity(a.id))
    .slice(0, RECENT_COLLECTIONS_LIMIT);
}

export function getPinnedItems() {
  return mockItems.filter((item) => item.isPinned);
}

export function getRecentItems() {
  return [...mockItems]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, RECENT_ITEMS_LIMIT);
}
