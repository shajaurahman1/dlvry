const DEVICE_ID_KEY = "moveby_device_id";

/**
 * A random id that persists for the lifetime of this install (localStorage
 * survives app updates, only clearing on uninstall or the user clearing
 * app data) — not tied to any login, so the same device keeps the same id
 * across sign-outs/sign-ins. Used purely as a "have we seen this device on
 * this account before" signal (see devices.functions.ts), never as proof
 * of identity by itself.
 */
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}
