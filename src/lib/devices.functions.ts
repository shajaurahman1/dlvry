import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RecordDeviceInput = z.object({
  device_id: z.string().trim().min(1).max(100),
  label: z.string().trim().max(200).optional(),
});

/**
 * Called once per sign-in (see auth.tsx) with a per-install id from
 * device-id.ts. Purely a fraud signal on top of phone verification — an
 * account posting from a device it's never used before is worth flagging,
 * even though a device id alone can't prove anything about who's using it.
 */
export const recordDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof RecordDeviceInput>) => RecordDeviceInput.parse(input))
  .handler(async ({ context, data }) => {
    const { db } = await import("@/integrations/turso/client.server");
    const { nowIso } = await import("@/integrations/turso/profile-helpers.server");

    const existing = await db.execute({
      sql: "SELECT 1 FROM known_devices WHERE user_id = ? AND device_id = ?",
      args: [context.userId, data.device_id],
    });
    const isNewDevice = existing.rows.length === 0;
    const now = nowIso();

    if (isNewDevice) {
      await db.execute({
        sql: `INSERT INTO known_devices (id, user_id, device_id, label, first_seen_at, last_seen_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [crypto.randomUUID(), context.userId, data.device_id, data.label ?? null, now, now],
      });
    } else {
      await db.execute({
        sql: "UPDATE known_devices SET last_seen_at = ? WHERE user_id = ? AND device_id = ?",
        args: [now, context.userId, data.device_id],
      });
    }

    // Only worth flagging as "new" once there's already a device on file —
    // otherwise everyone's very first-ever login would show as "new".
    const priorCount = await db.execute({
      sql: "SELECT COUNT(*) AS n FROM known_devices WHERE user_id = ?",
      args: [context.userId],
    });
    return { isNewDevice: isNewDevice && Number(priorCount.rows[0]?.n ?? 0) > 1 };
  });
