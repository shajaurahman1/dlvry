import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Any signed-in user can leave a short free-text suggestion — no subject,
 *  no status workflow, just "what do you want to see" read by admins later.
 *  See complaints/complaints.functions.ts for order-specific issues instead. */
export const submitFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { message: string }) => ({
    message: input.message.trim().slice(0, 1000),
  }))
  .handler(async ({ context, data }) => {
    if (!data.message) throw new Error("Write something first");
    const { db } = await import("@/integrations/turso/client.server");
    await db.execute({
      sql: "INSERT INTO feedback (id, user_id, message) VALUES (?, ?, ?)",
      args: [crypto.randomUUID(), context.userId, data.message],
    });
    return { ok: true };
  });

const ListInput = z.object({ limit: z.number().int().min(1).max(200).default(100) });

/** Every shopkeeper suggestion, newest first — admin's own read-only inbox,
 *  separate from Approvals/Verification/etc. */
export const adminListFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof ListInput>) => ListInput.parse(input ?? {}))
  .handler(async ({ context, data }) => {
    const { requireAdmin } = await import("@/integrations/turso/profile-helpers.server");
    await requireAdmin(context.userId);
    const { db } = await import("@/integrations/turso/client.server");
    const { toPlainRows } = await import("@/integrations/turso/profile-helpers.server");

    const res = await db.execute({
      sql: `SELECT f.id, f.message, f.created_at, p.full_name, p.email
            FROM feedback f JOIN profiles p ON p.id = f.user_id
            ORDER BY f.created_at DESC LIMIT ?`,
      args: [data.limit],
    });
    return toPlainRows<{
      id: string;
      message: string;
      created_at: string;
      full_name: string | null;
      email: string | null;
    }>(res.rows);
  });
