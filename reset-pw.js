import { neon } from "@neondatabase/serverless";
import { randomBytes, scryptSync } from "node:crypto";

const sql = neon("postgresql://neondb_owner:npg_3cOQ8SjblfUP@ep-empty-snow-atwk6vhz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require");
const salt = randomBytes(32).toString("hex");
const hash = scryptSync("Trashcan1!", salt, 64, { cost: 16384 }).toString("hex");
const pHash = `${salt}:${hash}`;

await sql`UPDATE accounts SET password_hash = ${pHash} WHERE email = 'kharrington61179@gmail.com'`;
console.log("Password reset to: Trashcan1!");