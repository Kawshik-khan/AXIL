import { apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";
import { pushConfigured } from "@/domains/notifications/push.service";

const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const DEFAULT_MIN_VERSION = "1.0.0";

/** A version from the server's own environment, or the fallback when it's missing or malformed. */
function versionFrom(value: string | undefined, fallback: string): string {
  const v = (value ?? "").trim();
  return VERSION.test(v) ? v : fallback;
}

/** The later of two 1.2.3 versions (a "latest" set below the minimum is treated as the minimum). */
function newest(a: string, b: string): string {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i] ? a : b;
  return a;
}

/**
 * What the mobile app checks before signing in (ADR-133): the oldest app version this server still supports (older
 * apps ask the user to update), the newest one, and whether push is set up (so the app doesn't ask for notification
 * permission for nothing). Public: no account or shop data, only the
 * server's own settings (MOBILE_MIN_APP_VERSION, MOBILE_LATEST_APP_VERSION).
 */
async function handleGET() {
  try {
    const min = versionFrom(process.env.MOBILE_MIN_APP_VERSION, DEFAULT_MIN_VERSION);
    const response = apiSuccess({
      api_version: "v1",
      min_app_version: min,
      latest_app_version: newest(versionFrom(process.env.MOBILE_LATEST_APP_VERSION, min), min),
      push_available: pushConfigured(),
    });
    response.headers.set("Cache-Control", "public, max-age=300");
    return response;
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
