import type { ReactNode } from "react";
import { CalendarDays, Folder } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { SheetTitle } from "@/components/ui/sheet";
import type { ItemDetailData } from "@/hooks/use-item-detail";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
} from "@/lib/constants/item-types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

interface SectionProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function Section({ title, icon, children }: SectionProps) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PillList({ values }: { values: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((value) => (
        <li key={value} className="rounded-md bg-muted px-2.5 py-1 text-sm">
          {value}
        </li>
      ))}
    </ul>
  );
}

interface ItemDrawerHeaderProps {
  item: ItemDetailData;
  // The action bar in view mode, Save / Cancel in edit mode.
  actions: ReactNode;
}

// Type icon, title, type and language badges, then the actions.
export function ItemDrawerHeader({ item, actions }: ItemDrawerHeaderProps) {
  const Icon = ITEM_TYPE_ICONS[item.typeName];

  return (
    <header className="space-y-5 border-b p-6 pr-12">
      <div className="flex gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon aria-hidden className={cn("size-6", ITEM_TYPE_TEXT_COLORS[item.typeName])} />
        </div>
        <div className="min-w-0 space-y-2">
          <SheetTitle className="text-lg font-semibold break-words">{item.title}</SheetTitle>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{getItemTypeLabel(item.typeName)}</Badge>
            {item.language && <Badge variant="outline">{item.language}</Badge>}
          </div>
        </div>
      </div>
      {actions}
    </header>
  );
}

// Collections and dates: display-only in both view and edit mode.
export function ItemMetaSections({ item }: { item: ItemDetailData }) {
  return (
    <>
      {item.collections.length > 0 && (
        <Section title="Collections" icon={<Folder aria-hidden className="size-4" />}>
          <PillList values={item.collections.map((collection) => collection.name)} />
        </Section>
      )}

      <Section title="Details" icon={<CalendarDays aria-hidden className="size-4" />}>
        <dl className="space-y-2 text-sm">
          {(
            [
              ["Created", item.createdAt],
              ["Updated", item.updatedAt],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>
                <time dateTime={value}>{dateFormatter.format(new Date(value))}</time>
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
