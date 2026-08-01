import { neon } from "@neondatabase/serverless";
import { readFileSync } from "fs";

const url = "postgresql://neondb_owner:npg_3cOQ8SjblfUP@ep-empty-snow-atwk6vhz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require";
const sql = neon(url);
const schema = readFileSync("/home/team/shared/site/src/db/schema.sql", "utf8");

const statements = schema.split(";").map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith("--"));

let ok = 0, fail = 0;
for (const stmt of statements) {
  const query = stmt + ";";
  try {
    await sql`CREATE TABLE IF NOT EXISTS accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid())`;
    // This would fail, just testing - actually let's not do this
    
    // Use tagged template for each statement by wrapping the string
    await sql.unsafe(query);
    ok++;
  } catch (err) {
    console.error("FAIL:", query.substring(0, 70));
    console.error("  ", (err.message || err).toString().split("\n")[0]);
    fail++;
  }
}

console.log(`${ok} succeeded, ${fail} failed`);

const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
console.log(`Tables (${tables.length}): ${tables.map(t => t.table_name).join(", ")}`);