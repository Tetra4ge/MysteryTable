"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { fetchCurrentStudent } from "@/lib/apiClient";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";
import type { StudentProfile } from "@/types/squad";

interface AuthContextValue {
  user: User | null;
  studentProfile: StudentProfile | null;
  loading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => isSupabaseBrowserConfigured());
  const [profileError, setProfileError] = useState<string | null>(null);

  const hydrateProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setStudentProfile(null);
      setProfileError(null);
      return;
    }

    try {
      const profile = await fetchCurrentStudent();
      setStudentProfile(profile);
      setProfileError(null);
    } catch (err) {
      setStudentProfile(null);
      setProfileError(err instanceof Error ? err.message : "Failed to verify student session.");
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseBrowserConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();
    setUser(currentUser);
    await hydrateProfile(currentUser);
  }, [hydrateProfile]);

  useEffect(() => {
    if (!isSupabaseBrowserConfigured()) {
      return;
    }

    let mounted = true;
    const supabase = getSupabaseBrowserClient();

    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!mounted) return;
        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        await hydrateProfile(sessionUser);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void hydrateProfile(nextUser).finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateProfile]);

  const signOut = useCallback(async () => {
    if (isSupabaseBrowserConfigured()) {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    setUser(null);
    setStudentProfile(null);
    setProfileError(null);
    router.push("/");
    router.refresh();
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      studentProfile,
      loading,
      profileError,
      refreshProfile,
      signOut,
    }),
    [user, studentProfile, loading, profileError, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
