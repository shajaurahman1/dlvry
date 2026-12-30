import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// A public fitness trainer board, same shape as ride_drivers/blood_entries/
// medical_listings/tuition_tutors: a direct person-to-person service, not
// inventory with a price. Anyone signed in can list themselves so people
// nearby can call them directly. One active listing per person, standing
// for a while since there's no renew/edit flow yet.
const MAX_ACTIVE_PER_USER = 1;
const EXPIRY = "+180 days";

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

function normalizeLink(raw: string): string {
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const FitnessTrainerProviderInput = z.object({
  subject: z.string().trim().min(2).max(80),
  full_name: z.string().trim().min(1).max(80),
  description: z
    .string()
    .trim()
    .max(600)
    .optional()
    .refine((v) => !v || v.split("\n").length <= 6, "Keep it to a few lines"),
  social_link: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? normalizeLink(v) : undefined))
    .refine(
      (v) => !v || z.string().url().safeParse(v).success,
      "That doesn't look like a valid link",
    ),
  lat: z.number(),
  lng: z.number(),
});

export const createFitnessTrainerProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof FitnessTrainerProviderInput>) =>
    FitnessTrainerProviderInput.parse(input),
  )
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");

    // Never trust a client-submitted phone — always the caller's own
    // number on file, so someone can't list a stranger's number as a
    // "fitness trainer" to harass them.
    const profileRes = await db.execute({
      sql: "SELECT phone FROM profiles WHERE id = ?",
      args: [context.userId],
    });
    const phone = profileRes.rows[0]?.phone as string | undefined;
    if (!phone) {
      throw new Error("Add a phone number to your profile first");
    }

    const activeCount = await db.execute({
      sql: `SELECT COUNT(*) AS n FROM fitness_trainer_providers
            WHERE user_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [context.userId],
    });
    if (Number(activeCount.rows[0]?.n ?? 0) >= MAX_ACTIVE_PER_USER) {
      throw new Error("You already have an active listing. Remove it before adding another.");
    }

    const id = crypto.randomUUID();
    await db.execute({
      sql: `INSERT INTO fitness_trainer_providers
              (id, user_id, full_name, phone, subject, description, social_link, latitude, longitude, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now', ?))`,
      args: [
        id,
        context.userId,
        data.full_name,
        phone,
        data.subject,
        data.description ?? null,
        data.social_link ?? null,
        data.lat,
        data.lng,
        EXPIRY,
      ],
    });
    return { id };
  });

export const listMyFitnessTrainerProviders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT * FROM fitness_trainer_providers
            WHERE user_id = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
            ORDER BY created_at DESC`,
      args: [context.userId],
    });
    return toPlainRows(res.rows);
  });

export const deleteFitnessTrainerProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "DELETE FROM fitness_trainer_providers WHERE id = ? AND user_id = ?",
      args: [data.id, context.userId],
    });
    return { ok: true };
  });

interface FitnessTrainerProviderRow {
  id: string;
  full_name: string;
  phone: string;
  subject: string;
  description: string | null;
  social_link: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
}

const NearbyInput = z.object({
  lat: z.number(),
  lng: z.number(),
  radiusKm: z.number().min(1).max(60),
});

// Public — someone looking for a fitness trainer shouldn't have to sign in
// first to see who's nearby. Signing up to list yourself is the part that
// needs an account.
export const listNearbyFitnessTrainerProviders = createServerFn({ method: "GET" })
  .validator((input: z.infer<typeof NearbyInput>) => NearbyInput.parse(input))
  .handler(async ({ data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");
    const res = await db.execute({
      sql: `SELECT id, full_name, phone, subject, description, social_link, latitude, longitude, created_at
            FROM fitness_trainer_providers
            WHERE expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      args: [],
    });
    const rows = toPlainRows(res.rows) as unknown as FitnessTrainerProviderRow[];
    return rows
      .map((r) => ({
        ...r,
        distance_km: haversineKm(data.lat, data.lng, Number(r.latitude), Number(r.longitude)),
      }))
      .filter((r) => r.distance_km <= data.radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 100);
  });
