import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CUISINES } from "@/lib/cuisines";
import { SHOP_CATEGORY_OPTIONS } from "@/lib/market-categories";
import { CUISINE_STOCK_PHOTOS, type StockPhoto } from "@/lib/stock-photos";
import { PRODUCT_STOCK_PHOTOS } from "@/lib/product-photos";

// Shop categories that get their own photo "environment" — restaurants/
// bakeries via cuisine, and these via their own product/ad-photo library.
// Every other category only ever sees the small generic set, so there's
// nothing per-category to manage for them here.
const CATEGORY_KEYS_WITH_PHOTOS = ["fish", "chicken", "grocery", "tuition"];

const Kind = z.enum(["cuisine", "category"]);

/**
 * Every "environment" an admin can add photos to, with how many admin-added
 * (as opposed to code-bundled) photos each already has — so the admin UI can
 * show a group list without a separate round trip per group.
 */
export const adminListMediaGroups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");

    const counts = await db.execute({
      sql: "SELECT kind, group_key, COUNT(*) AS n FROM stock_photos GROUP BY kind, group_key",
    });
    const countMap = new Map<string, number>();
    for (const row of counts.rows) {
      countMap.set(`${row.kind}:${row.group_key}`, Number(row.n));
    }

    const groups = [
      ...CUISINES.map((c) => ({
        kind: "cuisine" as const,
        key: c.slug,
        label: c.label,
        staticCount: (CUISINE_STOCK_PHOTOS[c.slug] ?? []).length,
        adminCount: countMap.get(`cuisine:${c.slug}`) ?? 0,
      })),
      ...SHOP_CATEGORY_OPTIONS.filter((c) => CATEGORY_KEYS_WITH_PHOTOS.includes(c.value)).map(
        (c) => ({
          kind: "category" as const,
          key: c.value,
          label: c.label,
          staticCount: (PRODUCT_STOCK_PHOTOS[c.value] ?? []).length,
          adminCount: countMap.get(`category:${c.value}`) ?? 0,
        }),
      ),
    ];
    return groups;
  });

const GroupPhotosInput = z.object({ kind: Kind, group_key: z.string().min(1).max(60) });

/** Code-bundled + admin-added photos for one group, for the admin media tab
 *  (shows both, but only admin-added ones can be deleted from here). */
export const adminListGroupPhotos = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof GroupPhotosInput>) => GroupPhotosInput.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");

    const staticPhotos: StockPhoto[] =
      data.kind === "cuisine"
        ? (CUISINE_STOCK_PHOTOS[data.group_key] ?? [])
        : (PRODUCT_STOCK_PHOTOS[data.group_key] ?? []);

    const res = await db.execute({
      sql: "SELECT id, label, url, created_at FROM stock_photos WHERE kind = ? AND group_key = ? ORDER BY created_at DESC",
      args: [data.kind, data.group_key],
    });
    const adminPhotos = toPlainRows<{
      id: string;
      label: string;
      url: string;
      created_at: string;
    }>(res.rows);

    return { staticPhotos, adminPhotos };
  });

/** Every photo (code-bundled across every group, plus every admin-added row)
 *  whose label matches — the media tab's search bar, independent of which
 *  group is currently selected. */
export const adminSearchStockPhotos = createServerFn({ method: "GET" })
  .validator((input: { q: string }) => ({ q: input.q.trim().toLowerCase().slice(0, 60) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    if (!data.q) return [];
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");

    const matches: Array<{
      id: string;
      kind: "cuisine" | "category";
      groupKey: string;
      groupLabel: string;
      label: string;
      url: string;
      source: "static" | "admin";
    }> = [];

    for (const c of CUISINES) {
      for (const p of CUISINE_STOCK_PHOTOS[c.slug] ?? []) {
        if (p.label.toLowerCase().includes(data.q)) {
          matches.push({
            id: p.path,
            kind: "cuisine",
            groupKey: c.slug,
            groupLabel: c.label,
            label: p.label,
            url: p.path,
            source: "static",
          });
        }
      }
    }
    for (const cat of SHOP_CATEGORY_OPTIONS.filter((c) =>
      CATEGORY_KEYS_WITH_PHOTOS.includes(c.value),
    )) {
      for (const p of PRODUCT_STOCK_PHOTOS[cat.value] ?? []) {
        if (p.label.toLowerCase().includes(data.q)) {
          matches.push({
            id: p.path,
            kind: "category",
            groupKey: cat.value,
            groupLabel: cat.label,
            label: p.label,
            url: p.path,
            source: "static",
          });
        }
      }
    }

    const res = await db.execute({
      sql: "SELECT id, kind, group_key, label, url FROM stock_photos WHERE lower(label) LIKE ? ORDER BY created_at DESC LIMIT 100",
      args: [`%${data.q}%`],
    });
    const groupLabel = (kind: string, key: string) =>
      kind === "cuisine"
        ? (CUISINES.find((c) => c.slug === key)?.label ?? key)
        : (SHOP_CATEGORY_OPTIONS.find((c) => c.value === key)?.label ?? key);
    for (const row of toPlainRows<{
      id: string;
      kind: string;
      group_key: string;
      label: string;
      url: string;
    }>(res.rows)) {
      matches.push({
        id: row.id,
        kind: row.kind as "cuisine" | "category",
        groupKey: row.group_key,
        groupLabel: groupLabel(row.kind, row.group_key),
        label: row.label,
        url: row.url,
        source: "admin",
      });
    }
    return matches.slice(0, 150);
  });

const UploadInput = z.object({
  kind: Kind,
  group_key: z.string().min(1).max(60),
  label: z.string().trim().min(1).max(60),
  // A cropped/resized image, already adjusted client-side — see
  // image-cropper.tsx. Capped well above what a cropped square thumbnail
  // needs so this can't be used to smuggle in a huge file.
  dataUrl: z
    .string()
    .max(6_000_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,/),
});

/** Admin uploads a new photo into one cuisine/category "environment" —
 *  stored in Vercel Blob, with just the URL + label kept in Turso. */
export const adminUploadStockPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof UploadInput>) => UploadInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    const { put } = await import("@vercel/blob");

    const match = data.dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!match) throw new Error("Invalid image");
    const [, mimeType, base64] = match;
    const ext = mimeType.split("/")[1];
    const buffer = Buffer.from(base64, "base64");

    const blob = await put(
      `stock-photos/${data.kind}/${data.group_key}/${crypto.randomUUID()}.${ext}`,
      buffer,
      {
        access: "public",
        contentType: mimeType,
        addRandomSuffix: false,
      },
    );

    const id = crypto.randomUUID();
    await db.execute({
      sql: "INSERT INTO stock_photos (id, kind, group_key, label, url, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      args: [id, data.kind, data.group_key, data.label, blob.url, context.userId],
    });
    return { id, label: data.label, url: blob.url };
  });

