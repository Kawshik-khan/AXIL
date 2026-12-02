import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import { clearLocalSession, refresh, setSignedOutHandler, signOut as apiSignOut, storedProfile, type Profile } from "@/api/client";

const BIOMETRIC_KEY = "commerceos.biometric_unlock";

interface SessionState {
  /** null while the stored session is being read. */
  status: "loading" | "signed_out" | "locked" | "signed_in";
  profile: Profile | null;
  biometricUnlock: boolean;
  setBiometricUnlock: (on: boolean) => Promise<void>;
  signedIn: (profile: Profile) => void;
  /** After a fingerprint check: fresh tokens from the stored refresh token. */
  unlock: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionState["status"]>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [biometricUnlock, setBio] = useState(false);

  useEffect(() => {
    setSignedOutHandler(() => {
      setProfile(null);
      setStatus("signed_out");
    });
    (async () => {
      const [p, bio] = await Promise.all([storedProfile(), SecureStore.getItemAsync(BIOMETRIC_KEY)]);
      setBio(bio === "1");
      setProfile(p);
      // With fingerprint unlock on, a stored session opens only after the check on the sign-in screen
      setStatus(!p ? "signed_out" : bio === "1" ? "locked" : "signed_in");
    })();
    return () => setSignedOutHandler(null);
  }, []);

  const signedIn = useCallback((p: Profile) => {
    setProfile(p);
    setStatus("signed_in");
  }, []);

  const unlock = useCallback(async () => {
    try {
      const ok = await refresh();
      if (ok) setStatus("signed_in");
      return ok;
    } catch {
      // Offline: the stored session is still valid, open it and let screens show they're offline
      setStatus("signed_in");
      return true;
    }
  }, []);

  const signOut = useCallback(async () => {
    await apiSignOut();
    await clearLocalSession();
    setProfile(null);
    setStatus("signed_out");
  }, []);

  const setBiometricUnlock = useCallback(async (on: boolean) => {
    await SecureStore.setItemAsync(BIOMETRIC_KEY, on ? "1" : "0");
    setBio(on);
  }, []);

  const value = useMemo(
    () => ({ status, profile, biometricUnlock, setBiometricUnlock, signedIn, unlock, signOut }),
    [status, profile, biometricUnlock, setBiometricUnlock, signedIn, unlock, signOut]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
