import { mockItems } from "@/lib/mock-data";

// Used by the sidebar, which still reads mock data.
export function getLastActivity(collectionId: string) {
  return mockItems
    .filter((item) => item.collectionIds.includes(collectionId))
    .reduce((latest, item) => Math.max(latest, Date.parse(item.updatedAt)), 0);
}
