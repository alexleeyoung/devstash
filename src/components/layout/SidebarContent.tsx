import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ChevronDown, Folder, Star } from "lucide-react";

import { auth } from "@/auth";
import UserMenu from "@/components/layout/UserMenu";
import { Badge } from "@/components/ui/badge";
import {
  getItemTypeLabel,
  getItemTypeSlug,
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  type ItemTypeName,
} from "@/lib/constants/item-types";
import { getSidebarCollections } from "@/lib/db/collections";
import { getItemTypesWithCounts } from "@/lib/db/items";
import { cn } from "@/lib/utils";

const rowClass =
  "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

const PRO_TYPES: readonly ItemTypeName[] = ["file", "image"];

const groupLabelClass =
  "px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase";

function SectionHeading({ children }: { children: string }) {
  return (
    <summary className="flex cursor-pointer list-none items-center gap-1 px-2 py-1 text-sm text-muted-foreground select-none hover:text-foreground [&::-webkit-details-marker]:hidden">
      {children}
      <ChevronDown className="size-3.5 transition-transform group-not-open:-rotate-90" />
    </summary>
  );
}

function RowsSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-hidden className="mt-1 space-y-1.5 px-2 py-1">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-5 animate-pulse rounded bg-muted" />
      ))}
    </div>
  );
}

async function TypesList() {
  const types = await getItemTypesWithCounts();

  return (
    <ul className="mt-1 space-y-0.5">
      {types.map(({ id, name, itemCount }) => {
        const Icon = ITEM_TYPE_ICONS[name];
        return (
          <li key={id}>
            <Link href={`/items/${getItemTypeSlug(name)}`} className={rowClass}>
              <Icon className={cn("size-4", ITEM_TYPE_TEXT_COLORS[name])} />
              <span className="flex flex-1 items-center gap-2">
                {getItemTypeLabel(name)}
                {PRO_TYPES.includes(name) && (
                  <Badge
                    variant="outline"
                    className="h-4 px-1.5 text-[10px] font-medium tracking-wide text-muted-foreground"
                  >
                    PRO
                  </Badge>
                )}
              </span>
              <span className="text-xs text-muted-foreground">{itemCount}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function CollectionsList() {
  const { favorites, recent } = await getSidebarCollections();

  return (
    <>
      {favorites.length > 0 && (
        <>
          <p className={cn("mt-2", groupLabelClass)}>Favorites</p>
          <ul className="mt-1 space-y-0.5">
            {favorites.map((collection) => (
              <li key={collection.id}>
                <Link href={`/collections/${collection.id}`} className={rowClass}>
                  <Folder className="size-4 text-muted-foreground" />
                  <span className="flex-1 truncate">{collection.name}</span>
                  <Star
                    aria-label="Favorite"
                    className="size-3.5 fill-yellow-400 text-yellow-400"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {recent.length > 0 && (
        <>
          <p className={cn(favorites.length > 0 ? "mt-4" : "mt-2", groupLabelClass)}>
            Recent
          </p>
          <ul className="mt-1 space-y-0.5">
            {recent.map((collection) => {
              const mainType = collection.typeNames[0];
              return (
                <li key={collection.id}>
                  <Link href={`/collections/${collection.id}`} className={rowClass}>
                    {/* Colored by the collection's most-used item type. */}
                    <span className="flex size-4 items-center justify-center">
                      <span
                        aria-hidden
                        className={cn(
                          "size-2.5 rounded-full",
                          mainType ? ITEM_TYPE_BG_COLORS[mainType] : "bg-muted-foreground",
                        )}
                      />
                    </span>
                    <span className="flex-1 truncate">{collection.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {collection.itemCount}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Link
        href="/collections"
        className={cn(rowClass, "mt-2 text-muted-foreground")}
      >
        <span className="flex-1">View all collections</span>
        <ArrowRight className="size-3.5" />
      </Link>
    </>
  );
}

async function UserArea() {
  // auth() reads new Date() internally; only run it for a real request, not a prefetch prerender.
  await connection();
  const session = await auth();
  const user = session?.user;
  if (!user) {
    return null;
  }

  return (
    <UserMenu
      name={user.name ?? null}
      email={user.email ?? null}
      image={user.image ?? null}
    />
  );
}

function UserAreaSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-3 p-1.5">
      <div className="size-9 animate-pulse rounded-full bg-muted" />
      <div className="h-8 flex-1 animate-pulse rounded bg-muted" />
    </div>
  );
}

export default function SidebarContent() {
  return (
    <div className="flex h-full flex-col">
      <nav className="flex-1 space-y-6 overflow-y-auto p-3 pt-4">
        <details open className="group">
          <SectionHeading>Types</SectionHeading>
          <Suspense fallback={<RowsSkeleton rows={7} />}>
            <TypesList />
          </Suspense>
        </details>
        <div className="border-t" />
        <details open className="group">
          <SectionHeading>Collections</SectionHeading>
          <Suspense fallback={<RowsSkeleton rows={5} />}>
            <CollectionsList />
          </Suspense>
        </details>
      </nav>
      <div className="border-t p-1.5">
        {/* Reads the session cookie, so it streams at request time. */}
        <Suspense fallback={<UserAreaSkeleton />}>
          <UserArea />
        </Suspense>
      </div>
    </div>
  );
}
