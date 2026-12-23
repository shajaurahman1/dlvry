import { registerPlugin } from "@capacitor/core";

interface InstallReferrerPlugin {
  getReferrer(): Promise<{ referrer: string | null }>;
}

const InstallReferrer = registerPlugin<InstallReferrerPlugin>("InstallReferrer");

const HANDLED_KEY = "moveby_install_referrer_handled";

/**
 * Reads back the Play Store install referrer a fresh install was tagged
 * with (see InstallReferrerPlugin.java and the shop QR poster, which encodes
 * referrer=shop=<id> into the Play Store install link) and returns that
 * shop id, if any. Play Store keeps returning the same referrer string for
 * the lifetime of the install, but it's only meaningful once, right after
 * the very first launch — a flag in localStorage makes every later call
 * resolve to null even though the underlying plugin would still answer.
 */
export async function consumeInstallReferrerShopId(): Promise<string | null> {
  if (localStorage.getItem(HANDLED_KEY)) return null;
  localStorage.setItem(HANDLED_KEY, "1");
  try {
    const { referrer } = await InstallReferrer.getReferrer();
    if (!referrer) return null;
    return new URLSearchParams(referrer).get("shop");
  } catch {
    return null;
  }
}
