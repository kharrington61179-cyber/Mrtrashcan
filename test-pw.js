import { neon } from "@neondatabase/serverless";
import { scryptSync, timingSafeEqual } from "node:crypto";

const sql = neon("postgresql://neondb_owner:npg_3cOQ8SjblfUP@ep-empty-snow-atwk6vhz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require");
const r = await sql`SELECT id, email, password_hash, role FROM accounts WHERE email = 'kharrington61179@gmail.com'`;
const acct = r[0];
console.log("Account:", acct.email, "Role:", acct.role);
console.log("Hash format:", String(acct.password_hash).substring(0, 20) + "...");

// Test with a common password
const testPw = "Password123!";
const [salt, hash] = String(acct.password_hash).split(":");
if (salt && hash) {
  const derived = scryptSync(testPw, salt, 64, { cost: 16384 });
  const expected = Buffer.from(hash, "hex");
  const match = derived.length === expected.length && timingSafeEqual(derived, expected);
  console.log("Test 'Password123!' matches:", match);
}