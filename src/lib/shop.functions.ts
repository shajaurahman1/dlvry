import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidGstin, normalizeGstin } from "@/lib/gst";
import { CUISINE_SLUGS } from "@/lib/cuisines";

const ShopInput = z.object({
  shop_name: z.string().trim().min(1),
  shop_category: z.string().trim().min(1),
  address: z.string().trim().min(1),
  latitude: z.number(),
  longitude: z.number(),
  owner_name: z.string().trim().optional(),
  shop_phone: z.string().trim().optional(),
  cuisine: z.enum(CUISINE_SLUGS).optional(),
  gst_number: z.string().trim().optional(),
  pan_number: z.string().trim().optional(),
  licence_number: z.string().trim().optional(),
  gov_id_url: z.string().url().optional(),
  shop_photo_url: z.string().url().optional(),
  trade_license_url: z.string().url().optional(),
  currency: z.string().trim().min(1).optional(),
});

export const getMyShop = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlain } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: "SELECT * FROM shopkeepers WHERE id = ?",
      args: [context.userId],
    });
    return toPlain(res.rows[0]);
  });

/** Creates or updates the caller's own shop row and grants the `shopkeeper`
 *  role on first call — mirrors onboarding.tsx's previous combined
 *  upsert-shop + upsert-role Supabase call. Status columns are never
 *  writable here; only an admin endpoint can change approval/verification. */
export const upsertMyShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof ShopInput>) => ShopInput.parse(input))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { nowIso } = await import("@/integrations/turso/profile-helpers.server");

    // "Verified" is never a shopkeeper's own say-so — it's computed here,
    // server-side, straight from the GSTIN check-digit math. It only means
    // the number is correctly formed, not that it's live with the tax
    // department (that would need a paid government lookup) — but it's
    // enough to catch a typo or a made-up number, which is most of what a
    // "Verified" badge needs to guard against.
    const gstin = data.gst_number ? normalizeGstin(data.gst_number) : null;
    const gstVerifiedAt = gstin && isValidGstin(gstin) ? nowIso() : null;

    // Three writes that used to go out as separate sequential round trips to
    // Turso (each with its own network latency) — batched into one so a slow
    // mobile connection only has to survive a single round trip instead of
    // three, which was tipping some submissions over into a "Failed to
    // fetch" connection drop.
    await db.batch(
      [
        {
          sql: `INSERT INTO shopkeepers
                  (id, shop_name, shop_category, address, latitude, longitude, owner_name, shop_phone,
                   cuisine, gst_number, gst_verified_at, pan_number, licence_number, gov_id_url, shop_photo_url, trade_license_url, currency)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  shop_name = excluded.shop_name, shop_category = excluded.shop_category,
                  address = excluded.address, latitude = excluded.latitude, longitude = excluded.longitude,
                  owner_name = excluded.owner_name, shop_phone = excluded.shop_phone,
                  cuisine = excluded.cuisine,
                  gst_number = excluded.gst_number, gst_verified_at = excluded.gst_verified_at,
                  pan_number = excluded.pan_number,
                  licence_number = excluded.licence_number,
                  gov_id_url = COALESCE(excluded.gov_id_url, shopkeepers.gov_id_url),
                  shop_photo_url = COALESCE(excluded.shop_photo_url, shopkeepers.shop_photo_url),
                  trade_license_url = COALESCE(excluded.trade_license_url, shopkeepers.trade_license_url),
                  currency = COALESCE(excluded.currency, shopkeepers.currency),
                  updated_at = ?`,
          args: [
            context.userId,
            data.shop_name,
            data.shop_category,
            data.address,
            data.latitude,
            data.longitude,
            data.owner_name ?? null,
            data.shop_phone ?? null,
            data.cuisine ?? null,
            gstin,
            gstVerifiedAt,
            data.pan_number ?? null,
            data.licence_number ?? null,
            data.gov_id_url ?? null,
            data.shop_photo_url ?? null,
            data.trade_license_url ?? null,
            data.currency ?? "INR",
            nowIso(),
          ],
        },
        {
          sql: "INSERT OR IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, 'shopkeeper')",
          args: [crypto.randomUUID(), context.userId],
        },
        {
          sql: "INSERT INTO account_preferences (user_id, active_role) VALUES (?, 'shopkeeper') ON CONFLICT(user_id) DO NOTHING",
          args: [context.userId],
        },
      ],
      "write",
    );
    return {
      ok: true,
      gstVerified: Boolean(gstVerifiedAt),
      gstRejected: Boolean(gstin) && !gstVerifiedAt,
    };
  });

// ---- Admin ----

export const listShopkeepers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { status?: string } | undefined) => input ?? {})
  .handler(async ({ context, data }) => {
    const { requireAdmin, toPlainRows } =
      await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    const res = data.status
      ? await db.execute({
          sql: "SELECT s.*, p.full_name, p.email FROM shopkeepers s JOIN profiles p ON p.id = s.id WHERE s.approval_status = ? ORDER BY s.created_at DESC",
          args: [data.status],
        })
      : await db.execute(
          "SELECT s.*, p.full_name, p.email FROM shopkeepers s JOIN profiles p ON p.id = s.id ORDER BY s.created_at DESC",
        );
    return toPlainRows(res.rows);
  });

const StatusInput = z.object({
  id: z.string().uuid(),
  approval_status: z.enum(["pending", "approved", "rejected", "suspended", "blocked"]).optional(),
  verification_status: z.enum(["pending", "verified", "active", "rejected", "resubmit"]).optional(),
  verification_notes: z.string().optional(),
});

export const setShopkeeperStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof StatusInput>) => StatusInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin, nowIso } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "UPDATE shopkeepers SET approval_status = COALESCE(?, approval_status), verification_status = COALESCE(?, verification_status), updated_at = ? WHERE id = ?",
      args: [data.approval_status ?? null, data.verification_status ?? null, nowIso(), data.id],
    });
    await db.execute({
      sql: "INSERT INTO admin_logs (id, admin_id, action, target_type, target_id, metadata) VALUES (?, ?, ?, 'shopkeeper', ?, ?)",
      args: [
        crypto.randomUUID(),
        context.userId,
        "update_shopkeeper_status",
        data.id,
        JSON.stringify(data),
      ],
    });
    return { ok: true };
  });

/** A shop-only block — this driver stops seeing this shop's orders and
 *  this shop stops being alerted to notify them, but the driver is
 *  otherwise untouched: still online, still sees every other shop's
 *  orders. Reversible any time via unblockDriver; nothing here is a
 *  platform-wide ban. */
export const blockDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { driverId: string }) => input)
  .handler(async ({ context, data }) => {
    const { requireRole, nowIso } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "INSERT INTO shop_blocked_drivers (shop_id, driver_id, created_at) VALUES (?, ?, ?) ON CONFLICT(shop_id, driver_id) DO NOTHING",
      args: [context.userId, data.driverId, nowIso()],
    });
    return { ok: true };
  });

export const unblockDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { driverId: string }) => input)
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM shop_blocked_drivers WHERE shop_id = ? AND driver_id = ?",
      args: [context.userId, data.driverId],
    });
    return { ok: true };
  });

export const listBlockedDrivers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireRole, toPlainRows } =
      await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    const res = await db.execute({
      sql: `SELECT b.driver_id, b.created_at, p.full_name AS driver_name, p.phone AS driver_phone
            FROM shop_blocked_drivers b
            JOIN profiles p ON p.id = b.driver_id
            WHERE b.shop_id = ?
            ORDER BY b.created_at DESC`,
      args: [context.userId],
    });
    return toPlainRows(res.rows);
  });
