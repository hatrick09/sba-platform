import React, { useState } from "react";
import { School, Users, LogIn, ArrowLeft, ClipboardList, Printer, Mail, PenTool, PlayCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { generateUniqueSchoolCode } from "../lib/schoolCode";
import { DEFAULT_SUBJECTS, DEFAULT_GRADE_BANDS } from "../lib/constants";

// Once you have a demo video, paste its YouTube embed URL here, e.g.
// "https://www.youtube.com/embed/VIDEO_ID" — leave blank to show a
// "coming soon" placeholder instead.
const DEMO_VIDEO_URL = "";

export default function AuthScreens() {
  const [mode, setMode] = useState("landing"); // landing | schoolSignup | teacherSignup | login

  if (mode === "landing") {
    return <Homepage onSelect={setMode} />;
  }

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <button onClick={() => setMode("landing")} className="inline-block">
              <div className="h-14 w-14 rounded-full bg-amber-400 flex items-center justify-center text-emerald-950 mx-auto mb-3">
                <School size={26} />
              </div>
            </button>
            <h1 className="text-xl font-bold text-emerald-900">School-Based Assessment Platform</h1>
            <p className="text-sm text-stone-500">KG to JHS report cards, built for Ghanaian schools</p>
          </div>

          <div className="bg-white rounded-lg border border-stone-200 p-5">
            {mode === "schoolSignup" && <SchoolSignup onBack={() => setMode("landing")} />}
            {mode === "teacherSignup" && <TeacherSignup onBack={() => setMode("landing")} />}
            {mode === "login" && <Login onBack={() => setMode("landing")} />}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}

function Footer() {
  return <footer className="text-center text-xs text-stone-400 py-5">© {new Date().getFullYear()} Kwaku Hatrick™. All rights reserved.</footer>;
}

/* ------------------------------------------------------------------ */
/* Homepage                                                             */
/* ------------------------------------------------------------------ */

function Homepage({ onSelect }) {
  return (
    <div className="min-h-screen bg-stone-100">
      {/* Top nav */}
      <div className="border-b border-stone-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full bg-amber-400 flex items-center justify-center text-emerald-950">
              <School size={18} />
            </div>
            <span className="font-semibold text-emerald-900 text-sm">SBA Platform</span>
          </div>
          <button onClick={() => onSelect("login")} className="text-sm text-emerald-700 hover:underline flex items-center gap-1">
            <LogIn size={15} /> Log in
          </button>
        </div>
      </div>

      {/* Hero */}
      <div className="max-w-5xl mx-auto px-4 pt-12 pb-10 text-center">
        <h1 className="text-3xl md:text-4xl font-bold text-emerald-900 mb-3">School-Based Assessment, without the spreadsheets</h1>
        <p className="text-stone-600 max-w-2xl mx-auto mb-8">
          Register your school, add your teachers and pupils, and let the platform handle grading, class positions,
          and end-of-term report cards for KG through JHS — printed or emailed straight to guardians.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button onClick={() => onSelect("schoolSignup")} className="btn-primary px-6 py-3">
            Register your school
          </button>
          <button onClick={() => onSelect("teacherSignup")} className="btn-secondary px-6 py-3">
            Join as a teacher
          </button>
        </div>
      </div>

      {/* Video */}
      <div className="max-w-3xl mx-auto px-4 pb-12">
        {DEMO_VIDEO_URL ? (
          <div className="aspect-video rounded-lg overflow-hidden border border-stone-200 shadow-sm">
            <iframe
              src={DEMO_VIDEO_URL}
              title="Platform demo"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="aspect-video rounded-lg border-2 border-dashed border-stone-300 bg-white flex flex-col items-center justify-center gap-2 text-stone-400">
            <PlayCircle size={40} />
            <p className="text-sm">Demo video coming soon</p>
          </div>
        )}
      </div>

      {/* What you get */}
      <div className="max-w-5xl mx-auto px-4 pb-12 grid sm:grid-cols-2 md:grid-cols-4 gap-4">
        <FeatureCard icon={ClipboardList} title="Auto-graded scores" desc="GES-style grading, class positions, and JHS aggregates calculated for you." />
        <FeatureCard icon={Printer} title="Print in one click" desc="Whole-class report cards, formatted for A4, ready to print." />
        <FeatureCard icon={Mail} title="Email to guardians" desc="Send report cards straight to parents who've provided an email." />
        <FeatureCard icon={PenTool} title="Signatures & remarks" desc="Uploaded signatures and auto-suggested remarks, based on real scores." />
      </div>

      {/* How it works */}
      <div className="bg-white border-y border-stone-200">
        <div className="max-w-5xl mx-auto px-4 py-12">
          <h2 className="text-xl font-bold text-emerald-900 text-center mb-8">How it works</h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className="font-semibold text-stone-800 mb-3">For head teachers / admins</h3>
              <ol className="space-y-3 text-sm text-stone-600">
                <Step n={1}>Register your school and get a unique school code.</Step>
                <Step n={2}>Share the code with your teachers so they can join.</Step>
                <Step n={3}>Add students, assign teachers to classes and subjects, and pick your class teachers.</Step>
                <Step n={4}>Review subjects and grading in Setup — everything's editable to match your school.</Step>
                <Step n={5}>Print or email report cards for a whole class in one click.</Step>
              </ol>
            </div>
            <div>
              <h3 className="font-semibold text-stone-800 mb-3">For teachers</h3>
              <ol className="space-y-3 text-sm text-stone-600">
                <Step n={1}>Join using your school's code — no need to wait for an invite.</Step>
                <Step n={2}>Log in from any device — phone, tablet, or laptop.</Step>
                <Step n={3}>Enter Class Score and Exam scores for your assigned subjects.</Step>
                <Step n={4}>If you're a class teacher, enter attendance, conduct, and remarks too.</Step>
                <Step n={5}>Upload your signature once — it appears automatically on every report card.</Step>
              </ol>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
            <button onClick={() => onSelect("schoolSignup")} className="btn-primary px-6 py-3">
              Register your school
            </button>
            <button onClick={() => onSelect("teacherSignup")} className="btn-secondary px-6 py-3">
              Join as a teacher
            </button>
          </div>
        </div>
      </div>

      <Footer />
      <AuthStyles />
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc }) {
  return (
    <div className="bg-white rounded-lg border border-stone-200 p-4">
      <Icon className="text-emerald-700 mb-2" size={22} />
      <div className="font-medium text-stone-800 text-sm mb-1">{title}</div>
      <div className="text-xs text-stone-500">{desc}</div>
    </div>
  );
}

function Step({ n, children }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex-shrink-0 h-6 w-6 rounded-full bg-emerald-800 text-white text-xs flex items-center justify-center font-medium">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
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
