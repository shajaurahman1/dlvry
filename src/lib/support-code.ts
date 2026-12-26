// Short, human-typeable codes for support/admin lookup (e.g. offers) — not a
// secret, just something a shopkeeper can read out over a phone call without
// spelling out a UUID. Alphabet drops 0/O/1/I/L to avoid misreads.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateSupportCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}
