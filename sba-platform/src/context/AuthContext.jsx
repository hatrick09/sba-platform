import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";
import { generateUniqueSchoolCode } from "../lib/schoolCode";
import { DEFAULT_SUBJECTS, DEFAULT_GRADE_BANDS } from "../lib/constants";

const AuthCtx = createContext(null);

// Runs once, the first time we see a session for a user who has no
// `profiles` row yet. Whatever the signup form couldn't finish at sign-up
// time (because email confirmation meant there was no session to act
// under) gets finished here instead — using the details the signup form
// stashed on the auth user itself via `options.data`. This runs the exact
// same way whether the session appeared instantly (confirmation off) or
// only after the user clicked the confirmation link (confirmation on), so
// there's only one setup code path to maintain.
async function completePendingSetup(user) {
  const meta = user.user_metadata || {};
  const role = meta.pending_role;
  if (!role) return null; // no pending setup on this account — a genuinely missing profile

  try {
    if (role === "admin") {
      const code = await generateUniqueSchoolCode();
      const { data: school, error: schoolError } = await supabase
        .from("schools")
        .insert({
          name: meta.pending_school_name || "My School",
          school_code: code,
          class_subjects: DEFAULT_SUBJECTS,
          grade_bands: DEFAULT_GRADE_BANDS,
        })
        .select()
        .single();
      if (schoolError) throw schoolError;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .insert({ id: user.id, school_id: school.id, role: "admin", full_name: meta.full_name || "", email: user.email })
        .select()
        .single();
      if (profileError) throw profileError;

      await clearPendingMetadata();
      return { profile, school };
    }

    if (role === "teacher") {
      if (!meta.pending_school_id) throw new Error("Missing school reference for this account — please contact your admin.");
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .insert({ id: user.id, school_id: meta.pending_school_id, role: "teacher", full_name: meta.full_name || "", email: user.email })
        .select()
        .single();
      if (profileError) throw profileError;

      const { data: school } = await supabase.from("schools").select("*").eq("id", meta.pending_school_id).maybeSingle();

      await clearPendingMetadata();
      return { profile, school: school || null };
    }

    if (role === "guardian") {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .insert({ id: user.id, role: "guardian", full_name: meta.full_name || "", email: user.email })
        .select()
        .single();
      if (profileError) throw profileError;

      if (meta.pending_access_code) {
        // Best-effort: an invalid or already-used code shouldn't block the
        // guardian from having a working account — they can add their
        // child from the "Add a child" section of their dashboard instead.
        await supabase.rpc("link_guardian_to_student", { access_code: String(meta.pending_access_code).trim().toUpperCase() }).catch(() => {});
      }

      await clearPendingMetadata();
      return { profile, school: null };
    }
  } catch (err) {
    return { error: err.message || "Could not finish setting up your account." };
  }

  return null;
}

// Clears the pending_* fields from user metadata now that setup is done,
// so this doesn't try to run again. Non-critical — if it fails, the next
// load will just find the profile already exists and skip setup anyway.
async function clearPendingMetadata() {
  try {
    await supabase.auth.updateUser({
      data: { pending_role: null, pending_school_name: null, pending_school_id: null, pending_access_code: null },
    });
  } catch (e) {
    // ignore — cleanup only, not required for correctness
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const loadProfileAndSchool = useCallback(async (user) => {
    setProfileError("");
    const { data: prof, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) {
      setProfileError(error.message);
      setProfile(null);
      setSchool(null);
      return;
    }

    if (!prof) {
      // No profile yet — if this account has pending setup info attached
      // (from a signup that had to wait on email confirmation), finish it
      // now. If not, this is a genuinely missing profile and ProfileSyncScreen
      // handles that as before.
      const completed = await completePendingSetup(user);
      if (completed?.error) {
        setProfileError(completed.error);
        setProfile(null);
        setSchool(null);
        return;
      }
      if (completed?.profile) {
        setProfile(completed.profile);
        setSchool(completed.school || null);
        return;
      }
      setProfile(null);
      setSchool(null);
      return;
    }

    setProfile(prof);
    if (prof.school_id) {
      const { data: sch, error: schErr } = await supabase.from("schools").select("*").eq("id", prof.school_id).maybeSingle();
      if (schErr) setProfileError(schErr.message);
      setSchool(sch || null);
    } else {
      setSchool(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session) await loadProfileAndSchool(data.session.user);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, sess) => {
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      }
      setSession(sess);
      if (sess) {
        await loadProfileAndSchool(sess.user);
      } else {
        setProfile(null);
        setSchool(null);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileAndSchool]);

  const clearPasswordRecovery = useCallback(() => setPasswordRecovery(false), []);

  const refreshSchool = useCallback(async () => {
    if (profile?.school_id) {
      const { data } = await supabase.from("schools").select("*").eq("id", profile.school_id).maybeSingle();
      setSchool(data || null);
    }
  }, [profile]);

  const reloadProfile = useCallback(async () => {
    if (session) await loadProfileAndSchool(session.user);
  }, [session, loadProfileAndSchool]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthCtx.Provider
      value={{ session, profile, school, loading, profileError, signOut, refreshSchool, reloadProfile, passwordRecovery, clearPasswordRecovery }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}
