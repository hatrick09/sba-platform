import React, { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  School,
  Users,
  ClipboardList,
  Printer,
  Settings,
  Plus,
  X,
  Eye,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  UserCog,
  ImagePlus,
  PenTool,
  Mail,
} from "lucide-react";
import { useAuth } from "./context/AuthContext";
import AuthScreens from "./components/AuthScreens";
import {
  DEFAULT_CLASSES,
  CONDUCT_OPTIONS,
  ATTITUDE_OPTIONS,
  INTEREST_OPTIONS,
  TERMS,
  ordinal,
  getGrade,
  getJhsGrade,
  computeJhsAggregate,
  isJhsClass,
  DEFAULT_JHS_GRADE_SCALE,
  DEFAULT_JHS_CORE_SUBJECTS,
  emptyRecordShape,
  computeStudentPercent,
  getAutoRemarks,
  computePromotionLabel,
} from "./lib/constants";
import * as api from "./lib/api";
import { buildReportEmailHtml } from "./lib/reportEmailTemplate";

export default function App() {
  const { session, profile, school, loading, profileError, signOut, refreshSchool, reloadProfile } = useAuth();

  if (loading) {
    return <BrandedLoader message="Loading…" />;
  }
  if (!session) {
    return <AuthScreens />;
  }
  if (profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-red-600 text-sm p-6 text-center">
        Something went wrong loading your account: {profileError}
      </div>
    );
  }
  if (!profile || !school) {
    return <ProfileSyncScreen reloadProfile={reloadProfile} signOut={signOut} />;
  }

  return <Dashboard profile={profile} school={school} signOut={signOut} refreshSchool={refreshSchool} reloadProfile={reloadProfile} />;
}

function BrandedLoader({ message }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 gap-4">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-4 border-emerald-100"></div>
        <div className="absolute inset-0 rounded-full border-4 border-emerald-700 border-t-transparent animate-spin"></div>
        <div className="absolute inset-0 flex items-center justify-center">
          <School size={22} className="text-emerald-800" />
        </div>
      </div>
      <p className="text-stone-500 text-sm">{message}</p>
    </div>
  );
}

