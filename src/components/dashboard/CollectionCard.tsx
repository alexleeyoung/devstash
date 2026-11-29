import Link from "next/link";
import { Star } from "lucide-react";

import {
  ITEM_TYPE_BORDER_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
} from "@/lib/constants/item-types";
import type { CollectionSummary } from "@/lib/db/collections";
import { cn } from "@/lib/utils";

interface CollectionCardProps {
  collection: CollectionSummary;
}

export default function CollectionCard({ collection }: CollectionCardProps) {
  const { typeNames } = collection;
  const primaryType = typeNames[0];

  return (
    <Link
      href={`/collections/${collection.id}`}
      className={cn(
        "block rounded-xl border border-l-2 bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        primaryType && ITEM_TYPE_BORDER_COLORS[primaryType],
      )}
    >
      <div className="flex items-center gap-2">
        <h3 className="truncate font-medium">{collection.name}</h3>
        {collection.isFavorite && (
          <Star
            aria-label="Favorite"
            className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400"
          />
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {collection.itemCount} {collection.itemCount === 1 ? "item" : "items"}
      </p>
      <p className="mt-3 line-clamp-1 text-sm text-muted-foreground">
        {collection.description}
      </p>
      <div className="mt-3 flex gap-2">
        {typeNames.map((name) => {
          const Icon = ITEM_TYPE_ICONS[name];
          return (
            <Icon
              key={name}
              aria-hidden
              className={cn("size-4", ITEM_TYPE_TEXT_COLORS[name])}
            />
          );
        })}
      </div>
    </Link>
  );
}
