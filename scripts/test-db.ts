// Smoke test for the database setup. Run with: npm run db:test
import "dotenv/config";

import { prisma } from "@/lib/prisma";

import { DEMO_USER, SEED_COLLECTIONS } from "../prisma/seed-data";

const EXPECTED_SYSTEM_TYPES = 7;
const TEST_EMAIL = `db-test-${Date.now()}@devstash.test`;

let failures = 0;

function check(label: string, passed: boolean, detail = "") {
  if (!passed) failures++;
  console.log(`${passed ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
}

async function checkConnection() {
  const [{ version }] = await prisma.$queryRaw<{ version: string }[]>`
    SELECT version()
  `;
  check("Connected to database", true, version.split(",")[0]);
}

async function checkTables() {
  const counts = {
    users: await prisma.user.count(),
    items: await prisma.item.count(),
    itemTypes: await prisma.itemType.count(),
    collections: await prisma.collection.count(),
    tags: await prisma.tag.count(),
  };
  check("All tables are queryable", true, JSON.stringify(counts));
}

async function checkSystemTypes() {
  const types = await prisma.itemType.findMany({
    where: { isSystem: true, userId: null },
    orderBy: { name: "asc" },
  });
  check(
    `${EXPECTED_SYSTEM_TYPES} system item types are seeded`,
    types.length === EXPECTED_SYSTEM_TYPES,
    types.map((t) => t.name).join(", "),
  );
}

// Fetches the demo user's collections and items and compares them with
// prisma/seed-data.ts.
async function checkDemoData() {
  const user = await prisma.user.findUnique({
    where: { email: DEMO_USER.email },
    include: {
      collections: {
        orderBy: { name: "asc" },
        include: {
          items: {
            orderBy: { item: { title: "asc" } },
            include: { item: { include: { itemType: true } } },
          },
        },
      },
    },
  });
  if (!user) {
    check("Demo user exists", false, "run npm run db:seed");
    return;
  }
  check("Demo user exists", true, `${user.name} <${user.email}>`);

  for (const collection of user.collections) {
    console.log(`\n  ${collection.name} — ${collection.description ?? ""}`);
    for (const { item } of collection.items) {
      const value = item.url ?? item.content?.split("\n")[0] ?? "";
      console.log(`    [${item.itemType.name}] ${item.title}: ${value}`);
    }
  }
  console.log();

  const expected = SEED_COLLECTIONS.map((c) => `${c.name}:${c.items.length}`).sort();
  const actual = user.collections.map((c) => `${c.name}:${c.items.length}`).sort();
  check(
    "Demo collections and item counts match seed data",
    JSON.stringify(expected) === JSON.stringify(actual),
    actual.join(", "),
  );
}

// Creates a user with an item, tag and collection, then deletes the user
// and checks that everything owned by them was removed.
async function checkCascadeDelete() {
  const snippetType = await prisma.itemType.findFirst({
    where: { name: "snippet", userId: null },
  });
  if (!snippetType) {
    check("Cascade delete", false, "snippet type missing — run npm run db:seed");
    return;
  }

  const user = await prisma.user.create({
    data: {
      email: TEST_EMAIL,
      name: "DB Test",
      collections: { create: { name: "Test Collection" } },
    },
    include: { collections: true },
  });

  const item = await prisma.item.create({
    data: {
      title: "Test Snippet",
      contentType: "TEXT",
      content: "console.log('hello')",
      userId: user.id,
      itemTypeId: snippetType.id,
      tags: { connectOrCreate: { where: { name: "db-test" }, create: { name: "db-test" } } },
      collections: { create: { collectionId: user.collections[0].id } },
    },
    include: { tags: true, collections: true },
  });
  check(
    "Created user, item, tag and collection link",
    item.tags.length === 1 && item.collections.length === 1,
  );

  await prisma.user.delete({ where: { id: user.id } });

  const [items, collections, links] = await Promise.all([
    prisma.item.count({ where: { userId: user.id } }),
    prisma.collection.count({ where: { userId: user.id } }),
    prisma.itemCollection.count({ where: { itemId: item.id } }),
  ]);
  check(
    "Deleting the user cascades to items, collections and links",
    items === 0 && collections === 0 && links === 0,
  );

  await prisma.tag.deleteMany({ where: { name: "db-test", items: { none: {} } } });
}

async function main() {
  console.log("Testing database...\n");
  try {
    await checkConnection();
    await checkTables();
    await checkSystemTypes();
    await checkDemoData();
    await checkCascadeDelete();
  } catch (error) {
    failures++;
    console.error("✗ Unexpected error:", error);
    // Clean up the test user if a check failed partway through.
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } });
  } finally {
    await prisma.$disconnect();
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
