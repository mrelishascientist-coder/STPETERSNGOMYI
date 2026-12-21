import { createContext, useContext, useEffect, useState } from "react";
import {
  supabase,
  isSupabaseConfigured,
  SCHOOL_ID
} from "../lib/supabase";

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

    const [
      { data: profileData, error: profileError },
      { data: membershipData, error: membershipError },
      { data: studentData, error: studentError }
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, phone")
        .eq("id", user.id)
        .maybeSingle(),

      supabase
        .from("school_memberships")
        .select("school_id, role")
        .eq("user_id", user.id)
        .eq("school_id", SCHOOL_ID)
        .maybeSingle(),

      supabase
        .from("students")
        .select(`
          id,
          school_id,
          admission_number,
          full_name,
          class_id,
          status,
          date_of_birth,
          gender,
          parent_guardian_name,
          parent_guardian_phone,
          parent_guardian_email,
          residential_address,
          photo_url
        `)
        .eq("auth_user_id", user.id)
        .eq("school_id", SCHOOL_ID)
        .maybeSingle()
    ]);

    if (profileError) {
      console.error("Profile loading error:", profileError);
    }

    if (membershipError) {
      console.error("Membership loading error:", membershipError);
    }

    if (studentError) {
      console.error("Student loading error:", studentError);
    }

    setProfile(
      profileData ?? {
        id: user.id,
        full_name: user.email || "Portal user"
      }
    );

    setMembership(membershipData);
    setStudent(studentData);
  }

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    async function initialize() {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (mounted) {
          setSession(data.session);
          await loadUser(data.session?.user);
        }
      } catch (error) {
        console.error("Authentication initialization error:", error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    initialize();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;

        setSession(nextSession);

        setTimeout(() => {
          if (mounted) {
            loadUser(nextSession?.user);
          }
        }, 0);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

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

  // IMPORTANT:
  // A linked student account must always receive student access.
  const role = student
    ? "student"
    : membership?.role || null;

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        membership,
        student,
        role,
        loading,
        signIn,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
