import { useState } from "react";
import { X } from "lucide-react";
import santaHat from "@/assets/decor/christmas/santa-hat.webp";
import snowflake from "@/assets/decor/christmas/snowflake.webp";

// Seasonal only — shows up to midnight IST on Christmas day, then this
// component simply renders nothing on its own, no manual removal needed.
// Midnight IST (00:00, 26 Dec) is 18:30 UTC on the 25th.
const SHOW_UNTIL = new Date("2026-12-25T18:30:00Z").getTime();

const DISMISS_KEY = "xmas-banner-dismissed-2026";

export function ChristmasBanner() {
  const [dismissed, setDismissed] = useState(
    () => typeof window !== "undefined" && sessionStorage.getItem(DISMISS_KEY) === "1",
  );

  if (dismissed || Date.now() >= SHOW_UNTIL) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* storage unavailable — banner just won't stay dismissed */
    }
  };

  return (
    <div className="relative flex items-center justify-center gap-2 overflow-hidden bg-gradient-to-r from-red-700 via-red-600 to-green-700 px-10 py-2 text-center">
      <img
        src={santaHat}
        alt=""
        className="pointer-events-none absolute -left-2 -top-3 h-14 w-14 rotate-[-15deg] opacity-80"
      />
      <img
        src={snowflake}
        alt=""
        className="pointer-events-none absolute -right-2 -top-2 h-12 w-12 opacity-70"
      />
      <p className="relative z-10 text-xs font-semibold text-white sm:text-sm">
        Merry Christmas from the Moveby team! 🎄
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="market-tap absolute right-2 top-1/2 z-10 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
