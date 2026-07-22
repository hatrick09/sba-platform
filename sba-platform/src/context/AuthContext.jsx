import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const loadProfileAndSchool = useCallback(async (userId) => {
    setProfileError("");
    const { data: prof, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (error) {
      setProfileError(error.message);
      setProfile(null);
      setSchool(null);
      return;
    }
    setProfile(prof);
    if (prof && prof.school_id) {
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
      if (data.session) await loadProfileAndSchool(data.session.user.id);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, sess) => {
      setSession(sess);
      if (sess) {
        await loadProfileAndSchool(sess.user.id);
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

  const refreshSchool = useCallback(async () => {
    if (profile?.school_id) {
      const { data } = await supabase.from("schools").select("*").eq("id", profile.school_id).maybeSingle();
      setSchool(data || null);
    }
  }, [profile]);

  const reloadProfile = useCallback(async () => {
    if (session) await loadProfileAndSchool(session.user.id);
  }, [session, loadProfileAndSchool]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthCtx.Provider value={{ session, profile, school, loading, profileError, signOut, refreshSchool, reloadProfile }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}
