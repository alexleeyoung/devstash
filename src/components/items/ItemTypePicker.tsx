"use client";

import { cn } from "cn";

import { ITEM_TYPE_ICONS, ITEM_TYPE_TEXT_COLORS } from "@/lib/constants/item-types";
import { CREATABLE_ITEM_TYPES, type CreatableItemType } from "@/lib/validations/items";

interface ItemTypePickerProps {
  value: CreatableItemType;
  onChange: (type: CreatableItemType) => void;
}

// One button per creatable type, with the type's icon and color like the sidebar.
export default function ItemTypePicker({ value, onChange }: ItemTypePickerProps) {
  return (
    <div role="group" aria-label="Item type" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {CREATABLE_ITEM_TYPES.map((type) => {
        const Icon = ITEM_TYPE_ICONS[type];
        const selected = type === value;
        return (
          <button
            key={type}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(type)}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs capitalize transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-foreground/40 bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", ITEM_TYPE_TEXT_COLORS[type])} />
            {type}
          </button>
        );
      })}
    </div>
  );
}
