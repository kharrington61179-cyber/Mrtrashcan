import { neon } from "@neondatabase/serverless";
import { randomBytes } from "node:crypto";

const sql = neon("postgresql://neondb_owner:npg_3cOQ8SjblfUP@ep-empty-snow-atwk6vhz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require");
const r = await sql`SELECT id, name, email, role FROM accounts WHERE email = 'kharrington61179@gmail.com'`;
if (r.length === 0) { console.log("No account"); process.exit(1); }
const a = r[0];
const t = randomBytes(48).toString("hex");
const exp = new Date(Date.now() + 365 * 86400000).toISOString();

// Set admin role
await sql`UPDATE accounts SET role = 'admin' WHERE id = ${a.id}`;

// Create session
await sql`INSERT INTO sessions (account_id, token, expires_at) VALUES (${a.id}, ${t}, ${exp})`;

console.log("TOKEN=" + t);
console.log("ACCOUNT=" + JSON.stringify({ id: a.id, name: a.name, email: a.email, role: "admin" }));