"use client";

import type { ReactNode } from "react";
import { CalendarDays, Folder, Tag } from "lucide-react";

import ItemDrawerActions from "@/components/items/ItemDrawerActions";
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

function Section({ title, icon, children }: SectionProps) {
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

function ItemContent({ item }: { item: ItemDetailData }) {
  if (item.url) {
    return (
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-link underline-offset-4 hover:underline"
      >
        {item.url}
      </a>
    );
  }
  if (item.fileName) {
    return <p className="break-all">{item.fileName}</p>;
  }
  if (item.content) {
    return (
      // Wraps long lines and grows with the content; the drawer body does the scrolling.
      <pre className="rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
        {item.content}
      </pre>
    );
  }
  return <p className="text-muted-foreground">No content.</p>;
}

function PillList({ values }: { values: string[] }) {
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

export default function ItemDrawerDetails({ item }: { item: ItemDetailData }) {
  const Icon = ITEM_TYPE_ICONS[item.typeName];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
        <ItemDrawerActions item={item} />
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        {item.description && (
          <Section title="Description">
            <p>{item.description}</p>
          </Section>
        )}

        <Section title="Content">
          <ItemContent item={item} />
        </Section>

        {item.tags.length > 0 && (
          <Section title="Tags" icon={<Tag aria-hidden className="size-4" />}>
            <PillList values={item.tags} />
          </Section>
        )}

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
      </div>
    </div>
  );
}
