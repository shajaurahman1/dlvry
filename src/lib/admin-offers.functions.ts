import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Pull up one specific offer by its short support code — for handling a
 *  reported problem without hunting through every shop's listings. */
export const adminFindOfferByCode = createServerFn({ method: "GET" })
  .validator((input: { code: string }) => ({
    code: input.code.trim().toUpperCase().slice(0, 12),
  }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlain } = await import("@/integrations/turso/profile-helpers.server");

    if (!data.code) return null;
    const res = await db.execute({
      sql: `SELECT o.id, o.item_name, o.category, o.photo_url, o.price, o.unit, o.duration,
                   o.posted_at, o.expires_at, o.is_combo, o.support_code,
                   s.id AS shop_id, s.shop_name, s.shop_category, s.shop_phone, s.currency
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.support_code = ?`,
      args: [data.code],
    });
    return toPlain(res.rows[0]);
  });

export const adminDeleteOfferByCode = createServerFn({ method: "POST" })
  .validator((input: { code: string }) => ({
    code: input.code.trim().toUpperCase().slice(0, 12),
  }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");

    const res = await db.execute({
      sql: "DELETE FROM offers WHERE support_code = ?",
      args: [data.code],
    });
    if (res.rowsAffected === 0) throw new Error("No offer found with that code");
    return { ok: true };
  });
