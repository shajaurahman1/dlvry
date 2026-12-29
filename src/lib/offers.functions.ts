import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SERVICE_SHOP_CATEGORY_SLUGS, recognizeItem } from "@/lib/market-categories";
import { matchStockPhoto } from "@/lib/menu-stock-photos";
import { generateSupportCode } from "@/lib/support-code";

// Not a strict enum of exactly-known paths any more — admins can add more
// photos to any cuisine/category "environment" at any time (see
// admin-media.functions.ts), so the set of legitimate paths changes without
// a code deploy. A shopkeeper never free-types this field (it's always one
// of the paths the picker UI offered them), so a basic shape check — a
// same-origin path or an https URL (admin-uploaded photos live on Vercel
// Blob) — is enough; this only ever ends up in an <img src>.
const StockPhotoPath = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v.startsWith("/") || v.startsWith("https://"), "Invalid photo");

// Two different caps for two different kinds of row in the same table: a
// combo/special offer is what shows up on the home page and market feed, so
// it stays small; a plain menu item only ever shows on the shop's own
// profile, so a restaurant can list a whole menu without bumping into it.
const MAX_ACTIVE_COMBO_OFFERS = 10;
const MAX_ACTIVE_MENU_ITEMS = 60;

// How far the home page's own "nearby" slider can reach — kept separate
// from the wider 25 km category-browse pages, which aren't driven by this
// slider at all.
const HOME_MAX_RADIUS_KM = 10;

// Service shops (tuition, plumber, ...) post offers too, but those only ever
// show as a poster in the home page's service carousel — a "/hr" or
// "/visit" price reads nothing like a grocery offer, so they're excluded
// from every other offer listing.
const EXCLUDE_SERVICE_SHOPS_SQL = `s.shop_category NOT IN (${SERVICE_SHOP_CATEGORY_SLUGS.map(() => "?").join(", ")})`;

const DURATION_MODIFIER: Record<"day" | "week" | "month", string> = {
  day: "+1 day",
  week: "+7 days",
  month: "+30 days",
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const OfferInput = z.object({
  item_name: z.string().trim().min(1).max(80),
  price: z.number().positive(),
  unit: z.string().trim().max(20).optional(),
  duration: z.enum(["day", "week", "month"]),
  // No free-form photo upload here on purpose — a shopkeeper can't post an
  // arbitrary, unmoderated image as a product photo. A fixed, server-known
  // generic photo (see menu-stock-photos.ts) is matched automatically
  // instead, or none at all if nothing matches.
  stock_photo: StockPhotoPath.optional(),
  // true (the default) = a combo/special offer, shown on the home page and
  // market feed like every offer always has been; false = a plain menu
  // item from a menu scan, shown only on the shop's own profile page.
  is_combo: z.boolean().default(true),
  // A couple of short, optional deal lines — "Buy 2 Get 1 Free", "6 pieces
  // per pack" — mainly for branded/packaged items where the price alone
  // doesn't say what's included. Free text, stored as-is, newline-separated.
  promo_note: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((v) => (v ? v.split("\n").slice(0, 3).join("\n") : v)),
  // A longer free-text description — currently only offered to tuition
  // shops, who get far more to say than a grocery item name allows
  // (subjects covered, experience, teaching style, timings).
  description: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .refine(
      (v) => !v || v.split(/\s+/).filter(Boolean).length <= 500,
      "Keep the description to 500 words or fewer",
    ),
});

// ---- Shop side: post and manage offers ----
// Reuses the existing shopkeeper role and signup — a shop that already
// delivers through MOVEBY can post a Market offer with no extra setup.

export const createOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof OfferInput>) => OfferInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");

    const cap = data.is_combo ? MAX_ACTIVE_COMBO_OFFERS : MAX_ACTIVE_MENU_ITEMS;
    const activeCount = await db.execute({
      sql: "SELECT COUNT(*) AS n FROM offers WHERE shop_id = ? AND is_combo = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')",
      args: [context.userId, data.is_combo ? 1 : 0],
    });
    if (Number(activeCount.rows[0]?.n ?? 0) >= cap) {
      throw new Error(
        data.is_combo
          ? `You already have ${cap} active offers. Remove one before adding another.`
          : `You already have ${cap} menu items listed. Remove one before adding another.`,
      );
    }

    const shopRow = await db.execute({
      sql: "SELECT shop_category FROM shopkeepers WHERE id = ?",
      args: [context.userId],
    });
    const shopCategorySlug = shopRow.rows[0]?.shop_category as string | undefined;
    const { correctedName, category } = recognizeItem(data.item_name, shopCategorySlug);

    const id = crypto.randomUUID();
    // Collisions are vanishingly rare (32^6 possible codes) but the column is
    // UNIQUE, so retry with a fresh code rather than fail the whole post.
    let supportCode = generateSupportCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await db.execute({
          sql: `INSERT INTO offers (id, shop_id, item_name, category, photo_url, price, unit, duration, expires_at, is_combo, support_code, promo_note, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now', ?), ?, ?, ?, ?)`,
          args: [
            id,
            context.userId,
            correctedName,
            category.slug,
            data.stock_photo ?? matchStockPhoto(correctedName),
            data.price,
            data.unit ?? null,
            data.duration,
            DURATION_MODIFIER[data.duration],
            data.is_combo ? 1 : 0,
            supportCode,
            data.promo_note ?? null,
            data.description ?? null,
          ],
        });
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (attempt === 4 || !msg.includes("UNIQUE")) throw err;
        supportCode = generateSupportCode();
      }
    }
    return { id, item_name: correctedName };
  });

