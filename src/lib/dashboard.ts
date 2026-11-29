import type { ItemTypeName } from "@/lib/constants/item-types";
import { mockItems, mockItemTypes } from "@/lib/mock-data";

export type DashboardItem = (typeof mockItems)[number];

const RECENT_ITEMS_LIMIT = 10;

export function getTypeName(typeId: string): ItemTypeName {
  const type = mockItemTypes.find((t) => t.id === typeId);
  return (type?.name ?? "note") as ItemTypeName;
}

export function getLastActivity(collectionId: string) {
  return mockItems
    .filter((item) => item.collectionIds.includes(collectionId))
    .reduce((latest, item) => Math.max(latest, Date.parse(item.updatedAt)), 0);
}

export function getItemStats() {
  return {
    items: mockItems.length,
    favoriteItems: mockItems.filter((item) => item.isFavorite).length,
  };
}

export function getPinnedItems() {
  return mockItems.filter((item) => item.isPinned);
}

export function getRecentItems() {
  return [...mockItems]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, RECENT_ITEMS_LIMIT);
}
