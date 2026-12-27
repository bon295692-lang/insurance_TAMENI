import { AdminRole, PrismaClient } from "@prisma/client";
import { env } from "../config/env";
import { hashPassword } from "../admin/password";
import { generateTotpSecret, totpUri } from "../admin/totp";

async function main(): Promise<void> {
  const username = process.argv[2] ?? process.env.ADMIN_USERNAME;
  const password = process.argv[3] ?? process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error("Usage: pnpm --filter @insurance/server create-admin -- <username> <password>");
  }
  if (password.length < 12) {
    throw new Error("Admin password must be at least 12 characters");
  }

  const prisma = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  try {
    const existing = await prisma.adminUser.findUnique({ where: { username } });
    const secret = existing?.totpSecret ?? generateTotpSecret();
    const passwordHash = await hashPassword(password);

    const admin = existing
      ? await prisma.adminUser.update({
          where: { id: existing.id },
          data: { passwordHash, role: AdminRole.SUPERADMIN, totpSecret: secret, disabledAt: null }
        })
      : await prisma.adminUser.create({
          data: { username, passwordHash, role: AdminRole.SUPERADMIN, totpSecret: secret }
        });

    console.log(`Admin ready: ${admin.username} (${admin.role})`);
    console.log(`TOTP secret: ${secret}`);
    console.log(`TOTP URI: ${totpUri(secret, admin.username)}`);
    console.log("Store the TOTP secret securely and remove it from shell history.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
