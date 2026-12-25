import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { VEHICLE_SUBTYPES } from "@/lib/vehicle-types";

// A public rickshaw/taxi driver board, open to anyone with an account —
// deliberately separate from the `drivers` table (MOVEBY's own verified,
// dispatched delivery fleet). This is a plain classifieds-style listing
// like blood_entries: no verification, no approval, just "call me for a
// ride." One active listing per person (a driver only has one vehicle),
// standing for a while since there's no renew/edit flow yet.
const MAX_ACTIVE_PER_USER = 1;
const EXPIRY = "+180 days";

const VEHICLE_SLUGS = VEHICLE_SUBTYPES.map((v) => v.slug) as [string, ...string[]];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const RideDriverInput = z.object({
  vehicle_type: z.enum(["rickshaw", "taxi"]),
  vehicle_subtype: z.enum(VEHICLE_SLUGS),
  vehicle_number: z.string().trim().min(2).max(20),
  full_name: z.string().trim().min(1).max(80),
  working_hours: z.string().trim().max(60).optional(),
  lat: z.number(),
  lng: z.number(),
});

export const createRideDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof RideDriverInput>) => RideDriverInput.parse(input))
  .handler(async ({ context, data }) => {
    const subtype = VEHICLE_SUBTYPES.find((v) => v.slug === data.vehicle_subtype);
    if (!subtype || subtype.type !== data.vehicle_type) {
      throw new Error("That vehicle doesn't match the selected type.");
    }
    const { db } = await import("@/integrations/turso/client.server");

    // Never trust a client-submitted phone — always the caller's own
    // verified number (see /verify-contact), so someone can't list a
    // stranger's number as a "rickshaw driver" to harass them. Enforcement
    // only turns on once WhatsApp verification is actually configured
    // (see getMe's phoneVerificationEnabled).
    const profileRes = await db.execute({
      sql: "SELECT phone, phone_verified_at FROM profiles WHERE id = ?",
      args: [context.userId],
    });
    const verificationEnabled = Boolean(process.env.WHATSAPP_BUSINESS_NUMBER);
    if (verificationEnabled && !profileRes.rows[0]?.phone_verified_at) {
      throw new Error("Verify your phone number first");
    }
    const phone = profileRes.rows[0]?.phone as string | undefined;
    if (!phone) {
      throw new Error(
        verificationEnabled
          ? "Verify your phone number first"
          : "Phone verification is being set up — check back soon",
      );
    }

    const activeCount = await db.execute({
      sql: `SELECT COUNT(*) AS n FROM ride_drivers
            WHERE user_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [context.userId],
    });
    if (Number(activeCount.rows[0]?.n ?? 0) >= MAX_ACTIVE_PER_USER) {
      throw new Error("You already have an active listing. Remove it before adding another.");
    }

    const id = crypto.randomUUID();
    await db.execute({
      sql: `INSERT INTO ride_drivers
              (id, user_id, vehicle_type, vehicle_subtype, vehicle_number, full_name, phone, working_hours, latitude, longitude, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now', ?))`,
      args: [
        id,
        context.userId,
        data.vehicle_type,
        data.vehicle_subtype,
        data.vehicle_number,
        data.full_name,
        phone,
        data.working_hours ?? null,
        data.lat,
        data.lng,
        EXPIRY,
      ],
    });
    return { id };
  });

export const listMyRideDrivers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT * FROM ride_drivers
            WHERE user_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
            ORDER BY created_at DESC`,
      args: [context.userId],
    });
    return toPlainRows(res.rows);
  });

export const deleteRideDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM ride_drivers WHERE id = ? AND user_id = ?",
      args: [data.id, context.userId],
    });
    return { ok: true };
  });

interface RideDriverRow {
  id: string;
  vehicle_type: "rickshaw" | "taxi";
  vehicle_subtype: string;
  vehicle_number: string;
  full_name: string;
  phone: string;
  working_hours: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
}

const NearbyInput = z.object({
  lat: z.number(),
  lng: z.number(),
  radiusKm: z.number().min(1).max(25),
});

// Public — someone looking for a ride shouldn't have to sign in first to
// see who's nearby. Signing up to list your own vehicle is the part that
// needs an account.
export const listNearbyRideDrivers = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof NearbyInput>) => NearbyInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT id, vehicle_type, vehicle_subtype, vehicle_number, full_name, phone, working_hours, latitude, longitude, created_at
            FROM ride_drivers
            WHERE expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [],
    });
    const rows = toPlainRows(res.rows) as unknown as RideDriverRow[];
    return rows
      .map((r) => ({
        ...r,
        distance_km: haversineKm(data.lat, data.lng, Number(r.latitude), Number(r.longitude)),
      }))
      .filter((r) => r.distance_km <= data.radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 100);
  });
