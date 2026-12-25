// Indian GSTIN structural validation — same Luhn mod-36 check-digit scheme
// the GST portal itself uses to reject a mistyped or made-up number before
// it ever reaches the live business registry. This is NOT a live lookup
// against the government's GSTN database (that needs a paid third-party
// API or GSTN's own registered-user access) — it only confirms the number
// is correctly formed: a real state code, a PAN-shaped body, and a matching
// check digit. A shop that passes this has given a validly-structured
// GSTIN, not necessarily one the tax department currently has active.
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// GST state/UT codes 01–38 (a couple of numbers in this range are reserved
// and never issued, but rejecting those too would need a government list
// update every time one is added — the format + checksum check below is
// the part that actually catches typos).
const STATE_CODE_RE = /^(0[1-9]|[12][0-9]|3[0-8])$/;

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/;

function luhnMod36Ok(value: string): boolean {
  const n = ALPHABET.length;
  const values = [...value].reverse().map((c) => ALPHABET.indexOf(c));
  if (values.some((v) => v < 0)) return false;
  let sum = 0;
  values.forEach((v, i) => {
    if (i % 2 === 0) {
      sum += v;
    } else {
      const doubled = v * 2;
      sum += Math.floor(doubled / n) + (doubled % n);
    }
  });
  return sum % n === 0;
}

export function normalizeGstin(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s|-/g, "");
}

export function isValidGstin(raw: string): boolean {
  const value = normalizeGstin(raw);
  if (!GSTIN_RE.test(value)) return false;
  if (!STATE_CODE_RE.test(value.slice(0, 2))) return false;
  if (value[12] === "0") return false;
  if (value[13] !== "Z") return false;
  return luhnMod36Ok(value);
}
