import { Clock, Pin, type LucideIcon } from "lucide-react";

import ItemCard from "@/components/dashboard/ItemCard";
import { getPinnedItems, getRecentItems, type ItemSummary } from "@/lib/db/items";

interface ItemSectionProps {
  id: string;
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
}

function ItemSection({ id, title, icon: Icon, children }: ItemSectionProps) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-4 flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function ItemList({ items }: { items: ItemSummary[] }) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

// Renders nothing at all when no items are pinned.
export async function PinnedItems() {
  const items = await getPinnedItems();
  if (items.length === 0) return null;

  return (
    <ItemSection id="pinned-heading" title="Pinned" icon={Pin}>
      <ItemList items={items} />
    </ItemSection>
  );
}

export async function RecentItems() {
  const items = await getRecentItems();

  return (
    <ItemSection id="recent-heading" title="Recent Items" icon={Clock}>
      {items.length > 0 ? (
        <ItemList items={items} />
      ) : (
        <p className="text-sm text-muted-foreground">No items yet.</p>
      )}
    </ItemSection>
  );
}

export function RecentItemsSkeleton() {
  return (
    <ItemSection id="recent-heading" title="Recent Items" icon={Clock}>
      <div aria-hidden className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-[74px] animate-pulse rounded-xl border bg-card" />
        ))}
      </div>
    </ItemSection>
  );
}
