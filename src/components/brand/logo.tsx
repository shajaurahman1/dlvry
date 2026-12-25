import { cn } from "@/lib/utils";
import logoUrl from "@/assets/moveby-logo.png";
import santaHatDecor from "@/assets/decor/christmas/santa-hat.webp";
import { isChristmasActive } from "@/lib/christmas";

export function DlvryLogo({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: "dark" | "light";
}) {
  return (
    <span className={cn("moveby-logo relative inline-flex shrink-0 items-center", className)}>
      <img
        src={logoUrl}
        alt="MOVEBY"
        width={2000}
        height={603}
        className={cn(
          "h-[1.35em] w-auto max-w-full object-contain",
          tone === "light" && "brightness-0 invert",
        )}
      />
      {isChristmasActive() && (
        <img
          src={santaHatDecor}
          alt=""
          className="pointer-events-none absolute -left-1 -top-2.5 h-[0.8em] w-[0.8em] rotate-[-15deg]"
        />
      )}
    </span>
  );
}
