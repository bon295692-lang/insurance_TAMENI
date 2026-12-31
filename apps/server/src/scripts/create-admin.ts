import { AdminRole, PrismaClient } from "@prisma/client";
import { env } from "../config/env";
import { hashPassword } from "../admin/password";

async function main(): Promise<void> {
  const username = process.argv[2] ?? process.env.ADMIN_USERNAME;
  const password = process.argv[3] ?? process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error("Usage: pnpm --filter @insurance/server create-admin -- <username> <password>");
  }
  if (password.length < 6) {
    throw new Error("Admin password must be at least 6 characters");
  }

  const prisma = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  try {
    const existing = await prisma.adminUser.findUnique({ where: { username } });
    const passwordHash = await hashPassword(password);

    const admin = existing
      ? await prisma.adminUser.update({
          where: { id: existing.id },
          data: { passwordHash, role: AdminRole.SUPERADMIN, disabledAt: null }
        })
      : await prisma.adminUser.create({
          data: { username, passwordHash, role: AdminRole.SUPERADMIN }
        });

    console.log(`Admin ready: ${admin.username} (${admin.role})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