// A resized JPEG of the menu photo itself (see shop/offers.tsx) — never
// stored, only ever forwarded to Gemini and discarded, so this can be
// looser than an offer's own saved photo.
const MAX_MENU_PHOTO_DATA_URL_LENGTH = 2_000_000;
// gemini-2.5-flash was retired for new API keys (404 "no longer available
// to new users") — this is Google's suggested replacement, confirmed to
// still support image input and JSON output the same way.
const GEMINI_MODEL = "gemini-3.5-flash-lite";

const ScanMenuInput = z.object({
  photo: z
    .string()
    .max(MAX_MENU_PHOTO_DATA_URL_LENGTH)
    .regex(/^data:image\/(jpeg|png|webp);base64,/),
});

const ScannedItem = z.object({
  name: z.string().trim().min(1),
  price: z.number().positive(),
  isCombo: z.boolean().optional().default(false),
});
const ScannedMenu = z.object({ items: z.array(ScannedItem).max(40) });

// Reads a shopkeeper's menu photo with Gemini's free tier and turns it into
// a plain list of {name, price, isCombo, stockPhoto} — a combo mentioned on
// the menu (e.g. "6pc Bucket + Fries + Coke") becomes one item with a
// combo-ish name rather than its parts posted separately. stockPhoto is a
// best-effort match against a small generic photo library (see
// menu-stock-photos.ts); most items won't match anything and get none.
export const scanMenu = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof ScanMenuInput>) => ScanMenuInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Menu scanning isn't set up yet.");

    const match = data.photo.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!match) throw new Error("Couldn't read that photo — try another one.");
    const [, mimeType, base64] = match;

    const prompt = [
      "You are reading a photo of a shop's menu board or price list.",
      "List every distinct item you can clearly read, with its name and its price in rupees (a plain number, no currency symbol).",
      'If the menu shows a combo or meal deal bundling multiple items together (for example "6pc Bucket + Fries + Coke - 299"), list that as ONE item whose name describes the whole combo, and set isCombo to true — do not also list its parts separately.',
      "Ignore the shop's name, decorations, or anything that isn't a priced menu item.",
      "If you cannot confidently read a price for something, leave that item out entirely rather than guessing.",
      'Respond with ONLY valid JSON, no markdown fences, in this exact shape: {"items":[{"name":"...","price":0,"isCombo":false}]}',
    ].join(" ");

    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: base64 } }],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        },
      );
    } catch (err) {
      console.error("scanMenu: fetch to Gemini failed", err);
      throw new Error("Couldn't reach the menu scanner — try again in a moment.");
    }
    if (!res.ok) {
      console.error("scanMenu: Gemini returned", res.status, await res.text());
      throw new Error("Couldn't reach the menu scanner — try again in a moment.");
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Couldn't read that menu photo — try a clearer one.");

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Couldn't read that menu photo — try a clearer one.");
    }
    const menu = ScannedMenu.safeParse(parsed);
    if (!menu.success || menu.data.items.length === 0) {
      throw new Error("Couldn't find any priced items on that menu photo.");
    }
    return {
      items: menu.data.items.map((i) => {
        const name = i.name.slice(0, 80);
        return {
          name,
          price: Math.round(i.price),
          isCombo: i.isCombo,
          stockPhoto: i.isCombo ? null : matchStockPhoto(name),
        };
      }),
    };
  });

