// One shared Prisma client. Owner: Harneil.
// Created on first use (not at import), so the app still starts without DATABASE_URL,
// and kept on globalThis so dev hot reloads don't open a new connection pool each time.

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { __foodWastePrisma?: PrismaClient };

export function prisma(): PrismaClient {
  return (globalForPrisma.__foodWastePrisma ??= new PrismaClient());
}
