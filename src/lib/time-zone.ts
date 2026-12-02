/**
 * IANA time zones (e.g. "Asia/Dhaka"). A stored zone is used by scheduled work for every workspace, so an unknown
 * one must never reach Intl.DateTimeFormat there (it throws a RangeError): writes are checked, readers fall back.
 */
export const DEFAULT_TIME_ZONE = "Asia/Dhaka";

const known = new Map<string, boolean>();

export function isValidTimeZone(value: string): boolean {
  const cached = known.get(value);
  if (cached !== undefined) return cached;
  let ok = false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    ok = /^[A-Za-z0-9_+\-/]{1,64}$/.test(value);
  } catch {
    ok = false;
  }
  if (known.size < 1000) known.set(value, ok);
  return ok;
}

/** The zone when it is valid, otherwise the default (Bangladesh). */
export function safeTimeZone(value: string | null | undefined): string {
  return value && isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE;
}
