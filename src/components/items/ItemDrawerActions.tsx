"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Pencil, Pin, Star } from "lucide-react";

import DeleteItemDialog from "@/components/items/DeleteItemDialog";
import { Button } from "@/components/ui/button";
import type { ItemDetailData } from "@/hooks/use-item-detail";
import { cn } from "@/lib/utils";

const COPIED_RESET_MS = 2000;
// Favorite and Pin get wired up in their own features.
const COMING_SOON = "Coming soon";

interface ItemDrawerActionsProps {
  item: ItemDetailData;
  onEdit: () => void;
  onDeleted: () => void;
}

export default function ItemDrawerActions({ item, onEdit, onDeleted }: ItemDrawerActionsProps) {
  const [copied, setCopied] = useState(false);
  const copyText = item.url ?? item.content;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    if (!copyText) return;
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
    } catch (error) {
      console.error("Copying the item failed", error);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button variant="ghost" disabled title={COMING_SOON} aria-pressed={item.isFavorite}>
        <Star className={cn(item.isFavorite && "fill-yellow-400 text-yellow-400")} />
        <span className={cn(item.isFavorite && "text-yellow-400")}>Favorite</span>
      </Button>
      <Button variant="ghost" disabled title={COMING_SOON} aria-pressed={item.isPinned}>
        <Pin className={cn(item.isPinned && "fill-current")} />
        Pin
      </Button>
      <Button variant="ghost" onClick={handleCopy} disabled={!copyText}>
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : "Copy"}
      </Button>

      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" onClick={onEdit}>
          <Pencil />
          Edit
        </Button>
        <DeleteItemDialog itemId={item.id} itemTitle={item.title} onDeleted={onDeleted} />
      </div>
    </div>
  );
}
