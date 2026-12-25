import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Row } from "@libsql/client";

const ROLE = z.enum(["shopkeeper", "driver"]);

/**
 * Everything a freshly-authenticated client needs in one round trip:
 * profile row, every role the user holds, their last-selected dashboard
 * (for role switching), and their shop/driver business rows if any.
 */
export const getMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { ensureProfile, getUserRoles, toPlain } =
      await import("@/integrations/turso/profile-helpers.server");

    const profile = await ensureProfile(context.claims as { sub: string; email?: string });
    const roles = await getUserRoles(context.userId);

    const [prefRes, shopRes, driverRes] = await Promise.all([
      db.execute({
        sql: "SELECT active_role FROM account_preferences WHERE user_id = ?",
        args: [context.userId],
      }),
      roles.includes("shopkeeper")
        ? db.execute({ sql: "SELECT * FROM shopkeepers WHERE id = ?", args: [context.userId] })
        : Promise.resolve({ rows: [] as Row[] }),
      roles.includes("driver")
        ? db.execute({ sql: "SELECT * FROM drivers WHERE id = ?", args: [context.userId] })
        : Promise.resolve({ rows: [] as Row[] }),
    ]);

    return {
      profile,
      roles,
      activeRole: (prefRes.rows[0]?.active_role as string | undefined) ?? null,
      shop: toPlain(shopRes.rows[0]),
      driver: toPlain(driverRes.rows[0]),
      // Lets the client skip the phone-verification gate entirely until the
      // WhatsApp side is actually configured server-side — otherwise every
      // existing user would get locked out the moment this ships, before
      // verification is even possible to complete.
      phoneVerificationEnabled: Boolean(process.env.WHATSAPP_BUSINESS_NUMBER),
    };
  });

// `phone` isn't a param here on purpose — once verified (see
// contact-verification.functions.ts) it's locked for good, so this can
// never be used to quietly swap someone's listed number for another one.
export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { full_name?: string; whatsapp?: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { nowIso } = await import("@/integrations/turso/profile-helpers.server");
    const email = (context.claims as { email?: string } | undefined)?.email ?? null;
    await db.execute({
      sql: `INSERT INTO profiles (id, email, full_name, whatsapp, updated_at)
            VALUES (?, ?, COALESCE(?, ''), ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              full_name = COALESCE(excluded.full_name, profiles.full_name),
              whatsapp = COALESCE(excluded.whatsapp, profiles.whatsapp),
              updated_at = excluded.updated_at`,
      args: [context.userId, email, data.full_name ?? null, data.whatsapp ?? null, nowIso()],
    });
    return { ok: true };
  });

/** Self-service role assignment — mirrors the Postgres policy that only ever
 *  allowed a user to grant themselves 'shopkeeper' or 'driver', never 'admin'. */
export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { role: "shopkeeper" | "driver" }) => ({ role: ROLE.parse(input.role) }))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "INSERT OR IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, ?)",
      args: [crypto.randomUUID(), context.userId, data.role],
    });
    return { ok: true };
  });
