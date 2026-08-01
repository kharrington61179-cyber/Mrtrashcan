import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SALT_LEN = 32;
const KEY_LEN = 64;
const COST = 16384; // 2^14

/** Hash a password using scrypt. Returns `salt:hash` hex string. */
function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LEN).toString("hex");
  const hash = scryptSync(password, salt, KEY_LEN, { cost: COST }).toString(
    "hex",
  );
  return `${salt}:${hash}`;
}

/** Verify a password against a `salt:hash` string. */
function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  const derived = scryptSync(password, salt, KEY_LEN, { cost: COST });
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function generateToken(): string {
  return randomBytes(48).toString("hex");
}

// ─── Auth Server Functions ───────────────────────────────────────

export const signupAccount = createServerFn({ method: "POST" })
  .validator((d: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    // Check if email exists
    const existing = await db`SELECT id FROM accounts WHERE email = ${data.email}`;
    if (existing.length > 0) {
      return { ok: false, error: "An account with this email already exists." };
    }

    const passwordHash = hashPassword(data.password);
    const result = await db`
      INSERT INTO accounts (name, email, phone, password_hash)
      VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash})
      RETURNING id, name, email
    `;

    // Create notification preferences
    await db`
      INSERT INTO notification_preferences (account_id)
      VALUES (${result[0].id})
    `;

    // Create session
    const token = generateToken();
    await db`
      INSERT INTO sessions (account_id, token, expires_at)
      VALUES (${result[0].id}, ${token}, ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()})
    `;

    return {
      ok: true,
      account: { id: result[0].id, name: result[0].name, email: result[0].email },
      token,
    };
  });

export const signinAccount = createServerFn({ method: "POST" })
  .validator((d: { email: string; password: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT id, name, email, password_hash FROM accounts WHERE email = ${data.email}
    `;
    if (rows.length === 0) {
      return { ok: false, error: "Invalid email or password." };
    }
    const acct = rows[0];
    if (!verifyPassword(data.password, acct.password_hash)) {
      return { ok: false, error: "Invalid email or password." };
    }

    const token = generateToken();
    await db`
      INSERT INTO sessions (account_id, token, expires_at)
      VALUES (${acct.id}, ${token}, ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()})
    `;

    return {
      ok: true,
      account: { id: acct.id, name: acct.name, email: acct.email },
      token,
    };
  });

export const validateSession = createServerFn({ method: "GET" })
  .validator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    const rows = await db`
      SELECT a.id, a.name, a.email
      FROM sessions s
      JOIN accounts a ON a.id = s.account_id
      WHERE s.token = ${data.token} AND s.expires_at > now()
    `;
    if (rows.length === 0) return { ok: false };
    return { ok: true, account: { id: rows[0].id, name: rows[0].name, email: rows[0].email } };
  });

export const signoutAccount = createServerFn({ method: "POST" })
  .validator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const db = sql();
    await db`DELETE FROM sessions WHERE token = ${data.token}`;
    return { ok: true };
  });
