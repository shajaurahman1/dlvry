import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";

interface WhatsAppMessage {
  from: string;
  type: string;
  text?: { body: string };
}

interface WhatsAppWebhookBody {
  entry?: {
    changes?: {
      value?: { messages?: WhatsAppMessage[] };
    }[];
  }[];
}

function validSignature(raw: string, header: string | null, appSecret: string | undefined) {
  if (!appSecret) return true; // Signature checking is best-effort — skip if not configured yet.
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(raw).digest("hex");
  const given = header.slice("sha256=".length);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/**
 * Meta's WhatsApp Cloud API webhook — the receiving end of phone-number
 * verification (see contact-verification.functions.ts). A user sends a
 * one-time code from their own WhatsApp to Moveby's business number; this
 * is where that inbound message lands. The verified phone number comes
 * from `from` (the sender WhatsApp reports), never from anything a user
 * typed into this app, so nobody can claim a number they don't control.
 */
export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const mode = url.searchParams.get("hub.mode");
        const token = url.searchParams.get("hub.verify_token");
        const challenge = url.searchParams.get("hub.challenge");
        if (mode === "subscribe" && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
          return new Response(challenge ?? "", { status: 200 });
        }
        return new Response("Forbidden", { status: 403 });
      },
      POST: async ({ request }) => {
        const raw = await request.text();
        if (
          !validSignature(
            raw,
            request.headers.get("x-hub-signature-256"),
            process.env.WHATSAPP_APP_SECRET,
          )
        ) {
          return new Response("Forbidden", { status: 403 });
        }

        let body: WhatsAppWebhookBody;
        try {
          body = JSON.parse(raw);
        } catch {
          return new Response("OK", { status: 200 });
        }

        const messages = (body.entry ?? []).flatMap((e) =>
          (e.changes ?? []).flatMap((c) => c.value?.messages ?? []),
        );

        if (messages.length > 0) {
          const { db } = await import("@/integrations/turso/client.server");
          const { nowIso } = await import("@/integrations/turso/profile-helpers.server");
          for (const msg of messages) {
            if (msg.type !== "text" || !msg.text?.body) continue;
            const code = msg.text.body.trim();
            const pending = await db.execute({
              sql: `SELECT user_id FROM phone_otp_requests
                    WHERE code = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
              args: [code],
            });
            const userId = pending.rows[0]?.user_id as string | undefined;
            if (!userId) continue;

            const now = nowIso();
            await db.execute({
              sql: `UPDATE profiles SET phone = ?, phone_verified_at = ?, updated_at = ?
                    WHERE id = ? AND phone_verified_at IS NULL`,
              args: [msg.from, now, now, userId],
            });
            await db.execute({
              sql: "DELETE FROM phone_otp_requests WHERE user_id = ?",
              args: [userId],
            });
          }
        }

        return new Response("OK", { status: 200 });
      },
    },
  },
});
