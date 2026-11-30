"use client";

import ItemDrawerDetails from "@/components/items/ItemDrawerDetails";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useItemDetail, type ItemRequest } from "@/hooks/use-item-detail";

interface ItemDrawerProps {
  request: ItemRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ItemDrawer({ request, open, onOpenChange }: ItemDrawerProps) {
  const state = useItemDetail(request);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        {state.status === "success" && request ? (
          <ItemDrawerDetails
            key={request.requestId}
            item={state.item}
            onDeleted={() => onOpenChange(false)}
          />
        ) : state.status === "error" ? (
          <div className="p-6">
            <SheetTitle>Item unavailable</SheetTitle>
            <p role="alert" className="mt-2 text-sm text-muted-foreground">
              {state.error}
            </p>
          </div>
        ) : (
          <ItemDrawerSkeleton />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ItemDrawerSkeleton() {
  return (
    <div aria-busy className="space-y-6 p-6">
      <SheetTitle className="sr-only">Loading item</SheetTitle>
      <div aria-hidden className="flex gap-4">
        <div className="size-12 shrink-0 animate-pulse rounded-lg bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-6 w-2/3 animate-pulse rounded-md bg-muted" />
          <div className="h-5 w-1/3 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
      <div aria-hidden className="h-8 animate-pulse rounded-md bg-muted" />
      <div aria-hidden className="h-5 w-3/4 animate-pulse rounded-md bg-muted" />
      <div aria-hidden className="h-48 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
