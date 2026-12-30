import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Anyone can list a phone number on /blood, /taxi or /medical with no
// verification that it's really theirs — which means it can be used to
// point a stream of calls at someone who never agreed to it. This is the
// recourse: once a listing collects reports from enough distinct accounts,
// it's pulled from public view automatically (same effect as it expiring),
// without needing a human moderator to be watching at that moment.
const REPORT_THRESHOLD = 3;

const TABLE_BY_TYPE = {
  blood: "blood_entries",
  ride: "ride_drivers",
  medical: "medical_listings",
  tuition: "tuition_tutors",
  plumber: "plumber_providers",
  electrician: "electrician_providers",
  cleaning: "cleaning_providers",
  gardening: "gardening_providers",
  carpenter: "carpenter_providers",
  painter: "painter_providers",
  mechanic: "mechanic_providers",
  catering: "catering_providers",
  babysitting: "babysitting_providers",
  "pet-grooming": "pet_grooming_providers",
  mason: "mason_providers",
  welder: "welder_providers",
  "fitness-trainer": "fitness_trainer_providers",
  "makeup-artist": "makeup_artist_providers",
  photographer: "photographer_providers",
  "pest-control": "pest_control_providers",
  carwash: "carwash_providers",
} as const;

const ReportInput = z.object({
  listing_type: z.enum([
    "blood",
    "ride",
    "medical",
    "tuition",
    "plumber",
    "electrician",
    "cleaning",
    "gardening",
    "carpenter",
    "painter",
    "mechanic",
    "catering",
    "babysitting",
    "pet-grooming",
    "mason",
    "welder",
    "fitness-trainer",
    "makeup-artist",
    "photographer",
    "pest-control",
    "carwash",
  ]),
  listing_id: z.string().trim().min(1),
  reason: z.string().trim().max(200).optional(),
});

export const reportListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof ReportInput>) => ReportInput.parse(input))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");

    const existing = await db.execute({
      sql: `SELECT 1 FROM listing_reports
            WHERE listing_type = ? AND listing_id = ? AND reporter_user_id = ?`,
      args: [data.listing_type, data.listing_id, context.userId],
    });
    if (existing.rows.length === 0) {
      await db.execute({
        sql: `INSERT INTO listing_reports (id, listing_type, listing_id, reporter_user_id, reason)
              VALUES (?, ?, ?, ?, ?)`,
        args: [
          crypto.randomUUID(),
          data.listing_type,
          data.listing_id,
          context.userId,
          data.reason ?? null,
        ],
      });
    }

    const countRes = await db.execute({
      sql: `SELECT COUNT(*) AS n FROM listing_reports WHERE listing_type = ? AND listing_id = ?`,
      args: [data.listing_type, data.listing_id],
    });
    const count = Number(countRes.rows[0]?.n ?? 0);

    let hidden = false;
    if (count >= REPORT_THRESHOLD) {
      const table = TABLE_BY_TYPE[data.listing_type];
      await db.execute({
        sql: `UPDATE ${table} SET expires_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
        args: [data.listing_id],
      });
      hidden = true;
    }
    return { reported: true, hidden };
  });
