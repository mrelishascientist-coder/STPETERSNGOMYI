import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback
} from "react";

import {
  supabase,
  isSupabaseConfigured,
  SCHOOL_ID
} from "../lib/supabase";

const AuthContext = createContext(null);

const ACTIONS = [
  "view",
  "add",
  "edit",
  "delete",
  "approve"
];

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [membership, setMembership] = useState(null);
  const [student, setStudent] = useState(null);

  const [permissions, setPermissions] = useState({});
  const [classAccess, setClassAccess] = useState([]);

  const [loading, setLoading] = useState(true);

  const clearUser = () => {
    setProfile(null);
    setMembership(null);
    setStudent(null);
    setPermissions({});
    setClassAccess([]);
  };

  const loadUser = useCallback(async (user) => {
    if (!user || !supabase) {
      clearUser();
      return;
    }

    try {
      const [
        profileResult,
        membershipResult,
        studentResult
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

      if (profileResult.error) {
        console.error("Profile loading error:", profileResult.error);
      }

      if (membershipResult.error) {
        console.error("Membership loading error:", membershipResult.error);
      }

      if (studentResult.error) {
        console.error("Student loading error:", studentResult.error);
      }

      const profileData = profileResult.data;
      const membershipData = membershipResult.data;
      const studentData = studentResult.data;

      setProfile(
        profileData || {
          id: user.id,
          full_name: user.email || "Portal user"
        }
      );

      setMembership(membershipData);
      setStudent(studentData);

      const effectiveRole = studentData
        ? "student"
        : membershipData?.role || null;

      if (!effectiveRole) {
        setPermissions({});
        setClassAccess([]);
        return;
      }

      // Administrator automatically has full application permissions.
      if (effectiveRole === "admin") {
        setPermissions({ "*": ACTIONS.reduce(
          (acc, action) => ({ ...acc, [action]: true }),
          {}
        ) });

        setClassAccess([]);
        return;
      }

      // Find the user's role definition.
      const { data: roleData, error: roleError } = await supabase
        .from("school_roles")
        .select("id, role_name")
        .eq("school_id", SCHOOL_ID)
        .eq("role_name", effectiveRole)
        .maybeSingle();

      if (roleError) {
        console.error("Role loading error:", roleError);
      }

      let effectivePermissions = {};

      // Load permissions assigned to the role.
      if (roleData?.id) {
        const { data: rolePermissions, error: rolePermissionsError } =
          await supabase
            .from("school_role_permissions")
            .select(`
              can_view,
              can_add,
              can_edit,
              can_delete,
              can_approve,
              permission:school_permissions (
                permission_key
              )
            `)
            .eq("school_id", SCHOOL_ID)
            .eq("role_id", roleData.id);

        if (rolePermissionsError) {
          console.error(
            "Role permissions loading error:",
            rolePermissionsError
          );
        }

        (rolePermissions || []).forEach((item) => {
          const key = item.permission?.permission_key;

          if (!key) return;

          effectivePermissions[key] = {
            view: item.can_view,
            add: item.can_add,
            edit: item.can_edit,
            delete: item.can_delete,
            approve: item.can_approve
          };
        });
      }

      // Load individual user permissions.
      const {
        data: userPermissions,
        error: userPermissionsError
      } = await supabase
        .from("school_user_permissions")
        .select(`
          can_view,
          can_add,
          can_edit,
          can_delete,
          can_approve,
          permission:school_permissions (
            permission_key
          )
        `)
        .eq("school_id", SCHOOL_ID)
        .eq("user_id", user.id);

      if (userPermissionsError) {
        console.error(
          "Individual permissions loading error:",
          userPermissionsError
        );
      }

      // Individual permissions are currently additive.
      (userPermissions || []).forEach((item) => {
        const key = item.permission?.permission_key;

        if (!key) return;

        if (!effectivePermissions[key]) {
          effectivePermissions[key] = {};
        }

        effectivePermissions[key].view =
          effectivePermissions[key].view || item.can_view;

        effectivePermissions[key].add =
          effectivePermissions[key].add || item.can_add;

        effectivePermissions[key].edit =
          effectivePermissions[key].edit || item.can_edit;

        effectivePermissions[key].delete =
          effectivePermissions[key].delete || item.can_delete;

        effectivePermissions[key].approve =
          effectivePermissions[key].approve || item.can_approve;
      });

      setPermissions(effectivePermissions);

      // Load individual class access.
      const {
        data: classAccessData,
        error: classAccessError
      } = await supabase
        .from("school_user_class_access")
        .select(`
          id,
          class_id,
          can_view,
          can_manage
        `)
        .eq("school_id", SCHOOL_ID)
        .eq("user_id", user.id);

      if (classAccessError) {
        console.error(
          "Class access loading error:",
          classAccessError
        );
      }

      setClassAccess(classAccessData || []);

    } catch (error) {
      console.error("User data loading error:", error);
      clearUser();
    }
  }, []);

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
        console.error(
          "Authentication initialization error:",
          error
        );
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

        setTimeout(async () => {
          if (!mounted) return;

          await loadUser(nextSession?.user);
        }, 0);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUser]);

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) throw error;

    setSession(data.session);
    await loadUser(data.user);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setSession(null);
    clearUser();
  }

  // A linked student account always receives the student role.
  const role = student
    ? "student"
    : membership?.role || null;

  // Check whether the current user has a specific permission.
  function hasPermission(permissionKey, action = "view") {
    if (!ACTIONS.includes(action)) return false;

    if (role === "admin") return true;

    return permissions[permissionKey]?.[action] === true;
  }

  // Check access to a particular class.
  function canAccessClass(classId, action = "view") {
    if (role === "admin") return true;

    if (!classId) return false;

    if (student?.class_id === classId) {
      return action === "view";
    }

    const access = classAccess.find(
      item => item.class_id === classId
    );

    if (!access) return false;

    if (action === "view") {
      return access.can_view === true || access.can_manage === true;
    }

    if (action === "manage") {
      return access.can_manage === true;
    }

    return false;
  }

  const value = {
    session,
    user: session?.user || null,

    profile,
    membership,
    student,

    role,
    loading,

    permissions,
    classAccess,

    hasPermission,
    canAccessClass,

    signIn,
    signOut,

    refreshUser: () => loadUser(session?.user)
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
