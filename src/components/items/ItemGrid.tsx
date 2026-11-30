import ItemCard from "@/components/dashboard/ItemCard";
import { getItemTypeLabel, type ItemTypeName } from "@/lib/constants/item-types";
import { getItemsByType } from "@/lib/db/items";

// 3 columns from xl: at lg the sidebar leaves too little width for 3 readable cards.
const GRID_CLASS = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

interface ItemGridProps {
  typeName: ItemTypeName;
}

export default async function ItemGrid({ typeName }: ItemGridProps) {
  const items = await getItemsByType(typeName);

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No {getItemTypeLabel(typeName).toLowerCase()} yet.
      </p>
    );
  }

  return (
    <div className={GRID_CLASS}>
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

export function ItemGridSkeleton() {
  return (
    <div aria-hidden className={GRID_CLASS}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[74px] animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
