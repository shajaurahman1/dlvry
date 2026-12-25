import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Proving a phone number is real, for free, without an SMS gateway: the
// user sends a one-time code from their own WhatsApp to Moveby's WhatsApp
// number. Receiving WhatsApp messages is free on Meta's Cloud API — no
// per-message cost like SMS. Crucially the verified number is never
// something the user types into a text field (that's exactly how someone
// could list a stranger's number and get them harassed); it's read off
// Meta's own webhook payload (see routes/api/public/whatsapp/webhook.ts)
// as the number that actually sent the message, which only the real owner
// of that WhatsApp account can do.
const CODE_TTL_MINUTES = 15;

function randomCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const startPhoneVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { nowIso } = await import("@/integrations/turso/profile-helpers.server");

    const existing = await db.execute({
      sql: "SELECT phone_verified_at FROM profiles WHERE id = ?",
      args: [context.userId],
    });
    if (existing.rows[0]?.phone_verified_at) {
      throw new Error("Your number is already verified and can't be changed.");
    }

    const businessNumber = process.env.WHATSAPP_BUSINESS_NUMBER;
    if (!businessNumber) throw new Error("Phone verification isn't set up yet — try again soon.");

    const code = randomCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString();
    await db.execute({
      sql: `INSERT INTO phone_otp_requests (user_id, code, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              code = excluded.code, created_at = excluded.created_at, expires_at = excluded.expires_at`,
      args: [context.userId, code, nowIso(), expiresAt],
    });
    return { code, businessNumber };
  });

export const checkPhoneVerificationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const res = await db.execute({
      sql: "SELECT phone, phone_verified_at FROM profiles WHERE id = ?",
      args: [context.userId],
    });
    const row = res.rows[0];
    return {
      verified: Boolean(row?.phone_verified_at),
      phone: (row?.phone as string | null) ?? null,
    };
  });
