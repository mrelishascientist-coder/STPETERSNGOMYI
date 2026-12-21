import { createContext, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured, SCHOOL_ID } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [membership, setMembership] = useState(null);
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadUser(user) {
    if (!user || !supabase) {
      setProfile(null);
      setMembership(null);
      setStudent(null);
      return;
    }

    const [{ data: profileData }, { data: membershipData }, { data: studentData }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, phone").eq("id", user.id).maybeSingle(),
      supabase.from("school_memberships").select("school_id, role")
        .eq("user_id", user.id).eq("school_id", SCHOOL_ID).maybeSingle(),
      supabase.from("students").select("id, school_id, admission_number, full_name")
        .eq("auth_user_id", user.id).eq("school_id", SCHOOL_ID).maybeSingle()
    ]);

    setProfile(profileData ?? { id: user.id, full_name: user.email });
    setMembership(membershipData);
    setStudent(studentData);
  }

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadUser(data.session?.user);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setTimeout(() => loadUser(nextSession?.user), 0);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await loadUser(data.user);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setProfile(null);
    setMembership(null);
    setStudent(null);
  }

  const role = membership?.role || (student ? "student" : null);

  return (
    <AuthContext.Provider value={{ session, profile, membership, student, role, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);