export const listMyOffers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireRole, toPlainRows } =
      await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    // A shop can now have up to MAX_ACTIVE_MENU_ITEMS (60) menu items plus
    // MAX_ACTIVE_COMBO_OFFERS (10) combos at once — this limit just needs to
    // comfortably cover that plus some recently-expired rows.
    const res = await db.execute({
      sql: "SELECT * FROM offers WHERE shop_id = ? ORDER BY posted_at DESC LIMIT 100",
      args: [context.userId],
    });
    return toPlainRows(res.rows);
  });

const PhotoDataUrl = z
  .string()
  .max(6_000_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,/);

const UploadOfferPhotoInput = z.object({ dataUrl: PhotoDataUrl });

// Uploads a photo for an offer that doesn't exist yet — e.g. a barcode scan's
// resolved product photo, already center-cropped to a square client-side
// (see barcode-scanner.tsx), re-hosted here instead of stored as a raw
// external URL so it reads at a consistent size/quality like every other
// offer photo. Not tied to an offer row; createOffer's stock_photo just
// takes the resulting URL like any other photo path.
export const uploadOfferPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof UploadOfferPhotoInput>) => UploadOfferPhotoInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { put } = await import("@vercel/blob");

    const match = data.dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!match) throw new Error("Invalid image");
    const [, mimeType, base64] = match;
    const ext = mimeType.split("/")[1];
    const buffer = Buffer.from(base64, "base64");

    const blob = await put(`offer-photos/${context.userId}/${crypto.randomUUID()}.${ext}`, buffer, {
      access: "public",
      contentType: mimeType,
      addRandomSuffix: false,
    });
    return { url: blob.url };
  });

const UpdateOfferPhotoInput = z.object({
  id: z.string().min(1),
  // A cropped/resized image, already adjusted client-side — see
  // image-cropper.tsx. Capped well above what a cropped square thumbnail
  // needs so this can't be used to smuggle in a huge file.
  dataUrl: PhotoDataUrl,
});

// Lets a shopkeeper re-crop/re-zoom the photo on an offer they already
// posted, without having to delete and repost it. Stored in Vercel Blob,
// same as an admin-added stock photo — only the URL goes in the row.
export const updateOfferPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof UpdateOfferPhotoInput>) => UpdateOfferPhotoInput.parse(input))
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    const { put } = await import("@vercel/blob");

    const owns = await db.execute({
      sql: "SELECT 1 FROM offers WHERE id = ? AND shop_id = ?",
      args: [data.id, context.userId],
    });
    if (owns.rows.length === 0) throw new Error("Offer not found");

    const match = data.dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!match) throw new Error("Invalid image");
    const [, mimeType, base64] = match;
    const ext = mimeType.split("/")[1];
    const buffer = Buffer.from(base64, "base64");

    const blob = await put(
      `offer-photos/${context.userId}/${data.id}-${crypto.randomUUID()}.${ext}`,
      buffer,
      {
        access: "public",
        contentType: mimeType,
        addRandomSuffix: false,
      },
    );

    await db.execute({
      sql: "UPDATE offers SET photo_url = ? WHERE id = ? AND shop_id = ?",
      args: [blob.url, data.id, context.userId],
    });
    return { url: blob.url };
  });

export const deleteOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { requireRole } = await import("@/integrations/turso/profile-helpers.server");
    await requireRole(context.userId, "shopkeeper");
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM offers WHERE id = ? AND shop_id = ?",
      args: [data.id, context.userId],
    });
    return { ok: true };
  });

// ---- Resident side: browse and search ----
// Public — no sign-in needed to look around, same as calling a shop
// directly always has been. Following a shop is the only part that needs
// an account.

interface OfferRow {
  id: string;
  shop_id: string;
  item_name: string;
  category: string | null;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: string;
  posted_at: string;
  expires_at: string;
  shop_name: string;
  latitude: number;
  longitude: number;
  currency: string | null;
  gst_verified_at: string | null;
}

const NearbyInput = z.object({
  lat: z.number(),
  lng: z.number(),
  radiusKm: z.number().min(1).max(HOME_MAX_RADIUS_KM).default(HOME_MAX_RADIUS_KM),
});

