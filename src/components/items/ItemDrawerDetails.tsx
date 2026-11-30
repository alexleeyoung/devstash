"use client";

import { useState } from "react";
import { Tag } from "lucide-react";

import ItemDrawerActions from "@/components/items/ItemDrawerActions";
import {
  ItemDrawerHeader,
  ItemMetaSections,
  PillList,
  Section,
} from "@/components/items/ItemDrawerSections";
import ItemEditForm from "@/components/items/ItemEditForm";
import type { ItemDetailData } from "@/hooks/use-item-detail";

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

// View and edit mode of one opened item. The drawer remounts it on every open,
// so a saved item and the edit mode don't carry over to the next one.
interface ItemDrawerDetailsProps {
  item: ItemDetailData;
  onDeleted: () => void;
}

export default function ItemDrawerDetails({ item: loadedItem, onDeleted }: ItemDrawerDetailsProps) {
  const [item, setItem] = useState(loadedItem);
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <ItemEditForm
        item={item}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => {
          setItem(saved);
          setEditing(false);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ItemDrawerHeader
        item={item}
        actions={
          <ItemDrawerActions
            item={item}
            onEdit={() => setEditing(true)}
            onDeleted={onDeleted}
          />
        }
      />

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

        <ItemMetaSections item={item} />
      </div>
    </div>
  );
}
