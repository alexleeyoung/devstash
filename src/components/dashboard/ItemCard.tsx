import { Pin, Star } from "lucide-react";

import OpenItemButton from "@/components/items/OpenItemButton";
import {
  ITEM_TYPE_BORDER_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
} from "@/lib/constants/item-types";
import type { ItemSummary } from "@/lib/db/items";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

interface ItemCardProps {
  item: ItemSummary;
}

export default function ItemCard({ item }: ItemCardProps) {
  const { typeName } = item;
  const Icon = ITEM_TYPE_ICONS[typeName];

  return (
    <article
      className={cn(
        "relative flex cursor-pointer gap-4 rounded-xl border border-l-2 bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        ITEM_TYPE_BORDER_COLORS[typeName],
      )}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon aria-hidden className={cn("size-5", ITEM_TYPE_TEXT_COLORS[typeName])} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-medium">{item.title}</h3>
          {item.isPinned && (
            <Pin aria-label="Pinned" className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          {item.isFavorite && (
            <Star
              aria-label="Favorite"
              className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400"
            />
          )}
        </div>
        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
          {item.description}
        </p>
        {item.tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>

      <time
        dateTime={item.updatedAt.toISOString()}
        className="shrink-0 text-xs text-muted-foreground"
      >
        {dateFormatter.format(item.updatedAt)}
      </time>

      <OpenItemButton itemId={item.id} title={item.title} />
    </article>
  );
}
