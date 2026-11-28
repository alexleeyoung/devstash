import Link from "next/link";
import { ChevronDown, Folder, Settings, Star } from "lucide-react";

import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  type ItemTypeName,
} from "@/lib/constants/item-types";
import {
  mockCollections,
  mockItems,
  mockItemTypes,
  mockUser,
} from "@/lib/mock-data";

const RECENT_COLLECTIONS_LIMIT = 5;

const rowClass =
  "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

function getLastActivity(collectionId: string) {
  return mockItems
    .filter((item) => item.collectionIds.includes(collectionId))
    .reduce((latest, item) => Math.max(latest, Date.parse(item.updatedAt)), 0);
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function SectionHeading({ children }: { children: string }) {
  return (
    <summary className="flex cursor-pointer list-none items-center gap-1 px-2 py-1 text-sm text-muted-foreground select-none hover:text-foreground [&::-webkit-details-marker]:hidden">
      {children}
      <ChevronDown className="size-3.5 transition-transform group-not-open:-rotate-90" />
    </summary>
  );
}

function TypesSection() {
  return (
    <details open className="group">
      <SectionHeading>Types</SectionHeading>
      <ul className="mt-1 space-y-0.5">
        {mockItemTypes.map((type) => {
          const name = type.name as ItemTypeName;
          const Icon = ITEM_TYPE_ICONS[name];
          return (
            <li key={type.id}>
              <Link href={`/items/${name}s`} className={rowClass}>
                <Icon className={`size-4 ${ITEM_TYPE_TEXT_COLORS[name]}`} />
                <span className="flex-1">{type.label}</span>
                <span className="text-xs text-muted-foreground">
                  {type.itemCount}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function CollectionsSection() {
  const favorites = mockCollections.filter((c) => c.isFavorite);
  const recent = mockCollections
    .filter((c) => !c.isFavorite)
    .sort((a, b) => getLastActivity(b.id) - getLastActivity(a.id))
    .slice(0, RECENT_COLLECTIONS_LIMIT);

  return (
    <details open className="group">
      <SectionHeading>Collections</SectionHeading>

      <p className="mt-2 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Favorites
      </p>
      <ul className="mt-1 space-y-0.5">
        {favorites.map((collection) => (
          <li key={collection.id}>
            <Link href={`/collections/${collection.id}`} className={rowClass}>
              <Folder className="size-4 text-muted-foreground" />
              <span className="flex-1 truncate">{collection.name}</span>
              <Star className="size-3.5 fill-yellow-400 text-yellow-400" />
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-4 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Recent
      </p>
      <ul className="mt-1 space-y-0.5">
        {recent.map((collection) => (
          <li key={collection.id}>
            <Link href={`/collections/${collection.id}`} className={rowClass}>
              <Folder className="size-4 text-muted-foreground" />
              <span className="flex-1 truncate">{collection.name}</span>
              <span className="text-xs text-muted-foreground">
                {collection.itemCount}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function UserArea() {
  return (
    <div className="flex items-center gap-3 border-t p-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium">
        {getInitials(mockUser.name)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{mockUser.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {mockUser.email}
        </p>
      </div>
      <Settings
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
    </div>
  );
}

export default function SidebarContent() {
  return (
    <div className="flex h-full flex-col">
      <nav className="flex-1 space-y-6 overflow-y-auto p-3 pt-4">
        <TypesSection />
        <div className="border-t" />
        <CollectionsSection />
      </nav>
      <UserArea />
    </div>
  );
}
