import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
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

const SetInitialPhoneInput = z.object({
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^\+?\d{7,15}$/.test(v), "Enter a valid phone number"),
});

// WhatsApp verification above is the strong proof, but nothing in the app
// actually sends a brand-new user there — so someone with no phone on file
// yet hits a dead end: every place that asks for a phone number only ever
// shows the locked, read-only display. This is the escape hatch: a number
// can be typed in directly exactly once, while profiles.phone is still
// empty, and it's locked immediately afterwards (this function simply
// won't overwrite a phone that's already set) — same "can't be swapped
// out" guarantee as the verified flow, just without the WhatsApp round
// trip for that first number.
export const setInitialPhone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof SetInitialPhoneInput>) => SetInitialPhoneInput.parse(input))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");

    const existing = await db.execute({
      sql: "SELECT phone FROM profiles WHERE id = ?",
      args: [context.userId],
    });
    if (existing.rows[0]?.phone) {
      throw new Error("You already have a number set.");
    }

    await db.execute({
      sql: "UPDATE profiles SET phone = ? WHERE id = ? AND (phone IS NULL OR phone = '')",
      args: [data.phone, context.userId],
    });
    return { phone: data.phone };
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
