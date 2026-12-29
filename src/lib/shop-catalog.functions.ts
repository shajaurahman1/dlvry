import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A shop's own shortlist of items it carries — picked once (usually from
 *  the curated stock-photo library) so posting a new offer later is "tap the
 *  item" instead of re-browsing the library and retyping the name. */
export const listMyCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: "SELECT id, item_name, photo_url FROM shop_catalog_items WHERE shop_id = ? ORDER BY item_name",
      args: [context.userId],
    });
    return toPlainRows<{ id: string; item_name: string; photo_url: string | null }>(res.rows);
  });

const ToggleInput = z.object({
  item_name: z.string().trim().min(1).max(80),
  photo_url: z.string().trim().max(500).nullable().optional(),
});

/** Adds the item to the shop's catalog if it isn't there yet, or removes it
 *  if it is — one tap toggles membership, the picker UI just reflects
 *  whichever state comes back. */
export const toggleCatalogItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof ToggleInput>) => ToggleInput.parse(input))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const existing = await db.execute({
      sql: "SELECT id FROM shop_catalog_items WHERE shop_id = ? AND item_name = ?",
      args: [context.userId, data.item_name],
    });
    if (existing.rows.length > 0) {
      await db.execute({
        sql: "DELETE FROM shop_catalog_items WHERE id = ?",
        args: [existing.rows[0].id as string],
      });
      return { inCatalog: false };
    }
    await db.execute({
      sql: "INSERT INTO shop_catalog_items (id, shop_id, item_name, photo_url) VALUES (?, ?, ?, ?)",
      args: [crypto.randomUUID(), context.userId, data.item_name, data.photo_url ?? null],
    });
    return { inCatalog: true };
  });

export const removeCatalogItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM shop_catalog_items WHERE id = ? AND shop_id = ?",
      args: [data.id, context.userId],
    });
    return { ok: true };
  });
