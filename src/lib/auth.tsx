// @ts-nocheck
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const AuthContext = createContext(undefined);

const fakeEmail = (teacherId) => `${teacherId.toLowerCase().trim()}@teacher.portal`;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [teacherId, setTeacherId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      setTeacherId(sess?.user?.user_metadata?.teacher_id ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setTeacherId(data.session?.user?.user_metadata?.teacher_id ?? null);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = async (tid, password) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: fakeEmail(tid),
      password,
    });
    return { error: error?.message ?? null };
  };

  const signUp = async (tid, password, fullName) => {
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