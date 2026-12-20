import { cn } from "@/lib/utils";

/**
 * Cute flat-vector "character" icons for Moveby Market — a plain shape (basket,
 * fish, croissant…) plus a shared face overlay, so every mascot reads as a
 * cheerful little character instead of a bare lucide icon.
 */
function Face({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const eyeDx = r * 0.42;
  const eyeDy = r * -0.08;
  const eyeR = r * 0.1;
  return (
    <g>
      <circle cx={cx - eyeDx} cy={cy + eyeDy} r={eyeR} fill="#1A1A1A" />
      <circle cx={cx + eyeDx} cy={cy + eyeDy} r={eyeR} fill="#1A1A1A" />
      <path
        d={`M ${cx - eyeDx * 0.9} ${cy + r * 0.28} Q ${cx} ${cy + r * 0.55} ${cx + eyeDx * 0.9} ${cy + r * 0.28}`}
        stroke="#1A1A1A"
        strokeWidth={r * 0.07}
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx={cx - eyeDx * 1.6} cy={cy + r * 0.2} rx={r * 0.14} ry={r * 0.09} fill="#00000014" />
      <ellipse cx={cx + eyeDx * 1.6} cy={cy + r * 0.2} rx={r * 0.14} ry={r * 0.09} fill="#00000014" />
    </g>
  );
}

export function BasketMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path d="M22 44 L30 86 Q31 92 37 92 L63 92 Q69 92 70 86 L78 44 Z" fill="#2E7D32" />
      <path d="M22 44 L30 86 Q31 92 37 92 L63 92 Q69 92 70 86 L78 44 Z" fill="none" stroke="#1A1A1A" strokeWidth="2.5" />
      <path d="M36 44 Q50 10 64 44" stroke="#1A1A1A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <rect x="18" y="40" width="64" height="9" rx="4.5" fill="#FFD23F" stroke="#1A1A1A" strokeWidth="2.5" />
      <circle cx="40" cy="36" r="9" fill="#E25822" stroke="#1A1A1A" strokeWidth="2" />
      <circle cx="56" cy="33" r="8" fill="#F4A300" stroke="#1A1A1A" strokeWidth="2" />
      <circle cx="50" cy="40" r="7" fill="#7FB069" stroke="#1A1A1A" strokeWidth="2" />
      <Face cx={50} cy={68} r={20} />
    </svg>
  );
}

export function FishMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path
        d="M14 54 Q30 28 62 34 Q82 24 90 30 Q82 40 82 54 Q82 68 90 78 Q82 84 62 74 Q30 80 14 54 Z"
        fill="#4A9FD8"
        stroke="#1A1A1A"
        strokeWidth="2.5"
      />
      <path d="M38 40 Q46 54 38 68" stroke="#1A1A1A" strokeWidth="2" fill="none" opacity="0.35" />
      <path d="M52 37 Q60 54 52 71" stroke="#1A1A1A" strokeWidth="2" fill="none" opacity="0.35" />
      <circle cx="14" cy="54" r="11" fill="#F4A300" stroke="#1A1A1A" strokeWidth="2.5" />
      <Face cx={52} cy={54} r={16} />
    </svg>
  );
}

export function CroissantMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path
        d="M16 62 Q22 30 50 24 Q78 30 84 62 Q70 50 58 58 Q50 64 50 72 Q50 64 42 58 Q30 50 16 62 Z"
        fill="#D9A441"
        stroke="#1A1A1A"
        strokeWidth="2.5"
      />
      <path d="M30 46 Q36 40 44 44" stroke="#8A5A22" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M56 44 Q64 40 70 46" stroke="#8A5A22" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
      <Face cx={50} cy={68} r={14} />
    </svg>
  );
}

export function ShirtMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path
        d="M36 20 L50 30 L64 20 L82 32 L74 48 L66 44 L66 86 Q66 90 62 90 L38 90 Q34 90 34 86 L34 44 L26 48 L18 32 Z"
        fill="#E0509A"
        stroke="#1A1A1A"
        strokeWidth="2.5"
      />
      <path d="M40 22 Q50 34 60 22" stroke="#1A1A1A" strokeWidth="2.5" fill="none" />
      <Face cx={50} cy={66} r={16} />
    </svg>
  );
}

export function WrenchMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <circle cx="50" cy="56" r="34" fill="#F4A300" stroke="#1A1A1A" strokeWidth="2.5" />
      <path
        d="M70 24 Q78 32 74 42 L66 38 L62 46 L70 50 Q66 58 56 56 L36 76 Q32 80 28 76 Q24 72 28 68 L48 48 Q44 40 50 32 L54 40 L62 36 Z"
        fill="#9AA5AD"
        stroke="#1A1A1A"
        strokeWidth="2.5"
      />
      <Face cx={50} cy={58} r={15} />
    </svg>
  );
}

export function TomatoMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path d="M38 18 Q50 10 62 18 L58 26 Q50 22 42 26 Z" fill="#4C8C3C" stroke="#1A1A1A" strokeWidth="2" />
      <circle cx="50" cy="58" r="36" fill="#E2422B" stroke="#1A1A1A" strokeWidth="2.5" />
      <ellipse cx="36" cy="42" rx="7" ry="4" fill="#ffffff55" />
      <Face cx={50} cy={60} r={20} />
    </svg>
  );
}

export function CarrotMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path d="M44 8 L48 24 L40 22 Z M50 6 L54 24 L46 24 Z M58 10 L60 26 L52 24 Z" fill="#4C8C3C" />
      <path d="M50 26 Q74 32 70 58 Q66 84 50 94 Q34 84 30 58 Q26 32 50 26 Z" fill="#F4821F" stroke="#1A1A1A" strokeWidth="2.5" />
      <path d="M40 40 Q50 44 60 40 M38 52 Q50 56 62 52 M40 64 Q50 68 60 64" stroke="#C2650F" strokeWidth="1.8" fill="none" opacity="0.5" />
      <Face cx={50} cy={58} r={16} />
    </svg>
  );
}

export function EggplantMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} aria-hidden="true">
      <path d="M38 14 Q50 6 62 14 L56 24 Q50 20 44 24 Z" fill="#4C8C3C" stroke="#1A1A1A" strokeWidth="2" />
      <path
        d="M50 22 Q78 30 74 58 Q70 90 50 94 Q30 90 26 58 Q22 30 50 22 Z"
        fill="#6A4C93"
        stroke="#1A1A1A"
        strokeWidth="2.5"
      />
      <ellipse cx="38" cy="40" rx="6" ry="10" fill="#ffffff40" />
      <Face cx={50} cy={62} r={18} />
    </svg>
  );
}
