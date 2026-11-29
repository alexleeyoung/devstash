import { Suspense } from "react";
import Link from "next/link";

import {
  PinnedItems,
  RecentItems,
  RecentItemsSkeleton,
} from "@/components/dashboard/DashboardItems";
import RecentCollections, {
  RecentCollectionsSkeleton,
} from "@/components/dashboard/RecentCollections";
import StatsCards, { StatsCardsSkeleton } from "@/components/dashboard/StatsCards";

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <header>
        <h1 className="text-3xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Your developer knowledge hub
        </p>
      </header>

      <Suspense fallback={<StatsCardsSkeleton />}>
        <StatsCards />
      </Suspense>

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
        <Suspense fallback={<RecentCollectionsSkeleton />}>
          <RecentCollections />
        </Suspense>
      </section>

      {/* No fallback: the Pinned section only appears if there are pinned items. */}
      <Suspense fallback={null}>
        <PinnedItems />
      </Suspense>

      <Suspense fallback={<RecentItemsSkeleton />}>
        <RecentItems />
      </Suspense>
    </div>
  );
}
