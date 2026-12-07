// Seed / reset the demo database (PROJECT_BRIEF_v3_1, Section 6, step 11). Owner: Harneil.
// Run: npm run db:seed   (needs DATABASE_URL in .env)
// Replaces every item with the 8 demo items plus ~3 weeks of eaten/wasted history
// (for the Impact screen and waste learning). Push subscriptions are kept.
// Dates are relative to today, so re-run it right before recording the demo.

import { resetDb } from "@/lib/dbPrisma";
import { prisma } from "@/lib/prisma";

// tsx doesn't load .env by itself; Prisma's CLI does, but this script runs outside it.
// Node 20.12+ can load it directly. Ignore the error if the file is missing.
try {
  (process as { loadEnvFile?: (path?: string) => void }).loadEnvFile?.(".env");
} catch {
  // No .env file: rely on variables already in the environment.
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Put the Supabase connection strings in .env first.");
  }
  await resetDb();
  const db = prisma();
  const [active, eaten, wasted] = await Promise.all([
    db.item.count({ where: { status: "active" } }),
    db.item.count({ where: { status: "eaten" } }),
    db.item.count({ where: { status: "wasted" } }),
  ]);
  console.log(`Seeded: ${active} active, ${eaten} eaten, ${wasted} wasted.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma().$disconnect());
