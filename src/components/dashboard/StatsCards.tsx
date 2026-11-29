import { Folder, FolderHeart, Layers, Star, type LucideIcon } from "lucide-react";

import { getItemStats } from "@/lib/dashboard";
import { getCollectionStats } from "@/lib/db/collections";

interface Stat {
  label: string;
  value: number;
  icon: LucideIcon;
}

const GRID_CLASS = "grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4";

export default async function StatsCards() {
  // Item stats still come from mock data until items move to the database.
  const itemStats = getItemStats();
  const collectionStats = await getCollectionStats();
  const cards: Stat[] = [
    { label: "Items", value: itemStats.items, icon: Layers },
    { label: "Collections", value: collectionStats.collections, icon: Folder },
    { label: "Favorite items", value: itemStats.favoriteItems, icon: Star },
    {
      label: "Favorite collections",
      value: collectionStats.favoriteCollections,
      icon: FolderHeart,
    },
  ];

  return (
    <section aria-label="Stats" className={GRID_CLASS}>
      {cards.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-sm">{label}</span>
            <Icon className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
      ))}
    </section>
  );
}

export function StatsCardsSkeleton() {
  return (
    <div aria-hidden className={GRID_CLASS}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-[86px] animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
