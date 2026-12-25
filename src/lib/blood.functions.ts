import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// A community blood-donor/blood-request board — open to anyone with an
// account, not tied to the shop/venture system at all (no shop_category,
// no approval_status). One active listing of each kind per person keeps it
// from turning into a spam board; donor listings stand for longer than
// requests since "I'm willing to donate" doesn't go stale the way an
// urgent need does.
const MAX_ACTIVE_PER_KIND = 1;
const EXPIRY_DAYS: Record<"donor" | "request", string> = {
  donor: "+180 days",
  request: "+14 days",
};

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const BloodEntryInput = z.object({
  kind: z.enum(["donor", "request"]),
  blood_group: z.enum(BLOOD_GROUPS),
  full_name: z.string().trim().min(1).max(80),
  hospital_name: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(200).optional(),
  lat: z.number(),
  lng: z.number(),
});

export const createBloodEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof BloodEntryInput>) => BloodEntryInput.parse(input))
  .handler(async ({ context, data }) => {
    if (data.kind === "request" && !data.hospital_name) {
      throw new Error("Hospital name is required for a blood request");
    }
    const { db } = await import("@/integrations/turso/client.server");

    // Never trust a client-submitted phone here — always the caller's own
    // verified number, so nobody can list someone else's number to harass
    // them (see /verify-contact). Enforcement only turns on once WhatsApp
    // verification is actually configured (see getMe's phoneVerificationEnabled) —
    // otherwise nobody could ever pass it and listing creation would be
    // permanently broken for everyone in the meantime.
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
      sql: `SELECT COUNT(*) AS n FROM blood_entries
            WHERE user_id = ? AND kind = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [context.userId, data.kind],
    });
    if (Number(activeCount.rows[0]?.n ?? 0) >= MAX_ACTIVE_PER_KIND) {
      throw new Error(
        data.kind === "donor"
          ? "You already have an active donor listing. Remove it before adding another."
          : "You already have an active request. Remove it before posting another.",
      );
    }

    const id = crypto.randomUUID();
    await db.execute({
      sql: `INSERT INTO blood_entries
              (id, user_id, kind, blood_group, full_name, phone, hospital_name, notes, latitude, longitude, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now', ?))`,
      args: [
        id,
        context.userId,
        data.kind,
        data.blood_group,
        data.full_name,
        phone,
        data.hospital_name ?? null,
        data.notes ?? null,
        data.lat,
        data.lng,
        EXPIRY_DAYS[data.kind],
      ],
    });
    return { id };
  });

export const listMyBloodEntries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT * FROM blood_entries
            WHERE user_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
            ORDER BY created_at DESC`,
      args: [context.userId],
    });
    return toPlainRows(res.rows);
  });

export const deleteBloodEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM blood_entries WHERE id = ? AND user_id = ?",
      args: [data.id, context.userId],
    });
    return { ok: true };
  });

interface BloodEntryRow {
  id: string;
  kind: "donor" | "request";
  blood_group: string;
  full_name: string;
  phone: string;
  hospital_name: string | null;
  notes: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
}

const NearbyInput = z.object({
  lat: z.number(),
  lng: z.number(),
  radiusKm: z.number().min(10).max(60),
});

// Public — someone looking for a donor shouldn't have to sign in first to
// even see who's nearby. Posting your own blood group (or a request) is
// the part that needs an account.
export const listNearbyBlood = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof NearbyInput>) => NearbyInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT id, kind, blood_group, full_name, phone, hospital_name, notes, latitude, longitude, created_at
            FROM blood_entries
            WHERE expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [],
    });
    const rows = toPlainRows(res.rows) as unknown as BloodEntryRow[];
    return rows
      .map((r) => ({
        ...r,
        distance_km: haversineKm(data.lat, data.lng, Number(r.latitude), Number(r.longitude)),
      }))
      .filter((r) => r.distance_km <= data.radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 100);
  });
