import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LEN = 64;
const COST = 16384;

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, KEY_LEN, { cost: COST });
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export const doSignin = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const rows = await db`SELECT id, name, email, password_hash, role FROM accounts WHERE email = ${data.email}`;
    if (rows.length === 0) return { ok: false, error: "Invalid email or password." };
    const acct = rows[0];
    if (!verifyPassword(data.password, acct.password_hash)) return { ok: false, error: "Invalid email or password." };
    if (data.portal === "admin" && acct.role !== "admin" && acct.role !== "runner") {
      return { ok: false, error: "Access denied. Admin account required." };
    }
    const token = randomBytes(48).toString("hex");
    await db`INSERT INTO sessions (account_id, token, expires_at) VALUES (${acct.id}, ${token}, ${new Date(Date.now() + 30 * 86400000).toISOString()})`;
    return { ok: true, account: { id: acct.id, name: acct.name, email: acct.email, role: acct.role }, token };
  });