import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ItemGrid, { ItemGridSkeleton } from "@/components/items/ItemGrid";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_NAMES,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeFromSlug,
  getItemTypeLabel,
  getItemTypeSlug,
} from "@/lib/constants/item-types";
import { cn } from "@/lib/utils";

type ItemsByTypeParams = PageProps<"/items/[type]">["params"];

// Prerender the shell for every system type; unknown slugs hit notFound().
export function generateStaticParams() {
  return ITEM_TYPE_NAMES.map((name) => ({ type: getItemTypeSlug(name) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/items/[type]">): Promise<Metadata> {
  const typeName = getItemTypeFromSlug((await params).type);
  return { title: `${typeName ? getItemTypeLabel(typeName) : "Items"} · DevStash` };
}

// The type comes from the URL, so it's read inside Suspense to keep the shared shell URL-independent.
async function ItemsByType({ params }: { params: ItemsByTypeParams }) {
  const typeName = getItemTypeFromSlug((await params).type);
  if (!typeName) notFound();

  const Icon = ITEM_TYPE_ICONS[typeName];

  return (
    <>
      <header className="flex items-center gap-3">
        <Icon aria-hidden className={cn("size-7", ITEM_TYPE_TEXT_COLORS[typeName])} />
        <h1 className="text-3xl font-semibold">{getItemTypeLabel(typeName)}</h1>
      </header>

      <Suspense fallback={<ItemGridSkeleton />}>
        <ItemGrid typeName={typeName} />
      </Suspense>
    </>
  );
}

function ItemsByTypeSkeleton() {
  return (
    <>
      <div aria-hidden className="h-9 w-48 animate-pulse rounded-md bg-muted" />
      <ItemGridSkeleton />
    </>
  );
}

export default function ItemsByTypePage({ params }: PageProps<"/items/[type]">) {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <Suspense fallback={<ItemsByTypeSkeleton />}>
        <ItemsByType params={params} />
      </Suspense>
    </div>
  );
}
