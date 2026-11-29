import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import bcrypt from "bcryptjs";

import { PrismaClient } from "../src/generated/prisma/client";
import {
  DEMO_USER,
  SEED_COLLECTIONS,
  SYSTEM_ITEM_TYPES,
  type SeedItem,
} from "./seed-data";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL must be set to seed");
}

const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString }),
});

const BCRYPT_ROUNDS = 12;

// System types have userId = null. Postgres treats NULLs as distinct, so the
// (name, userId) unique constraint can't be used for an upsert here —
// look each type up by name instead.
async function seedSystemItemTypes() {
  const typeIds = new Map<string, string>();
  for (const type of SYSTEM_ITEM_TYPES) {
    const existing = await prisma.itemType.findFirst({
      where: { name: type.name, userId: null },
    });
    const saved = existing
      ? await prisma.itemType.update({ where: { id: existing.id }, data: type })
      : await prisma.itemType.create({ data: { ...type, isSystem: true } });
    typeIds.set(saved.name, saved.id);
  }
  return typeIds;
}

async function seedDemoUser() {
  const password = await bcrypt.hash(DEMO_USER.password, BCRYPT_ROUNDS);
  const data = {
    name: DEMO_USER.name,
    password,
    isPro: false,
    emailVerified: new Date(),
  };
  return prisma.user.upsert({
    where: { email: DEMO_USER.email },
    update: data,
    create: { email: DEMO_USER.email, ...data },
  });
}

function toItemData(item: SeedItem, userId: string, itemTypeId: string) {
  return {
    title: item.title,
    description: item.description,
    contentType: item.url ? ("URL" as const) : ("TEXT" as const),
    content: item.content,
    language: item.language,
    url: item.url,
    user: { connect: { id: userId } },
    itemType: { connect: { id: itemTypeId } },
  };
}

// Re-running the seed replaces the demo user's collections and items, so the
// data always matches seed-data.ts without creating duplicates.
async function seedCollections(userId: string, typeIds: Map<string, string>) {
  const typeId = (name: string) => {
    const id = typeIds.get(name);
    if (!id) throw new Error(`Missing system item type: ${name}`);
    return id;
  };

  await prisma.item.deleteMany({ where: { userId } });
  await prisma.collection.deleteMany({ where: { userId } });

  for (const collection of SEED_COLLECTIONS) {
    await prisma.collection.create({
      data: {
        name: collection.name,
        description: collection.description,
        userId,
        defaultTypeId: collection.defaultType ? typeId(collection.defaultType) : null,
        items: {
          create: collection.items.map((item) => ({
            item: { create: toItemData(item, userId, typeId(item.type)) },
          })),
        },
      },
    });
  }
}

async function main() {
  console.log("Seeding system item types...");
  const typeIds = await seedSystemItemTypes();

  console.log("Seeding demo user...");
  const user = await seedDemoUser();

  console.log("Seeding collections and items...");
  await seedCollections(user.id, typeIds);

  console.log("Seeding complete!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
