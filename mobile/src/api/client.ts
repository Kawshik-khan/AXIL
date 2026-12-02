/**
 * The app's only way to talk to CommerceOS (ADR-130). The access token lives in memory only; the refresh token is in
 * the phone's secure store. A 401 refreshes once and retries; a refused refresh signs the phone out.
 */
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { SignedIn, SignInStart } from "./types";

const REFRESH_KEY = "commerceos.refresh_token";
const PROFILE_KEY = "commerceos.profile";

/** Set EXPO_PUBLIC_API_URL to the CommerceOS server, e.g. http://192.168.0.10:3000 on the same Wi-Fi. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
  }
}

export interface Profile {
  user: SignedIn["user"];
  tenant: SignedIn["tenant"];
  role: string;
}

let accessToken: string | null = null;
let accessExpiresAt = 0;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: (() => void) | null = null;

export function setSignedOutHandler(fn: (() => void) | null) {
  onSignedOut = fn;
}

export function device() {
  const platform: "ios" | "android" = Platform.OS === "ios" ? "ios" : "android";
  const name = (Device.modelName || Device.deviceName || (platform === "ios" ? "iPhone" : "Android phone")).slice(0, 80);
  const version = Constants.expoConfig?.version;
  return { name, platform, ...(version ? { app_version: version } : {}) };
}

async function parse<T>(res: Response): Promise<{ data: T; meta?: Record<string, unknown> }> {
  let body: { data?: T; meta?: Record<string, unknown>; error?: { code: string; message: string; details?: Record<string, unknown> } } = {};
  try {
    body = await res.json();
  } catch {
    // An empty or non-JSON body falls through to the status check
  }
  if (!res.ok || body.error) {
    throw new ApiError(res.status, body.error?.code ?? "HTTP_" + res.status, body.error?.message ?? "Something went wrong. Try again.", body.error?.details);
  }
  return { data: body.data as T, meta: body.meta };
}

async function rawPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(API_URL + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return (await parse<T>(res)).data;
}

async function keep(signed: SignedIn) {
  accessToken = signed.access_token;
  accessExpiresAt = Date.now() + Math.max(30, signed.access_expires_in - 30) * 1000;
  await SecureStore.setItemAsync(REFRESH_KEY, signed.refresh_token);
  const profile: Profile = { user: signed.user, tenant: signed.tenant, role: signed.role };
  await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

export async function storedProfile(): Promise<Profile | null> {
  const [refresh, profile] = await Promise.all([SecureStore.getItemAsync(REFRESH_KEY), SecureStore.getItemAsync(PROFILE_KEY)]);
  if (!refresh || !profile) return null;
  try {
    return JSON.parse(profile) as Profile;
  } catch {
    return null;
  }
}

export async function clearLocalSession() {
  accessToken = null;
  accessExpiresAt = 0;
  await Promise.all([SecureStore.deleteItemAsync(REFRESH_KEY), SecureStore.deleteItemAsync(PROFILE_KEY)]);
}

export type SignInResult = { kind: "signed_in"; profile: Profile } | { kind: "mfa"; mfaToken: string };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const start = await rawPost<SignInStart>("/api/v1/auth/mobile/login", { email, password, device: device() });
  if (start.mfa_required) return { kind: "mfa", mfaToken: start.mfa_token };
  return { kind: "signed_in", profile: await keep(start) };
}

export async function verifyMfa(mfaToken: string, code: string): Promise<Profile> {
  return keep(await rawPost<SignedIn>("/api/v1/auth/mobile/mfa/verify", { mfa_token: mfaToken, code, device: device() }));
}

/** New tokens from the stored refresh token. False when the server refused it (the phone is signed out). */
export async function refresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const token = await SecureStore.getItemAsync(REFRESH_KEY);
    if (!token) return false;
    try {
      await keep(await rawPost<SignedIn>("/api/v1/auth/mobile/refresh", { refresh_token: token }));
      return true;
    } catch (err) {
      // 409: another refresh won the race moments ago; its tokens are already stored
      if (err instanceof ApiError && err.status === 409) return Boolean(accessToken);
      if (err instanceof ApiError && err.status === 401) {
        await clearLocalSession();
        onSignedOut?.();
        return false;
      }
      throw err;
    }
  })();
  try {
    return await refreshing;
  } finally {
    refreshing = null;
  }
}

export async function signOut() {
  try {
    if (accessToken || (await refresh())) await request("POST", "/api/v1/auth/mobile/logout", {});
  } catch {
    // Signed out on this phone either way
  }
  await clearLocalSession();
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export async function request<T>(method: Method, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ data: T; meta?: Record<string, unknown> }> {
  if (!accessToken || Date.now() >= accessExpiresAt) {
    if (!(await refresh())) throw new ApiError(401, "SIGNED_OUT", "Please sign in again.");
  }
  const send = () =>
    fetch(API_URL + path, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  let res = await send();
  if (res.status === 401 && (await refresh())) res = await send();
  return parse<T>(res);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path).then((r) => r.data),
  getWithMeta: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown = {}, headers?: Record<string, string>) => request<T>("POST", path, body, headers).then((r) => r.data),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body).then((r) => r.data),
  del: <T>(path: string) => request<T>("DELETE", path).then((r) => r.data),
};

/** fetch rejects with a TypeError ("Network request failed") when the server can't be reached. */
export function isOffline(err: unknown): boolean {
  return err instanceof TypeError;
}

export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (isOffline(err) || !(err instanceof Error)) return "Can't reach CommerceOS. Check your connection.";
  return err.message;
}
