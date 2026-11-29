import CollectionCard from "@/components/dashboard/CollectionCard";
import { getRecentCollections } from "@/lib/db/collections";

const GRID_CLASS = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

export default async function RecentCollections() {
  const collections = await getRecentCollections();

  if (collections.length === 0) {
    return <p className="text-sm text-muted-foreground">No collections yet.</p>;
  }

  return (
    <div className={GRID_CLASS}>
      {collections.map((collection) => (
        <CollectionCard key={collection.id} collection={collection} />
      ))}
    </div>
  );
}

export function RecentCollectionsSkeleton() {
  return (
    <div aria-hidden className={GRID_CLASS}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[138px] animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
