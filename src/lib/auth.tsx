import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  teacherId: string | null;
  loading: boolean;
  signIn: (teacherId: string, password: string) => Promise<{ error: string | null }>;
  signUp: (teacherId: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const fakeEmail = (teacherId: string) => `${teacherId.toLowerCase().trim()}@teacher.portal`;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      setTeacherId((sess?.user?.user_metadata?.teacher_id as string) ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setTeacherId((data.session?.user?.user_metadata?.teacher_id as string) ?? null);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn: AuthContextValue["signIn"] = async (tid, password) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: fakeEmail(tid),
      password,
    });
    return { error: error?.message ?? null };
  };

  const signUp: AuthContextValue["signUp"] = async (tid, password, fullName) => {
    const { error } = await supabase.auth.signUp({
      email: fakeEmail(tid),
      password,
      options: {
        data: { teacher_id: tid.trim(), full_name: fullName.trim() },
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, teacherId, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