const UpdateInput = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(60).optional(),
  // A new cropped/resized image to replace the current one with — omit to
  // just rename without touching the photo itself.
  dataUrl: z
    .string()
    .max(6_000_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,/)
    .optional(),
});

/** Admin edits an existing admin-added photo — rename its label, replace its
 *  underlying image (re-uploaded to Blob, old one best-effort cleaned up), or
 *  both in one go. */
export const adminUpdateStockPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof UpdateInput>) => UpdateInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");

    const existing = await db.execute({
      sql: "SELECT kind, group_key, url FROM stock_photos WHERE id = ?",
      args: [data.id],
    });
    const row = existing.rows[0];
    if (!row) throw new Error("Photo not found");
    const oldUrl = row.url as string;

    let newUrl: string | undefined;
    if (data.dataUrl) {
      const { put } = await import("@vercel/blob");
      const match = data.dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (!match) throw new Error("Invalid image");
      const [, mimeType, base64] = match;
      const ext = mimeType.split("/")[1];
      const buffer = Buffer.from(base64, "base64");
      const blob = await put(
        `stock-photos/${row.kind}/${row.group_key}/${crypto.randomUUID()}.${ext}`,
        buffer,
        { access: "public", contentType: mimeType, addRandomSuffix: false },
      );
      newUrl = blob.url;
    }

    if (data.label !== undefined && newUrl) {
      await db.execute({
        sql: "UPDATE stock_photos SET label = ?, url = ? WHERE id = ?",
        args: [data.label, newUrl, data.id],
      });
    } else if (data.label !== undefined) {
      await db.execute({
        sql: "UPDATE stock_photos SET label = ? WHERE id = ?",
        args: [data.label, data.id],
      });
    } else if (newUrl) {
      await db.execute({ sql: "UPDATE stock_photos SET url = ? WHERE id = ?", args: [newUrl, data.id] });
    }

    if (newUrl && oldUrl) {
      try {
        const { del } = await import("@vercel/blob");
        await del(oldUrl);
      } catch (err) {
        console.error("adminUpdateStockPhoto: failed to delete old blob", err);
      }
    }
    return { ok: true, url: newUrl ?? oldUrl };
  });

export const adminDeleteStockPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");

    const res = await db.execute({
      sql: "SELECT url FROM stock_photos WHERE id = ?",
      args: [data.id],
    });
    const url = res.rows[0]?.url as string | undefined;
    await db.execute({ sql: "DELETE FROM stock_photos WHERE id = ?", args: [data.id] });

    if (url) {
      try {
        const { del } = await import("@vercel/blob");
        await del(url);
      } catch (err) {
        // The DB row is already gone (the part that actually matters for the
        // picker), so a Blob cleanup failure here is just a storage-quota
        // nit, not something worth failing the delete over.
        console.error("adminDeleteStockPhoto: failed to delete blob", err);
      }
    }
    return { ok: true };
  });

/** Public (any signed-in shopkeeper) — the extra, admin-added photos layered
 *  on top of the code-bundled set for one cuisine/category, merged in by
 *  StockPhotoPicker. No admin check: every shopkeeper sees the same curated
 *  library, they just can't change it. */
export const getStockPhotoExtras = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof GroupPhotosInput>) => GroupPhotosInput.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const res = await db.execute({
      sql: "SELECT label, url FROM stock_photos WHERE kind = ? AND group_key = ? ORDER BY created_at ASC",
      args: [data.kind, data.group_key],
    });
    return res.rows.map((r) => ({ label: r.label as string, path: r.url as string }));
  });
