import Link from "next/link";
import { Clock, Pin } from "lucide-react";

import CollectionCard from "@/components/dashboard/CollectionCard";
import ItemCard from "@/components/dashboard/ItemCard";
import StatsCards from "@/components/dashboard/StatsCards";
import {
  getPinnedItems,
  getRecentCollections,
  getRecentItems,
} from "@/lib/dashboard";

export default function DashboardPage() {
  const collections = getRecentCollections();
  const pinnedItems = getPinnedItems();
  const recentItems = getRecentItems();

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <header>
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Your developer knowledge hub
        </p>
      </header>

      <StatsCards />

      <section aria-labelledby="collections-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="collections-heading" className="text-xl font-semibold">
            Collections
          </h2>
          <Link
            href="/collections"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            View all
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      </section>

      {pinnedItems.length > 0 && (
        <section aria-labelledby="pinned-heading">
          <h2
            id="pinned-heading"
            className="mb-4 flex items-center gap-2 text-muted-foreground"
          >
            <Pin className="size-4" />
            Pinned
          </h2>
          <div className="space-y-3">
            {pinnedItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="recent-heading">
        <h2
          id="recent-heading"
          className="mb-4 flex items-center gap-2 text-muted-foreground"
        >
          <Clock className="size-4" />
          Recent Items
        </h2>
        <div className="space-y-3">
          {recentItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
