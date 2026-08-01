import { readFileSync } from "fs";
import pg from "pg";

const { Client } = pg;

async function main() {
  const url = "postgresql://neondb_owner:npg_3cOQ8SjblfUP@ep-empty-snow-atwk6vhz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require";
  const client = new Client(url);
  await client.connect();
  console.log("Connected to Neon");

  // Drop test table if exists
  await client.query("DROP TABLE IF EXISTS test_connection");
  
  // Read the full schema
  const schema = readFileSync("/home/team/shared/site/src/db/schema.sql", "utf8");
  
  // Execute in a single transaction
  try {
    await client.query("BEGIN");
    
    // Execute the entire schema as one multi-statement query
    // Remove comment lines first
    const cleanSchema = schema
      .split("\n")
      .filter(line => !line.trim().startsWith("--"))
      .join("\n");
    
    await client.query(cleanSchema);
    await client.query("COMMIT");
    console.log("Schema applied successfully!");
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("Error applying schema:", e.message);
    throw e;
  }
  
  // Verify
  const tables = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
    ["public"]
  );
  console.log(`\nTables (${tables.rows.length}): ${tables.rows.map(t => t.table_name).join(", ")}`);
  
  const plans = await client.query("SELECT name, weekly_price, monthly_price FROM plans ORDER BY weekly_price");
  console.log(`Plans seeded: ${plans.rows.length}`);
  plans.rows.forEach(p => console.log(`  ${p.name}: $${(p.weekly_price/100).toFixed(2)}/wk`));
  
  await client.end();
}

main().catch(e => {
  console.error("Migration failed:", e.message);
  process.exit(1);
});