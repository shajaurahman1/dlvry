import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/feedback.functions";
import { errorMessage } from "@/lib/utils";
import { MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";

/** A small free-form suggestion box — no subject, no ticket number, just
 *  "tell us what you want" read by admins in their own Feedback tab. */
export function FeedbackBox() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!message.trim()) return;
    setBusy(true);
    try {
      await submitFeedback({ data: { message } });
      setMessage("");
      toast.success("Thanks — we'll read it");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't send that"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card-soft mt-8 p-4">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold">
        <MessageSquarePlus className="h-4 w-4" /> Suggest something
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Anything you want to see changed or added — this goes straight to the team.
      </p>
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Type your suggestion…"
        rows={3}
        className="mt-3"
        maxLength={1000}
      />
      <Button
        type="button"
        size="sm"
        disabled={busy || !message.trim()}
        onClick={submit}
        className="mt-2 rounded-full"
      >
        {busy ? "Sending…" : "Send"}
      </Button>
    </div>
  );
}
