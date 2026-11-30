"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import ItemDrawer from "@/components/items/ItemDrawer";
import type { ItemRequest } from "@/hooks/use-item-detail";

interface ItemDrawerContextValue {
  openItem: (itemId: string) => void;
}

const ItemDrawerContext = createContext<ItemDrawerContextValue | null>(null);

// Holds the drawer state for the server-rendered pages and renders the one shared drawer.
export function ItemDrawerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the content stays in place during the exit animation.
  const [request, setRequest] = useState<ItemRequest | null>(null);

  const openItem = useCallback((itemId: string) => {
    setRequest((previous) => ({ itemId, requestId: (previous?.requestId ?? 0) + 1 }));
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openItem }), [openItem]);

  return (
    <ItemDrawerContext value={value}>
      {children}
      <ItemDrawer request={request} open={open} onOpenChange={setOpen} />
    </ItemDrawerContext>
  );
}

export function useItemDrawer() {
  const context = useContext(ItemDrawerContext);
  if (!context) {
    throw new Error("useItemDrawer must be used inside ItemDrawerProvider");
  }
  return context;
}
