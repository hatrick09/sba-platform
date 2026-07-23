import React, { useState } from "react";
import { School, Users, LogIn, ArrowLeft } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { generateUniqueSchoolCode } from "../lib/schoolCode";
import { DEFAULT_SUBJECTS, DEFAULT_GRADE_BANDS } from "../lib/constants";

export default function AuthScreens() {
  const [mode, setMode] = useState("landing"); // landing | schoolSignup | teacherSignup | login

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="h-14 w-14 rounded-full bg-amber-400 flex items-center justify-center text-emerald-950 mx-auto mb-3">
              <School size={26} />
            </div>
            <h1 className="text-xl font-bold text-emerald-900">School-Based Assessment Platform</h1>
            <p className="text-sm text-stone-500">KG to JHS report cards, built for Ghanaian schools</p>
          </div>

          <div className="bg-white rounded-lg border border-stone-200 p-5">
            {mode === "landing" && <Landing onSelect={setMode} />}
            {mode === "schoolSignup" && <SchoolSignup onBack={() => setMode("landing")} />}
            {mode === "teacherSignup" && <TeacherSignup onBack={() => setMode("landing")} />}
            {mode === "login" && <Login onBack={() => setMode("landing")} />}
          </div>
        </div>
      </div>
      <footer className="text-center text-xs text-stone-400 py-5">© {new Date().getFullYear()} Kwaku Hatrick™. All rights reserved.</footer>
    </div>
  );
}

function Landing({ onSelect }) {
  return (
    <div className="space-y-3">
      <button onClick={() => onSelect("schoolSignup")} className="w-full flex items-center gap-3 border border-stone-300 rounded-md p-3 hover:border-emerald-500 hover:bg-emerald-50 text-left">
        <School className="text-emerald-700" size={20} />
        <div>
          <div className="font-medium text-stone-800 text-sm">Register a new school</div>
          <div className="text-xs text-stone-500">Create an admin account for your school</div>
        </div>
      </button>
      <button onClick={() => onSelect("teacherSignup")} className="w-full flex items-center gap-3 border border-stone-300 rounded-md p-3 hover:border-emerald-500 hover:bg-emerald-50 text-left">
        <Users className="text-emerald-700" size={20} />
        <div>
          <div className="font-medium text-stone-800 text-sm">Join as a teacher</div>
          <div className="text-xs text-stone-500">You'll need the school code from your admin</div>
        </div>
      </button>
      <button onClick={() => onSelect("login")} className="w-full flex items-center gap-3 border border-stone-300 rounded-md p-3 hover:border-emerald-500 hover:bg-emerald-50 text-left">
        <LogIn className="text-emerald-700" size={20} />
        <div>
          <div className="font-medium text-stone-800 text-sm">Log in</div>
          <div className="text-xs text-stone-500">Already have an account</div>
        </div>
      </button>
    </div>
  );
}

function BackButton({ onBack }) {
  return (
    <button onClick={onBack} className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-700 mb-3">
      <ArrowLeft size={14} /> Back
    </button>
  );
}

function ErrorBox({ message }) {
  if (!message) return null;
  return <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2 mb-3">{message}</div>;
}

