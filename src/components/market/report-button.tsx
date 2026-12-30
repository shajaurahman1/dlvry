import { useState } from "react";
import { toast } from "sonner";
import { Flag } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { reportListing } from "@/lib/reports.functions";
import { errorMessage } from "@/lib/utils";

// A single tap can't hide anything by itself — reportListing only pulls a
// listing from public view once a few different accounts have flagged it —
// so this stays a quiet, no-confirmation icon rather than another dialog.
export function ReportButton({
  listingType,
  listingId,
  className = "",
}: {
  listingType:
    | "blood"
    | "ride"
    | "medical"
    | "tuition"
    | "plumber"
    | "electrician"
    | "cleaning"
    | "gardening"
    | "carpenter"
    | "painter"
    | "mechanic"
    | "catering"
    | "babysitting"
    | "pet-grooming"
    | "mason"
    | "welder"
    | "fitness-trainer"
    | "makeup-artist"
    | "photographer"
    | "pest-control"
    | "carwash";
  listingId: string;
  className?: string;
}) {
  const { user } = useAuth();
  const [done, setDone] = useState(false);

  if (done) return null;

  const report = async () => {
    if (!user) {
      toast("Sign in first", { description: "So we know this isn't just spam." });
      return;
    }
    setDone(true);
    try {
      const res = await reportListing({
        data: { listing_type: listingType, listing_id: listingId },
      });
      toast.success(
        res.hidden ? "Reported and taken down — thanks for flagging it." : "Reported. Thanks.",
      );
    } catch (err) {
      setDone(false);
      toast.error(errorMessage(err, "Couldn't send the report"));
    }
  };

  return (
    <button
      type="button"
      onClick={report}
      aria-label="Report this listing"
      className={`market-tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-current opacity-50 ${className}`}
    >
      <Flag className="h-3.5 w-3.5" />
    </button>
  );
}
