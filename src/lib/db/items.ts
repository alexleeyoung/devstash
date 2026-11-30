import { connection } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import {
  ITEM_TYPE_NAMES,
  isItemTypeName,
  type ItemTypeName,
} from "@/lib/constants/item-types";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";
import {
  getEditableItemFields,
  type CreateItemData,
  type UpdateItemData,
} from "@/lib/validations/items";

const RECENT_ITEMS_LIMIT = 10;

export interface ItemSummary {
  id: string;
  title: string;
  description: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  typeName: ItemTypeName;
  tags: string[];
  updatedAt: Date;
}

// Full item for the detail drawer.
export interface ItemDetail extends ItemSummary {
  content: string | null;
  url: string | null;
  fileName: string | null;
  fileSize: number | null;
  language: string | null;
  createdAt: Date;
  collections: { id: string; name: string }[];
}

export interface ItemTypeWithCount {
  id: string;
  name: ItemTypeName;
  itemCount: number;
}

export interface ItemStats {
  items: number;
  favoriteItems: number;
}

const ITEM_SUMMARY_SELECT = {
  id: true,
  title: true,
  description: true,
  isPinned: true,
  isFavorite: true,
  updatedAt: true,
  itemType: { select: { name: true } },
  tags: { select: { name: true }, orderBy: { name: "asc" } },
} as const satisfies Prisma.ItemSelect;

type ItemRow = Prisma.ItemGetPayload<{ select: typeof ITEM_SUMMARY_SELECT }>;

// Returns null for items whose type isn't a known system type.
function toSummary({ itemType, tags, ...item }: ItemRow): ItemSummary | null {
  if (!isItemTypeName(itemType.name)) return null;
  return {
    ...item,
    typeName: itemType.name,
    tags: tags.map((tag) => tag.name),
  };
}

export async function getPinnedItems(
  email = DEMO_USER_EMAIL,
): Promise<ItemSummary[]> {
  // Read fresh data per request instead of during prerendering.
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email }, isPinned: true },
    orderBy: { updatedAt: "desc" },
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

export async function getRecentItems(
  email = DEMO_USER_EMAIL,
  limit = RECENT_ITEMS_LIMIT,
): Promise<ItemSummary[]> {
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email } },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

export async function getItemsByType(
  typeName: ItemTypeName,
  email = DEMO_USER_EMAIL,
): Promise<ItemSummary[]> {
  await connection();
  const items = await prisma.item.findMany({
    where: { user: { email }, itemType: { name: typeName, isSystem: true } },
    orderBy: { updatedAt: "desc" },
    select: ITEM_SUMMARY_SELECT,
  });
  return items.flatMap((item) => toSummary(item) ?? []);
}

const ITEM_DETAIL_SELECT = {
  ...ITEM_SUMMARY_SELECT,
  content: true,
  url: true,
  fileName: true,
  fileSize: true,
  language: true,
  createdAt: true,
  collections: {
    select: { collection: { select: { id: true, name: true } } },
    orderBy: { collection: { name: "asc" } },
  },
} as const satisfies Prisma.ItemSelect;

type ItemDetailRow = Prisma.ItemGetPayload<{ select: typeof ITEM_DETAIL_SELECT }>;

function toDetail({ collections, ...rest }: ItemDetailRow): ItemDetail | null {
  const summary = toSummary(rest);
  if (!summary) return null;
  return {
    ...summary,
    content: rest.content,
    url: rest.url,
    fileName: rest.fileName,
    fileSize: rest.fileSize,
    language: rest.language,
    createdAt: rest.createdAt,
    collections: collections.map(({ collection }) => collection),
  };
}

// Scoped to the owner's email, so another user's item id returns null.
export async function getItemDetail(
  id: string,
  email = DEMO_USER_EMAIL,
): Promise<ItemDetail | null> {
  const item = await prisma.item.findFirst({
    where: { id, user: { email } },
    select: ITEM_DETAIL_SELECT,
  });
  return item ? toDetail(item) : null;
}

// Updates the owner's item and returns it; null when it isn't theirs (or doesn't exist).
// Only the type-specific fields the item's type can edit are written.
export async function updateItem(
  id: string,
  data: UpdateItemData,
  email = DEMO_USER_EMAIL,
): Promise<ItemDetail | null> {
  const where = { id, user: { email } };
  const existing = await prisma.item.findFirst({
    where,
    select: { itemType: { select: { name: true } } },
  });
  if (!existing || !isItemTypeName(existing.itemType.name)) return null;

  const editable = getEditableItemFields(existing.itemType.name);
  // Tags: clear them first, then connect existing names or create new ones.
  const [, item] = await prisma.$transaction([
    prisma.item.update({ where, data: { tags: { set: [] } } }),
    prisma.item.update({
      where,
      data: {
        title: data.title,
        description: data.description,
        ...(editable.content && { content: data.content }),
        ...(editable.language && { language: data.language }),
        ...(editable.url && { url: data.url }),
        tags: connectTags(data.tags),
      },
      select: ITEM_DETAIL_SELECT,
    }),
  ]);
  return toDetail(item);
}

// Connects existing tags by name and creates the missing ones.
function connectTags(names: string[]) {
  return {
    connectOrCreate: names.map((name) => ({ where: { name }, create: { name } })),
  };
}

// Creates an item for the owner and returns it; null when the user or the
// system type doesn't exist. Fields the type doesn't use are stored as null.
export async function createItem(
  data: CreateItemData,
  email = DEMO_USER_EMAIL,
): Promise<ItemDetail | null> {
  const [user, itemType] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.itemType.findFirst({
      where: { name: data.type, isSystem: true },
      select: { id: true },
    }),
  ]);
  if (!user || !itemType) return null;

  const fields = getEditableItemFields(data.type);
  const item = await prisma.item.create({
    data: {
      title: data.title,
      description: data.description,
      contentType: fields.url ? "URL" : "TEXT",
      content: fields.content ? data.content : null,
      language: fields.language ? data.language : null,
      url: fields.url ? data.url : null,
      userId: user.id,
      itemTypeId: itemType.id,
      tags: connectTags(data.tags),
    },
    select: ITEM_DETAIL_SELECT,
  });
  return toDetail(item);
}

// Deletes the owner's item; false when it isn't theirs (or doesn't exist).
// Collection memberships and tag links are removed by the database cascades.
export async function deleteItem(id: string, email = DEMO_USER_EMAIL): Promise<boolean> {
  const { count } = await prisma.item.deleteMany({ where: { id, user: { email } } });
  return count > 0;
}

// System item types in display order, each with the user's item count
// (types with no items are included with a count of 0).
export async function getItemTypesWithCounts(
  email = DEMO_USER_EMAIL,
): Promise<ItemTypeWithCount[]> {
  await connection();
  const types = await prisma.itemType.findMany({
    where: { isSystem: true },
    select: {
      id: true,
      name: true,
      _count: { select: { items: { where: { user: { email } } } } },
    },
  });

  const order = (name: ItemTypeName) => ITEM_TYPE_NAMES.indexOf(name);
  return types
    .flatMap(({ id, name, _count }) =>
      isItemTypeName(name) ? [{ id, name, itemCount: _count.items }] : [],
    )
    .sort((a, b) => order(a.name) - order(b.name));
}

export async function getItemStats(email = DEMO_USER_EMAIL): Promise<ItemStats> {
  await connection();
  const where = { user: { email } };
  const [items, favoriteItems] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.count({ where: { ...where, isFavorite: true } }),
  ]);
  return { items, favoriteItems };
}
