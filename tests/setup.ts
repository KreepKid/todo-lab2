/**
 * Vitest setup — creates a fresh throwaway SQLite database for every test run.
 * The working DB is never touched. Tests run against a temp file that is cleaned up afterward.
 */
import { execSync } from "child_process";
import { existsSync, unlinkSync } from "fs";
import path from "path";

const TEST_DB = path.resolve(__dirname, "../prisma/test.db");

// Point Prisma at the test DB for the entire test run
process.env.DATABASE_URL = `file:${TEST_DB}`;

// Run migrations against the test DB before the suite starts
beforeAll(() => {
  execSync(
    `npx prisma migrate deploy --schema=${path.resolve(__dirname, "../prisma/schema.prisma")}`,
    { env: { ...process.env, DATABASE_URL: `file:${TEST_DB}` }, stdio: "pipe" },
  );
});

// Remove the test DB after the suite finishes so nothing persists
afterAll(() => {
  if (existsSync(TEST_DB))       unlinkSync(TEST_DB);
  if (existsSync(`${TEST_DB}-journal`)) unlinkSync(`${TEST_DB}-journal`);
});
