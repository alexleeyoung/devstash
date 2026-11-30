"use client";

import { useItemDrawer } from "@/components/items/ItemDrawerContext";

interface OpenItemButtonProps {
  itemId: string;
  title: string;
}

// Invisible button stretched over a card (the card needs `relative`), so the whole
// card opens the drawer while its markup stays a server-rendered <article>.
export default function OpenItemButton({ itemId, title }: OpenItemButtonProps) {
  const { openItem } = useItemDrawer();

  return (
    <button
      type="button"
      onClick={() => openItem(itemId)}
      className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="sr-only">Open {title}</span>
    </button>
  );
}