export const nearbyOffers = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof NearbyInput>) => NearbyInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.latitude, s.longitude, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
              AND s.approval_status = 'approved'
              AND o.is_combo = 1
              AND ${EXCLUDE_SERVICE_SHOPS_SQL}`,
      args: SERVICE_SHOP_CATEGORY_SLUGS,
    });
    const rows = toPlainRows(res.rows) as unknown as OfferRow[];
    return rows
      .map((o) => ({
        ...o,
        distance_km: haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude)),
      }))
      .filter((o) => o.distance_km <= data.radiusKm)
      .sort((a, b) => new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime())
      .slice(0, 40);
  });

interface ServiceOfferRow extends OfferRow {
  shop_category: string;
}

// The mirror image of nearbyOffers' EXCLUDE_SERVICE_SHOPS_SQL filter: this
// is the one place a service shop's own offer (tuition, plumber, ...) is
// shown nearby-first, card-style, like any other offer — separate from the
// home page's un-filtered, site-wide service poster carousel further down.
export const nearbyServiceOffers = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof NearbyInput>) => NearbyInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const placeholders = SERVICE_SHOP_CATEGORY_SLUGS.map(() => "?").join(", ");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.shop_category, s.latitude, s.longitude, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
              AND s.approval_status = 'approved'
              AND o.is_combo = 1
              AND s.shop_category IN (${placeholders})`,
      args: SERVICE_SHOP_CATEGORY_SLUGS,
    });
    const rows = toPlainRows(res.rows) as unknown as ServiceOfferRow[];
    return rows
      .map((o) => ({
        ...o,
        distance_km: haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude)),
      }))
      .filter((o) => o.distance_km <= data.radiusKm)
      .sort((a, b) => new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime())
      .slice(0, 40);
  });

const SearchInput = z.object({
  lat: z.number(),
  lng: z.number(),
  keyword: z.string().trim().min(1).max(60),
  radiusKm: z.number().min(1).max(HOME_MAX_RADIUS_KM).default(HOME_MAX_RADIUS_KM),
});

export const searchOffers = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof SearchInput>) => SearchInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.latitude, s.longitude, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
              AND s.approval_status = 'approved'
              AND o.is_combo = 1
              AND ${EXCLUDE_SERVICE_SHOPS_SQL}
              AND (o.item_name LIKE ? OR s.shop_name LIKE ?)`,
      args: [...SERVICE_SHOP_CATEGORY_SLUGS, `%${data.keyword}%`, `%${data.keyword}%`],
    });
    const rows = toPlainRows(res.rows) as unknown as OfferRow[];
    return rows
      .map((o) => ({
        ...o,
        distance_km: haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude)),
      }))
      .filter((o) => o.distance_km <= data.radiusKm)
      .sort((a, b) => new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime())
      .slice(0, 60);
  });

interface ShopMatchRow {
  id: string;
  shop_name: string;
  shop_category: string;
  shop_photo_url: string | null;
  latitude: number;
  longitude: number;
  rating_avg: number;
  rating_count: number;
  gst_verified_at: string | null;
}

// Searching a shop by name is a different intent than searching a product —
// the shopkeeper wants their whole storefront (specials and plain menu
// items both), not a scattered pile of individual offer cards. The home
// page shows this instead of the regular results list whenever the search
// term matches a shop's own name.
export const searchShops = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof SearchInput>) => SearchInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT id, shop_name, shop_category, shop_photo_url, latitude, longitude, rating_avg, rating_count, gst_verified_at
            FROM shopkeepers
            WHERE approval_status = 'approved' AND shop_name LIKE ?`,
      args: [`%${data.keyword}%`],
    });
    const rows = toPlainRows(res.rows) as unknown as ShopMatchRow[];
    return rows
      .map((s) => ({
        ...s,
        distance_km: haversineKm(data.lat, data.lng, Number(s.latitude), Number(s.longitude)),
      }))
      .filter((s) => s.distance_km <= data.radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 5);
  });

const CategoryInput = z.object({
  lat: z.number(),
  lng: z.number(),
  category: z.string().trim().min(1).max(40),
});

// Offers are tagged with a category once, at post time, by recognizeItem —
// see createOffer. Browsing a category is then a plain lookup against that
// stored value instead of re-guessing from keywords on every page load.
export const offersByCategory = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof CategoryInput>) => CategoryInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.latitude, s.longitude, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
              AND s.approval_status = 'approved'
              AND o.is_combo = 1
              AND ${EXCLUDE_SERVICE_SHOPS_SQL}
              AND o.category = ?`,
      args: [...SERVICE_SHOP_CATEGORY_SLUGS, data.category],
    });
    const rows = toPlainRows(res.rows) as unknown as OfferRow[];
    return rows
      .map((o) => ({
        ...o,
        distance_km: haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude)),
      }))
      .filter((o) => o.distance_km <= 25)
      .sort((a, b) => new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime())
      .slice(0, 60);
  });

const ServiceCategoryInput = z.object({
  lat: z.number(),
  lng: z.number(),
  category: z.string().trim().min(1).max(40),
});

// Mirrors offersByCategory, but filters on the shop's own shop_category
// instead of the offer's auto-detected product category — a plumber's or
// tutor's offers never get a matching product category, so this is the
// only way to browse "nearby plumbers" as its own page.
export const offersByServiceCategory = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof ServiceCategoryInput>) => ServiceCategoryInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.shop_category, s.latitude, s.longitude, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
              AND s.approval_status = 'approved'
              AND o.is_combo = 1
              AND s.shop_category = ?`,
      args: [data.category],
    });
    const rows = toPlainRows(res.rows) as unknown as ServiceOfferRow[];
    return rows
      .map((o) => ({
        ...o,
        distance_km: haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude)),
      }))
      .filter((o) => o.distance_km <= 25)
      .sort((a, b) => new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime())
      .slice(0, 60);
  });

