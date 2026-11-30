// Deletes every user except the demo user, plus their data (accounts, sessions,
// items, collections cascade) and pending verification / password reset tokens.
// Dry run by default: npm run db:delete-users
// Actually delete:     npm run db:delete-users -- --yes
import "dotenv/config";

import { prisma } from "@/lib/prisma";
import { PASSWORD_RESET_PREFIX } from "@/lib/tokens";

import { DEMO_USER } from "../prisma/seed-data";

const confirmed = process.argv.includes("--yes");

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? "").host;
  console.log(`Database: ${host}`);

  const users = await prisma.user.findMany({
    where: { email: { not: DEMO_USER.email } },
    select: { email: true },
    orderBy: { createdAt: "asc" },
  });

  if (users.length === 0) {
    console.log(`No users to delete (only ${DEMO_USER.email} remains).`);
    return;
  }

  console.log(`${users.length} user(s) to delete (keeping ${DEMO_USER.email}):`);
  for (const { email } of users) {
    console.log(`  - ${email}`);
  }

  if (!confirmed) {
    console.log("\nDry run — nothing deleted. Re-run with --yes to delete.");
    return;
  }

  const emails = users.map((user) => user.email);
  const identifiers = [...emails, ...emails.map((email) => `${PASSWORD_RESET_PREFIX}${email}`)];
  const [tokens, deleted] = await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: { in: identifiers } } }),
    prisma.user.deleteMany({ where: { email: { in: emails } } }),
  ]);
  console.log(`\nDeleted ${deleted.count} user(s) and ${tokens.count} verification token(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
