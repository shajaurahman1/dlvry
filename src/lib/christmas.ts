// A handful of small, scattered seasonal touches (never a banner — that
// read as an ad) share this one cutoff: Christmas day only, gone on their
// own after midnight IST (18:30 UTC on the 25th) without a redeploy.
const SHOW_UNTIL = new Date("2026-12-25T18:30:00Z").getTime();

export function isChristmasActive(): boolean {
  return Date.now() < SHOW_UNTIL;
}