interface OfferDetailRow {
  id: string;
  shop_id: string;
  item_name: string;
  category: string | null;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: string;
  posted_at: string;
  expires_at: string;
  shop_name: string;
  shop_category: string;
  shop_phone: string | null;
  address: string;
  latitude: number;
  longitude: number;
  shop_photo_url: string | null;
  rating_avg: number;
  rating_count: number;
  currency: string | null;
  gst_verified_at: string | null;
  promo_note: string | null;
  description: string | null;
}

const OfferDetailInput = z.object({
  id: z.string().min(1),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export const getOffer = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof OfferDetailInput>) => OfferDetailInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT o.*, s.shop_name, s.shop_category, s.shop_phone, s.address, s.latitude, s.longitude,
                   s.shop_photo_url, s.rating_avg, s.rating_count, s.currency, s.gst_verified_at
            FROM offers o JOIN shopkeepers s ON s.id = o.shop_id
            WHERE o.id = ? AND s.approval_status = 'approved'`,
      args: [data.id],
    });
    const rows = toPlainRows(res.rows) as unknown as OfferDetailRow[];
    const o = rows[0];
    if (!o) throw new Error("Offer not found");
    return {
      ...o,
      distance_km:
        data.lat != null && data.lng != null
          ? haversineKm(data.lat, data.lng, Number(o.latitude), Number(o.longitude))
          : null,
    };
  });

interface ShopProfileRow {
  id: string;
  shop_name: string;
  shop_category: string;
  address: string;
  shop_phone: string | null;
  shop_photo_url: string | null;
  rating_avg: number;
  rating_count: number;
  currency: string | null;
  gst_verified_at: string | null;
}

const ShopProfileInput = z.object({ id: z.string().min(1) });

export const getShopProfile = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof ShopProfileInput>) => ShopProfileInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const shopRes = await db.execute({
      sql: `SELECT id, shop_name, shop_category, address, shop_phone, shop_photo_url,
                   rating_avg, rating_count, currency, gst_verified_at
            FROM shopkeepers WHERE id = ? AND approval_status = 'approved'`,
      args: [data.id],
    });
    const shop = (toPlainRows(shopRes.rows) as unknown as ShopProfileRow[])[0];
    if (!shop) throw new Error("Shop not found");

    const offersRes = await db.execute({
      sql: `SELECT id, shop_id, item_name, category, photo_url, price, unit, duration, posted_at, expires_at, is_combo, promo_note
            FROM offers
            WHERE shop_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
            ORDER BY is_combo DESC, posted_at DESC`,
      args: [data.id],
    });
    const offers = toPlainRows(offersRes.rows) as unknown as Array<{
      id: string;
      shop_id: string;
      item_name: string;
      category: string | null;
      photo_url: string | null;
      price: number;
      unit: string | null;
      duration: string;
      is_combo: number;
      promo_note: string | null;
    }>;

    return {
      shop,
      offers: offers.map((o) => ({
        ...o,
        shop_name: shop.shop_name,
        currency: shop.currency,
        distance_km: null as number | null,
      })),
    };
  });

// ---- Following a shop ----

export const followShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { shopId: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "INSERT OR IGNORE INTO shop_followers (id, user_id, shop_id) VALUES (?, ?, ?)",
      args: [crypto.randomUUID(), context.userId, data.shopId],
    });
    return { ok: true };
  });

export const unfollowShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { shopId: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM shop_followers WHERE user_id = ? AND shop_id = ?",
      args: [context.userId, data.shopId],
    });
    return { ok: true };
  });

export const listFollowedShopIds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const res = await db.execute({
      sql: "SELECT shop_id FROM shop_followers WHERE user_id = ?",
      args: [context.userId],
    });
    return res.rows.map((r) => r.shop_id as string);
  });