function ProfileSyncScreen({ reloadProfile, signOut }) {
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowHelp(true), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 gap-4 p-6 text-center">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-4 border-amber-100"></div>
        <div className="absolute inset-0 rounded-full border-4 border-amber-400 border-t-transparent animate-spin"></div>
        <div className="absolute inset-0 flex items-center justify-center">
          <School size={22} className="text-emerald-800" />
        </div>
      </div>
      <p className="text-stone-500 text-sm">Setting up your account…</p>
      {showHelp && (
        <div className="flex flex-col items-center gap-2 mt-2">
          <p className="text-xs text-stone-400">Taking longer than expected.</p>
          <div className="flex gap-3">
            <button onClick={reloadProfile} className="text-xs px-3 py-1.5 rounded-full bg-emerald-800 text-white hover:bg-emerald-900">
              Try again
            </button>
            <button onClick={signOut} className="text-xs px-3 py-1.5 rounded-full border border-stone-300 text-stone-500 hover:bg-stone-100">
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Footer() {
  return <footer className="text-center text-xs text-stone-400 py-5">© {new Date().getFullYear()} Kwaku Hatrick™. All rights reserved.</footer>;
}

/* ------------------------------------------------------------------ */
/* Dashboard (post-login shell)                                        */
/* ------------------------------------------------------------------ */

function Dashboard({ profile, school, signOut, refreshSchool, reloadProfile }) {
  const isAdmin = profile.role === "admin";
  const [activeTab, setActiveTab] = useState(isAdmin ? "setup" : "scores");
  const [toast, setToast] = useState("");
  const [myClassIds, setMyClassIds] = useState(null); // null = admin (all), array = teacher's classes

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      setMyClassIds(null);
      return;
    }
    (async () => {
      const rows = await api.fetchTeacherClasses(school.id);
      setMyClassIds(rows.filter((r) => r.teacher_id === profile.id).map((r) => r.class_id));
    })();
  }, [isAdmin, school.id, profile.id]);

  const availableClasses = useMemo(() => {
    if (isAdmin) return DEFAULT_CLASSES;
    if (myClassIds === null) return []; // still loading this teacher's assignments
    return DEFAULT_CLASSES.filter((c) => myClassIds.includes(c.id));
  }, [isAdmin, myClassIds]);

  const tabs = [
    isAdmin && { id: "setup", label: "Setup", icon: Settings },
    isAdmin && { id: "teachers", label: "Teachers", icon: UserCog },
    { id: "students", label: "Students", icon: Users },
    { id: "scores", label: "Scores", icon: ClipboardList },
    { id: "reports", label: "Report Cards", icon: Printer },
    { id: "signature", label: "My Signature", icon: PenTool },
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-stone-100">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; top: 0; left: 0; width: 100%; margin:0; padding:0; }
          .no-print { display: none !important; }
          .report-page { page-break-after: always; box-shadow: none !important; margin: 0 !important; width: 210mm !important; min-height: 297mm !important; max-width: 210mm !important; padding: 12mm !important; }
          .report-table-scroll { overflow: visible !important; }
          .print-modal-wrapper { position: static !important; overflow: visible !important; height: auto !important; display: block !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>

      <header className="no-print bg-emerald-950 text-white">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {school.crest_url ? (
              <img src={school.crest_url} alt="School crest" className="h-10 w-10 rounded-full object-cover bg-white" />
            ) : (
              <div className="h-10 w-10 rounded-full bg-amber-400 flex items-center justify-center text-emerald-950 font-bold">
                <School size={20} />
              </div>
            )}
            <div>
              <h1 className="font-semibold leading-tight">{school.name}</h1>
              <p className="text-xs text-emerald-300">
                {school.academic_year} · {school.current_term} · {profile.full_name} ({profile.role})
              </p>
            </div>
          </div>
          <button onClick={signOut} className="text-xs text-emerald-200 hover:text-white flex items-center gap-1">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <nav className="no-print bg-emerald-900 text-emerald-50">
        <div className="max-w-6xl mx-auto flex overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? "border-amber-400 text-white bg-emerald-800"
                  : "border-transparent text-emerald-200 hover:text-white hover:bg-emerald-800"
              }`}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="no-print max-w-6xl mx-auto p-4 md:p-6">
        {activeTab === "setup" && isAdmin && <SetupTab school={school} refreshSchool={refreshSchool} showToast={showToast} />}
        {activeTab === "teachers" && isAdmin && <TeachersTab school={school} showToast={showToast} />}
        {activeTab === "students" && (
          <StudentsTab school={school} classes={availableClasses} isAdmin={isAdmin} showToast={showToast} />
        )}
        {activeTab === "scores" && (
          <ScoresTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} showToast={showToast} />
        )}
        {activeTab === "reports" && <ReportsTab school={school} classes={availableClasses} isAdmin={isAdmin} />}
        {activeTab === "signature" && <SignatureTab profile={profile} reloadProfile={reloadProfile} showToast={showToast} />}
      </main>

      <div className="no-print">
        <Footer />
      </div>

      {toast && (
        <div className="no-print fixed bottom-4 right-4 bg-emerald-800 text-white px-4 py-2 rounded-md shadow-lg flex items-center gap-2 text-sm">
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Setup tab (admin only)                                               */
/* ------------------------------------------------------------------ */

function SetupTab({ school, refreshSchool, showToast }) {
  const [form, setForm] = useState({
    name: school.name || "",
    address: school.address || "",
    motto: school.motto || "",
    academic_year: school.academic_year || "",
    current_term: school.current_term || "Term 1",
    vacation_date: school.vacation_date || "",
    next_term_date: school.next_term_date || "",
    promotion_threshold: school.promotion_threshold ?? 40,
  });
  const [classSubjects, setClassSubjects] = useState(school.class_subjects || {});
  const [gradeBands, setGradeBands] = useState(school.grade_bands || []);
  const [jhsGradeScale, setJhsGradeScale] = useState(school.jhs_grade_scale && school.jhs_grade_scale.length ? school.jhs_grade_scale : DEFAULT_JHS_GRADE_SCALE);
  const [jhsCoreSubjects, setJhsCoreSubjects] = useState(school.jhs_core_subjects && school.jhs_core_subjects.length ? school.jhs_core_subjects : DEFAULT_JHS_CORE_SUBJECTS);
  const [newSubject, setNewSubject] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingCrest, setUploadingCrest] = useState(false);
  const [code, setCode] = useState(school.school_code);

  const saveDetails = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSchool(school.id, form);
      await refreshSchool();
      showToast("School details saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveSubjectsAndBands = async () => {
    setSaving(true);
    try {
      await api.updateSchool(school.id, { class_subjects: classSubjects, grade_bands: gradeBands });
      await refreshSchool();
      showToast("Subjects & grading saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addSubject = (classId) => {
    const val = (newSubject[classId] || "").trim();
    if (!val) return;
    setClassSubjects((prev) => {
      const list = prev[classId] || [];
      if (list.includes(val)) return prev;
      return { ...prev, [classId]: [...list, val] };
    });
    setNewSubject((p) => ({ ...p, [classId]: "" }));
  };

  const removeSubject = (classId, subj) => {
    setClassSubjects((prev) => ({ ...prev, [classId]: (prev[classId] || []).filter((s) => s !== subj) }));
  };

  const updateBand = (idx, field, value) => {
    setGradeBands((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: field === "grade" || field === "remark" ? value : Number(value) } : b)));
  };

  const updateJhsBand = (idx, field, value) => {
    setJhsGradeScale((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: Number(value) } : b)));
  };

  const toggleCoreSubject = (subj) => {
    setJhsCoreSubjects((prev) => (prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]));
  };

  const saveJhsGrading = async () => {
    setSaving(true);
    try {
      await api.updateSchool(school.id, { jhs_grade_scale: jhsGradeScale, jhs_core_subjects: jhsCoreSubjects });
      await refreshSchool();
      showToast("JHS grading saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const onCrestChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCrest(true);
    try {
      const ext = api.fileExt(file);
      const url = await api.uploadImage("crests", `${school.id}/crest.${ext}`, file);
      await api.updateSchool(school.id, { crest_url: url });
      await refreshSchool();
      showToast("Crest updated");
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingCrest(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">School code</h2>
        <p className="text-xs text-stone-500 mb-2">Share this with your teachers so they can join your school.</p>
        <div className="inline-block bg-emerald-50 border border-emerald-300 rounded-md px-4 py-2 text-xl font-bold tracking-widest text-emerald-800">
          {code}
        </div>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">School crest / logo</h2>
        <div className="flex items-center gap-4">
          {school.crest_url ? (
            <img src={school.crest_url} alt="Crest" className="h-16 w-16 rounded-full object-cover border border-stone-200" />
          ) : (
            <div className="h-16 w-16 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">
              <ImagePlus size={22} />
            </div>
          )}
          <label className="btn-secondary cursor-pointer">
            {uploadingCrest ? "Uploading…" : "Upload crest"}
            <input type="file" accept="image/*" className="hidden" onChange={onCrestChange} disabled={uploadingCrest} />
          </label>
        </div>
      </section>

      <form onSubmit={saveDetails} className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">School details</h2>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label="School name">
            <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Address">
            <input className="input" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
          </Field>
          <Field label="Motto (optional)">
            <input className="input" value={form.motto} onChange={(e) => setForm((f) => ({ ...f, motto: e.target.value }))} />
          </Field>
          <Field label="Academic year">
            <input className="input" value={form.academic_year} onChange={(e) => setForm((f) => ({ ...f, academic_year: e.target.value }))} placeholder="2025/2026" />
          </Field>
          <Field label="Current term">
            <select className="input" value={form.current_term} onChange={(e) => setForm((f) => ({ ...f, current_term: e.target.value }))}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Vacation date">
            <input type="date" className="input" value={form.vacation_date || ""} onChange={(e) => setForm((f) => ({ ...f, vacation_date: e.target.value }))} />
          </Field>
          <Field label="Next term begins">
            <input type="date" className="input" value={form.next_term_date || ""} onChange={(e) => setForm((f) => ({ ...f, next_term_date: e.target.value }))} />
          </Field>
          <Field label="Promotion threshold (%)">
            <input
              type="number"
              min={0}
              max={100}
              className="input"
              value={form.promotion_threshold}
              onChange={(e) => setForm((f) => ({ ...f, promotion_threshold: Number(e.target.value) }))}
            />
          </Field>
        </div>
        <p className="text-xs text-stone-500 mt-2">
          Students scoring at or above this average are automatically shown as promoted on their report card — no manual entry needed.
        </p>
        <button disabled={saving} type="submit" className="btn-primary mt-4 disabled:opacity-50">
          {saving ? "Saving…" : "Save details"}
        </button>
      </form>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Subjects per class</h2>
        <p className="text-xs text-stone-500 mb-3">
          Ghana's School-Based Assessment combines Class Score and End-of-Term Exam in equal proportions (50:50).
          Adjust subjects below to match what your school actually teaches at each level.
        </p>
        <div className="grid md:grid-cols-2 gap-4">
          {DEFAULT_CLASSES.map((c) => (
            <div key={c.id} className="border border-stone-200 rounded-md p-3">
              <div className="font-medium text-sm text-stone-700 mb-2">{c.name}</div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {(classSubjects[c.id] || []).map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 text-xs px-2 py-1 rounded-full border border-emerald-200">
                    {s}
                    <button onClick={() => removeSubject(c.id, s)} className="hover:text-red-600">
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="input flex-1 text-sm"
                  placeholder="Add subject"
                  value={newSubject[c.id] || ""}
                  onChange={(e) => setNewSubject((p) => ({ ...p, [c.id]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && addSubject(c.id)}
                />
                <button onClick={() => addSubject(c.id)} className="btn-secondary px-2">
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Grade bands</h2>
        <p className="text-xs text-stone-500 mb-3">Applied to each subject's total (Class Score + Exam, out of 100).</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-200">
                <th className="py-1.5 pr-2">Min</th>
                <th className="py-1.5 pr-2">Max</th>
                <th className="py-1.5 pr-2">Grade</th>
                <th className="py-1.5 pr-2">Remark</th>
              </tr>
            </thead>
            <tbody>
              {gradeBands.map((b, i) => (
                <tr key={i} className="border-b border-stone-100">
                  <td className="py-1 pr-2 w-20">
                    <input type="number" className="input py-1" value={b.min} onChange={(e) => updateBand(i, "min", e.target.value)} />
                  </td>
                  <td className="py-1 pr-2 w-20">
                    <input type="number" className="input py-1" value={b.max} onChange={(e) => updateBand(i, "max", e.target.value)} />
                  </td>
                  <td className="py-1 pr-2 w-20">
                    <input className="input py-1" value={b.grade} onChange={(e) => updateBand(i, "grade", e.target.value)} />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input py-1" value={b.remark} onChange={(e) => updateBand(i, "remark", e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button disabled={saving} onClick={saveSubjectsAndBands} className="btn-primary mt-3 disabled:opacity-50">
          {saving ? "Saving…" : "Save subjects & grading"}
        </button>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">JHS grading (BECE-style)</h2>
        <p className="text-xs text-stone-500 mb-3">
          JHS report cards additionally show a numeric grade (1 = best, 9 = weakest) per subject, and an aggregate
          score — the sum of grades for the 4 core subjects plus the best 2 of the remaining ("elective") subjects,
          matching the BECE aggregate scheme. Double check these bands against your school/GES circular.
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-200">
                <th className="py-1.5 pr-2">Min</th>
                <th className="py-1.5 pr-2">Max</th>
                <th className="py-1.5 pr-2">Grade</th>
              </tr>
            </thead>
            <tbody>
              {jhsGradeScale.map((b, i) => (
                <tr key={i} className="border-b border-stone-100">
                  <td className="py-1 pr-2 w-24">
                    <input type="number" className="input py-1" value={b.min} onChange={(e) => updateJhsBand(i, "min", e.target.value)} />
                  </td>
                  <td className="py-1 pr-2 w-24">
                    <input type="number" className="input py-1" value={b.max} onChange={(e) => updateJhsBand(i, "max", e.target.value)} />
                  </td>
                  <td className="py-1 pr-2 w-24">
                    <input type="number" className="input py-1" value={b.grade} onChange={(e) => updateJhsBand(i, "grade", e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm font-medium text-stone-700 mb-2">Core subjects (used for the aggregate)</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(classSubjects.jhs1 || []).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => toggleCoreSubject(s)}
              className={`text-xs px-2.5 py-1 rounded-full border ${
                jhsCoreSubjects.includes(s) ? "bg-emerald-800 text-white border-emerald-800" : "bg-white border-stone-300 text-stone-600 hover:border-emerald-400"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-500 mb-3">
          Based on the subject list for JHS 1 (assumes JHS 1–3 share the same subjects). Everything not selected here
          is treated as an elective for the aggregate.
        </p>
        <button disabled={saving} onClick={saveJhsGrading} className="btn-primary disabled:opacity-50">
          {saving ? "Saving…" : "Save JHS grading"}
        </button>
      </section>
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Teachers tab (admin only)                                            */
/* ------------------------------------------------------------------ */

function TeachersTab({ school, showToast }) {
  const [teachers, setTeachers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedKey, setExpandedKey] = useState(null); // `${teacherId}:${classId}`

  const load = useCallback(async () => {
    setLoading(true);
    const [t, a] = await Promise.all([api.fetchTeachers(school.id), api.fetchTeacherClasses(school.id)]);
    setTeachers(t);
    setAssignments(a);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleClass = async (teacherId, classId) => {
    const existing = assignments.find((a) => a.teacher_id === teacherId && a.class_id === classId);
    try {
      if (existing) {
        await api.unassignClass(existing.id);
        setExpandedKey((k) => (k === `${teacherId}:${classId}` ? null : k));
      } else {
        await api.assignClass(teacherId, school.id, classId);
      }
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleActive = async (teacher) => {
    try {
      await api.setTeacherActive(teacher.id, !teacher.active);
      showToast(teacher.active ? "Teacher access disabled" : "Teacher access enabled");
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleSubject = async (assignment, subject) => {
    const current = assignment.subjects || [];
    const next = current.includes(subject) ? current.filter((s) => s !== subject) : [...current, subject];
    try {
      await api.updateTeacherClassAssignment(assignment.id, { subjects: next });
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const makeClassTeacher = async (assignment) => {
    try {
      await api.setClassTeacher(school.id, assignment.class_id, assignment.is_class_teacher ? null : assignment.id);
      showToast(assignment.is_class_teacher ? "Removed as class teacher" : "Set as class teacher");
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="text-stone-400 text-sm">Loading teachers…</div>;

  return (
    <div className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <h2 className="font-semibold text-stone-800 mb-1">Teachers ({teachers.length})</h2>
      <p className="text-xs text-stone-500 mb-4">
        Tick the classes each teacher should have access to. Then click "Configure" on a class to choose which
        subjects that teacher can enter scores for, and to set one teacher as the <strong>Class Teacher</strong> —
        the only one who can enter attendance, conduct, attitude, interest and remarks for that class. Leaving a
        class's subjects empty gives that teacher access to all subjects in it.
      </p>
      {teachers.length === 0 && <p className="text-stone-400 text-sm">No teachers have joined yet. Share your school code with them.</p>}
      <div className="space-y-4">
        {teachers.map((t) => {
          const myAssignments = assignments.filter((a) => a.teacher_id === t.id);
          return (
            <div key={t.id} className="border border-stone-200 rounded-md p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="font-medium text-sm text-stone-800">{t.full_name || t.email}</div>
                  <div className="text-xs text-stone-500">{t.email}</div>
                </div>
                <button
                  onClick={() => toggleActive(t)}
                  className={`text-xs px-3 py-1 rounded-full border ${
                    t.active ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-red-300 bg-red-50 text-red-700"
                  }`}
                >
                  {t.active ? "Active" : "Disabled"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {DEFAULT_CLASSES.map((c) => {
                  const assignment = myAssignments.find((a) => a.class_id === c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => toggleClass(t.id, c.id)}
                      className={`text-xs px-2.5 py-1 rounded-full border ${
                        assignment ? "bg-emerald-800 text-white border-emerald-800" : "bg-white border-stone-300 text-stone-600 hover:border-emerald-400"
                      }`}
                    >
                      {c.name}
                      {assignment?.is_class_teacher ? " ★" : ""}
                    </button>
                  );
                })}
              </div>
              {myAssignments.length > 0 && (
                <div className="flex flex-wrap gap-3 mb-1">
                  {myAssignments.map((a) => {
                    const key = `${t.id}:${a.class_id}`;
                    const className = DEFAULT_CLASSES.find((c) => c.id === a.class_id)?.name;
                    return (
                      <button
                        key={a.id}
                        onClick={() => setExpandedKey(expandedKey === key ? null : key)}
                        className="text-xs text-emerald-700 hover:underline"
                      >
                        {expandedKey === key ? "Hide" : "Configure"} {className}
                      </button>
                    );
                  })}
                </div>
              )}
              {myAssignments.map((a) => {
                const key = `${t.id}:${a.class_id}`;
                if (expandedKey !== key) return null;
                const className = DEFAULT_CLASSES.find((c) => c.id === a.class_id)?.name;
                const subjectsForClass = school.class_subjects[a.class_id] || [];
                return (
                  <div key={a.id} className="mt-2 bg-stone-50 rounded-md p-3">
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                      <p className="text-xs font-medium text-stone-700">Subjects in {className}</p>
                      <button
                        onClick={() => makeClassTeacher(a)}
                        className={`text-xs px-2.5 py-1 rounded-full border ${
                          a.is_class_teacher ? "bg-amber-400 border-amber-400 text-emerald-950" : "bg-white border-stone-300 text-stone-600 hover:border-amber-400"
                        }`}
                      >
                        {a.is_class_teacher ? "★ Class Teacher" : "Set as Class Teacher"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {subjectsForClass.map((s) => (
                        <button
                          key={s}
                          onClick={() => toggleSubject(a, s)}
                          className={`text-xs px-2.5 py-1 rounded-full border ${
                            (a.subjects || []).includes(s)
                              ? "bg-emerald-700 text-white border-emerald-700"
                              : "bg-white border-stone-300 text-stone-600 hover:border-emerald-400"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                      {subjectsForClass.length === 0 && <span className="text-xs text-stone-400">No subjects configured for this class yet.</span>}
                    </div>
                    <p className="text-[11px] text-stone-400 mt-2">
                      {(a.subjects || []).length === 0
                        ? "No subjects selected — this teacher currently has access to all subjects in this class."
                        : "Only the selected subjects are visible to this teacher."}
                    </p>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My Signature tab (both admin and teacher)                            */
/* ------------------------------------------------------------------ */

function SignatureTab({ profile, reloadProfile, showToast }) {
  const [uploading, setUploading] = useState(false);

  const onChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = api.fileExt(file);
      const url = await api.uploadImage("signatures", `${profile.id}/signature.${ext}`, file);
      await api.updateOwnSignature(profile.id, url);
      await reloadProfile();
      showToast("Signature saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  const remove = async () => {
    if (!confirm("Remove your signature? Report cards will show a blank line for manual signing until you upload a new one.")) return;
    try {
      await api.updateOwnSignature(profile.id, null);
      await reloadProfile();
      showToast("Signature removed");
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="max-w-xl">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">My signature</h2>
        <p className="text-xs text-stone-500 mb-4">
          Upload a photo or scan of your signature (ideally on a plain background). It will automatically appear on
          report cards {profile.role === "admin" ? "as the Head Teacher's signature" : "for the classes assigned to you, as the Class Teacher's signature"}.
        </p>
        <div className="flex items-center gap-4">
          {profile.signature_url ? (
            <img src={profile.signature_url} alt="Your signature" className="h-16 border border-stone-200 rounded bg-white px-2" />
          ) : (
            <div className="h-16 w-40 rounded border border-dashed border-stone-300 flex items-center justify-center text-xs text-stone-400">
              No signature yet
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="btn-secondary cursor-pointer text-center">
              {uploading ? "Uploading…" : profile.signature_url ? "Replace signature" : "Upload signature"}
              <input type="file" accept="image/*" className="hidden" onChange={onChange} disabled={uploading} />
            </label>
            {profile.signature_url && (
              <button onClick={remove} className="text-xs text-red-600 hover:underline">
                Remove signature
              </button>
            )}
          </div>
        </div>
      </section>
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Students tab                                                         */
/* ------------------------------------------------------------------ */

function StudentsTab({ school, classes, isAdmin, showToast }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState("all");
  const [form, setForm] = useState({ name: "", gender: "M", dob: "", admissionNo: "", classId: classes[0]?.id || "", guardianEmail: "" });
  const [editingId, setEditingId] = useState(null);
  const [uploadingPhotoFor, setUploadingPhotoFor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const rows = await api.fetchStudents(school.id);
    setStudents(rows);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleStudents = students.filter((s) => classes.some((c) => c.id === s.class_id));
  const filtered = filterClass === "all" ? visibleStudents : visibleStudents.filter((s) => s.class_id === filterClass);

  const resetForm = () => setForm({ name: "", gender: "M", dob: "", admissionNo: "", classId: classes[0]?.id || "", guardianEmail: "" });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.classId) return;
    try {
      if (editingId) {
        await api.updateStudent(editingId, {
          name: form.name,
          gender: form.gender,
          dob: form.dob || null,
          admission_no: form.admissionNo,
          class_id: form.classId,
          guardian_email: form.guardianEmail || null,
        });
        showToast("Student updated");
        setEditingId(null);
      } else {
        await api.addStudent({
          school_id: school.id,
          name: form.name,
          gender: form.gender,
          dob: form.dob || null,
          admission_no: form.admissionNo,
          class_id: form.classId,
          guardian_email: form.guardianEmail || null,
        });
        showToast("Student added");
      }
      resetForm();
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const edit = (s) => {
    setEditingId(s.id);
    setForm({ name: s.name, gender: s.gender, dob: s.dob || "", admissionNo: s.admission_no || "", classId: s.class_id, guardianEmail: s.guardian_email || "" });
  };

  const remove = async (id) => {
    if (!confirm("Remove this student? This also removes their score records.")) return;
    try {
      await api.deleteStudent(id);
      showToast("Student removed");
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const onPhotoChange = async (student, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhotoFor(student.id);
    try {
      const ext = api.fileExt(file);
      const url = await api.uploadImage("learner-photos", `${school.id}/${student.id}.${ext}`, file);
      await api.updateStudent(student.id, { photo_url: url });
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingPhotoFor(null);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 lg:col-span-1 h-fit">
        <h2 className="font-semibold text-stone-800 mb-3">{editingId ? "Edit student" : "Add student"}</h2>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Full name">
            <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Gender">
              <select className="input" value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </Field>
            <Field label="Date of birth">
              <input type="date" className="input" value={form.dob} onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))} />
            </Field>
          </div>
          <Field label="Admission number">
            <input className="input" value={form.admissionNo} onChange={(e) => setForm((f) => ({ ...f, admissionNo: e.target.value }))} />
          </Field>
          <Field label="Class">
            <select className="input" value={form.classId} onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Guardian email (optional)">
            <input
              type="email"
              className="input"
              value={form.guardianEmail}
              onChange={(e) => setForm((f) => ({ ...f, guardianEmail: e.target.value }))}
              placeholder="parent@example.com"
            />
          </Field>
          <p className="text-xs text-stone-500 -mt-2">If left blank, this student's report card is printed instead of emailed.</p>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1">
              {editingId ? "Save changes" : "Add student"}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  resetForm();
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 lg:col-span-2">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-stone-800">Students ({filtered.length})</h2>
          <select className="input w-40" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
            <option value="all">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Photo</th>
                  <th className="py-2 pr-2">Name</th>
                  <th className="py-2 pr-2">Class</th>
                  <th className="py-2 pr-2">Gender</th>
                  <th className="py-2 pr-2">Admission No.</th>
                  <th className="py-2 pr-2">Guardian Email</th>
                  <th className="py-2 pr-2"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-stone-400">
                      No students yet. Add one on the left.
                    </td>
                  </tr>
                )}
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-stone-100 hover:bg-stone-50">
                    <td className="py-2 pr-2">
                      <label className="cursor-pointer block">
                        {s.photo_url ? (
                          <img src={s.photo_url} alt={s.name} className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <div className="h-9 w-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">
                            <ImagePlus size={14} />
                          </div>
                        )}
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhotoChange(s, e)} disabled={uploadingPhotoFor === s.id} />
                      </label>
                    </td>
                    <td className="py-2 pr-2">{s.name}</td>
                    <td className="py-2 pr-2">{classes.find((c) => c.id === s.class_id)?.name || s.class_id}</td>
                    <td className="py-2 pr-2">{s.gender}</td>
                    <td className="py-2 pr-2">{s.admission_no || "—"}</td>
                    <td className="py-2 pr-2">
                      {s.guardian_email ? (
                        <span className="text-emerald-700 text-xs">{s.guardian_email}</span>
                      ) : (
                        <span className="text-stone-400 text-xs">none — will print</span>
                      )}
                    </td>
                    <td className="py-2 pr-2 text-right whitespace-nowrap">
                      <button onClick={() => edit(s)} className="text-emerald-700 hover:underline text-xs mr-3">
                        Edit
                      </button>
                      {isAdmin && (
                        <button onClick={() => remove(s.id)} className="text-red-600 hover:underline text-xs">
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scores tab                                                           */
/* ------------------------------------------------------------------ */

function ScoresTab({ school, classes, profile, isAdmin, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [term, setTerm] = useState(school.current_term);
  const [year, setYear] = useState(school.academic_year);
  const [mode, setMode] = useState("subject");
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({}); // student_id -> record row (or null)
  const [myAssignments, setMyAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");

  const subjects = school.class_subjects[classId] || [];

  const myAssignment = isAdmin ? null : myAssignments.find((a) => a.class_id === classId);
  // Non-admins: if the admin picked specific subjects for this teacher+class,
  // restrict to those. An empty list means "not yet configured" — falls back
  // to full access, for backwards compatibility with existing assignments.
  const allowedSubjects =
    isAdmin || !myAssignment || !myAssignment.subjects || myAssignment.subjects.length === 0
      ? subjects
      : subjects.filter((s) => myAssignment.subjects.includes(s));
  const canManageOther = isAdmin || Boolean(myAssignment?.is_class_teacher);

  useEffect(() => {
    if (!isAdmin && profile) {
      api.fetchTeacherClasses(school.id).then((rows) => setMyAssignments(rows.filter((r) => r.teacher_id === profile.id)));
    }
  }, [isAdmin, profile, school.id]);

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  useEffect(() => {
    if (!allowedSubjects.includes(subject)) setSubject(allowedSubjects[0] || "");
    if (mode === "other" && !canManageOther) setMode("subject");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, myAssignments]);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const [allStudents, allRecords] = await Promise.all([api.fetchStudents(school.id), api.fetchRecords(school.id, year, term)]);
    setStudents(allStudents.filter((s) => s.class_id === classId));
    const map = {};
    allRecords.forEach((r) => {
      map[r.student_id] = r;
    });
    setRecords(map);
    setLoading(false);
  }, [school.id, classId, year, term]);

  useEffect(() => {
    load();
  }, [load]);

  const [daysOpened, setDaysOpened] = useState("");
  const [savingDaysOpened, setSavingDaysOpened] = useState(false);

  useEffect(() => {
    api.fetchTermAttendance(school.id, year, term).then((row) => setDaysOpened(row?.days_opened ?? ""));
  }, [school.id, year, term]);

  const saveDaysOpened = async (value) => {
    setSavingDaysOpened(true);
    try {
      await api.upsertTermAttendance(school.id, year, term, value === "" ? null : Number(value));
      showToast("Saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingDaysOpened(false);
    }
  };

  const getRec = (studentId) => records[studentId] || { ...emptyRecordShape(), student_id: studentId };

  const saveField = async (studentId, patch) => {
    const key = studentId;
    setSavingKey(key);
    try {
      const current = getRec(studentId);
      const merged = { ...current, ...patch, school_id: school.id, student_id: studentId, academic_year: year, term };
      delete merged.id;
      delete merged.updated_at;
      const saved = await api.upsertRecord(merged);
      setRecords((prev) => ({ ...prev, [studentId]: saved }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingKey("");
    }
  };

  const setSubjectScore = (studentId, field, value) => {
    const num = value === "" ? "" : Math.max(0, Math.min(50, Number(value)));
    const rec = getRec(studentId);
    const nextSubjects = { ...rec.subjects, [subject]: { ...(rec.subjects[subject] || {}), [field]: num } };
    saveField(studentId, { subjects: nextSubjects });
  };

  const setOtherField = (studentId, section, field, value) => {
    const rec = getRec(studentId);
    saveField(studentId, { [section]: { ...(rec[section] || {}), [field]: value } });
  };


  const [applyingAll, setApplyingAll] = useState(false);
  const applySuggestedToAll = async () => {
    const eligible = students
      .map((s) => ({ student: s, percent: computeStudentPercent(getRec(s.id), subjects) }))
      .filter((x) => x.percent !== null);
    if (eligible.length === 0) return;
    if (!confirm(`Apply the suggested remark to ${eligible.length} student(s) with scores entered? This will overwrite their current remarks.`)) return;
    setApplyingAll(true);
    for (const { student, percent } of eligible) {
      const auto = getAutoRemarks(classId, percent);
      if (auto) {
        await saveField(student.id, { remarks: { ...getRec(student.id).remarks, teacher: auto.teacher, headteacher: auto.headteacher } });
      }
    }
    setApplyingAll(false);
    showToast("Suggested remarks applied");
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="grid sm:grid-cols-4 gap-3">
          <Field label="Class">
            <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Term">
            <select className="input" value={term} onChange={(e) => setTerm(e.target.value)}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Academic year">
            <input className="input" value={year} onChange={(e) => setYear(e.target.value)} />
          </Field>
          <Field label="Entry mode">
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="subject">Subject scores</option>
              {canManageOther && <option value="other">Attendance, conduct & remarks</option>}
            </select>
          </Field>
        </div>
        {!isAdmin && !canManageOther && (
          <p className="text-xs text-stone-400 mt-2">Only the designated Class Teacher can enter attendance, conduct, attitude, interest and remarks for this class.</p>
        )}
        {mode === "subject" && (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-stone-500">Subject:</span>
            {allowedSubjects.map((s) => (
              <button
                key={s}
                onClick={() => setSubject(s)}
                className={`text-xs px-3 py-1.5 rounded-full border ${
                  subject === s ? "bg-emerald-800 text-white border-emerald-800" : "bg-white border-stone-300 text-stone-600 hover:border-emerald-400"
                }`}
              >
                {s}
              </button>
            ))}
            {allowedSubjects.length === 0 && <span className="text-xs text-stone-400">No subjects available to you for this class.</span>}
          </div>
        )}
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : mode === "subject" && subject ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-1">
            {subject} — {classes.find((c) => c.id === classId)?.name}
          </h2>
          <p className="text-xs text-stone-500 mb-3">
            Class Score and Exam Score are each out of 50 (GES combines School-Based Assessment and the end-of-term
            exam 50:50). Scale your raw exam mark to 50 before entering it. Changes save automatically.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2 w-32">Class Score /50</th>
                  <th className="py-2 pr-2 w-32">Exam /50</th>
                  <th className="py-2 pr-2 w-24">Total /100</th>
                  <th className="py-2 pr-2 w-20">Grade</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-stone-400">
                      No students in this class yet.
                    </td>
                  </tr>
                )}
                {students.map((s) => {
                  const rec = getRec(s.id);
                  const cs = rec.subjects[subject]?.classScore;
                  const ex = rec.subjects[subject]?.examScore;
                  const total = (Number(cs) || 0) + (Number(ex) || 0);
                  const isJhs = isJhsClass(classId);
                  const gradeDisplay = isJhs
                    ? getJhsGrade(total, school.jhs_grade_scale)
                    : getGrade(total, school.grade_bands).grade;
                  return (
                    <tr key={s.id} className="border-b border-stone-100">
                      <td className="py-1.5 pr-2">
                        {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                      </td>
                      <td className="py-1.5 pr-2">
                        <input type="number" min={0} max={50} className="input py-1" value={cs ?? ""} onChange={(e) => setSubjectScore(s.id, "classScore", e.target.value)} />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input type="number" min={0} max={50} className="input py-1" value={ex ?? ""} onChange={(e) => setSubjectScore(s.id, "examScore", e.target.value)} />
                      </td>
                      <td className="py-1.5 pr-2 font-medium">{cs === undefined && ex === undefined ? "—" : total}</td>
                      <td className="py-1.5 pr-2">{cs === undefined && ex === undefined ? "—" : gradeDisplay}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : mode === "other" && canManageOther ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <h2 className="font-semibold text-stone-800">
              Attendance, conduct & remarks — {classes.find((c) => c.id === classId)?.name}
            </h2>
            <button
              onClick={applySuggestedToAll}
              disabled={applyingAll || students.length === 0}
              className="btn-secondary text-xs disabled:opacity-50"
            >
              {applyingAll ? "Applying…" : "Use suggested remarks for all students"}
            </button>
          </div>
          <div className="bg-stone-50 rounded-md p-3 mb-4 flex items-center gap-3 flex-wrap">
            <span className="text-xs text-stone-600 font-medium">Times school opened this term (applies to every class):</span>
            {isAdmin ? (
              <input
                type="number"
                min={0}
                className="input w-24 py-1"
                value={daysOpened}
                onChange={(e) => setDaysOpened(e.target.value)}
                onBlur={(e) => saveDaysOpened(e.target.value)}
              />
            ) : (
              <span className="text-sm font-medium text-stone-800">{daysOpened || "Not set yet"}</span>
            )}
            {savingDaysOpened && <span className="text-xs text-stone-400">saving…</span>}
          </div>
          <div className="space-y-4">
            {students.length === 0 && <p className="text-stone-400 text-sm">No students in this class yet.</p>}
            {students.map((s) => {
              const rec = getRec(s.id);
              const percent = computeStudentPercent(rec, subjects);
              const auto = getAutoRemarks(classId, percent);
              return (
                <div key={s.id} className="border border-stone-200 rounded-md p-3">
                  <div className="font-medium text-sm text-stone-700 mb-2">
                    {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                  </div>
                  <div className="grid md:grid-cols-3 gap-3">
                    <Field label="Times present">
                      <input type="number" className="input" value={rec.attendance.present} onChange={(e) => setOtherField(s.id, "attendance", "present", e.target.value)} />
                    </Field>
                    <Field label="Attitude">
                      <select className="input" value={rec.conduct.attitude} onChange={(e) => setOtherField(s.id, "conduct", "attitude", e.target.value)}>
                        <option value="">—</option>
                        {ATTITUDE_OPTIONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Interest">
                      <select className="input" value={rec.conduct.interest} onChange={(e) => setOtherField(s.id, "conduct", "interest", e.target.value)}>
                        <option value="">—</option>
                        {INTEREST_OPTIONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Conduct">
                      <select className="input" value={rec.conduct.conduct} onChange={(e) => setOtherField(s.id, "conduct", "conduct", e.target.value)}>
                        <option value="">—</option>
                        {CONDUCT_OPTIONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                    <div className="md:col-span-3 grid md:grid-cols-2 gap-3">
                      <div>
                        <Field label="Class teacher's remark">
                          <input className="input" value={rec.remarks.teacher} onChange={(e) => setOtherField(s.id, "remarks", "teacher", e.target.value)} />
                        </Field>
                        {auto && (
                          <p className="text-xs text-stone-400 italic mt-1">
                            Suggested: "{auto.teacher}"{" "}
                            <button
                              type="button"
                              onClick={() => setOtherField(s.id, "remarks", "teacher", auto.teacher)}
                              className="not-italic text-emerald-700 underline"
                            >
                              Use
                            </button>
                          </p>
                        )}
                      </div>
                      <div>
                        <Field label="Head teacher's remark">
                          <input className="input" value={rec.remarks.headteacher} onChange={(e) => setOtherField(s.id, "remarks", "headteacher", e.target.value)} />
                        </Field>
                        {auto && (
                          <p className="text-xs text-stone-400 italic mt-1">
                            Suggested: "{auto.headteacher}"{" "}
                            <button
                              type="button"
                              onClick={() => setOtherField(s.id, "remarks", "headteacher", auto.headteacher)}
                              className="not-italic text-emerald-700 underline"
                            >
                              Use
                            </button>
                          </p>
                        )}
                        {!auto && <p className="text-xs text-stone-400 italic mt-1">Enter subject scores first to get a suggested remark.</p>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reports tab                                                          */
/* ------------------------------------------------------------------ */

function computeClassData(students, subjects, recordsMap, school, classId, promoteAll) {
  const isJhs = isJhsClass(classId);
  const gradeBands = school.grade_bands;
  const jhsScale = school.jhs_grade_scale && school.jhs_grade_scale.length ? school.jhs_grade_scale : DEFAULT_JHS_GRADE_SCALE;
  const coreSubjects = school.jhs_core_subjects && school.jhs_core_subjects.length ? school.jhs_core_subjects : DEFAULT_JHS_CORE_SUBJECTS;
  const threshold = school.promotion_threshold ?? 40;

  const perStudent = students.map((s) => {
    const rec = recordsMap[s.id] || emptyRecordShape();
    const subjectRows = subjects.map((subj) => {
      const cs = Number(rec.subjects?.[subj]?.classScore) || 0;
      const ex = Number(rec.subjects?.[subj]?.examScore) || 0;
      const total = cs + ex;
      const hasData = rec.subjects?.[subj]?.classScore !== undefined || rec.subjects?.[subj]?.examScore !== undefined;
      const g = getGrade(total, gradeBands);
      const jhsGrade = isJhs ? getJhsGrade(total, jhsScale) : null;
      return { subject: subj, classScore: cs, examScore: ex, total, hasData, grade: g.grade, remark: g.remark, jhsGrade };
    });
    const obtained = subjectRows.reduce((a, r) => a + r.total, 0);
    const obtainable = subjects.length * 100;
    const percent = obtainable ? (obtained / obtainable) * 100 : 0;
    const hasAnyData = subjectRows.some((r) => r.hasData);
    const aggregate = isJhs ? computeJhsAggregate(subjectRows, coreSubjects) : null;
    const promotionLabel = computePromotionLabel({ classId, percent: hasAnyData ? percent : null, promoteAll, threshold });
    return { student: s, rec, subjectRows, obtained, obtainable, percent, aggregate, promotionLabel };
  });

  subjects.forEach((subj, si) => {
    const totals = perStudent.map((p) => p.subjectRows[si].total);
    const sorted = [...totals].sort((a, b) => b - a);
    perStudent.forEach((p, pi) => {
      p.subjectRows[si].position = sorted.indexOf(totals[pi]) + 1;
    });
  });

  const overallTotals = perStudent.map((p) => p.obtained);
  const sortedOverall = [...overallTotals].sort((a, b) => b - a);
  perStudent.forEach((p, pi) => {
    p.overallPosition = sortedOverall.indexOf(overallTotals[pi]) + 1;
  });

  return perStudent;
}

function ReportsTab({ school, classes, isAdmin }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [term, setTerm] = useState(school.current_term);
  const [year, setYear] = useState(school.academic_year);
  const [selected, setSelected] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [students, setStudents] = useState([]);
  const [recordsMap, setRecordsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [admins, setAdmins] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const subjects = school.class_subjects[classId] || [];

  useEffect(() => {
    (async () => {
      const [a, t, tc] = await Promise.all([api.fetchAdmins(school.id), api.fetchTeachers(school.id), api.fetchTeacherClasses(school.id)]);
      setAdmins(a);
      setTeachers(t);
      setTeacherClasses(tc);
    })();
  }, [school.id]);

  const headTeacherProfile = useMemo(() => admins.find((a) => a.signature_url) || admins[0] || null, [admins]);
  const classTeacherProfile = useMemo(() => {
    const designated = teacherClasses.find((tc) => tc.class_id === classId && tc.is_class_teacher);
    if (designated) return teachers.find((t) => t.id === designated.teacher_id) || null;
    const assignedTeacherIds = teacherClasses.filter((tc) => tc.class_id === classId).map((tc) => tc.teacher_id);
    const assigned = teachers.filter((t) => assignedTeacherIds.includes(t.id));
    if (assigned.length === 0) return null;
    return assigned.find((t) => t.signature_url) || assigned[0];
  }, [teacherClasses, teachers, classId]);

  const [daysOpened, setDaysOpened] = useState(null);
  const [promoteAll, setPromoteAll] = useState(false);
  const [savingPromote, setSavingPromote] = useState(false);

  useEffect(() => {
    api.fetchTermAttendance(school.id, year, term).then((row) => setDaysOpened(row?.days_opened ?? null));
  }, [school.id, year, term]);

  useEffect(() => {
    if (!classId) return;
    api.fetchPromotionOverride(school.id, classId, year, term).then((row) => setPromoteAll(Boolean(row?.promote_all)));
  }, [school.id, classId, year, term]);

  const togglePromoteAll = async () => {
    setSavingPromote(true);
    try {
      await api.setPromotionOverride(school.id, classId, year, term, !promoteAll);
      setPromoteAll((p) => !p);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingPromote(false);
    }
  };

  useEffect(() => {
    if (!classId) return;
    (async () => {
      setLoading(true);
      const [allStudents, allRecords] = await Promise.all([api.fetchStudents(school.id), api.fetchRecords(school.id, year, term)]);
      setStudents(allStudents.filter((s) => s.class_id === classId));
      const map = {};
      allRecords.forEach((r) => {
        map[r.student_id] = r;
      });
      setRecordsMap(map);
      setSelected([]);
      setLoading(false);
    })();
  }, [school.id, classId, year, term]);

  const classData = useMemo(
    () => computeClassData(students, subjects, recordsMap, school, classId, promoteAll),
    [students, subjects, recordsMap, school, classId, promoteAll]
  );

  const missingCount = classData.filter((p) => p.subjectRows.some((r) => !r.hasData)).length;

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const selectAll = () => setSelected(classData.map((p) => p.student.id));
  const clearSel = () => setSelected([]);
  const printWholeClass = () => {
    setSelected(classData.map((p) => p.student.id));
    setPreviewOpen(true);
  };
  const previewList = classData.filter((p) => selected.includes(p.student.id));

  const withEmail = classData.filter((p) => p.student.guardian_email);
  const withoutEmail = classData.filter((p) => !p.student.guardian_email);

  const printMissingEmail = () => {
    setSelected(withoutEmail.map((p) => p.student.id));
    setPreviewOpen(true);
  };

  const [emailRun, setEmailRun] = useState(null); // { total, results: [{name, status, error}] } | null

  const emailAllWithGuardianEmail = async () => {
    if (withEmail.length === 0) return;
    if (!confirm(`Email ${withEmail.length} report card(s) to guardians now?`)) return;
    setEmailRun({ total: withEmail.length, results: [] });
    for (const p of withEmail) {
      try {
        const html = buildReportEmailHtml({
          school,
          data: p,
          term,
          year,
          totalStudents: classData.length,
          daysOpened,
          classTeacherName: classTeacherProfile?.full_name,
          headTeacherName: headTeacherProfile?.full_name,
        });
        await api.sendReportEmail({
          to: p.student.guardian_email,
          subject: `${p.student.name}'s ${term} Report Card — ${school.name}`,
          html,
        });
        setEmailRun((prev) => ({ ...prev, results: [...prev.results, { name: p.student.name, status: "sent" }] }));
      } catch (err) {
        setEmailRun((prev) => ({ ...prev, results: [...prev.results, { name: p.student.name, status: "failed", error: err.message }] }));
      }
      // small delay to stay comfortably under provider rate limits
      await new Promise((r) => setTimeout(r, 350));
    }
  };


  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="grid sm:grid-cols-3 gap-3 mb-3">
          <Field label="Class">
            <select
              className="input"
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSelected([]);
              }}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Term">
            <select className="input" value={term} onChange={(e) => setTerm(e.target.value)}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Academic year">
            <input className="input" value={year} onChange={(e) => setYear(e.target.value)} />
          </Field>
        </div>

        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : (
          <>
            {missingCount > 0 && (
              <div className="mb-3 flex items-center gap-2 rounded-md bg-amber-50 border border-amber-300 text-amber-800 px-3 py-2 text-sm">
                <AlertTriangle size={16} /> {missingCount} student(s) have missing scores for one or more subjects — treated as 0 until entered.
              </div>
            )}
            {isAdmin && (
              <div className="mb-3 flex items-center gap-3 flex-wrap rounded-md bg-stone-50 px-3 py-2">
                <span className="text-xs text-stone-600">
                  Promotion is normally worked out automatically from each pupil's average (threshold: {school.promotion_threshold ?? 40}%).
                </span>
                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input type="checkbox" checked={promoteAll} disabled={savingPromote} onChange={togglePromoteAll} />
                  Promote every pupil in this class regardless of score (school policy)
                </label>
              </div>
            )}
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <h2 className="font-semibold text-stone-800">
                {classes.find((c) => c.id === classId)?.name} — {classData.length} students
              </h2>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={emailAllWithGuardianEmail}
                  disabled={withEmail.length === 0}
                  className="btn-primary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Mail size={16} /> Email report cards ({withEmail.length})
                </button>
                <button
                  onClick={printMissingEmail}
                  disabled={withoutEmail.length === 0}
                  className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Printer size={16} /> Print those without email ({withoutEmail.length})
                </button>
                <button
                  onClick={printWholeClass}
                  disabled={classData.length === 0}
                  className="btn-primary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Printer size={16} /> Print entire class
                </button>
                <div className="flex gap-2 text-sm">
                  <button onClick={selectAll} className="text-emerald-700 hover:underline">
                    Select all
                  </button>
                  <button onClick={clearSel} className="text-stone-500 hover:underline">
                    Clear
                  </button>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-stone-500 border-b border-stone-200">
                    <th className="py-2 pr-2 w-8"></th>
                    <th className="py-2 pr-2">Student</th>
                    <th className="py-2 pr-2">Total /{subjects.length * 100}</th>
                    <th className="py-2 pr-2">Average %</th>
                    {isJhsClass(classId) && <th className="py-2 pr-2">Aggregate</th>}
                    <th className="py-2 pr-2">Position</th>
                    <th className="py-2 pr-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {classData.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-stone-400">
                        No students in this class yet.
                      </td>
                    </tr>
                  )}
                  {classData
                    .slice()
                    .sort((a, b) => a.overallPosition - b.overallPosition)
                    .map((p) => (
                      <tr key={p.student.id} className="border-b border-stone-100">
                        <td className="py-1.5 pr-2">
                          <input type="checkbox" checked={selected.includes(p.student.id)} onChange={() => toggle(p.student.id)} />
                        </td>
                        <td className="py-1.5 pr-2">{p.student.name}</td>
                        <td className="py-1.5 pr-2">{p.obtained}</td>
                        <td className="py-1.5 pr-2">{p.percent.toFixed(1)}%</td>
                        {isJhsClass(classId) && <td className="py-1.5 pr-2">{p.aggregate ? p.aggregate.aggregate : "—"}</td>}
                        <td className="py-1.5 pr-2">{ordinal(p.overallPosition)}</td>
                        <td className="py-1.5 pr-2 text-right">
                          <button
                            onClick={() => {
                              setSelected([p.student.id]);
                              setPreviewOpen(true);
                            }}
                            className="text-emerald-700 hover:underline text-xs flex items-center gap-1 ml-auto"
                          >
                            <Eye size={14} /> Preview
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <button
              disabled={selected.length === 0}
              onClick={() => setPreviewOpen(true)}
              className="btn-primary mt-3 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Printer size={16} /> Preview / print {selected.length > 0 ? `(${selected.length})` : ""}
            </button>
          </>
        )}
      </section>

      {previewOpen &&
        createPortal(
          <div className="print-modal-wrapper fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="bg-stone-100 rounded-lg w-full max-w-4xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">Report card preview ({previewList.length})</h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setPreviewOpen(false)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4 space-y-6">
                {previewList.map((p) => (
                  <ReportCard
                    key={p.student.id}
                    school={school}
                    data={p}
                    term={term}
                    year={year}
                    totalStudents={classData.length}
                    daysOpened={daysOpened}
                    classTeacherName={classTeacherProfile?.full_name}
                    classTeacherSignature={classTeacherProfile?.signature_url}
                    headTeacherName={headTeacherProfile?.full_name}
                    headTeacherSignature={headTeacherProfile?.signature_url}
                  />
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {emailRun &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">
                {emailRun.results.length < emailRun.total ? "Sending report cards…" : "Done"}
              </h3>
              <p className="text-xs text-stone-500 mb-3">
                {emailRun.results.length} of {emailRun.total} processed
              </p>
              <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100 mb-4">
                {emailRun.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5 text-sm">
                    <span>{r.name}</span>
                    {r.status === "sent" ? (
                      <span className="text-emerald-700 text-xs flex items-center gap-1">
                        <CheckCircle2 size={13} /> Sent
                      </span>
                    ) : (
                      <span className="text-red-600 text-xs" title={r.error}>
                        Failed
                      </span>
                    )}
                  </div>
                ))}
                {emailRun.results.length === 0 && <p className="px-3 py-2 text-xs text-stone-400">Starting…</p>}
              </div>
              {emailRun.results.length >= emailRun.total && (
                <button onClick={() => setEmailRun(null)} className="btn-primary w-full">
                  Close
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Report card                                                          */
/* ------------------------------------------------------------------ */

function ReportCard({ school, data, term, year, totalStudents, daysOpened, classTeacherName, classTeacherSignature, headTeacherName, headTeacherSignature }) {
  const { student, rec, subjectRows, obtained, obtainable, percent, overallPosition, aggregate, promotionLabel } = data;
  const isJhs = isJhsClass(student.class_id);
  const opened = Number(daysOpened) || 0;
  const present = Number(rec.attendance?.present) || 0;
  const attendancePct = opened ? ((present / opened) * 100).toFixed(0) : "—";

  return (
    <div
      className="report-page bg-white mx-auto shadow-sm border border-stone-200 w-full"
      style={{ maxWidth: "210mm", padding: "5mm", boxSizing: "border-box" }}
    >
      <div className="flex items-center justify-between gap-3 border-b-4 border-amber-400 pb-3 mb-4">
        {school.crest_url ? (
          <img src={school.crest_url} alt="Crest" className="h-16 w-16 object-contain" />
        ) : (
          <div className="h-16 w-16" />
        )}
        <div className="flex-1 text-center">
          <h1 className="text-2xl font-bold text-emerald-900" style={{ fontFamily: "Georgia, serif" }}>
            {school.name}
          </h1>
          {school.address && <p className="text-xs text-stone-500">{school.address}</p>}
          {school.motto && <p className="text-xs italic text-stone-500">"{school.motto}"</p>}
          <p className="mt-2 text-sm font-semibold tracking-wide text-stone-700">
            {term.toUpperCase()} END-OF-TERM REPORT — {year}
          </p>
        </div>
        {student.photo_url ? (
          <img src={student.photo_url} alt={student.name} className="h-16 w-16 rounded-md object-cover border border-stone-200" />
        ) : (
          <div className="h-16 w-16 rounded-md border border-dashed border-stone-300 flex items-center justify-center text-[10px] text-stone-400 text-center">
            No photo
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mb-4">
        <div>
          <span className="text-stone-500">Name: </span>
          <span className="font-medium">{student.name}</span>
        </div>
        <div>
          <span className="text-stone-500">Class: </span>
          <span className="font-medium">{DEFAULT_CLASSES.find((c) => c.id === student.class_id)?.name}</span>
        </div>
        <div>
          <span className="text-stone-500">Gender: </span>
          <span className="font-medium">{student.gender === "M" ? "Male" : "Female"}</span>
        </div>
        <div>
          <span className="text-stone-500">Admission No.: </span>
          <span className="font-medium">{student.admission_no || "—"}</span>
        </div>
        <div>
          <span className="text-stone-500">Number on Roll: </span>
          <span className="font-medium">{totalStudents}</span>
        </div>
        <div>
          <span className="text-stone-500">Attendance: </span>
          <span className="font-medium">
            {present}/{opened || "—"} ({attendancePct}%)
          </span>
        </div>
        <div>
          <span className="text-stone-500">Position in class: </span>
          <span className="font-medium">
            {ordinal(overallPosition)} of {totalStudents}
          </span>
        </div>
      </div>

      <div className="report-table-scroll overflow-x-auto mb-4">
        <table className="w-full text-xs border-collapse min-w-[560px]">
          <thead>
            <tr className="bg-emerald-900 text-white text-left">
              <th className="p-1.5 border border-emerald-900">Subject</th>
              <th className="p-1.5 border border-emerald-900 text-center">Class Score /50</th>
              <th className="p-1.5 border border-emerald-900 text-center">Exam /50</th>
              <th className="p-1.5 border border-emerald-900 text-center">Total /100</th>
              <th className="p-1.5 border border-emerald-900 text-center">Grade</th>
              <th className="p-1.5 border border-emerald-900 text-center">Position</th>
              <th className="p-1.5 border border-emerald-900">Remark</th>
            </tr>
          </thead>
          <tbody>
            {subjectRows.map((r) => (
              <tr key={r.subject} className="even:bg-stone-50">
                <td className="p-1.5 border border-stone-300">
                  {r.subject}
                  {isJhs && aggregate?.subjectsUsed?.includes(r.subject) && <span className="text-emerald-700"> *</span>}
                </td>
                <td className="p-1.5 border border-stone-300 text-center">{r.hasData ? r.classScore : "—"}</td>
                <td className="p-1.5 border border-stone-300 text-center">{r.hasData ? r.examScore : "—"}</td>
                <td className="p-1.5 border border-stone-300 text-center font-medium">{r.hasData ? r.total : "—"}</td>
                <td className="p-1.5 border border-stone-300 text-center">{r.hasData ? (isJhs ? r.jhsGrade : r.grade) : "—"}</td>
                <td className="p-1.5 border border-stone-300 text-center">{r.hasData ? ordinal(r.position) : "—"}</td>
                <td className="p-1.5 border border-stone-300">{r.hasData ? r.remark : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {isJhs && (
        <p className="text-[10px] text-stone-400 -mt-3 mb-4">* Subject counted toward the aggregate (4 core subjects + best 2 electives)</p>
      )}

      <div className={`grid ${isJhs ? "grid-cols-4" : "grid-cols-3"} gap-3 text-xs mb-4`}>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-emerald-900">
            {obtained} / {obtainable}
          </div>
          <div className="text-stone-500">Total obtained / obtainable</div>
        </div>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-emerald-900">{percent.toFixed(1)}%</div>
          <div className="text-stone-500">Average</div>
        </div>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-emerald-900">{ordinal(overallPosition)}</div>
          <div className="text-stone-500">Position in class of {totalStudents}</div>
        </div>
        {isJhs && (
          <div className="bg-amber-50 border border-amber-200 rounded p-2 text-center">
            <div className="font-semibold text-emerald-900">{aggregate ? aggregate.aggregate : "—"}</div>
            <div className="text-stone-500">Aggregate (best {aggregate?.count || 6})</div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1 text-xs mb-4">
        <div>
          <span className="text-stone-500">Conduct: </span>
          <span className="font-medium">{rec.conduct?.conduct || "—"}</span>
        </div>
        <div>
          <span className="text-stone-500">Attitude: </span>
          <span className="font-medium">{rec.conduct?.attitude || "—"}</span>
        </div>
        <div>
          <span className="text-stone-500">Interest: </span>
          <span className="font-medium">{rec.conduct?.interest || "—"}</span>
        </div>
      </div>

      <div className="space-y-2 text-xs mb-6">
        <div>
          <span className="text-stone-500 block mb-0.5">Class teacher's remark</span>
          <div className="border-b border-stone-300 pb-1 min-h-[1.2em]">{rec.remarks?.teacher || ""}</div>
        </div>
        <div>
          <span className="text-stone-500 block mb-0.5">Head teacher's remark</span>
          <div className="border-b border-stone-300 pb-1 min-h-[1.2em]">{rec.remarks?.headteacher || ""}</div>
        </div>
        <div>
          <span className="text-stone-500">Promotion status: </span>
          <span className="font-medium">{promotionLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 text-xs mt-8">
        <div>
          <div className="h-10 flex items-end">
            {classTeacherSignature && <img src={classTeacherSignature} alt="Class Teacher's signature" className="h-9 object-contain" />}
          </div>
          <div className="border-t border-stone-400 pt-1">
            {classTeacherName && <div className="font-medium text-stone-700">{classTeacherName}</div>}
            Class Teacher's Signature
          </div>
        </div>
        <div>
          <div className="h-10 flex items-end">
            {headTeacherSignature && <img src={headTeacherSignature} alt="Head Teacher's signature" className="h-9 object-contain" />}
          </div>
          <div className="border-t border-stone-400 pt-1">
            {headTeacherName && <div className="font-medium text-stone-700">{headTeacherName}</div>}
            Head Teacher's Signature
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-6 text-xs mt-4">
        <div>Vacation date: {school.vacation_date || "—"}</div>
        <div>Next term begins: {school.next_term_date || "—"}</div>
      </div>
      <p className="text-center text-[9px] text-stone-300 mt-6">Powered by Kwaku Hatrick™</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared UI helpers                                                    */
/* ------------------------------------------------------------------ */

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="block text-stone-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

function StyleHelpers() {
  return (
    <style>{`
      .input { width: 100%; border: 1px solid #d6d3d1; border-radius: 0.375rem; padding: 0.5rem 0.6rem; font-size: 0.875rem; background: white; }
      .input:focus { outline: 2px solid #10b981; outline-offset: 1px; }
      .btn-primary { background: #065f46; color: white; padding: 0.5rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; font-weight: 500; }
      .btn-primary:hover { background: #064e3b; }
      .btn-secondary { background: white; color: #44403c; border: 1px solid #d6d3d1; padding: 0.5rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; }
      .btn-secondary:hover { background: #f5f5f4; }
    `}</style>
  );
}