function SchoolSignup({ onBack }) {
  const [form, setForm] = useState({ schoolName: "", adminName: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createdCode, setCreatedCode] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { full_name: form.adminName } },
      });
      if (signUpError) throw signUpError;
      if (!signUpData.session) {
        setError("Account created. Check your email to confirm it, then come back and log in.");
        setBusy(false);
        return;
      }

      const code = await generateUniqueSchoolCode();
      const { data: school, error: schoolError } = await supabase
        .from("schools")
        .insert({
          name: form.schoolName,
          school_code: code,
          class_subjects: DEFAULT_SUBJECTS,
          grade_bands: DEFAULT_GRADE_BANDS,
        })
        .select()
        .single();
      if (schoolError) throw schoolError;

      const { error: profileError } = await supabase.from("profiles").insert({
        id: signUpData.session.user.id,
        school_id: school.id,
        role: "admin",
        full_name: form.adminName,
        email: form.email,
      });
      if (profileError) throw profileError;

      setCreatedCode(code);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (createdCode) {
    return (
      <div>
        <h2 className="font-semibold text-stone-800 mb-2">School created 🎉</h2>
        <p className="text-sm text-stone-600 mb-3">Share this code with your teachers so they can join:</p>
        <div className="text-center bg-emerald-50 border border-emerald-300 rounded-md py-3 text-2xl font-bold tracking-widest text-emerald-800 mb-3">
          {createdCode}
        </div>
        <p className="text-xs text-stone-500 mb-3">You're signed in — reload the page to enter your school's dashboard.</p>
        <button onClick={() => window.location.reload()} className="btn-primary w-full">
          Continue to dashboard
        </button>
        <AuthStyles />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <BackButton onBack={onBack} />
      <h2 className="font-semibold text-stone-800 mb-1">Register your school</h2>
      <ErrorBox message={error} />
      <Field label="School name">
        <input required className="input" value={form.schoolName} onChange={(e) => setForm((f) => ({ ...f, schoolName: e.target.value }))} />
      </Field>
      <Field label="Your name (admin)">
        <input required className="input" value={form.adminName} onChange={(e) => setForm((f) => ({ ...f, adminName: e.target.value }))} />
      </Field>
      <Field label="Email">
        <input required type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      </Field>
      <Field label="Password">
        <input required type="password" minLength={6} className="input" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
      </Field>
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Creating…" : "Create school & admin account"}
      </button>
      <AuthStyles />
    </form>
  );
}

function TeacherSignup({ onBack }) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "", schoolCode: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const code = form.schoolCode.trim().toUpperCase();
      const { data: school, error: schoolError } = await supabase.from("schools").select("id, name").eq("school_code", code).maybeSingle();
      if (schoolError) throw schoolError;
      if (!school) throw new Error("That school code wasn't found. Check it with your admin.");

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { full_name: form.fullName } },
      });
      if (signUpError) throw signUpError;
      if (!signUpData.session) {
        setError("Account created. Check your email to confirm it, then come back and log in.");
        setBusy(false);
        return;
      }

      const { error: profileError } = await supabase.from("profiles").insert({
        id: signUpData.session.user.id,
        school_id: school.id,
        role: "teacher",
        full_name: form.fullName,
        email: form.email,
      });
      if (profileError) throw profileError;
      setDone(true);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div>
        <h2 className="font-semibold text-stone-800 mb-2">You're in 🎉</h2>
        <p className="text-sm text-stone-600 mb-3">Your admin can now assign you to your class(es) in the Teachers tab.</p>
        <button onClick={() => window.location.reload()} className="btn-primary w-full">
          Continue to dashboard
        </button>
        <AuthStyles />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <BackButton onBack={onBack} />
      <h2 className="font-semibold text-stone-800 mb-1">Join as a teacher</h2>
      <ErrorBox message={error} />
      <Field label="School code">
        <input
          required
          className="input uppercase tracking-widest"
          value={form.schoolCode}
          onChange={(e) => setForm((f) => ({ ...f, schoolCode: e.target.value }))}
          placeholder="e.g. 7K2X9P"
        />
      </Field>
      <Field label="Your full name">
        <input required className="input" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
      </Field>
      <Field label="Email">
        <input required type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      </Field>
      <Field label="Password">
        <input required type="password" minLength={6} className="input" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
      </Field>
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Joining…" : "Join school"}
      </button>
      <AuthStyles />
    </form>
  );
}

function Login({ onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
    } catch (err) {
      setError(err.message || "Could not log in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <BackButton onBack={onBack} />
      <h2 className="font-semibold text-stone-800 mb-1">Log in</h2>
      <ErrorBox message={error} />
      <Field label="Email">
        <input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <input required type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Logging in…" : "Log in"}
      </button>
      <AuthStyles />
    </form>
  );
}

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="block text-stone-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

function AuthStyles() {
  return (
    <style>{`
      .input { width: 100%; border: 1px solid #d6d3d1; border-radius: 0.375rem; padding: 0.5rem 0.6rem; font-size: 0.875rem; background: white; }
      .input:focus { outline: 2px solid #10b981; outline-offset: 1px; }
      .btn-primary { background: #065f46; color: white; padding: 0.55rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; font-weight: 500; }
      .btn-primary:hover { background: #064e3b; }
    `}</style>
  );
}
