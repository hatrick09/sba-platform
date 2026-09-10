import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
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
  CalendarCheck,
  DollarSign,
  Megaphone,
  Clock,
  UserPlus,
  BarChart3,
  TrendingUp,
  CreditCard,
  Menu,
  UserCheck,
  GraduationCap,
  ListChecks,
  LayoutDashboard,
  BookOpen,
  FileText,
  Bell,
} from "lucide-react";
import * as XLSX from "xlsx";
import { useAuth } from "./context/AuthContext";
import AuthScreens, { ResetPasswordScreen } from "./components/AuthScreens";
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
  deriveAttitudeFromPercent,
  deriveConductFromAttendance,
  deriveInterestFromSubjects,
  computePromotionLabel,
  todayISO,
  LEVEL_LABELS,
  LEVEL_GROUP_BY_CLASS,
  classIdsForLevel,
  generateLevelTimetable,
  TIMETABLE_DAYS_LIST,
  getSchoolClasses,
  baseClassId,
  distanceMeters,
  getCurrentLocation,
} from "./lib/constants";
import * as api from "./lib/api";
import { buildReportEmailHtml, buildAnnouncementEmailHtml, buildFeeStatementEmailHtml } from "./lib/reportEmailTemplate";
import {
  computeSubjectResult,
  computeSbaScore,
  buildSchemeSnapshot,
  validateComponentScore,
  validateSbaComponents,
  describeScheme,
  ASSESSMENT_SCHEMES,
} from "./lib/assessmentEngine";

export default function App() {
  const { session, profile, school, loading, profileError, signOut, refreshSchool, reloadProfile, passwordRecovery, clearPasswordRecovery } = useAuth();

  if (loading) {
    return <BrandedLoader message="Loading…" />;
  }
  if (passwordRecovery) {
    return <ResetPasswordScreen onDone={clearPasswordRecovery} />;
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
  if (!profile) {
    return <ProfileSyncScreen reloadProfile={reloadProfile} signOut={signOut} />;
  }
  if (profile.role === "guardian") {
    return <GuardianDashboard profile={profile} signOut={signOut} />;
  }
  if (!school) {
    return <ProfileSyncScreen reloadProfile={reloadProfile} signOut={signOut} />;
  }

  return <Dashboard profile={profile} school={school} signOut={signOut} refreshSchool={refreshSchool} reloadProfile={reloadProfile} />;
}

function BrandedLoader({ message }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 gap-4">
      <div className="relative h-16 w-16">
        <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
        <div className="absolute inset-0 rounded-full border-4 border-blue-700 border-t-transparent animate-spin"></div>
        <div className="absolute inset-0 flex items-center justify-center">
          <School size={22} className="text-blue-800" />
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
          <School size={22} className="text-blue-800" />
        </div>
      </div>
      <p className="text-stone-500 text-sm">Setting up your account…</p>
      {showHelp && (
        <div className="flex flex-col items-center gap-2 mt-2">
          <p className="text-xs text-stone-400">Taking longer than expected.</p>
          <div className="flex gap-3">
            <button onClick={reloadProfile} className="text-xs px-3 py-1.5 rounded-full bg-blue-800 text-white hover:bg-blue-900">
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
  return <footer className="text-center text-xs text-stone-400 py-5">© {new Date().getFullYear()} HATRICK_BYTES TECHNOLOGIES. All rights reserved.</footer>;
}
/* ------------------------------------------------------------------ */
/* Notification bell — shared by admin/teacher and guardian headers     */
/* ------------------------------------------------------------------ */

function timeAgoShort(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function NotificationBell({ userId, onNavigate, dark = true }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const [rows, count] = await Promise.all([api.fetchNotifications(userId), api.fetchUnreadNotificationCount(userId)]);
    setItems(rows);
    setUnread(count);
  }, [userId]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (
        btnRef.current && !btnRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const toggleOpen = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
    }
    setOpen((o) => !o);
  };

  const openItem = async (n) => {
    if (!n.is_read) {
      await api.markNotificationRead(n.id);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    }
    if (n.link_tab && onNavigate) onNavigate(n.link_tab);
    setOpen(false);
  };

  const markAll = async () => {
    await api.markAllNotificationsRead(userId);
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
  };

  return (
    <div className="relative">
      <button
        ref={btnRef}
        onClick={toggleOpen}
        className={`relative p-1.5 rounded-full ${dark ? "text-blue-200 hover:text-white hover:bg-white/10" : "text-stone-500 hover:bg-stone-100"}`}
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full h-4 min-w-[16px] px-1 flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="animate-expandIn fixed w-80 max-w-[85vw] bg-white rounded-lg shadow-2xl border border-stone-200 z-[9999] text-stone-800"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-stone-100">
              <span className="font-semibold text-sm">Notifications</span>
              {unread > 0 && (
                <button onClick={markAll} className="text-xs text-blue-700 hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 ? (
                <p className="text-xs text-stone-400 px-3 py-4 text-center">No notifications yet.</p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => openItem(n)}
                    className={`w-full text-left px-3 py-2.5 border-b border-stone-50 hover:bg-stone-50 flex gap-2 ${!n.is_read ? "bg-blue-50/50" : ""}`}
                  >
                    <span className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${!n.is_read ? "bg-blue-600" : "bg-transparent"}`} />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-stone-800 truncate">{n.title}</span>
                      {n.body && <span className="block text-xs text-stone-500 mt-0.5 line-clamp-2">{n.body}</span>}
                      <span className="block text-[10px] text-stone-400 mt-1">{timeAgoShort(n.created_at)}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
/* ------------------------------------------------------------------ */
/* Guardian / parent dashboard                                          */
/* ------------------------------------------------------------------ */

function GuardianDashboard({ profile, signOut }) {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addCode, setAddCode] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState("");
const [homeworkList, setHomeworkList] = useState([]);
  const load = useCallback(async () => {
    setLoading(true);
    const rows = await api.fetchGuardianWards(profile.id);
    setWards(rows);
    setLoading(false);
  }, [profile.id]);

  useEffect(() => {
    load();
  }, [load]);

  const addChild = async (e) => {
    e.preventDefault();
    if (!addCode.trim()) return;
    setAddBusy(true);
    setAddError("");
    try {
      await api.linkGuardianToStudent(addCode);
      setAddCode("");
      await load();
    } catch (err) {
      setAddError("That access code wasn't recognized. Double check it with your child's school.");
    } finally {
      setAddBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-100 via-stone-100 to-blue-50">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; top: 0; left: 0; width: 100%; margin:0; padding:0; }
          .no-print { display: none !important; }
          .report-page { page-break-after: always; box-shadow: none !important; margin: 0 !important; width: 210mm !important; min-height: 297mm !important; max-width: 210mm !important; padding: 8mm !important; font-size: 92% !important; line-height: 1.25 !important; }
          .report-table-scroll { overflow: visible !important; }
          .print-area table { border-collapse: collapse !important; border: 2px solid #000 !important; }
          .print-area th, .print-area td, .report-page th, .report-page td { border: 1px solid #000 !important; }
          .print-modal-wrapper { position: static !important; overflow: visible !important; height: auto !important; display: block !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>
      <header className="no-print relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.pexels.com/photos/34162715/pexels-photo-34162715.jpeg?auto=compress&cs=tinysrgb&w=1200')",
          }}
        />
        <div className="absolute inset-0 bg-blue-950/95" />
        <div className="relative max-w-4xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-3 text-white" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>
          <div>
            <h1 className="font-semibold leading-tight">Parent Dashboard</h1>
            <p className="text-xs text-blue-300">{profile.full_name}</p>
          </div>
         <div className="flex items-center gap-3">
  <NotificationBell userId={profile.id} />
  <button onClick={signOut} className="text-xs text-blue-200 hover:text-white flex items-center gap-1">
    <LogOut size={14} /> Sign out
  </button>
</div>
        </div>
      </header>

      <main className="no-print max-w-4xl mx-auto p-4 md:p-6 space-y-4">
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : wards.length === 0 ? (
          <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
            <p className="text-stone-500 text-sm">No children linked to your account yet — add one below.</p>
          </section>
        ) : (
          wards.map((w) => <WardCard key={w.id} ward={w} profile={profile} onRemoved={load} />)
        )}

        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-1">Add a child</h2>
          <p className="text-xs text-stone-500 mb-3">Enter the access code given to you by your child's school.</p>
          {addError && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2 mb-2">{addError}</div>}
          <form onSubmit={addChild} className="flex gap-2 flex-wrap">
            <input
              className="input flex-1 min-w-[160px] uppercase tracking-widest"
              value={addCode}
              onChange={(e) => setAddCode(e.target.value)}
              placeholder="Access code"
            />
            <button disabled={addBusy} type="submit" className="btn-primary disabled:opacity-50">
              {addBusy ? "Adding…" : "Add child"}
            </button>
          </form>
        </section>
      </main>
      <div className="no-print">
        <Footer />
      </div>
      <StyleHelpers />
    </div>
  );
}

function WardCard({ ward, profile, onRemoved }) {
  const [school, setSchool] = useState(null);
  const [records, setRecords] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [feeSummary, setFeeSummary] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("reports");
  const [homeworkList, setHomeworkList] = useState([]);
  const [removing, setRemoving] = useState(false);
useEffect(() => {
    (async () => {
      setLoading(true);
      const [sch, hist, ann, hw] = await Promise.all([
        api.fetchSchool(ward.school_id),
        api.fetchScoreRecordHistory(ward.id),
        api.fetchAnnouncements(ward.school_id),
        api.fetchHomeworkForClass(ward.school_id, ward.class_id),
      ]);
      setSchool(sch);
      setRecords(hist);
      setAnnouncements(ann.filter((a) => a.class_id === null || a.class_id === ward.class_id));
      setHomeworkList(hw);
      setLoading(false);
    })();
  }, [ward.id, ward.school_id, ward.class_id]);

  const guardianAccessBlocked = school && !api.schoolAllowsGuardianAccess(school, [{ id: "basic" }, { id: "standard" }, { id: "premium" }]);
  useEffect(() => {
    if (!school) return;
    (async () => {
      const [items, payments] = await Promise.all([
        api.fetchFeeItems(school.id, ward.class_id, school.academic_year, school.current_term),
        api.fetchFeePaymentsForStudent(ward.id, school.academic_year, school.current_term),
      ]);
      const owed = items.reduce((s, i) => s + Number(i.amount), 0);
      const paid = payments.reduce((s, p) => s + Number(p.amount), 0);
      setFeeSummary({ owed, paid, balance: owed - paid, payments });
    })();
  }, [school, ward.id, ward.class_id]);

  const [reportAttendance, setReportAttendance] = useState({ daysOpened: null, present: undefined });

  // Term-over-term progress comparison — defaults to the two most recent
  // report cards on file (records is already sorted newest-first by
  // fetchScoreRecordHistory), but the guardian can pick any two.
  const [prevRecordId, setPrevRecordId] = useState("");
  const [latestRecordId, setLatestRecordId] = useState("");

  useEffect(() => {
    if (records.length === 0) return;
    setLatestRecordId((id) => id || records[0].id);
    setPrevRecordId((id) => id || (records[1]?.id ?? records[0].id));
  }, [records]);

  const progressDiff = useMemo(() => {
    if (!school) return null;
    const prevRec = records.find((r) => r.id === prevRecordId);
    const latestRec = records.find((r) => r.id === latestRecordId);
    if (!prevRec || !latestRec) return null;
    const subjects = school.class_subjects[baseClassId(ward.class_id)] || [];
    const prevData = computeSingleStudentData(ward, prevRec, subjects, school, ward.class_id);
    const latestData = computeSingleStudentData(ward, latestRec, subjects, school, ward.class_id);
    return diffStudentData(prevData, latestData);
  }, [records, prevRecordId, latestRecordId, school, ward]);

  // Signatures were never fetched on this code path at all — ReportsTab
  // (the admin/teacher view) does this, but the guardian portal's report
  // preview didn't, so it always rendered with blank signature lines.
  const [admins, setAdmins] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);

  useEffect(() => {
    if (!school) return;
    (async () => {
      const [a, t, tc] = await Promise.all([api.fetchAdmins(school.id), api.fetchTeachers(school.id), api.fetchTeacherClasses(school.id)]);
      setAdmins(a);
      setTeachers(t);
      setTeacherClasses(tc);
    })();
  }, [school]);

  const headTeacherProfile = useMemo(() => admins.find((a) => a.signature_url) || admins[0] || null, [admins]);
  const classTeacherProfile = useMemo(() => {
    const designated = teacherClasses.find((tc) => tc.class_id === ward.class_id && tc.is_class_teacher);
    if (designated) return teachers.find((t) => t.id === designated.teacher_id) || null;
    const assignedTeacherIds = teacherClasses.filter((tc) => tc.class_id === ward.class_id).map((tc) => tc.teacher_id);
    const assigned = teachers.filter((t) => assignedTeacherIds.includes(t.id));
    if (assigned.length === 0) return null;
    return assigned.find((t) => t.signature_url) || assigned[0];
  }, [teacherClasses, teachers, ward.class_id]);

  const viewReport = async (rec) => {
    const subjects = school.class_subjects[baseClassId(ward.class_id)] || [];
    const data = computeSingleStudentData(ward, rec, subjects, school, ward.class_id);
    setPreviewData({ data, term: rec.term, year: rec.academic_year });
    // Mirror the same daily-register-first logic ReportsTab uses, so the
    // guardian sees the same attendance figures the school actually relies
    // on — this previously always fell back to the (often stale) manual
    // field since it never looked at the daily register at all.
    try {
      const [dailyRows, termAtt] = await Promise.all([
        api.fetchDailyAttendanceForTerm(school.id, ward.class_id, rec.academic_year, rec.term),
        api.fetchTermAttendance(school.id, rec.academic_year, rec.term),
      ]);
      const dailyDaysOpened = new Set(dailyRows.map((r) => r.attendance_date)).size;
      if (dailyDaysOpened > 0) {
        const present = dailyRows.filter((r) => r.student_id === ward.id && (r.status === "present" || r.status === "late")).length;
        setReportAttendance({ daysOpened: dailyDaysOpened, present });
      } else {
        setReportAttendance({ daysOpened: termAtt?.days_opened ?? null, present: undefined });
      }
    } catch (e) {
      setReportAttendance({ daysOpened: null, present: undefined });
    }
  };

  const removeChild = async () => {
    if (!confirm(`Remove ${ward.name} from your account? This only removes your access to their records — it does not affect ${ward.name}'s enrollment or data at ${school?.name || "their school"} in any way. You (or the school) can re-add them later with the same access code.`))
      return;
    setRemoving(true);
    try {
      await api.unlinkGuardianFromStudent(profile.id, ward.id);
      onRemoved?.();
    } catch (err) {
      alert(err.message);
      setRemoving(false);
    }
  };

if (loading || !school) {
    return (
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <p className="text-stone-400 text-sm">Loading…</p>
      </section>
    );
  }

  if (guardianAccessBlocked) {
    return (
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="flex items-center gap-3 mb-2">
          {ward.photo_url ? (
            <img src={ward.photo_url} alt={ward.name} className="h-12 w-12 rounded-full object-cover" />
          ) : (
            <div className="h-12 w-12 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">
              <Users size={18} />
            </div>
          )}
          <div>
            <p className="font-semibold text-stone-800">{ward.name}</p>
            <p className="text-xs text-stone-500">{school.name}</p>
          </div>
        </div>
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          This school's current plan doesn't include parent/guardian access. Please contact the school directly for
          updates on {ward.name}.
        </p>
      </section>
    );
  }

  const className = getSchoolClasses(school).find((c) => c.id === ward.class_id)?.name || ward.class_id;
  return (
    <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          {ward.photo_url ? (
            <img src={ward.photo_url} alt={ward.name} className="h-12 w-12 rounded-full object-cover" />
          ) : (
            <div className="h-12 w-12 rounded-full bg-stone-100 flex items-center justify-center text-stone-400">
              <Users size={18} />
            </div>
          )}
          <div>
            <p className="font-semibold text-stone-800 flex items-center gap-2">
              {ward.name}
              {school.is_demo && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-blue-950 font-bold">DEMO</span>
              )}
            </p>
            <p className="text-xs text-stone-500">
              {className} · {school.name}
            </p>
          </div>
        </div>
        <button onClick={removeChild} disabled={removing} className="text-xs text-red-600 hover:underline disabled:opacity-50 flex-shrink-0">
          {removing ? "Removing…" : "Remove"}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <nav className="flex sm:flex-col gap-1 sm:w-40 flex-shrink-0 overflow-x-auto sm:overflow-visible">
          {[
            { id: "reports", label: "Report cards" },
             { id: "homework", label: "Homework" },
            { id: "progress", label: "Progress" },
            { id: "fees", label: "Fees" },
            { id: "announcements", label: "Announcements" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`text-left text-sm px-3 py-2 rounded-md whitespace-nowrap ${
                tab === t.id ? "bg-blue-50 text-blue-800 font-medium" : "text-stone-500 hover:bg-stone-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 min-w-0">
        {tab === "reports" && (
        <div className="space-y-2">
          {records.length === 0 && <p className="text-stone-400 text-sm">No report cards available yet.</p>}
          {records.map((rec) => (
            <div key={rec.id} className="flex items-center justify-between border border-stone-200 rounded-md px-3 py-2">
              <span className="text-sm text-stone-700">
                {rec.term} · {rec.academic_year}
              </span>
              <button onClick={() => viewReport(rec)} className="text-blue-700 hover:underline text-xs flex items-center gap-1">
                <Eye size={14} /> View
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "progress" && (
        <div className="space-y-3">
          {records.length < 2 ? (
            <p className="text-stone-400 text-sm">Need at least two terms of report cards on file to show progress.</p>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="From">
                  <select className="input" value={prevRecordId} onChange={(e) => setPrevRecordId(e.target.value)}>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.term} · {r.academic_year}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="To">
                  <select className="input" value={latestRecordId} onChange={(e) => setLatestRecordId(e.target.value)}>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.term} · {r.academic_year}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {progressDiff && (
                <>
                  <div className="grid grid-cols-2 gap-3 text-center text-xs">
                    <div className="bg-stone-50 rounded-md py-3">
                      <div className="text-lg font-semibold text-blue-900">
                        {progressDiff.prevPercent !== null ? `${progressDiff.prevPercent.toFixed(1)}%` : "—"}
                      </div>
                      <div className="text-stone-500">Average — from</div>
                    </div>
                    <div className="bg-stone-50 rounded-md py-3">
                      <div className="text-lg font-semibold text-blue-900">
                        {progressDiff.latestPercent !== null ? `${progressDiff.latestPercent.toFixed(1)}%` : "—"}
                      </div>
                      <div className="text-stone-500">Average — to</div>
                    </div>
                  </div>
                  {progressDiff.percentChange !== null && (
                    <div
                      className={`text-center rounded-md py-2 text-sm font-medium ${
                        progressDiff.percentChange >= 5
                          ? "bg-blue-50 text-blue-700"
                          : progressDiff.percentChange <= -5
                          ? "bg-red-50 text-red-700"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {progressDiff.percentChange > 0 ? "+" : ""}
                      {progressDiff.percentChange.toFixed(1)} percentage points
                    </div>
                  )}
                  <div className="text-xs text-stone-500 space-y-1">
                    <p className="font-medium text-stone-600">By subject</p>
                    {progressDiff.subjectDiffs.map((sd) => (
                      <div key={sd.subject} className="flex justify-between">
                        <span>{sd.subject}</span>
                        <span>
                          {sd.prevTotal ?? "—"} → {sd.latestTotal ?? "—"}{" "}
                          {sd.change !== null && (
                            <span className={sd.change > 0 ? "text-blue-700" : sd.change < 0 ? "text-red-600" : "text-stone-500"}>
                              ({sd.change > 0 ? "+" : ""}
                              {sd.change})
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {tab === "fees" && feeSummary && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="bg-stone-50 rounded-md py-3">
              <div className="text-lg font-semibold text-blue-900">GHS {feeSummary.owed.toFixed(2)}</div>
              <div className="text-stone-500">Owed this term</div>
            </div>
            <div className="bg-stone-50 rounded-md py-3">
              <div className="text-lg font-semibold text-blue-900">GHS {feeSummary.paid.toFixed(2)}</div>
              <div className="text-stone-500">Paid</div>
            </div>
            <div className={`rounded-md py-3 ${feeSummary.balance > 0 ? "bg-red-50" : "bg-blue-50"}`}>
              <div className="text-lg font-semibold text-blue-900">GHS {feeSummary.balance.toFixed(2)}</div>
              <div className="text-stone-500">Balance</div>
            </div>
          </div>
          {feeSummary.payments.length > 0 && (
            <div className="text-xs text-stone-500 space-y-1">
              <p className="font-medium text-stone-600">Payment history</p>
              {feeSummary.payments.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>
                    {p.paid_on} · {p.method}
                  </span>
                  <span>GHS {Number(p.amount).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "announcements" && (
        <div className="space-y-2">
          {announcements.length === 0 && <p className="text-stone-400 text-sm">No announcements yet.</p>}
          {announcements.map((a) => (
            <div key={a.id} className="border border-stone-200 rounded-md p-3">
              <p className="font-medium text-sm text-stone-800">{a.title}</p>
              <p className="text-xs text-stone-400 mb-1">{new Date(a.created_at).toLocaleDateString()}</p>
              <p className="text-sm text-stone-600 whitespace-pre-wrap">{a.body}</p>
            </div>
          ))}
        </div>
      )}
      {tab === "homework" && (
  <div className="space-y-3">
    {homeworkList.length === 0 && <p className="text-stone-400 text-sm">No homework posted yet.</p>}
    {homeworkList.map((hw) => (
      <div key={hw.id} className="border border-stone-200 rounded-md p-3">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
          <p className="font-medium text-sm text-stone-800">{hw.title}</p>
          {hw.due_date && (
            <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
              Due {hw.due_date}
            </span>
          )}
        </div>
        <p className="text-xs text-stone-400 mb-2">{new Date(hw.created_at).toLocaleDateString()}</p>
        {hw.description && <p className="text-sm text-stone-600 whitespace-pre-wrap mb-2">{hw.description}</p>}
        {hw.media_url && hw.media_type === "image" && <img src={hw.media_url} alt={hw.title} className="w-full rounded-md max-h-64 object-contain" />}
        {hw.media_url && hw.media_type === "audio" && <audio controls src={hw.media_url} className="w-full" />}
        {hw.media_url && hw.media_type === "video" && <video controls src={hw.media_url} className="w-full rounded-md max-h-64" />}
      </div>
    ))}
  </div>
)}
        </div>
      </div>

      {previewData &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="bg-stone-100 rounded-lg w-full max-w-4xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">
                  {ward.name}'s report — {previewData.term}, {previewData.year}
                </h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setPreviewData(null)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4">
                <ReportCard
                  school={school}
                  data={previewData.data}
                  term={previewData.term}
                  year={previewData.year}
                  totalStudents={previewData.data.classSize || 1}
                  daysOpened={reportAttendance.daysOpened}
                  presentOverride={reportAttendance.present}
                  classTeacherName={classTeacherProfile?.full_name}
                  classTeacherSignature={classTeacherProfile?.signature_url}
                  headTeacherName={headTeacherProfile?.full_name}
                  headTeacherSignature={headTeacherProfile?.signature_url}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard (post-login shell)                                        */
/* ------------------------------------------------------------------ */

function Dashboard({ profile, school, signOut, refreshSchool, reloadProfile }) {
  const isAdmin = profile.role === "admin";
  const [activeTab, setActiveTab] = useState(isAdmin ? "overview" : "scores");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [viewingYear, setViewingYear] = useState(school.academic_year);
const [academicYears, setAcademicYears] = useState([school.academic_year]);
  const [myClassIds, setMyClassIds] = useState(null); // null = admin (all), array = teacher's classes
  const [billingPlans, setBillingPlans] = useState([]);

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

  useEffect(() => {
  api.fetchDistinctAcademicYears(school.id).then((years) => {
    setAcademicYears(Array.from(new Set([school.academic_year, ...years])));
  });
}, [school.id, school.academic_year]);

useEffect(() => {
  setViewingYear(school.academic_year);
}, [school.academic_year]);

  // Loaded once here (rather than per-tab) so both the pupil-photo gate in
  // StudentsTab and the plan picker in BillingTab share the same data.
  useEffect(() => {
    api.fetchBillingPlans().then(setBillingPlans);
  }, []);

  const hasAccess = useMemo(() => api.schoolHasAccess(school), [school]);

  const schoolClasses = useMemo(() => getSchoolClasses(school), [school]);

  const availableClasses = useMemo(() => {
    if (isAdmin) return schoolClasses;
    if (myClassIds === null) return []; // still loading this teacher's assignments
    return schoolClasses.filter((c) => myClassIds.includes(c.id));
  }, [isAdmin, myClassIds, schoolClasses]);

 const tabGroups = [
    {
      label: null, // ungrouped — always shown first, no heading
      items: [{ id: "overview", label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      label: "Settings",
      items: [
        isAdmin && { id: "setup", label: "Setup", icon: Settings },
        { id: "signature", label: "My Profile", icon: PenTool },
      ].filter(Boolean),
    },
    {
      label: "People",
      items: [
        isAdmin && { id: "admissions", label: "Admissions", icon: UserPlus },
        { id: "students", label: "Students", icon: Users },
        isAdmin && { id: "pastStudents", label: "Past Students", icon: GraduationCap },
        isAdmin && { id: "teachers", label: "Staff", icon: UserCog },
      ].filter(Boolean),
    },
    {
      label: "Academics",
      items: [
        { id: "sba", label: "Class Assessment Scores", icon: ListChecks },
        { id: "scores", label: "SBA", icon: ClipboardList },
        { id: "progress", label: "Progress", icon: TrendingUp },
        { id: "mock", label: "Mock (BECE)", icon: BarChart3 },
        { id: "reports", label: "Report Cards", icon: Printer },
        { id: "timetable", label: "Timetable", icon: Clock },
      ],
    },
    {
      label: "Operations",
      items: [
        { id: "attendance", label: "Students Register", icon: CalendarCheck },
        isAdmin && { id: "teacherAttendance", label: "Teacher Attendance", icon: UserCheck },
        isAdmin && { id: "fees", label: "Fees", icon: DollarSign },
        isAdmin && { id: "billing", label: "Billing", icon: CreditCard },
      ].filter(Boolean),
    },
    {
      label: "Communication",
      items: [
        { id: "announcements", label: "Announcements", icon: Megaphone },
        { id: "homework", label: "Homework", icon: BookOpen },
        { id: "lessonNotes", label: "Lesson Notes", icon: FileText },
      ],
    },
    
  ]; 
  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-100 via-stone-100 to-blue-50">
      {school.is_demo && (
        <div className="no-print bg-amber-400 text-blue-950 text-center text-xs font-semibold py-1.5 px-3">
          🎬 DEMO MODE — you're exploring sample data. Feel free to click around; everything resets nightly.
        </div>
      )}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; top: 0; left: 0; width: 100%; margin:0; padding:0; }
          .no-print { display: none !important; }
          .report-page { page-break-after: always; box-shadow: none !important; margin: 0 !important; width: 210mm !important; min-height: 297mm !important; max-width: 210mm !important; padding: 8mm !important; font-size: 92% !important; line-height: 1.25 !important; }
          .report-table-scroll { overflow: visible !important; }
          .print-area table { border-collapse: collapse !important; border: 2px solid #000 !important; }
          .print-area th, .print-area td, .report-page th, .report-page td { border: 1px solid #000 !important; }
          .print-modal-wrapper { position: static !important; overflow: visible !important; height: auto !important; display: block !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>

      <header className="no-print relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.pexels.com/photos/34211747/pexels-photo-34211747.jpeg?auto=compress&cs=tinysrgb&w=1400')",
          }}
        />
        <div className="absolute inset-0 bg-blue-950/95" />
        <div className="relative max-w-6xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-3 text-white" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>
          <div className="flex items-center gap-3">
            {school.crest_url ? (
              <img src={school.crest_url} alt="School crest" className="h-10 w-10 rounded-full object-cover bg-white" />
            ) : (
              <div className="h-10 w-10 rounded-full bg-amber-400 flex items-center justify-center text-blue-950 font-bold">
                <School size={20} />
              </div>
            )}
            <div>
              <h1 className="font-semibold leading-tight">{school.name}</h1>
<p className="text-xs text-blue-300">
  {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
</p>
<p className="text-xs text-blue-300">
              {school.current_term} · {profile.full_name} ({profile.role})
            </p>
            </div>
          </div>
         <div className="flex items-center gap-3">
  <NotificationBell userId={profile.id} onNavigate={(tab) => setActiveTab(tab)} />
  <button onClick={signOut} className="text-xs text-blue-200 hover:text-white flex items-center gap-1">
    <LogOut size={14} /> Sign out
  </button>
</div>
<button
  className="md:hidden text-white p-1 -mr-1"
            onClick={() => setMobileNavOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Mobile backdrop — fades in behind the sliding sidebar, tap to close */}
      {mobileNavOpen && (
        <div
          className="no-print md:hidden fixed inset-0 bg-black/40 z-40 animate-fadeIn"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <div className="no-print flex flex-col md:flex-row">
        <aside
          className={`fixed md:sticky top-0 left-0 h-[100dvh] md:h-auto md:max-h-screen z-50 md:z-auto bg-gradient-to-b from-blue-950 to-blue-900 text-blue-50 w-72 md:w-64 flex-shrink-0 flex flex-col shadow-2xl md:shadow-none transform transition-transform duration-300 ease-in-out md:translate-x-0 ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="md:hidden flex items-center justify-between px-4 py-4 border-b border-white/10 flex-shrink-0">
            <span className="font-semibold text-white">Menu</span>
            <button onClick={() => setMobileNavOpen(false)} className="text-blue-200 hover:text-white p-1" aria-label="Close menu">
              <X size={20} />
            </button>
          </div>
          <nav
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 px-3 space-y-4"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {tabGroups.map((group, gi) => (
              <div key={group.label || `group-${gi}`}>
                {group.label && (
                  <p className="px-3.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-300/60">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setActiveTab(t.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left whitespace-nowrap transition-all duration-150 ${
                        activeTab === t.id
                          ? "bg-blue-700/90 text-white shadow-sm"
                          : "text-blue-200/90 hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <span
                        className={`flex items-center justify-center h-7 w-7 rounded-md flex-shrink-0 transition-colors ${
                          activeTab === t.id ? "bg-amber-400 text-blue-950" : "bg-white/5 text-blue-200/80"
                        }`}
                      >
                        <t.icon size={15} />
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>
<main className="flex-1 min-w-0 p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
        <div className="mb-4 flex items-center justify-between flex-wrap gap-2 bg-white border border-stone-200 rounded-lg px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-stone-500">Viewing academic year:</span>
            <select
              value={viewingYear}
              onChange={(e) => setViewingYear(e.target.value)}
              className="text-sm font-semibold text-blue-900 border border-stone-300 rounded-md px-2 py-1 bg-white"
            >
              {academicYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          {viewingYear !== school.academic_year ? (
            <span className="bg-amber-400 text-blue-950 text-xs font-semibold px-3 py-1 rounded-full">
              Viewing a past year — data shown across all tabs is from {viewingYear}
            </span>
          ) : (
            <span className="text-xs text-stone-400">Current year — {school.academic_year}</span>
          )}
        </div>
        {!hasAccess && activeTab !== "billing" ? (
          <ExpiredAccessNotice isAdmin={isAdmin} onGoToBilling={() => setActiveTab("billing")} />
        ) : (
          <div key={activeTab} className="animate-tabFade">
            {activeTab === "overview" && <OverviewTab school={school} showToast={showToast} />}
            {activeTab === "setup" && isAdmin && <SetupTab school={school} refreshSchool={refreshSchool} showToast={showToast} />}
            {activeTab === "teachers" && isAdmin && <TeachersTab school={school} showToast={showToast} />}
            {activeTab === "fees" && isAdmin && <FeesTab school={school} classes={schoolClasses} plans={billingPlans} year={viewingYear}  showToast={showToast} />}
            {activeTab === "admissions" && isAdmin && <AdmissionsTab school={school} refreshSchool={refreshSchool} showToast={showToast} />}
            {activeTab === "billing" && isAdmin && <BillingTab school={school} plans={billingPlans} refreshSchool={refreshSchool} showToast={showToast} />}
            {activeTab === "teacherAttendance" && isAdmin && <TeacherAttendanceTab school={school} refreshSchool={refreshSchool} showToast={showToast} />}
            {activeTab === "students" && (
              <StudentsTab school={school} classes={availableClasses} isAdmin={isAdmin} plans={billingPlans} showToast={showToast} />
            )}
            {activeTab === "pastStudents" && isAdmin && <PastStudentsTab school={school} classes={schoolClasses} showToast={showToast} />}
            {activeTab === "attendance" && (
              <AttendanceTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} year={viewingYear}  showToast={showToast} />
            )}
            {activeTab === "announcements" && (
              <AnnouncementsTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} plans={billingPlans} showToast={showToast} />
            )}
           {activeTab === "homework" && (
  <HomeworkTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} plans={billingPlans} showToast={showToast} />
)}
{activeTab === "lessonNotes" && (
  <LessonNotesTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} showToast={showToast} />
)}
            {activeTab === "timetable" && <TimetableTab school={school} classes={availableClasses} isAdmin={isAdmin} showToast={showToast} />}
            {activeTab === "sba" && (
              <SbaTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} year={viewingYear}  showToast={showToast} />
            )}
            {activeTab === "scores" && (
              <ScoresTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} year={viewingYear}  showToast={showToast} />
            )}
            {activeTab === "progress" && (
              <ProgressTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} year={viewingYear}  showToast={showToast} />
            )}
            {activeTab === "mock" && <MockTab school={school} classes={availableClasses} profile={profile} isAdmin={isAdmin} year={viewingYear}  showToast={showToast} />}
            {activeTab === "reports" && <ReportsTab school={school} classes={availableClasses} isAdmin={isAdmin} plans={billingPlans} year={viewingYear}  />}
            {activeTab === "signature" && <AccountTab school={school} profile={profile} reloadProfile={reloadProfile} showToast={showToast} />}
          </div>
        )}
        </div>
        </main>
      </div>

      <div className="no-print">
        <Footer />
      </div>

      {toast && (
        <div className="no-print animate-toastIn fixed bottom-4 right-4 bg-blue-800 text-white px-4 py-2 rounded-md shadow-lg flex items-center gap-2 text-sm">
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Expired-subscription gate                                            */
/* ------------------------------------------------------------------ */

function ExpiredAccessNotice({ isAdmin, onGoToBilling }) {
  return (
    <div className="max-w-md mx-auto text-center bg-white rounded-lg border border-stone-200 p-6 mt-10">
      <div className="h-12 w-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 mx-auto mb-3">
        <CreditCard size={22} />
      </div>
      <h2 className="font-semibold text-stone-800 mb-2">Subscription expired</h2>
      {isAdmin ? (
        <>
          <p className="text-sm text-stone-600 mb-4">
            Your school's subscription has expired. Renew below to keep using the dashboard — your data is safe and
            nothing is deleted.
          </p>
          <button onClick={onGoToBilling} className="btn-primary w-full">
            Go to Billing
          </button>
        </>
      ) : (
        <p className="text-sm text-stone-600">Your school's subscription has expired. Please ask your school admin to renew it.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Billing tab (admin only)                                             */
/* ------------------------------------------------------------------ */

function BillingTab({ school, plans, refreshSchool, showToast }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState("term");
  const [payingPlanId, setPayingPlanId] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const h = await api.fetchPaymentHistory(school.id);
    setHistory(h);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  // If we've just come back from Paystack (?billing=return in the URL),
  // the webhook usually updates the school's status within a second or
  // two — poll briefly so the admin doesn't have to manually refresh to
  // see it take effect.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("billing") !== "return") return;
    window.history.replaceState({}, "", window.location.pathname);
    let attempts = 0;
    setCheckingStatus(true);
    const interval = setInterval(async () => {
      attempts += 1;
      await refreshSchool();
      await load();
      if (attempts >= 6) {
        clearInterval(interval);
        setCheckingStatus(false);
      }
    }, 3000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = async (planId) => {
    if (school.is_demo) {
      alert("Billing is disabled on the demo account.");
      return;
    }
    setPayingPlanId(planId);
    try {
      const { authorization_url } = await api.initiatePayment({ schoolId: school.id, planId, billingCycle });
      window.location.href = authorization_url;
    } catch (err) {
      alert(err.message);
      setPayingPlanId("");
    }
  };
  const currentPlan = plans.find((p) => p.id === school.billing_plan_id);
  const isExpired = !api.schoolHasAccess(school);
  const statusLabel = api.schoolStatusLabel(school);

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Billing</h2>
        <p className="text-xs text-stone-500 mb-3">Your school's current plan and subscription status.</p>
        {checkingStatus && (
          <div className="mb-3 flex items-center gap-2 rounded-md bg-amber-50 border border-amber-300 text-amber-800 px-3 py-2 text-sm">
            Confirming your payment with Paystack — this usually takes a few seconds…
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="bg-stone-50 rounded-md p-3">
            <div className="text-xs text-stone-500">Current plan</div>
            <div className="text-lg font-semibold text-blue-900">{currentPlan?.name || "—"}</div>
          </div>
          <div className={`rounded-md p-3 ${isExpired ? "bg-red-50" : "bg-blue-50"}`}>
            <div className="text-xs text-stone-500">Status</div>
            <div className={`text-sm font-semibold ${isExpired ? "text-red-700" : "text-blue-800"}`}>{statusLabel}</div>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h2 className="font-semibold text-stone-800">Plans</h2>
          <div className="flex gap-2">
            <button onClick={() => setBillingCycle("term")} className={billingCycle === "term" ? "btn-primary" : "btn-secondary"}>
              Pay per term
            </button>
            <button onClick={() => setBillingCycle("year")} className={billingCycle === "year" ? "btn-primary" : "btn-secondary"}>
              Pay per year (save)
            </button>
          </div>
        </div>
        {plans.length === 0 ? (
          <p className="text-stone-400 text-sm">Loading plans…</p>
        ) : (
          <div className="grid sm:grid-cols-3 gap-4">
            {plans.map((p) => {
              const price = billingCycle === "year" ? p.price_per_year : p.price_per_term;
              const isCurrent = p.id === school.billing_plan_id && !isExpired;
              return (
                <div
                  key={p.id}
                  className={`rounded-lg border p-4 flex flex-col ${isCurrent ? "border-blue-400 ring-1 ring-blue-300" : "border-stone-200"}`}
                >
                  <div className="font-semibold text-stone-800 mb-1">{p.name}</div>
                  <div className="text-xs text-stone-500 mb-3">{p.max_pupils ? `Up to ${p.max_pupils} pupils` : `${p.min_pupils}+ pupils`}</div>
                  <div className="text-2xl font-bold text-blue-900 mb-1">
                    GHS {Number(price).toFixed(0)}
                    <span className="text-xs font-normal text-stone-400"> / {billingCycle}</span>
                  </div>
                  <ul className="text-xs text-stone-600 space-y-1 mb-4 flex-1">
                    <li>{p.allows_pupil_photos ? "✓ Pupil photos on report cards" : "— No pupil photos"}</li>
                    <li>{api.planAllowsEmail(p) ? `✓ ${p.monthly_email_quota} guardian emails / month` : "— No guardian emails"}</li>
                  </ul>
                  <button
                    onClick={() => pay(p.id)}
                    disabled={payingPlanId === p.id}
                    className={`${isCurrent ? "btn-secondary" : "btn-primary"} disabled:opacity-50`}
                  >
                    {payingPlanId === p.id ? "Redirecting…" : isCurrent ? "Renew" : "Choose plan"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-xs text-stone-400 mt-3">Pay by card, Mobile Money, or bank transfer via Paystack.</p>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">Payment history</h2>
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : history.length === 0 ? (
          <p className="text-stone-400 text-sm">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Plan</th>
                  <th className="py-2 pr-2">Cycle</th>
                  <th className="py-2 pr-2">Amount</th>
                  <th className="py-2 pr-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-stone-100">
                    <td className="py-1.5 pr-2">{new Date(h.created_at).toLocaleDateString()}</td>
                    <td className="py-1.5 pr-2">{plans.find((p) => p.id === h.plan_id)?.name || h.plan_id}</td>
                    <td className="py-1.5 pr-2 capitalize">{h.billing_cycle}</td>
                    <td className="py-1.5 pr-2">GHS {Number(h.amount).toFixed(2)}</td>
                    <td className="py-1.5 pr-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          h.status === "success" ? "bg-blue-50 text-blue-700" : h.status === "failed" ? "bg-red-50 text-red-700" : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {h.status}
                      </span>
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
/* Setup tab (admin only)                                               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Overview / admin dashboard — school-wide snapshot                    */
/* ------------------------------------------------------------------ */

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const then = new Date(dateStr).getTime();
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function OverviewTab({ school, showToast }) {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [announcements, setAnnouncements] = useState([]);

  const schoolClasses = useMemo(() => getSchoolClasses(school), [school]);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, t, att, ann] = await Promise.all([
      api.fetchStudents(school.id),
      api.fetchTeachers(school.id),
      api.fetchDailyAttendanceForSchoolDate(school.id, todayISO()),
      api.fetchAnnouncements(school.id),
    ]);
    setStudents(s);
    setTeachers(t);
    setTodayAttendance(att);
    setAnnouncements(ann);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  const markedToday = todayAttendance.length;
  const presentToday = todayAttendance.filter((r) => r.status === "present" || r.status === "late").length;
  const attendancePct = markedToday > 0 ? Math.round((presentToday / markedToday) * 100) : null;

  const enrollmentByLevel = useMemo(() => {
    const counts = {};
    Object.keys(LEVEL_LABELS).forEach((lvl) => (counts[lvl] = 0));
    students.forEach((s) => {
      const lvl = LEVEL_GROUP_BY_CLASS[baseClassId(s.class_id)] || "kg";
      counts[lvl] = (counts[lvl] || 0) + 1;
    });
    return counts;
  }, [students]);

  const maxLevelCount = Math.max(1, ...Object.values(enrollmentByLevel));

  // Recent activity — built from the two timestamped signals already
  // available (new admissions, sent announcements) rather than a
  // dedicated activity log, which the schema doesn't have yet.
  const recentActivity = useMemo(() => {
    const admissionEvents = students
      .filter((s) => s.created_at)
      .map((s) => ({
        type: "admission",
        text: `${s.name} was admitted`,
        detail: schoolClasses.find((c) => c.id === s.class_id)?.name || s.class_id,
        at: s.created_at,
      }));
    const announcementEvents = announcements.map((a) => ({
      type: "announcement",
      text: `Announcement sent: "${a.title}"`,
      detail: a.class_id ? schoolClasses.find((c) => c.id === a.class_id)?.name || a.class_id : "Whole school",
      at: a.created_at,
    }));
    return [...admissionEvents, ...announcementEvents]
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 8);
  }, [students, announcements, schoolClasses]);

  if (loading) return <div className="text-stone-400 text-sm">Loading…</div>;

  return (
    <div className="space-y-4">
      
        <section>
  <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
    <h2 className="font-semibold text-stone-800">Welcome back</h2>
    <span className="text-sm font-medium text-blue-800 bg-blue-50 px-3 py-1 rounded-full">
      {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
    </span>
  </div>
  <p className="text-sm text-stone-500 mb-4">
    {school.name} — {school.academic_year} · {school.current_term}
  </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg border border-stone-200 p-4">
            <div className="flex items-center gap-2 text-stone-500 text-xs mb-1">
              <Users size={14} /> Students
            </div>
            <div className="text-2xl font-bold text-blue-900">{students.length}</div>
          </div>
          <div className="bg-white rounded-lg border border-stone-200 p-4">
            <div className="flex items-center gap-2 text-stone-500 text-xs mb-1">
              <UserCog size={14} /> Teachers
            </div>
            <div className="text-2xl font-bold text-blue-900">{teachers.length}</div>
          </div>
          <div className="bg-white rounded-lg border border-stone-200 p-4">
            <div className="flex items-center gap-2 text-stone-500 text-xs mb-1">
              <BarChart3 size={14} /> Classes
            </div>
            <div className="text-2xl font-bold text-blue-900">{schoolClasses.length}</div>
          </div>
          <div className="bg-white rounded-lg border border-stone-200 p-4">
            <div className="flex items-center gap-2 text-stone-500 text-xs mb-1">
              <CalendarCheck size={14} /> Attendance today
            </div>
            <div className="text-2xl font-bold text-blue-900">{attendancePct !== null ? `${attendancePct}%` : "—"}</div>
            <div className="text-[10px] text-stone-400 mt-0.5">
              {markedToday > 0 ? `${presentToday} of ${markedToday} marked present/late` : "No attendance marked yet today"}
            </div>
          </div>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-4">
       <div className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
  <h3 className="font-semibold text-stone-800 mb-3 text-sm">Enrollment by level</h3>
  <div className="flex items-end justify-between gap-3 h-40 px-1">
    {Object.entries(LEVEL_LABELS).map(([lvl, label]) => {
      const count = enrollmentByLevel[lvl] || 0;
      const pct = Math.max(4, (count / maxLevelCount) * 100);
      return (
        <div key={lvl} className="flex-1 flex flex-col items-center h-full justify-end">
          <span className="text-xs font-semibold text-blue-900 mb-1">{count}</span>
          <div className="w-full bg-stone-100 rounded-t-md overflow-hidden flex items-end" style={{ height: "100%" }}>
            <div className="w-full bg-blue-700 rounded-t-md transition-all" style={{ height: `${pct}%` }} />
          </div>
          <span className="text-[10px] text-stone-500 mt-1.5 text-center leading-tight">{label}</span>
        </div>
      );
    })}
  </div>
</div>

        <div className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h3 className="font-semibold text-stone-800 mb-3 text-sm">Recent activity</h3>
          {recentActivity.length === 0 ? (
            <p className="text-stone-400 text-sm">Nothing to show yet — activity will appear here as students are admitted and announcements are sent.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {recentActivity.map((ev, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center flex-shrink-0 ${ev.type === "admission" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
                    {ev.type === "admission" ? <UserPlus size={12} /> : <Megaphone size={12} />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-stone-700 truncate">{ev.text}</p>
                    <p className="text-[10px] text-stone-400">
                      {ev.detail} · {timeAgo(ev.at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      <StyleHelpers />
    </div>
  );
}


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
  const [classStreams, setClassStreams] = useState(school.class_streams || {});
  const [savingStreams, setSavingStreams] = useState(false);
  const [newSubject, setNewSubject] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingCrest, setUploadingCrest] = useState(false);
  const [code, setCode] = useState(school.school_code);
  const [locLat, setLocLat] = useState(school.location_lat ?? "");
const [locLng, setLocLng] = useState(school.location_lng ?? "");
const [geofenceRadius, setGeofenceRadius] = useState(school.geofence_radius_m ?? 150);
const [locatingSchool, setLocatingSchool] = useState(false);
const [savingLocation, setSavingLocation] = useState(false);
const [conductAutofillMode, setConductAutofillMode] = useState(school.conduct_autofill_mode || "manual");
const [savingConductMode, setSavingConductMode] = useState(false);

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
const saveConductMode = async () => {
  setSavingConductMode(true);
  try {
    await api.updateSchool(school.id, { conduct_autofill_mode: conductAutofillMode });
    await refreshSchool();
    showToast("Saved");
  } catch (err) {
    alert(err.message);
  } finally {
    setSavingConductMode(false);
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

  const saveStreams = async () => {
    setSavingStreams(true);
    try {
      await api.updateSchool(school.id, { class_streams: classStreams });
      await refreshSchool();
      showToast("Streams saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingStreams(false);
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
  const captureSchoolLocation = async () => {
  setLocatingSchool(true);
  try {
    const loc = await getCurrentLocation();
    if (!loc) {
      alert("Couldn't get your current location. Make sure location access is allowed for this site, then try again while standing at the school.");
      return;
    }
    setLocLat(loc.lat);
    setLocLng(loc.lng);
  } finally {
    setLocatingSchool(false);
  }
};

const saveLocation = async () => {
  setSavingLocation(true);
  try {
    await api.updateSchool(school.id, {
      location_lat: locLat === "" ? null : Number(locLat),
      location_lng: locLng === "" ? null : Number(locLng),
      geofence_radius_m: Number(geofenceRadius) || 150,
    });
    await refreshSchool();
    showToast("Attendance location saved");
  } catch (err) {
    alert(err.message);
  } finally {
    setSavingLocation(false);
  }
};

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">School code</h2>
        <p className="text-xs text-stone-500 mb-2">Share this with your teachers so they can join your school.</p>
        <div className="inline-block bg-blue-50 border border-blue-300 rounded-md px-4 py-2 text-xl font-bold tracking-widest text-blue-800">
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
{school.crest_url && (
  <button
    onClick={async () => {
      if (!confirm("Remove the school crest?")) return;
      try {
        await api.updateSchool(school.id, { crest_url: null });
        await refreshSchool();
        showToast("Crest removed");
      } catch (err) {
        alert(err.message);
      }
    }}
    className="text-xs text-red-600 hover:underline"
  >
    Remove crest
  </button>
)}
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

      <AcademicAssessmentSettings school={school} refreshSchool={refreshSchool} showToast={showToast} />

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
                  <span key={s} className="inline-flex items-center gap-1 bg-blue-50 text-blue-800 text-xs px-2 py-1 rounded-full border border-blue-200">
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
                <tr key={i} className="border-b border-stone-100 hover:bg-stone-50">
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
                <tr key={i} className="border-b border-stone-100 hover:bg-stone-50">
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
                jhsCoreSubjects.includes(s) ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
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

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Class streams</h2>
        <p className="text-xs text-stone-500 mb-3">
          For schools with more than one stream per class (e.g. Basic 1A, Basic 1B). Leave at 1 for classes with a
          single stream. Subjects, grading, and JHS core subjects stay shared across streams of the same class —
          only students, scores, timetable, and admissions are separated by stream.
        </p>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 mb-3">
          {DEFAULT_CLASSES.map((c) => {
            const count = Math.max(1, Math.min(5, Number(classStreams[c.id]) || 1));
            const preview = count > 1 ? Array.from({ length: count }, (_, i) => `${c.name}${"ABCDE"[i]}`).join(", ") : c.name;
            return (
              <div key={c.id} className="border border-stone-200 rounded-md p-2.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm text-stone-700">{c.name}</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    className="input w-16 py-1"
                    value={classStreams[c.id] ?? 1}
                    onChange={(e) => setClassStreams((s) => ({ ...s, [c.id]: Number(e.target.value) }))}
                  />
                </div>
                <p className="text-[11px] text-stone-400 truncate" title={preview}>
                  {preview}
                </p>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mb-3">
          If a class already has students and you change its stream count, existing students stay on their current
          class until you manually move them to the right stream (Students tab → Edit).
        </p>
        <button disabled={savingStreams} onClick={saveStreams} className="btn-primary disabled:opacity-50">
          {savingStreams ? "Saving…" : "Save streams"}
        </button>
      </section>
      <PromoteStudentsSection school={school} refreshSchool={refreshSchool} showToast={showToast} />
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
  <h2 className="font-semibold text-stone-800 mb-1">Attitude, Interest & Conduct defaults</h2>
  <p className="text-xs text-stone-500 mb-3">
    None of these can read a pupil's actual personality — every suggestion below is a starting point a teacher
    reviews and clicks to accept, never written automatically without approval. Choose whichever helps your
    teachers work fastest; they can always type a different value by hand regardless of this setting.
  </p>
  <div className="space-y-2 mb-3">
    <label className="flex items-start gap-2 text-sm cursor-pointer">
      <input type="radio" className="mt-1" checked={conductAutofillMode === "manual"} onChange={() => setConductAutofillMode("manual")} />
      <span>
        <strong>Manual entry</strong> — no suggestions, teachers pick every value themselves (safest, slowest).
      </span>
    </label>
    <label className="flex items-start gap-2 text-sm cursor-pointer">
      <input type="radio" className="mt-1" checked={conductAutofillMode === "carry_forward"} onChange={() => setConductAutofillMode("carry_forward")} />
      <span>
        <strong>Carry forward from last term</strong> — suggests whatever was recorded last term for that pupil.
        Good when traits rarely change term to term. Not available for Term 1 of a new year.
      </span>
    </label>
    <label className="flex items-start gap-2 text-sm cursor-pointer">
      <input type="radio" className="mt-1" checked={conductAutofillMode === "derived"} onChange={() => setConductAutofillMode("derived")} />
      <span>
        <strong>Auto-suggest from performance</strong> — Attitude is guessed from the pupil's average score this
        term, and Conduct from their attendance rate (mostly useful for flagging possible truancy). This is a rough
        proxy, not a real assessment — a well-behaved pupil having a hard academic term will get a misleading
        suggestion, so review these carefully. Interest is suggested from the pupil's clearly-best subject when one stands out (e.g. strong in Mathematics →
"Mathematics Only"); when no subject clearly stands out, it falls back to last term's recorded interest.
      </span>
    </label>
  </div>
  <button onClick={saveConductMode} disabled={savingConductMode} className="btn-primary disabled:opacity-50">
    {savingConductMode ? "Saving…" : "Save"}
  </button>
</section>

<section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
  <h2 className="font-semibold text-stone-800 mb-1">Attendance location (geofencing)</h2>
  <p className="text-xs text-stone-500 mb-3">
    Set your school's exact location so teacher clock-ins/outs can be checked against it. Anyone clocking in from
    further than the radius below will be flagged as "Off-site" on the Teacher Attendance tab — this is a strong
    deterrent and audit trail, not an unbeatable proof of location (phone GPS has some natural margin of error).
  </p>
  <div className="grid sm:grid-cols-3 gap-3 mb-3">
    <Field label="Latitude">
      <input className="input bg-stone-50" value={locLat} readOnly placeholder="Not set" />
    </Field>
    <Field label="Longitude">
      <input className="input bg-stone-50" value={locLng} readOnly placeholder="Not set" />
    </Field>
    <Field label="Allowed radius (meters)">
      <input type="number" min={20} className="input" value={geofenceRadius} onChange={(e) => setGeofenceRadius(e.target.value)} />
    </Field>
  </div>
  <div className="flex items-center gap-2 flex-wrap">
    <button type="button" onClick={captureSchoolLocation} disabled={locatingSchool} className="btn-secondary disabled:opacity-50">
      {locatingSchool ? "Locating…" : "Use my current location"}
    </button>
    <button onClick={saveLocation} disabled={savingLocation} className="btn-primary disabled:opacity-50">
      {savingLocation ? "Saving…" : "Save location"}
    </button>
  </div>
  <p className="text-xs text-stone-400 mt-2">
    Stand at your school and tap "Use my current location" to capture accurate coordinates, then Save.
  </p>
</section>

<StyleHelpers />

      
      <StyleHelpers />
    </div>
  );
}
function PromoteStudentsSection({ school, refreshSchool, showToast }) {
  const [newYear, setNewYear] = useState("");
  const [sourceTerm, setSourceTerm] = useState(school.current_term);
  const [computing, setComputing] = useState(false);
  const [preview, setPreview] = useState(null); // { rows: [{student, className, outcome, nextClassId}] }
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);

  const schoolClasses = useMemo(() => getSchoolClasses(school), [school]);

  const computePreview = async () => {
    if (!newYear.trim()) {
      alert("Enter the new academic year first (e.g. 2026/2027).");
      return;
    }
    setComputing(true);
    try {
      const allStudents = await api.fetchStudents(school.id);
      const records = await api.fetchRecords(school.id, school.academic_year, sourceTerm);
      const recordsMap = {};
      records.forEach((r) => { recordsMap[r.student_id] = r; });

      const overridesByClass = {};
      for (const c of schoolClasses) {
        const row = await api.fetchPromotionOverride(school.id, c.id, school.academic_year, sourceTerm);
        overridesByClass[c.id] = Boolean(row?.promote_all);
      }

      const rows = allStudents.map((s) => {
        const base = baseClassId(s.class_id);
        const suffix = s.class_id.length > base.length ? s.class_id.slice(base.length) : "";
        const subjects = school.class_subjects[base] || [];
        const rec = recordsMap[s.id];
        const percent = rec ? computeStudentPercent(rec, subjects) : null;
        const promoteAll = overridesByClass[s.class_id];
        const className = schoolClasses.find((c) => c.id === s.class_id)?.name || s.class_id;

        let outcome, nextClassId;
        if (percent === null && !promoteAll) {
          outcome = "no_data";
          nextClassId = s.class_id;
        } else if (promoteAll || percent >= (school.promotion_threshold ?? 40)) {
          const nextBase = NEXT_CLASS_ID[base];
          if (nextBase) {
            outcome = "promoted";
            nextClassId = nextBase + suffix;
          } else {
            outcome = "graduated"; // JHS3 with no next class
            nextClassId = null;
          }
        } else {
          outcome = "repeats";
          nextClassId = s.class_id;
        }

        return { student: s, className, percent, outcome, nextClassId };
      });

      setPreview({ rows });
    } catch (err) {
      alert(err.message);
    } finally {
      setComputing(false);
    }
  };

  const runPromotion = async () => {
    if (!confirm(
      `This will move ${preview.rows.filter((r) => r.outcome === "promoted").length} student(s) to their next class, ` +
      `graduate ${preview.rows.filter((r) => r.outcome === "graduated").length} JHS3 student(s), leave ` +
      `${preview.rows.filter((r) => r.outcome === "repeats").length} repeating, and flag ` +
      `${preview.rows.filter((r) => r.outcome === "no_data").length} with no data for manual review. ` +
      `The school's academic year will change to ${newYear} (Term 1). This cannot be easily undone. Continue?`
    )) return;

    setRunning(true);
    const outcomes = [];
    try {
      for (const row of preview.rows) {
        try {
          if (row.outcome === "promoted") {
            await api.updateStudent(row.student.id, { class_id: row.nextClassId });
          } else if (row.outcome === "graduated") {
            await api.markStudentLeft(row.student.id, { status: "graduated", left_date: todayISO(), left_reason: null, transferred_to: null });
          }
          // "repeats" and "no_data" — no change to class_id
          outcomes.push({ name: row.student.name, outcome: row.outcome, status: "ok" });
        } catch (err) {
          outcomes.push({ name: row.student.name, outcome: row.outcome, status: "failed", error: err.message });
        }
      }
      await api.updateSchool(school.id, { academic_year: newYear.trim(), current_term: "Term 1" });
      await refreshSchool();
      setResults(outcomes);
      showToast("Promotion complete");
    } catch (err) {
      alert(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <h2 className="font-semibold text-stone-800 mb-1">Promote Students & Start New Academic Year</h2>
      <p className="text-xs text-stone-500 mb-3">
        Run this once, at the end of the academic year. It reviews each student's average score for the term you
        pick below (or a school-wide "promote everyone" override, if set for their class), moves passing students to
        their next class, graduates passing JHS 3 students to Past Students, and leaves anyone below the promotion
        threshold in their current class to repeat. Students with no scores recorded are flagged for you to decide
        on manually — nothing is moved for them automatically.
      </p>
      <div className="grid sm:grid-cols-2 gap-3 mb-3">
        <Field label="Base promotion on this term's results">
          <select className="input" value={sourceTerm} onChange={(e) => setSourceTerm(e.target.value)}>
            {TERMS.map((t) => (<option key={t}>{t}</option>))}
          </select>
        </Field>
        <Field label="New academic year">
          <input className="input" value={newYear} onChange={(e) => setNewYear(e.target.value)} placeholder="e.g. 2026/2027" />
        </Field>
      </div>
      <button onClick={computePreview} disabled={computing} className="btn-secondary disabled:opacity-50">
        {computing ? "Calculating…" : "Preview promotion"}
      </button>

      {preview && !results && (
        <div className="mt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-center text-xs">
            <div className="bg-blue-50 rounded-md py-2">
              <div className="font-semibold text-blue-900">{preview.rows.filter((r) => r.outcome === "promoted").length}</div>
              <div className="text-stone-500">Promoted</div>
            </div>
            <div className="bg-amber-50 rounded-md py-2">
              <div className="font-semibold text-amber-800">{preview.rows.filter((r) => r.outcome === "graduated").length}</div>
              <div className="text-stone-500">Graduated</div>
            </div>
            <div className="bg-red-50 rounded-md py-2">
              <div className="font-semibold text-red-700">{preview.rows.filter((r) => r.outcome === "repeats").length}</div>
              <div className="text-stone-500">Repeats</div>
            </div>
            <div className="bg-stone-100 rounded-md py-2">
              <div className="font-semibold text-stone-700">{preview.rows.filter((r) => r.outcome === "no_data").length}</div>
              <div className="text-stone-500">No data</div>
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100 mb-3">
            {preview.rows.map((r) => (
              <div key={r.student.id} className="flex items-center justify-between px-3 py-1.5 text-xs">
                <span>{r.student.name} <span className="text-stone-400">({r.className})</span></span>
                <span className={
                  r.outcome === "promoted" ? "text-blue-700 font-medium" :
                  r.outcome === "graduated" ? "text-amber-700 font-medium" :
                  r.outcome === "repeats" ? "text-red-600 font-medium" : "text-stone-400"
                }>
                  {r.outcome === "no_data" ? "No data — review manually" : r.outcome}
                  {r.percent !== null && ` (${r.percent.toFixed(1)}%)`}
                </span>
              </div>
            ))}
          </div>
          <button onClick={runPromotion} disabled={running} className="btn-primary disabled:opacity-50">
            {running ? "Promoting…" : `Confirm & Promote ${preview.rows.length} Student(s)`}
          </button>
        </div>
      )}

      {results && (
        <div className="mt-4">
          <p className="text-sm text-blue-700 mb-2">Done — {school.academic_year} is now the current academic year.</p>
          <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100">
            {results.map((r, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-1.5 text-xs">
                <span>{r.name}</span>
                <span className={r.status === "ok" ? "text-blue-700" : "text-red-600"}>
                  {r.status === "ok" ? r.outcome : `Failed: ${r.error}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
/* ------------------------------------------------------------------ */
/* Academic Assessment Settings (part of Setup, admin only)             */
/* ------------------------------------------------------------------ */

function AcademicAssessmentSettings({ school, refreshSchool, showToast }) {
  const [scheme, setScheme] = useState(school.assessment_scheme || "50_50");
  const [components, setComponents] = useState(
    school.sba_components && school.sba_components.length
      ? school.sba_components
      : [
          { key: "assessment1", name: "Assessment 1", weight: 25, max_mark: 100 },
          { key: "assessment2", name: "Assessment 2", weight: 25, max_mark: 100 },
          { key: "assessment3", name: "Assessment 3", weight: 25, max_mark: 100 },
          { key: "assessment4", name: "Assessment 4", weight: 25, max_mark: 100 },
        ]
  );
  const [allowOverride, setAllowOverride] = useState(Boolean(school.allow_manual_score_override));
  const [confirmingScheme, setConfirmingScheme] = useState(null); // scheme key pending confirmation
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const totalWeight = components.reduce((sum, c) => sum + Number(c.weight || 0), 0);

  const updateComponent = (idx, field, value) => {
    setComponents((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: field === "name" ? value : Number(value) } : c)));
  };

  const addComponent = () => {
    const n = components.length + 1;
    setComponents((prev) => [...prev, { key: `component${Date.now()}`, name: `Component ${n}`, weight: 0, max_mark: 100 }]);
  };

  const removeComponent = (idx) => {
    if (components.length <= 1) return; // at least one component must exist
    setComponents((prev) => prev.filter((_, i) => i !== idx));
  };

  const requestSchemeChange = (newScheme) => {
    if (newScheme === scheme) return;
    setConfirmingScheme(newScheme);
  };

  const confirmSchemeChange = async () => {
    setScheme(confirmingScheme);
    setConfirmingScheme(null);
    // Applying the scheme itself is a separate explicit "Save" below — this
    // just updates local state so the person can see the new weights before
    // committing. Nothing is written to the database until they hit Save.
  };

  const save = async () => {
    setError("");
    const validation = validateSbaComponents(components);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setSaving(true);
    try {
      await api.updateSchool(school.id, {
        assessment_scheme: scheme,
        sba_components: components,
        allow_manual_score_override: allowOverride,
      });
      await refreshSchool();
      showToast("Assessment settings saved");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <h2 className="font-semibold text-stone-800 mb-1">Assessment System</h2>
      <p className="text-xs text-stone-500 mb-4">Choose how your school calculates final results.</p>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        {Object.entries(ASSESSMENT_SCHEMES).map(([key, s]) => (
          <button
            key={key}
            type="button"
            onClick={() => requestSchemeChange(key)}
            className={`text-left rounded-lg border p-4 transition-colors ${
              scheme === key ? "border-blue-500 bg-blue-50 ring-1 ring-blue-300" : "border-stone-200 hover:border-blue-300"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                  scheme === key ? "bg-blue-600 border-blue-600" : "border-stone-300"
                }`}
              >
                {scheme === key && <CheckCircle2 size={12} className="text-white" />}
              </span>
              <span className="font-medium text-stone-800">{s.label}</span>
            </div>
            <p className="text-xs text-stone-500 ml-6">
              SBA / Internal Assessment: {s.sbaWeight}% · Examination: {s.examWeight}%
            </p>
          </button>
        ))}
      </div>

      <div className="border-t border-stone-100 pt-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-stone-800">SBA / Internal Assessment components</h3>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${Math.abs(totalWeight - 100) < 0.01 ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"}`}>
            Total: {totalWeight}%
          </span>
        </div>
        <p className="text-xs text-stone-500 mb-3">
          Define which activities contribute to the SBA score and how much each is worth. Weights must total 100%.
        </p>
        <div className="space-y-2 mb-3">
          {components.map((c, i) => (
            <div key={c.key} className="flex items-center gap-2 border border-stone-200 rounded-md p-2">
              <input
                className="input flex-1 min-w-[120px] py-1"
                value={c.name}
                onChange={(e) => updateComponent(i, "name", e.target.value)}
                placeholder="Component name"
              />
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="input w-24 py-1"
                  value={c.weight}
                  onChange={(e) => updateComponent(i, "weight", e.target.value)}
                />
                <span className="text-xs text-stone-400">% weight</span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  className="input w-24 py-1"
                  value={c.max_mark}
                  onChange={(e) => updateComponent(i, "max_mark", e.target.value)}
                />
                <span className="text-xs text-stone-400">max mark</span>
              </div>
              <button onClick={() => removeComponent(i)} disabled={components.length <= 1} className="text-red-500 hover:text-red-700 disabled:opacity-30 p-1">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <button onClick={addComponent} className="btn-secondary text-xs flex items-center gap-1">
          <Plus size={14} /> Add component
        </button>
      </div>

      <div className="border-t border-stone-100 pt-4 mb-4">
        <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
          <input type="checkbox" checked={allowOverride} onChange={(e) => setAllowOverride(e.target.checked)} />
          Allow teachers to manually override the calculated final score
        </label>
        <p className="text-xs text-stone-500 mt-1 ml-6">Off by default — final scores are calculated automatically and cannot be hand-edited.</p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2 mb-3">{error}</div>}

      <button onClick={save} disabled={saving} className="btn-primary disabled:opacity-50">
        {saving ? "Saving…" : "Save assessment settings"}
      </button>

      {confirmingScheme &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-sm p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-2">Change assessment scheme?</h3>
              <p className="text-sm text-stone-600 mb-4">
                Changing the assessment scheme will apply to future assessment periods. Previous results will retain
                the calculation scheme used when they were created.
              </p>
              <div className="flex gap-2">
                <button onClick={confirmSchemeChange} className="btn-primary flex-1">
                  Confirm
                </button>
                <button onClick={() => setConfirmingScheme(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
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
  const teacherTabClasses = useMemo(() => getSchoolClasses(school), [school]);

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
      <h2 className="font-semibold text-stone-800 mb-1">Staff ({teachers.length})</h2>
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
                    t.active ? "border-blue-300 bg-blue-50 text-blue-700" : "border-red-300 bg-red-50 text-red-700"
                  }`}
                >
                  {t.active ? "Active" : "Disabled"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {teacherTabClasses.map((c) => {
                  const assignment = myAssignments.find((a) => a.class_id === c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => toggleClass(t.id, c.id)}
                      className={`text-xs px-2.5 py-1 rounded-full border ${
                        assignment ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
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
                    const className = teacherTabClasses.find((c) => c.id === a.class_id)?.name;
                    return (
                      <button
                        key={a.id}
                        onClick={() => setExpandedKey(expandedKey === key ? null : key)}
                        className="text-xs text-blue-700 hover:underline"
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
                const className = teacherTabClasses.find((c) => c.id === a.class_id)?.name;
                const subjectsForClass = school.class_subjects[baseClassId(a.class_id)] || [];
                return (
                  <div key={a.id} className="animate-expandIn mt-2 bg-stone-50 rounded-md p-3">
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                      <p className="text-xs font-medium text-stone-700">Subjects in {className}</p>
                      <button
                        onClick={() => makeClassTeacher(a)}
                        className={`text-xs px-2.5 py-1 rounded-full border ${
                          a.is_class_teacher ? "bg-amber-400 border-amber-400 text-blue-950" : "bg-white border-stone-300 text-stone-600 hover:border-amber-400"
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
                              ? "bg-blue-700 text-white border-blue-700"
                              : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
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
/* Teacher attendance — self clock-in/out widget                        */
/* ------------------------------------------------------------------ */

function AttendanceClockCard({ school, profile, showToast }) {
  const [todayRecord, setTodayRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const rows = await api.fetchTeacherAttendanceForDate(school.id, todayISO());
    setTodayRecord(rows.find((r) => r.teacher_id === profile.id) || null);
    setLoading(false);
  }, [school.id, profile.id]);

  useEffect(() => {
    load();
  }, [load]);

 const clockIn = async () => {
    setBusy(true);
    try {
      const loc = await getCurrentLocation();
      let distanceM = null;
      if (loc && school.location_lat != null && school.location_lng != null) {
        distanceM = distanceMeters(loc.lat, loc.lng, school.location_lat, school.location_lng);
      }
     const row = await api.checkInTeacher({
        schoolId: school.id,
        teacherId: profile.id,
        expectedStartTime: school.teacher_expected_start_time,
        lat: loc?.lat,
        lng: loc?.lng,
        distanceM,
      });
      setTodayRecord(row);
      if (!loc) {
        showToast("Checked in — turn on Location Services to verify you're on-site");
      } else if (distanceM !== null && school.geofence_radius_m && distanceM > school.geofence_radius_m) {
        showToast(`Checked in — you seem ${distanceM}m from school`);
      } else {
        showToast(row.status === "late" ? "Checked in — marked late" : "Checked in");
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const clockOut = async () => {
    setBusy(true);
    try {
      const loc = await getCurrentLocation();
      let distanceM = null;
      if (loc && school.location_lat != null && school.location_lng != null) {
        distanceM = distanceMeters(loc.lat, loc.lng, school.location_lat, school.location_lng);
      }
      const row = await api.checkOutTeacher({ teacherId: profile.id, lat: loc?.lat, lng: loc?.lng, distanceM });
      setTodayRecord(row);
      showToast("Checked out");
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };
  if (loading) return null;

  return (
    <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <h2 className="font-semibold text-stone-800 mb-1">My attendance today</h2>
      <p className="text-xs text-stone-500 mb-4">
        {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
      </p>
      {todayRecord ? (
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-500">Checked in</span>
            <span className="font-medium text-stone-800 flex items-center gap-2">
              {todayRecord.check_in_time
                ? new Date(todayRecord.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : "—"}
              {todayRecord.status === "late" && (
                <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">Late</span>
              )}
            </span>
          </div>
          {todayRecord.check_out_time && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-stone-500">Checked out</span>
              <span className="font-medium text-stone-800">
                {new Date(todayRecord.check_out_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-stone-400 mb-4">You haven't checked in yet today.</p>
      )}
      <div className="flex gap-2">
        {!todayRecord?.check_in_time && (
          <button onClick={clockIn} disabled={busy} className="btn-primary flex-1 disabled:opacity-50">
            {busy ? "…" : "Clock in"}
          </button>
        )}
        {todayRecord?.check_in_time && !todayRecord.check_out_time && (
          <button onClick={clockOut} disabled={busy} className="btn-secondary flex-1 disabled:opacity-50">
            {busy ? "…" : "Clock out"}
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Teacher attendance tab (admin only) — monitoring dashboard            */
/* ------------------------------------------------------------------ */

function TeacherAttendanceTab({ school, refreshSchool, showToast }) {
  const [mode, setMode] = useState("daily"); // daily | summary
  
  const [date, setDate] = useState(todayISO());
  const [rangeStart, setRangeStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [rangeEnd, setRangeEnd] = useState(todayISO());
  const [teachers, setTeachers] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [registerPreviewOpen, setRegisterPreviewOpen] = useState(false);
  const [expectedStartTime, setExpectedStartTime] = useState((school.teacher_expected_start_time || "07:30:00").slice(0, 5));
  const [savingSetting, setSavingSetting] = useState(false);

  const loadDaily = useCallback(async () => {
  setLoading(true);
  const [t, a, r] = await Promise.all([api.fetchTeachers(school.id), api.fetchAdmins(school.id), api.fetchTeacherAttendanceForDate(school.id, date)]);
  setTeachers([...t, ...a]);
  setRecords(r);
  setLoading(false);
}, [school.id, date]);

  const loadSummary = useCallback(async () => {
  setLoading(true);
  const [t, a, r] = await Promise.all([api.fetchTeachers(school.id), api.fetchAdmins(school.id), api.fetchTeacherAttendanceRange(school.id, rangeStart, rangeEnd)]);
  setTeachers([...t, ...a]);
  setRecords(r);
  setLoading(false);
}, [school.id, rangeStart, rangeEnd]);

  useEffect(() => {
    if (mode === "daily") loadDaily();
    else loadSummary();
  }, [mode, loadDaily, loadSummary]);

  const recordFor = (teacherId) => records.find((r) => r.teacher_id === teacherId);

  const markStatus = async (teacherId, status) => {
    const rec = recordFor(teacherId);
    try {
      await api.upsertTeacherAttendance({
        school_id: school.id,
        teacher_id: teacherId,
        attendance_date: date,
        status,
        check_in_time: status === "absent" ? null : rec?.check_in_time || new Date().toISOString(),
        check_out_time: rec?.check_out_time || null,
      });
      await loadDaily();
    } catch (err) {
      alert(err.message);
    }
  };

  const saveExpectedStartTime = async () => {
    setSavingSetting(true);
    try {
      await api.updateSchool(school.id, { teacher_expected_start_time: expectedStartTime });
      await refreshSchool();
      showToast("Saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingSetting(false);
    }
  };

  const summaryByTeacher = useMemo(() => {
    if (mode !== "summary") return [];
    return teachers.map((t) => {
      const rows = records.filter((r) => r.teacher_id === t.id);
      return {
        teacher: t,
        present: rows.filter((r) => r.status === "present").length,
        late: rows.filter((r) => r.status === "late").length,
        absent: rows.filter((r) => r.status === "absent").length,
        total: rows.length,
      };
    });
  }, [teachers, records, mode]);

  const registerByDate = useMemo(() => {
    if (mode !== "summary") return [];
    const dates = Array.from(new Set(records.map((r) => r.attendance_date))).sort();
    return dates.map((d) => ({
      date: d,
      rows: records
        .filter((r) => r.attendance_date === d)
        .map((r) => ({ ...r, teacher: teachers.find((t) => t.id === r.teacher_id) }))
        .sort((a, b) => (a.teacher?.full_name || "").localeCompare(b.teacher?.full_name || "")),
    }));
  }, [records, teachers, mode]);
  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Teacher attendance</h2>
        <p className="text-xs text-stone-500 mb-3">
          Monitor when teachers arrive each day. Teachers check themselves in/out from their My Account page — you
          can also mark or correct attendance manually below.
        </p>
        <div className="flex gap-2 mb-3">
          <button onClick={() => setMode("daily")} className={mode === "daily" ? "btn-primary" : "btn-secondary"}>
            Daily
          </button>
          <button onClick={() => setMode("summary")} className={mode === "summary" ? "btn-primary" : "btn-secondary"}>
            Summary
          </button>
        </div>
        <div className="flex items-end gap-3 flex-wrap">
          {mode === "daily" ? (
            <Field label="Date">
              <input type="date" className="input" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
            </Field>
          ) : (
            <>
              <Field label="From">
                <input type="date" className="input" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} />
              </Field>
              <Field label="To">
                <input type="date" className="input" value={rangeEnd} max={todayISO()} onChange={(e) => setRangeEnd(e.target.value)} />
              </Field>
            </>
          )}
          <Field label="Expected start time">
            <input type="time" className="input" value={expectedStartTime} onChange={(e) => setExpectedStartTime(e.target.value)} />
          </Field>
          <button onClick={saveExpectedStartTime} disabled={savingSetting} className="btn-secondary disabled:opacity-50">
            {savingSetting ? "Saving…" : "Save"}
          </button>
        </div>
        <p className="text-xs text-stone-400 mt-2">A check-in after this time is automatically marked "late".</p>
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : mode === "daily" ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-3">
            {teachers.length} teacher(s) — {date}
          </h2>
          <div className="space-y-2">
            {teachers.map((t) => {
              const rec = recordFor(t.id);
              return (
                <div key={t.id} className="flex items-center justify-between border border-stone-200 rounded-md px-3 py-2 flex-wrap gap-2">
                  <div>
                    <div className="text-sm font-medium text-stone-800">{t.full_name || t.email}</div>
                    <div className="text-xs text-stone-500">
  {rec?.check_in_time
    ? `In: ${new Date(rec.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Not checked in"}
  {rec?.check_out_time && ` · Out: ${new Date(rec.check_out_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
  {rec?.check_in_distance_m != null && school.geofence_radius_m && (
    rec.check_in_distance_m > school.geofence_radius_m ? (
      <span className="ml-2 text-red-600 font-medium">⚠ {rec.check_in_distance_m}m from school</span>
    ) : (
      <span className="ml-2 text-blue-700">✓ On-site</span>
    )
  )}
  {rec?.check_in_time && rec?.check_in_distance_m == null && (
    <span className="ml-2 text-stone-400">location unavailable</span>
  )}
</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {rec && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                          rec.status === "present"
                            ? "bg-blue-50 text-blue-700"
                            : rec.status === "late"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {rec.status}
                      </span>
                    )}
                    <div className="flex gap-1">
                      {["present", "late", "absent"].map((s) => (
                        <button
                          key={s}
                          onClick={() => markStatus(t.id, s)}
                          className={`text-xs px-2 py-1 rounded-full border capitalize ${
                            rec?.status === s ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
            {teachers.length === 0 && <p className="text-stone-400 text-sm">No teachers yet.</p>}
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
  <h2 className="font-semibold text-stone-800">
    Summary — {rangeStart} to {rangeEnd}
  </h2>
  <button onClick={() => setRegisterPreviewOpen(true)} className="btn-secondary text-xs flex items-center gap-2">
    <Printer size={14} /> Print register (with signatures)
  </button>
</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Teacher</th>
                  <th className="py-2 pr-2">Present</th>
                  <th className="py-2 pr-2">Late</th>
                  <th className="py-2 pr-2">Absent</th>
                  <th className="py-2 pr-2">Days recorded</th>
                </tr>
              </thead>
              <tbody>
                {summaryByTeacher.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-stone-400">
                      No data for this range.
                    </td>
                  </tr>
                )}
                {summaryByTeacher.map(({ teacher, present, late, absent, total }) => (
                  <tr key={teacher.id} className="border-b border-stone-100">
                    <td className="py-1.5 pr-2">{teacher.full_name || teacher.email}</td>
                    <td className="py-1.5 pr-2 text-blue-700">{present}</td>
                    <td className="py-1.5 pr-2 text-amber-700">{late}</td>
                    <td className="py-1.5 pr-2 text-red-600">{absent}</td>
                    <td className="py-1.5 pr-2">{total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
          {registerPreviewOpen &&
        createPortal(
          <div className="animate-modalBackdrop print-modal-wrapper fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-4xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">Attendance Register — {rangeStart} to {rangeEnd}</h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setRegisterPreviewOpen(false)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4 space-y-6">
                <h2 className="font-semibold text-stone-800 text-center mb-2">{school.name} — Staff Attendance Register</h2>
                {registerByDate.map((day) => (
                  <div key={day.date} className="report-page bg-white border border-stone-200 mx-auto" style={{ maxWidth: "210mm", padding: "8mm", boxSizing: "border-box" }}>
                    <h3 className="font-semibold text-stone-800 mb-2">
                      {new Date(day.date).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                    </h3>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-blue-900 text-white text-left">
                          <th className="p-1.5 border border-blue-900">Teacher</th>
                          <th className="p-1.5 border border-blue-900 text-center">Time In</th>
                          <th className="p-1.5 border border-blue-900 text-center">Time Out</th>
                          <th className="p-1.5 border border-blue-900 text-center">Status</th>
                          <th className="p-1.5 border border-blue-900 text-center">Location</th>
                          <th className="p-1.5 border border-blue-900 text-center">Signature</th>
                        </tr>
                      </thead>
                      <tbody>
                        {day.rows.map((r) => (
                          <tr key={r.id} className="even:bg-stone-50">
                            <td className="p-1.5 border border-stone-300">{r.teacher?.full_name || r.teacher?.email || "—"}</td>
                            <td className="p-1.5 border border-stone-300 text-center">
                              {r.check_in_time ? new Date(r.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </td>
                            <td className="p-1.5 border border-stone-300 text-center">
                              {r.check_out_time ? new Date(r.check_out_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </td>
                           <td className="p-1.5 border border-stone-300 text-center capitalize">{r.status}</td>
<td className="p-1.5 border border-stone-300 text-center">
  {r.check_in_distance_m == null
    ? "—"
    : r.check_in_distance_m > (school.geofence_radius_m || 150)
    ? `⚠ ${r.check_in_distance_m}m away`
    : "On-site"}
</td>
<td className="p-1.5 border border-stone-300 text-center">
  {r.teacher?.signature_url ? (
                                <img src={r.teacher.signature_url} alt="Signature" className="h-6 mx-auto object-contain" />
                              ) : (
                                <span className="text-stone-300">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {day.rows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="p-2 text-center text-stone-400 border border-stone-300">
                              No records
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My Account tab (both admin and teacher)                              */
/* ------------------------------------------------------------------ */

function AccountTab({ school, profile, reloadProfile, showToast }) {
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState(profile.full_name || "");
  const [savingName, setSavingName] = useState(false);
  const [newEmail, setNewEmail] = useState(profile.email || "");
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailRequestSent, setEmailRequestSent] = useState(false);
  const [emailError, setEmailError] = useState("");

  useEffect(() => {
    setName(profile.full_name || "");
  }, [profile.full_name]);

  useEffect(() => {
    setNewEmail(profile.email || "");
  }, [profile.email]);

  const saveName = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingName(true);
    try {
      await api.updateOwnName(profile.id, name.trim());
      await reloadProfile();
      showToast("Name updated");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingName(false);
    }
  };

  const changeEmail = async (e) => {
    e.preventDefault();
    setEmailError("");
    setEmailRequestSent(false);
    if (!newEmail.trim() || newEmail.trim() === profile.email) return;
    setSavingEmail(true);
    try {
      await api.requestEmailChange(newEmail.trim());
      setEmailRequestSent(true);
    } catch (err) {
      setEmailError(err.message || "Could not start the email change.");
    } finally {
      setSavingEmail(false);
    }
  };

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
    <div className="max-w-xl space-y-4">
      <AttendanceClockCard school={school} profile={profile} showToast={showToast} />
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">My details</h2>
        <p className="text-xs text-stone-500 mb-4">Fix a typo from registration, or update your name anytime.</p>
        <form onSubmit={saveName} className="space-y-3">
          <Field label="Full name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <button type="submit" disabled={savingName} className="btn-primary disabled:opacity-50">
            {savingName ? "Saving…" : "Save name"}
          </button>
        </form>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Login email</h2>
        <p className="text-xs text-stone-500 mb-4">
          Current: <span className="font-medium text-stone-700">{profile.email}</span>. Changing this sends a
          confirmation link to the new address — the change only takes effect once you click it.
        </p>
        {emailError && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2 mb-3">{emailError}</div>}
        {emailRequestSent ? (
          <p className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
            Confirmation link sent to {newEmail.trim()} — check that inbox (and spam folder) to finish the change.
            Your login email stays as {profile.email} until then.
          </p>
        ) : (
          <form onSubmit={changeEmail} className="space-y-3">
            <Field label="New email">
              <input type="email" required className="input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </Field>
            <button type="submit" disabled={savingEmail || newEmail.trim() === profile.email} className="btn-primary disabled:opacity-50">
              {savingEmail ? "Sending…" : "Change email"}
            </button>
          </form>
        )}
      </section>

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
/* Fees & Finance                                                       */
/* ------------------------------------------------------------------ */

function FeesTab({ school, classes, plans,year, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [term, setTerm] = useState(school.current_term);
  const [mode, setMode] = useState("structure"); // structure | payments
  const [feeItems, setFeeItems] = useState([]);
  const [students, setStudents] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newItem, setNewItem] = useState({ name: "", amount: "" });
  const [copying, setCopying] = useState(false);
  const [expandedStudent, setExpandedStudent] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: "", method: "Cash", reference: "", paid_on: todayISO() });

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const [items, allStudents, allPayments] = await Promise.all([
      api.fetchFeeItems(school.id, classId, year, term),
      api.fetchStudents(school.id),
      api.fetchFeePayments(school.id, year, term),
    ]);
    setFeeItems(items);
    setStudents(allStudents.filter((s) => s.class_id === classId));
    setPayments(allPayments);
    setLoading(false);
  }, [school.id, classId, year, term]);

  useEffect(() => {
    load();
  }, [load]);

  const totalOwedPerStudent = feeItems.reduce((sum, i) => sum + Number(i.amount), 0);

  const paidByStudent = useMemo(() => {
    const map = {};
    payments.forEach((p) => {
      map[p.student_id] = (map[p.student_id] || 0) + Number(p.amount);
    });
    return map;
  }, [payments]);

  const addItem = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || newItem.amount === "") return;
    try {
      await api.addFeeItem({ school_id: school.id, class_id: classId, academic_year: year, term, name: newItem.name, amount: Number(newItem.amount) });
      setNewItem({ name: "", amount: "" });
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const removeItem = async (id) => {
    if (!confirm("Remove this fee item for this class/term?")) return;
    try {
      await api.deleteFeeItem(id);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const copyToAll = async () => {
    if (!confirm(`Copy these ${feeItems.length} fee item(s) to every other class for ${term}, ${year}? This adds to any items those classes already have — it won't remove or overwrite anything.`))
      return;
    setCopying(true);
    try {
      await api.copyFeeItemsToAllClasses(
        school.id,
        classId,
        year,
        term,
        classes.map((c) => c.id)
      );
      showToast("Copied to all classes");
    } catch (err) {
      alert(err.message);
    } finally {
      setCopying(false);
    }
  };

  const openPaymentForm = (studentId) => {
    setExpandedStudent(expandedStudent === studentId ? null : studentId);
    setPaymentForm({ amount: "", method: "Cash", reference: "", paid_on: todayISO() });
  };

  const recordPayment = async (studentId) => {
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) return;
    try {
      await api.addFeePayment({
        school_id: school.id,
        student_id: studentId,
        academic_year: year,
        term,
        amount: Number(paymentForm.amount),
        method: paymentForm.method,
        reference: paymentForm.reference,
        paid_on: paymentForm.paid_on,
      });
      showToast("Payment recorded");
      setExpandedStudent(null);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const removePayment = async (id) => {
    if (!confirm("Delete this payment record?")) return;
    try {
      await api.deleteFeePayment(id);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const [sendingStatementFor, setSendingStatementFor] = useState("");
  const emailStatement = async (student) => {
    if (!student.guardian_email) return;
    if (!api.schoolCanSendEmail(school, plans)) {
      alert("Emailing fee statements isn't included in your current plan. Upgrade from the Billing tab to enable this.");
      return;
    }
    setSendingStatementFor(student.id);
    try {
      const studentPayments = payments.filter((p) => p.student_id === student.id);
      const paid = paidByStudent[student.id] || 0;
      const html = buildFeeStatementEmailHtml({
        school,
        student,
        className: classes.find((c) => c.id === classId)?.name || classId,
        term,
        year,
        feeItems,
        payments: studentPayments,
        owed: totalOwedPerStudent,
        paid,
        balance: totalOwedPerStudent - paid,
      });
      await api.sendReportEmail({ to: student.guardian_email, subject: `${student.name}'s Fee Statement — ${term} ${year} — ${school.name}`, html });
      showToast("Statement emailed");
    } catch (err) {
      alert(err.message);
    } finally {
      setSendingStatementFor("");
    }
  };
  const [academicYears, setAcademicYears] = useState([school.academic_year]);
useEffect(() => {
  api.fetchDistinctAcademicYears(school.id).then((years) => {
    setAcademicYears(Array.from(new Set([school.academic_year, ...years])));
  });
}, [school.id, school.academic_year]);

  const [bulkEmailRun, setBulkEmailRun] = useState(null); // { total, results: [] } | null
  const studentsWithEmail = students.filter((s) => s.guardian_email);
  const emailAllStatements = async () => {
    if (studentsWithEmail.length === 0) return;
    if (!api.schoolCanSendEmail(school, plans)) {
      alert("Emailing fee statements isn't included in your current plan. Upgrade from the Billing tab to enable this.");
      return;
    }
    if (!confirm(`Email fee statements to ${studentsWithEmail.length} guardian(s) now?`)) return;
    setBulkEmailRun({ total: studentsWithEmail.length, results: [] });
    for (const s of studentsWithEmail) {
      try {
        const studentPayments = payments.filter((p) => p.student_id === s.id);
        const paid = paidByStudent[s.id] || 0;
        const html = buildFeeStatementEmailHtml({
          school,
          student: s,
          className: classes.find((c) => c.id === classId)?.name || classId,
          term,
          year,
          feeItems,
          payments: studentPayments,
          owed: totalOwedPerStudent,
          paid,
          balance: totalOwedPerStudent - paid,
        });
        await api.sendReportEmail({ to: s.guardian_email, subject: `${s.name}'s Fee Statement — ${term} ${year} — ${school.name}`, html });
        setBulkEmailRun((prev) => ({ ...prev, results: [...prev.results, { name: s.name, status: "sent" }] }));
      } catch (err) {
        setBulkEmailRun((prev) => ({ ...prev, results: [...prev.results, { name: s.name, status: "failed", error: err.message }] }));
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  };

  // Printable fallback for guardians with no email on file — mirrors the
  // "Print those without email" flow already used on the Report Cards tab.
  const [printSelected, setPrintSelected] = useState([]);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const studentsWithoutEmail = useMemo(() => students.filter((s) => !s.guardian_email), [students]);

  const printMissingEmail = () => {
    setPrintSelected(studentsWithoutEmail.map((s) => s.id));
    setPrintPreviewOpen(true);
  };

  const totalExpected = students.length * totalOwedPerStudent;
  const totalCollected = students.reduce((sum, s) => sum + (paidByStudent[s.id] || 0), 0);

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="grid sm:grid-cols-3 gap-3">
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
            <select className="input" value={year} onChange={(e) => setYear(e.target.value)}>
              {academicYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setMode("structure")} className={mode === "structure" ? "btn-primary" : "btn-secondary"}>
          Fee structure
        </button>
        <button onClick={() => setMode("payments")} className={mode === "payments" ? "btn-primary" : "btn-secondary"}>
          Payments
        </button>
      </div>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : mode === "structure" ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-1">
            Fee items — {classes.find((c) => c.id === classId)?.name}, {term} {year}
          </h2>
          <p className="text-xs text-stone-500 mb-3">Every student in this class is expected to pay the sum of these items for this term.</p>
          <div className="space-y-2 mb-3">
            {feeItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between border border-stone-200 rounded-md px-3 py-2">
                <span className="text-sm text-stone-700">{item.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">GHS {Number(item.amount).toFixed(2)}</span>
                  <button onClick={() => removeItem(item.id)} className="text-red-600 hover:underline text-xs">
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {feeItems.length === 0 && <p className="text-stone-400 text-sm">No fee items set for this class/term yet.</p>}
          </div>
          {feeItems.length > 0 && <div className="mb-3 text-sm font-medium text-stone-700">Total per student: GHS {totalOwedPerStudent.toFixed(2)}</div>}
          <form onSubmit={addItem} className="flex gap-2 flex-wrap">
            <input
              className="input flex-1 min-w-[160px]"
              placeholder="Fee name (e.g. Tuition)"
              value={newItem.name}
              onChange={(e) => setNewItem((f) => ({ ...f, name: e.target.value }))}
            />
            <input
              type="number"
              min="0"
              step="0.01"
              className="input w-32"
              placeholder="Amount (GHS)"
              value={newItem.amount}
              onChange={(e) => setNewItem((f) => ({ ...f, amount: e.target.value }))}
            />
            <button type="submit" className="btn-primary">
              Add
            </button>
          </form>
          {feeItems.length > 0 && (
            <button onClick={copyToAll} disabled={copying} className="btn-secondary mt-3 text-xs disabled:opacity-50">
              {copying ? "Copying…" : "Copy these items to all other classes"}
            </button>
          )}
        </section>
      ) : (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <div className="grid grid-cols-3 gap-3 mb-4 text-center">
            <div className="bg-stone-50 rounded-md py-3">
              <div className="text-lg font-semibold text-blue-900">GHS {totalExpected.toFixed(2)}</div>
              <div className="text-xs text-stone-500">Total expected</div>
            </div>
            <div className="bg-stone-50 rounded-md py-3">
              <div className="text-lg font-semibold text-blue-900">GHS {totalCollected.toFixed(2)}</div>
              <div className="text-xs text-stone-500">Total collected</div>
            </div>
            <div className="bg-amber-50 rounded-md py-3">
              <div className="text-lg font-semibold text-blue-900">GHS {(totalExpected - totalCollected).toFixed(2)}</div>
              <div className="text-xs text-stone-500">Outstanding</div>
            </div>
          </div>
          {feeItems.length === 0 && (
            <div className="mb-3 flex items-center gap-2 rounded-md bg-amber-50 border border-amber-300 text-amber-800 px-3 py-2 text-sm">
              <AlertTriangle size={16} /> No fee items set for this class/term yet — switch to "Fee structure" to add them.
            </div>
          )}
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h2 className="font-semibold text-stone-800">
              {classes.find((c) => c.id === classId)?.name} — {students.length} students
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={emailAllStatements}
                disabled={studentsWithEmail.length === 0}
                className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Mail size={16} /> Email fee statements ({studentsWithEmail.length})
              </button>
              <button
                onClick={printMissingEmail}
                disabled={studentsWithoutEmail.length === 0}
                className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Printer size={16} /> Print those without email ({studentsWithoutEmail.length})
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {students.map((s) => {
              const paid = paidByStudent[s.id] || 0;
              const balance = totalOwedPerStudent - paid;
              const studentPayments = payments.filter((p) => p.student_id === s.id);
              return (
                <div key={s.id} className="border border-stone-200 rounded-md p-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-sm font-medium text-stone-800">{s.name}</span>
                    <div className="flex items-center gap-3 text-xs flex-wrap">
                      <span className="text-stone-500">Owed: GHS {totalOwedPerStudent.toFixed(2)}</span>
                      <span className="text-blue-700">Paid: GHS {paid.toFixed(2)}</span>
                      <span className={balance > 0 ? "text-red-600 font-medium" : "text-blue-700 font-medium"}>
                        {balance > 0 ? `Owes GHS ${balance.toFixed(2)}` : "Fully paid"}
                      </span>
                      <button onClick={() => openPaymentForm(s.id)} className="text-blue-700 hover:underline">
                        {expandedStudent === s.id ? "Close" : "Record payment"}
                      </button>
                      {s.guardian_email ? (
                        <button
                          onClick={() => emailStatement(s)}
                          disabled={sendingStatementFor === s.id}
                          className="text-blue-700 hover:underline disabled:opacity-50"
                        >
                          {sendingStatementFor === s.id ? "Sending…" : "Email statement"}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setPrintSelected([s.id]);
                            setPrintPreviewOpen(true);
                          }}
                          className="text-blue-700 hover:underline flex items-center gap-1"
                          title="No guardian email on file — print instead"
                        >
                          <Printer size={12} /> Print statement
                        </button>
                      )}
                    </div>
                  </div>
                  {expandedStudent === s.id && (
                    <div className="animate-expandIn mt-3 bg-stone-50 rounded-md p-3">
                      <div className="grid sm:grid-cols-4 gap-2 mb-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="input"
                          placeholder="Amount (GHS)"
                          value={paymentForm.amount}
                          onChange={(e) => setPaymentForm((f) => ({ ...f, amount: e.target.value }))}
                        />
                        <select className="input" value={paymentForm.method} onChange={(e) => setPaymentForm((f) => ({ ...f, method: e.target.value }))}>
                          <option>Cash</option>
                          <option>Mobile Money</option>
                          <option>Bank</option>
                          <option>Other</option>
                        </select>
                        <input
                          className="input"
                          placeholder="Receipt / reference"
                          value={paymentForm.reference}
                          onChange={(e) => setPaymentForm((f) => ({ ...f, reference: e.target.value }))}
                        />
                        <input
                          type="date"
                          className="input"
                          value={paymentForm.paid_on}
                          onChange={(e) => setPaymentForm((f) => ({ ...f, paid_on: e.target.value }))}
                        />
                      </div>
                      <button onClick={() => recordPayment(s.id)} className="btn-primary text-xs">
                        Save payment
                      </button>
                      {studentPayments.length > 0 && (
                        <div className="mt-3 text-xs text-stone-500 space-y-1">
                          <p className="font-medium text-stone-600">Payment history</p>
                          {studentPayments.map((p) => (
                            <div key={p.id} className="flex justify-between items-center">
                              <span>
                                {p.paid_on} · {p.method} {p.reference && `· ${p.reference}`}
                              </span>
                              <span className="flex items-center gap-2">
                                GHS {Number(p.amount).toFixed(2)}
                                <button onClick={() => removePayment(p.id)} className="text-red-500 hover:underline">
                                  delete
                                </button>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {students.length === 0 && <p className="text-stone-400 text-sm">No students in this class yet.</p>}
          </div>
        </section>
      )}

      {bulkEmailRun &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">
                {bulkEmailRun.results.length < bulkEmailRun.total ? "Sending fee statements…" : "Done"}
              </h3>
              <p className="text-xs text-stone-500 mb-3">
                {bulkEmailRun.results.length} of {bulkEmailRun.total} processed
              </p>
              <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100 mb-4">
                {bulkEmailRun.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5 text-sm">
                    <span>{r.name}</span>
                    {r.status === "sent" ? (
                      <span className="text-blue-700 text-xs flex items-center gap-1">
                        <CheckCircle2 size={13} /> Sent
                      </span>
                    ) : (
                      <span className="text-red-600 text-xs" title={r.error}>
                        Failed
                      </span>
                    )}
                  </div>
                ))}
                {bulkEmailRun.results.length === 0 && <p className="px-3 py-2 text-xs text-stone-400">Starting…</p>}
              </div>
              {bulkEmailRun.results.length >= bulkEmailRun.total && (
                <button onClick={() => setBulkEmailRun(null)} className="btn-primary w-full">
                  Close
                </button>
              )}
            </div>
          </div>,
          document.body
        )}

      {printPreviewOpen &&
        createPortal(
          <div className="animate-modalBackdrop print-modal-wrapper fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-3xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">Fee statement preview ({printSelected.length})</h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setPrintPreviewOpen(false)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4 space-y-6">
                {students
                  .filter((s) => printSelected.includes(s.id))
                  .map((s) => {
                    const paid = paidByStudent[s.id] || 0;
                    const studentPayments = payments.filter((p) => p.student_id === s.id);
                    return (
                      <FeeStatementCard
                        key={s.id}
                        school={school}
                        student={s}
                        className={classes.find((c) => c.id === classId)?.name || classId}
                        term={term}
                        year={year}
                        feeItems={feeItems}
                        payments={studentPayments}
                        owed={totalOwedPerStudent}
                        paid={paid}
                        balance={totalOwedPerStudent - paid}
                      />
                    );
                  })}
                {printSelected.length === 0 && <p className="text-stone-400 text-sm">No students selected.</p>}
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Printable fee statement — mirrors buildFeeStatementEmailHtml's        */
/* content, laid out as a report-page for printing rather than email.   */
/* ------------------------------------------------------------------ */

function FeeStatementCard({ school, student, className, term, year, feeItems, payments, owed, paid, balance }) {
  return (
    <div
      className="report-page bg-white mx-auto shadow-sm border border-stone-200 w-full"
      style={{ maxWidth: "210mm", padding: "8mm", boxSizing: "border-box" }}
    >
      <div className="flex items-center justify-between gap-3 border-b-4 border-amber-400 pb-3 mb-4">
        {school.crest_url ? (
          <img src={school.crest_url} alt="Crest" className="h-16 w-16 object-contain" />
        ) : (
          <div className="h-16 w-16" />
        )}
        <div className="flex-1 text-center">
          <h1 className="text-2xl font-bold text-blue-900" style={{ fontFamily: "Georgia, serif" }}>
            {school.name}
          </h1>
          {school.address && <p className="text-xs text-stone-500">{school.address}</p>}
          <p className="mt-2 text-sm font-semibold tracking-wide text-stone-700">
            FEE STATEMENT — {term.toUpperCase()} {year}
          </p>
        </div>
        <div className="h-16 w-16" />
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mb-4">
        <div>
          <span className="text-stone-500">Pupil: </span>
          <span className="font-medium">{student.name}</span>
        </div>
        <div>
          <span className="text-stone-500">Class: </span>
          <span className="font-medium">{className}</span>
        </div>
      </div>

      <p className="text-xs text-stone-500 mb-2">Fee items for this term</p>
      <table className="w-full text-xs border-collapse mb-2">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900">Item</th>
            <th className="p-1.5 border border-blue-900 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {feeItems.length === 0 ? (
            <tr>
              <td colSpan={2} className="p-2 text-center text-stone-400 border border-stone-300">
                No fee items set
              </td>
            </tr>
          ) : (
            feeItems.map((item) => (
              <tr key={item.id} className="even:bg-stone-50">
                <td className="p-1.5 border border-stone-300">{item.name}</td>
                <td className="p-1.5 border border-stone-300 text-right">GHS {Number(item.amount).toFixed(2)}</td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr>
            <td className="p-1.5 border border-stone-300 font-semibold">Total owed</td>
            <td className="p-1.5 border border-stone-300 text-right font-semibold">GHS {owed.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>

      <p className="text-xs text-stone-500 mt-4 mb-2">Payment history</p>
      <table className="w-full text-xs border-collapse mb-4">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900">Date</th>
            <th className="p-1.5 border border-blue-900">Method</th>
            <th className="p-1.5 border border-blue-900 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {payments.length === 0 ? (
            <tr>
              <td colSpan={3} className="p-2 text-center text-stone-400 border border-stone-300">
                No payments recorded yet
              </td>
            </tr>
          ) : (
            payments.map((p) => (
              <tr key={p.id} className="even:bg-stone-50">
                <td className="p-1.5 border border-stone-300">{p.paid_on}</td>
                <td className="p-1.5 border border-stone-300">
                  {p.method}
                  {p.reference ? ` · ${p.reference}` : ""}
                </td>
                <td className="p-1.5 border border-stone-300 text-right">GHS {Number(p.amount).toFixed(2)}</td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2} className="p-1.5 border border-stone-300 font-semibold">
              Total paid
            </td>
            <td className="p-1.5 border border-stone-300 text-right font-semibold">GHS {paid.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="grid grid-cols-1 gap-3 text-sm mb-4">
        <div className={`rounded p-3 text-center ${balance > 0 ? "bg-red-50" : "bg-blue-50"}`}>
          <div className={`text-lg font-semibold ${balance > 0 ? "text-red-600" : "text-blue-700"}`}>
            GHS {Math.abs(balance).toFixed(2)}
          </div>
          <div className="text-stone-500 text-xs">{balance > 0 ? "Balance owed" : "Fully paid"}</div>
        </div>
      </div>

      <p className="text-center text-[9px] text-stone-300 mt-6">Powered by HATRICK_BYTES TECHNOLOGIES</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admissions                                                           */
/* ------------------------------------------------------------------ */

function parseLooseDate(str) {
  if (!str) return null;
  const s = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return null;
}

function parseLooseGender(str) {
  const s = (str || "").trim().toLowerCase();
  if (s.startsWith("f")) return "F";
  return "M";
}

function emptyBulkRow() {
  return { name: "", gender: "M", dob: "", classId: "", guardianName: "", guardianPhone: "", guardianEmail: "" };
}

function AdmissionsTab({ school, refreshSchool, showToast }) {
  const schoolClasses = useMemo(() => getSchoolClasses(school), [school]);
  const [mode, setMode] = useState("bulk"); // bulk | detailed
  const [prefix, setPrefix] = useState(school.admission_prefix || "");
  const [savingPrefix, setSavingPrefix] = useState(false);

  const savePrefix = async () => {
    setSavingPrefix(true);
    try {
      await api.updateSchool(school.id, { admission_prefix: prefix });
      await refreshSchool();
      showToast("Prefix saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingPrefix(false);
    }
  };
const exportStudentsCsv = async () => {
  const allStudents = await api.fetchStudents(school.id);
  const rows = [
    ["Name", "Gender", "Date of Birth", "Class", "Admission No.", "Guardian Email"],
    ...allStudents.map((s) => [
      s.name,
      s.gender,
      s.dob || "",
      schoolClasses.find((c) => c.id === s.class_id)?.name || s.class_id,
      s.admission_no || "",
      s.guardian_email || "",
    ]),
  ];
  const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${school.name.replace(/\s+/g, "_")}_students.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
  return (
  <div className="max-w-4xl space-y-4">
    <div className="flex justify-end">
      <button onClick={exportStudentsCsv} className="btn-secondary text-xs">
        Export students (CSV — opens in Excel)
      </button>
    </div>
    <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
      <h2 className="font-semibold text-stone-800 mb-1">Admission number format</h2>
        <p className="text-xs text-stone-500 mb-3">
          Optional prefix added before the sequential number (e.g. "STJ-" gives STJ-0001, STJ-0002...). Numbers are
          assigned automatically and can never repeat within your school.
        </p>
        <div className="flex gap-2 items-end flex-wrap">
          <div className="flex-1 min-w-[160px]">
            <Field label="Prefix (optional)">
              <input className="input" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="e.g. STJ-" />
            </Field>
          </div>
          <button onClick={savePrefix} disabled={savingPrefix} className="btn-secondary disabled:opacity-50">
            {savingPrefix ? "Saving…" : "Save prefix"}
          </button>
          <span className="text-xs text-stone-400">
            Next number: {prefix}
            {String(school.next_admission_number).padStart(4, "0")}
          </span>
        </div>
      </section>

      <div className="flex gap-2 border-b border-stone-200">
        {[
          { id: "bulk", label: "Bulk entry (paste a list)" },
          { id: "detailed", label: "Detailed entry (one pupil)" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setMode(t.id)}
            className={`text-sm px-3 py-2 border-b-2 ${mode === t.id ? "border-blue-700 text-blue-800 font-medium" : "border-transparent text-stone-500"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === "bulk" ? (
        <BulkAdmissionsTable school={school} schoolClasses={schoolClasses} prefix={prefix} refreshSchool={refreshSchool} showToast={showToast} />
      ) : (
        <DetailedAdmissionForm school={school} schoolClasses={schoolClasses} refreshSchool={refreshSchool} showToast={showToast} />
      )}
      <StyleHelpers />
    </div>
  );
}

function BulkAdmissionsTable({ school, schoolClasses, prefix, refreshSchool, showToast }) {
  const [pasteText, setPasteText] = useState("");
  const [rows, setRows] = useState(() =>
    Array.from({ length: 8 }, () => ({ ...emptyBulkRow(), classId: schoolClasses[0]?.id || "" }))
  );
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(null); // { total, results: [] }
  const [importing, setImporting] = useState(false);

  const updateRow = (idx, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const addRows = (n) => setRows((prev) => [...prev, ...Array.from({ length: n }, () => ({ ...emptyBulkRow(), classId: schoolClasses[0]?.id || "" }))]);

  const loadPasted = () => {
    if (!pasteText.trim()) return;
    const lines = pasteText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed = lines.map((line) => {
      const cols = line.split("\t");
      const [name = "", gender = "", dob = "", className = "", guardianName = "", guardianPhone = "", guardianEmail = ""] = cols;
      const matchedClass = schoolClasses.find((c) => c.name.toLowerCase() === className.trim().toLowerCase());
      return {
        name: name.trim(),
        gender: parseLooseGender(gender),
        dob: parseLooseDate(dob) || "",
        classId: matchedClass?.id || schoolClasses[0]?.id || "",
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        guardianEmail: guardianEmail.trim(),
      };
    });
    // Skip an obvious header row (e.g. "Name, Gender, ...")
    if (parsed[0] && /name/i.test(parsed[0].name)) parsed.shift();
    setRows(parsed.length > 0 ? parsed : rows);
    setPasteText("");
    showToast(`Loaded ${parsed.length} row(s) — review below before admitting`);
  };
  const toISODate = (val) => {
  if (!val) return "";
  if (val instanceof Date && !isNaN(val)) return val.toISOString().slice(0, 10);
  return parseLooseDate(String(val)) || "";
};

const downloadTemplate = () => {
  const wsData = [
    ["Name", "Gender", "Date of birth", "Class", "Guardian name", "Guardian phone", "Guardian email"],
    ["Ama Owusu", "F", "12/05/2015", schoolClasses[0]?.name || "Basic 1", "Kofi Owusu", "0244000000", "kofi@example.com"],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Admissions");
  XLSX.writeFile(wb, "admission-template.xlsx");
};

const importExcel = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setImporting(true);
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

    let parsed = raw
      .filter((r) => r.some((cell) => String(cell).trim() !== ""))
      .map((cols) => {
        const [name = "", gender = "", dob = "", className = "", guardianName = "", guardianPhone = "", guardianEmail = ""] = cols;
        const matchedClass = schoolClasses.find((c) => c.name.toLowerCase() === String(className).trim().toLowerCase());
        return {
          name: String(name).trim(),
          gender: parseLooseGender(String(gender)),
          dob: toISODate(dob),
          classId: matchedClass?.id || schoolClasses[0]?.id || "",
          guardianName: String(guardianName).trim(),
          guardianPhone: String(guardianPhone).trim(),
          guardianEmail: String(guardianEmail).trim(),
        };
      })
      .filter((r) => r.name);

    // Skip an obvious header row, same as the paste-from-spreadsheet flow
    if (parsed[0] && /name/i.test(parsed[0].name)) parsed = parsed.slice(1);

    if (parsed.length === 0) {
      alert("No pupil rows were found in that file. Make sure the column order is: Name, Gender, Date of birth, Class, Guardian name, Guardian phone, Guardian email.");
      return;
    }

    setRows(parsed);
    showToast(`Loaded ${parsed.length} row(s) from file — review below before admitting`);
  } catch (err) {
    alert("Couldn't read that file. Make sure it's a valid .xlsx or .xls file.");
  } finally {
    setImporting(false);
    e.target.value = "";
  }
};

  const filledRows = rows.filter((r) => r.name.trim());
  const previewNumbers = useMemo(() => {
    const start = Number(school.next_admission_number) || 1;
    const map = {};
    let counter = 0;
    rows.forEach((r, idx) => {
      if (r.name.trim()) {
        map[idx] = `${prefix}${String(start + counter).padStart(4, "0")}`;
        counter++;
      }
    });
    return map;
  }, [rows, prefix, school.next_admission_number]);

  const admitAll = async () => {
    if (filledRows.length === 0) return;
    if (!confirm(`Admit ${filledRows.length} pupil(s) now? Each will get a real admission number.`)) return;
    setSubmitting(true);
    setProgress({ total: filledRows.length, results: [] });
    for (const row of filledRows) {
      try {
        const student = await api.admitStudent({
          schoolId: school.id,
          classId: row.classId,
          name: row.name,
          gender: row.gender,
          dob: row.dob || null,
          guardianEmail: row.guardianEmail,
          admissionDetails: { guardianName: row.guardianName, guardianPhone: row.guardianPhone },
        });
        const classTeacherIds = await api.fetchTeacherIdsForClass(school.id, row.classId);
        await api.createNotifications(
          classTeacherIds.map((tid) => ({
            school_id: school.id,
            user_id: tid,
            type: "admission",
            title: `${row.name} was admitted to your class`,
            body: null,
            link_tab: "students",
          }))
        );
        setProgress((prev) => ({ ...prev, results: [...prev.results, { name: row.name, status: "ok", admissionNo: student.admission_no }] }));
      } catch (err) {
        setProgress((prev) => ({ ...prev, results: [...prev.results, { name: row.name, status: "failed", error: err.message }] }));
      }
    }
    await refreshSchool();
    setRows(Array.from({ length: 8 }, () => ({ ...emptyBulkRow(), classId: schoolClasses[0]?.id || "" })));
    setSubmitting(false);
    showToast("Admissions complete");
  };

  return (
    <div className="space-y-4">
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
  <h2 className="font-semibold text-stone-800 mb-1">Import from Excel</h2>
  <p className="text-xs text-stone-500 mb-3">
    Already have pupil details in an Excel file? Upload it directly — columns should be in this order:{" "}
    <strong>Name, Gender, Date of birth, Class, Guardian name, Guardian phone, Guardian email</strong>. Not sure of
    the format? Download the template below and fill it in.
  </p>
  <div className="flex items-center gap-3 flex-wrap">
    <button type="button" onClick={downloadTemplate} className="btn-secondary text-xs">
      Download Excel template
    </button>
    <label className="btn-primary text-xs cursor-pointer">
      {importing ? "Reading file…" : "Import Excel file"}
      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={importExcel} disabled={importing} />
    </label>
  </div>
</section>

<section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
  <h2 className="font-semibold text-stone-800 mb-1">Paste from a spreadsheet</h2>
        <h2 className="font-semibold text-stone-800 mb-1">Paste from a spreadsheet</h2>
        <p className="text-xs text-stone-500 mb-2">
          Copy columns from Excel/Google Sheets in this order — <strong>Name, Gender, Date of birth, Class, Guardian name,
          Guardian phone, Guardian email</strong> — and paste below. Missing columns are fine; just leave them out.
        </p>
        <textarea
          className="input font-mono text-xs"
          rows={4}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={"Ama Owusu\tF\t12/05/2015\tBasic 1A\tKofi Owusu\t0244000000\tkofi@example.com"}
        />
        <button onClick={loadPasted} className="btn-primary mt-2" disabled={!pasteText.trim()}>
          Load into table below
        </button>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 overflow-x-auto">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h2 className="font-semibold text-stone-800">Pupils to admit ({filledRows.length} ready)</h2>
          <div className="flex gap-2">
            <button onClick={() => addRows(5)} className="btn-secondary text-xs">
              + Add 5 rows
            </button>
            <button onClick={admitAll} disabled={submitting || filledRows.length === 0} className="btn-primary text-xs disabled:opacity-50">
              {submitting ? "Admitting…" : `Admit all (${filledRows.length})`}
            </button>
          </div>
        </div>
        <table className="w-full text-xs border-collapse min-w-[900px]">
          <thead>
            <tr className="text-left text-stone-500 border-b border-stone-200">
              <th className="p-1.5">Admission No.</th>
              <th className="p-1.5">Full name</th>
              <th className="p-1.5">Gender</th>
              <th className="p-1.5">Date of birth</th>
              <th className="p-1.5">Class</th>
              <th className="p-1.5">Guardian name</th>
              <th className="p-1.5">Guardian phone</th>
              <th className="p-1.5">Guardian email</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className="border-b border-stone-100 hover:bg-stone-50">
                <td className="p-1 text-stone-400 font-mono">{row.name.trim() ? previewNumbers[idx] : "—"}</td>
                <td className="p-1">
                  <input className="input py-1" value={row.name} onChange={(e) => updateRow(idx, "name", e.target.value)} />
                </td>
                <td className="p-1">
                  <select className="input py-1" value={row.gender} onChange={(e) => updateRow(idx, "gender", e.target.value)}>
                    <option value="M">M</option>
                    <option value="F">F</option>
                  </select>
                </td>
                <td className="p-1">
                  <input type="date" className="input py-1" value={row.dob} onChange={(e) => updateRow(idx, "dob", e.target.value)} />
                </td>
                <td className="p-1">
                  <select className="input py-1" value={row.classId} onChange={(e) => updateRow(idx, "classId", e.target.value)}>
                    {schoolClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-1">
                  <input className="input py-1" value={row.guardianName} onChange={(e) => updateRow(idx, "guardianName", e.target.value)} />
                </td>
                <td className="p-1">
                  <input className="input py-1" value={row.guardianPhone} onChange={(e) => updateRow(idx, "guardianPhone", e.target.value)} />
                </td>
                <td className="p-1">
                  <input type="email" className="input py-1" value={row.guardianEmail} onChange={(e) => updateRow(idx, "guardianEmail", e.target.value)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {progress &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">{progress.results.length < progress.total ? "Admitting…" : "Done"}</h3>
              <p className="text-xs text-stone-500 mb-3">
                {progress.results.length} of {progress.total} processed
              </p>
              <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100 mb-4">
                {progress.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5 text-sm">
                    <span>{r.name}</span>
                    {r.status === "ok" ? (
                      <span className="text-blue-700 text-xs font-mono">{r.admissionNo}</span>
                    ) : (
                      <span className="text-red-600 text-xs" title={r.error}>
                        Failed
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {progress.results.length >= progress.total && (
                <button onClick={() => setProgress(null)} className="btn-primary w-full">
                  Close
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function DetailedAdmissionForm({ school, schoolClasses, refreshSchool, showToast }) {
  const emptyForm = {
    name: "",
    gender: "M",
    dob: "",
    classId: schoolClasses[0]?.id || "",
    guardianEmail: "",
    dateOfAdmission: todayISO(),
    placeOfBirth: "",
    nationality: "",
    religion: "",
    hometown: "",
    region: "",
    address: "",
    previousSchool: "",
    guardianName: "",
    guardianRelationship: "",
    guardianPhone: "",
    guardianOccupation: "",
    emergencyName: "",
    emergencyPhone: "",
    bloodGroup: "",
    healthNotes: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [lastAdmitted, setLastAdmitted] = useState(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const admissionDetails = {
        dateOfAdmission: form.dateOfAdmission,
        placeOfBirth: form.placeOfBirth,
        nationality: form.nationality,
        religion: form.religion,
        hometown: form.hometown,
        region: form.region,
        address: form.address,
        previousSchool: form.previousSchool,
        guardianName: form.guardianName,
        guardianRelationship: form.guardianRelationship,
        guardianPhone: form.guardianPhone,
        guardianOccupation: form.guardianOccupation,
        emergencyName: form.emergencyName,
        emergencyPhone: form.emergencyPhone,
        bloodGroup: form.bloodGroup,
        healthNotes: form.healthNotes,
      };
      const student = await api.admitStudent({
        schoolId: school.id,
        classId: form.classId,
        name: form.name,
        gender: form.gender,
        dob: form.dob || null,
        guardianEmail: form.guardianEmail,
        admissionDetails,
      });
      const classTeacherIds = await api.fetchTeacherIdsForClass(school.id, form.classId);
      await api.createNotifications(
        classTeacherIds.map((tid) => ({
          school_id: school.id,
          user_id: tid,
          type: "admission",
          title: `${form.name} was admitted to your class`,
          body: null,
          link_tab: "students",
        }))
      );
      setLastAdmitted(student);
      setForm({ ...emptyForm, classId: form.classId });
      await refreshSchool();
      showToast("Pupil admitted");
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {lastAdmitted && (
        <div className="bg-blue-50 border border-blue-300 rounded-lg p-4 flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="text-sm text-blue-800 font-medium">{lastAdmitted.name} admitted successfully</p>
            <p className="text-xs text-blue-700">
              Admission No.: <span className="font-mono font-semibold">{lastAdmitted.admission_no}</span>
            </p>
          </div>
          <button onClick={() => setLastAdmitted(null)} className="text-blue-700 hover:underline text-xs">
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-3">Pupil details</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Full name">
              <input required className="input" value={form.name} onChange={set("name")} />
            </Field>
            <Field label="Class">
              <select className="input" value={form.classId} onChange={set("classId")}>
                {schoolClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Gender">
              <select className="input" value={form.gender} onChange={set("gender")}>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </Field>
            <Field label="Date of birth">
              <input type="date" className="input" value={form.dob} onChange={set("dob")} />
            </Field>
            <Field label="Date of admission">
              <input type="date" className="input" value={form.dateOfAdmission} onChange={set("dateOfAdmission")} />
            </Field>
            <Field label="Place of birth">
              <input className="input" value={form.placeOfBirth} onChange={set("placeOfBirth")} />
            </Field>
            <Field label="Nationality">
              <input className="input" value={form.nationality} onChange={set("nationality")} placeholder="e.g. Ghanaian" />
            </Field>
            <Field label="Religion">
              <input className="input" value={form.religion} onChange={set("religion")} />
            </Field>
            <Field label="Hometown">
              <input className="input" value={form.hometown} onChange={set("hometown")} />
            </Field>
            <Field label="Region">
              <input className="input" value={form.region} onChange={set("region")} />
            </Field>
            <Field label="Previous school (if any)">
              <input className="input" value={form.previousSchool} onChange={set("previousSchool")} />
            </Field>
            <Field label="Blood group (optional)">
              <input className="input" value={form.bloodGroup} onChange={set("bloodGroup")} placeholder="e.g. O+" />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Residential address">
              <textarea className="input" rows={2} value={form.address} onChange={set("address")} />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Known allergies / health conditions (optional)">
              <textarea className="input" rows={2} value={form.healthNotes} onChange={set("healthNotes")} />
            </Field>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-3">Guardian / parent details</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Guardian full name">
              <input className="input" value={form.guardianName} onChange={set("guardianName")} />
            </Field>
            <Field label="Relationship to pupil">
              <select className="input" value={form.guardianRelationship} onChange={set("guardianRelationship")}>
                <option value="">—</option>
                <option>Father</option>
                <option>Mother</option>
                <option>Guardian</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="Guardian phone number">
              <input className="input" value={form.guardianPhone} onChange={set("guardianPhone")} />
            </Field>
            <Field label="Guardian occupation">
              <input className="input" value={form.guardianOccupation} onChange={set("guardianOccupation")} />
            </Field>
            <Field label="Guardian email (for report cards)">
              <input type="email" className="input" value={form.guardianEmail} onChange={set("guardianEmail")} />
            </Field>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-3">Emergency contact</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Contact name">
              <input className="input" value={form.emergencyName} onChange={set("emergencyName")} />
            </Field>
            <Field label="Contact phone">
              <input className="input" value={form.emergencyPhone} onChange={set("emergencyPhone")} />
            </Field>
          </div>
        </section>

        <button disabled={busy} type="submit" className="btn-primary disabled:opacity-50">
          {busy ? "Admitting…" : "Admit pupil"}
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Students tab                                                         */
/* ------------------------------------------------------------------ */

function StudentsTab({ school, classes, isAdmin, plans, showToast }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [graduatingAll, setGraduatingAll] = useState(false);
  const [filterClass, setFilterClass] = useState("all");
  const [form, setForm] = useState({ name: "", gender: "M", dob: "", admissionNo: "", classId: classes[0]?.id || "", guardianEmail: "" });
  const [editingId, setEditingId] = useState(null);
  const [uploadingPhotoFor, setUploadingPhotoFor] = useState(null);
  const [markingLeftFor, setMarkingLeftFor] = useState(null);
  const [leaveForm, setLeaveForm] = useState({ status: "graduated", left_date: todayISO(), left_reason: "", transferred_to: "" });
  const [savingLeave, setSavingLeave] = useState(false);
  const [search, setSearch] = useState("");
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
   const filtered = (filterClass === "all" ? visibleStudents : visibleStudents.filter((s) => s.class_id === filterClass)).filter((s) =>
  s.name.toLowerCase().includes(search.trim().toLowerCase())
);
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
          class_id: form.classId,
          guardian_email: form.guardianEmail || null,
        });
        showToast("Student updated");
        setEditingId(null);
        resetForm();
      }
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

  const openMarkLeft = (student) => {
    setMarkingLeftFor(student);
    setLeaveForm({ status: "graduated", left_date: todayISO(), left_reason: "", transferred_to: "" });
  };

  const submitMarkLeft = async (e) => {
    e.preventDefault();
    setSavingLeave(true);
    try {
      await api.markStudentLeft(markingLeftFor.id, {
        status: leaveForm.status,
        left_date: leaveForm.left_date,
        left_reason: leaveForm.status === "withdrawn" ? leaveForm.left_reason : null,
        transferred_to: leaveForm.status === "transferred" ? leaveForm.transferred_to : null,
      });
      showToast(`${markingLeftFor.name} moved to Past Students`);
      setMarkingLeftFor(null);
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingLeave(false);
    }
  };
  const graduateJhs3 = async () => {
  const candidates = students.filter((s) => baseClassId(s.class_id) === "jhs3");
  if (candidates.length === 0) {
    alert("No active JHS 3 students found.");
    return;
  }
  if (
    !confirm(
      `Graduate all ${candidates.length} JHS 3 student(s)? They'll move to Past Students as "graduated" with today's date. Their fee payment history stays on file — any outstanding balance will be noted on their record.`
    )
  )
    return;
  setGraduatingAll(true);
  try {
    for (const s of candidates) {
      let arrearsNote = null;
      try {
        const [items, payments] = await Promise.all([
          api.fetchFeeItems(school.id, s.class_id, school.academic_year, school.current_term),
          api.fetchFeePaymentsForStudent(s.id, school.academic_year, school.current_term),
        ]);
        const owed = items.reduce((sum, i) => sum + Number(i.amount), 0);
        const paid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
        const balance = owed - paid;
        if (balance > 0) arrearsNote = `Fee arrears at graduation: GHS ${balance.toFixed(2)}`;
      } catch (e) {
        // fee lookup failing shouldn't block graduation
      }
      await api.markStudentLeft(s.id, { status: "graduated", left_date: todayISO(), left_reason: arrearsNote, transferred_to: null });
    }
    showToast(`${candidates.length} JHS 3 student(s) graduated`);
    await load();
  } catch (err) {
    alert(err.message);
  } finally {
    setGraduatingAll(false);
  }
};

  const onPhotoChange = async (student, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!api.schoolAllowsPhotos(school, plans)) {
      alert("Pupil photos aren't included in your current plan. Upgrade from the Billing tab to enable this.");
      e.target.value = "";
      return;
    }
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

  const [generatingCodeFor, setGeneratingCodeFor] = useState(null);
  const generateAccessCode = async (student) => {
    setGeneratingCodeFor(student.id);
    try {
      await api.ensureGuardianAccessCode(student.id, student.guardian_access_code);
      await load();
      showToast("Access code ready — share it with the parent/guardian");
    } catch (err) {
      alert(err.message);
    } finally {
      setGeneratingCodeFor(null);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 lg:col-span-1 h-fit">
        {!editingId ? (
          <div className="text-sm text-stone-600">
            <h2 className="font-semibold text-stone-800 mb-2">Add students</h2>
            <p>
              New pupils are admitted from the <strong>Admissions</strong> tab, where an admission number is generated
              automatically for you.
            </p>
            <p className="mt-2 text-stone-500">Click "Edit" on any student in the list to update their details here.</p>
          </div>
        ) : (
          <>
            <h2 className="font-semibold text-stone-800 mb-3">Edit student</h2>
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
                <input className="input bg-stone-50 text-stone-400" value={form.admissionNo} disabled />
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
                  Save changes
                </button>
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
              </div>
            </form>
          </>
        )}
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 lg:col-span-2">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
  <h2 className="font-semibold text-stone-800">Students ({filtered.length})</h2>
  <div className="flex gap-2 flex-wrap items-center">
    <input className="input w-40" placeholder="Search by name…" value={search} onChange={(e) => setSearch(e.target.value)} />
    {isAdmin && (
      <button onClick={graduateJhs3} disabled={graduatingAll} className="btn-secondary text-xs disabled:opacity-50">
        {graduatingAll ? "Graduating…" : "Graduate all JHS 3"}
      </button>
    )}
    <select className="input w-40" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          </div>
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
                  <th className="py-2 pr-2">Parent Access</th>
                  <th className="py-2 pr-2"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-stone-400">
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
  {s.photo_url && (
    <button
      onClick={async () => {
        if (!confirm(`Remove ${s.name}'s photo?`)) return;
        try {
          await api.updateStudent(s.id, { photo_url: null });
          await load();
        } catch (err) {
          alert(err.message);
        }
      }}
      className="text-[10px] text-red-600 hover:underline mt-0.5"
    >
      Remove
    </button>
  )}
</td>
                    <td className="py-2 pr-2">{s.name}</td>
                    <td className="py-2 pr-2">{classes.find((c) => c.id === s.class_id)?.name || s.class_id}</td>
                    <td className="py-2 pr-2">{s.gender}</td>
                    <td className="py-2 pr-2">{s.admission_no || "—"}</td>
                    <td className="py-2 pr-2">
                      {s.guardian_email ? (
                        <span className="text-blue-700 text-xs">{s.guardian_email}</span>
                      ) : (
                        <span className="text-stone-400 text-xs">none — will print</span>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      {s.guardian_access_code ? (
                        <span className="text-xs font-mono tracking-widest bg-stone-100 px-2 py-1 rounded">{s.guardian_access_code}</span>
                      ) : (
                        <button
                          onClick={() => generateAccessCode(s)}
                          disabled={generatingCodeFor === s.id}
                          className="text-blue-700 hover:underline text-xs disabled:opacity-50"
                        >
                          {generatingCodeFor === s.id ? "Generating…" : "Generate code"}
                        </button>
                      )}
                    </td>
                    <td className="py-2 pr-2 text-right whitespace-nowrap">
                      <button onClick={() => edit(s)} className="text-blue-700 hover:underline text-xs mr-3">
                        Edit
                      </button>
                      {isAdmin && (
                        <button onClick={() => openMarkLeft(s)} className="text-amber-700 hover:underline text-xs mr-3">
                          Mark as left
                        </button>
                      )}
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
      {markingLeftFor &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">Mark {markingLeftFor.name} as left</h3>
              <p className="text-xs text-stone-500 mb-3">
                They'll move to Past Students and disappear from active class lists, scoring, attendance and fees.
                You can reinstate them later from the Past Students tab if needed.
              </p>
              <form onSubmit={submitMarkLeft} className="space-y-3">
                <Field label="Reason">
                  <select className="input" value={leaveForm.status} onChange={(e) => setLeaveForm((f) => ({ ...f, status: e.target.value }))}>
                    <option value="graduated">Completed school (graduated)</option>
                    <option value="transferred">Transferred to another school</option>
                    <option value="withdrawn">Withdrawn / other</option>
                  </select>
                </Field>
                <Field label="Date">
                  <input
                    type="date"
                    className="input"
                    value={leaveForm.left_date}
                    max={todayISO()}
                    onChange={(e) => setLeaveForm((f) => ({ ...f, left_date: e.target.value }))}
                  />
                </Field>
                {leaveForm.status === "transferred" && (
                  <Field label="Transferred to (school name, optional)">
                    <input
                      className="input"
                      value={leaveForm.transferred_to}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, transferred_to: e.target.value }))}
                    />
                  </Field>
                )}
                {leaveForm.status === "withdrawn" && (
                  <Field label="Notes (optional)">
                    <input
                      className="input"
                      value={leaveForm.left_reason}
                      onChange={(e) => setLeaveForm((f) => ({ ...f, left_reason: e.target.value }))}
                    />
                  </Field>
                )}
                <div className="flex gap-2">
                  <button type="submit" disabled={savingLeave} className="btn-primary flex-1 disabled:opacity-50">
                    {savingLeave ? "Saving…" : "Confirm"}
                  </button>
                  <button type="button" onClick={() => setMarkingLeftFor(null)} className="btn-secondary">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Past students — graduated, transferred, or otherwise left            */
/* ------------------------------------------------------------------ */

function PastStudentsTab({ school, classes, showToast }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [reinstatingId, setReinstatingId] = useState(null);
  const [reportsFor, setReportsFor] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [previewRecord, setPreviewRecord] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const rows = await api.fetchPastStudents(school.id);
    setStudents(rows);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = students.filter((s) => {
    if (filterStatus !== "all" && s.status !== filterStatus) return false;
    if (search.trim() && !s.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const reinstate = async (student) => {
    if (!confirm(`Move ${student.name} back to active students?`)) return;
    setReinstatingId(student.id);
    try {
      await api.reinstateStudent(student.id);
      showToast(`${student.name} reinstated`);
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setReinstatingId(null);
    }
  };

  const viewHistory = async (student) => {
    setReportsFor(student);
    setHistoryRecords([]);
    setLoadingHistory(true);
    try {
      const rows = await api.fetchScoreRecordHistory(student.id);
      setHistoryRecords(rows);
    } finally {
      setLoadingHistory(false);
    }
  };

  const previewReport = (rec) => {
    const subjects = school.class_subjects[baseClassId(reportsFor.class_id)] || [];
    const data = computeSingleStudentData(reportsFor, rec, subjects, school, reportsFor.class_id);
    setPreviewRecord({ data, term: rec.term, year: rec.academic_year });
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Past students</h2>
        <p className="text-xs text-stone-500 mb-3">
          Pupils who've completed school or transferred elsewhere. They're removed from active class lists, scoring,
          attendance and fees, but their records stay here for reference — mark someone from the Students tab to
          move them here.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Status">
            <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All</option>
              <option value="graduated">Graduated</option>
              <option value="transferred">Transferred</option>
              <option value="withdrawn">Withdrawn / other</option>
            </select>
          </Field>
          <Field label="Search by name">
            <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name…" />
          </Field>
        </div>
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-3">{filtered.length} pupil(s)</h2>
          {filtered.length === 0 ? (
            <p className="text-stone-400 text-sm">No past students match this filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-stone-500 border-b border-stone-200">
                    <th className="py-2 pr-2">Name</th>
                    <th className="py-2 pr-2">Last class</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 pr-2">Left on</th>
                    <th className="py-2 pr-2">Notes</th>
                    <th className="py-2 pr-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} className="border-b border-stone-100 hover:bg-stone-50">
                      <td className="py-2 pr-2">{s.name}</td>
                      <td className="py-2 pr-2">{classes.find((c) => c.id === s.class_id)?.name || s.class_id}</td>
                      <td className="py-2 pr-2">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                            s.status === "graduated"
                              ? "bg-blue-50 text-blue-700"
                              : s.status === "transferred"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2 pr-2">{s.left_date || "—"}</td>
                      <td className="py-2 pr-2 text-stone-500 text-xs">
                        {s.status === "transferred" && s.transferred_to ? `To: ${s.transferred_to}` : s.left_reason || "—"}
                      </td>
                      <td className="py-2 pr-2 text-right whitespace-nowrap">
                        <button onClick={() => viewHistory(s)} className="text-blue-700 hover:underline text-xs mr-3">
                          Reports
                        </button>
                        <button
                          onClick={() => reinstate(s)}
                          disabled={reinstatingId === s.id}
                          className="text-blue-700 hover:underline text-xs disabled:opacity-50"
                        >
                          {reinstatingId === s.id ? "…" : "Reinstate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {reportsFor &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-stone-800">{reportsFor.name}'s report cards</h3>
                <button
                  onClick={() => {
                    setReportsFor(null);
                    setHistoryRecords([]);
                  }}
                  className="btn-secondary text-xs"
                >
                  Close
                </button>
              </div>
              {loadingHistory ? (
                <p className="text-stone-400 text-sm">Loading…</p>
              ) : historyRecords.length === 0 ? (
                <p className="text-stone-400 text-sm">No report cards on file.</p>
              ) : (
                <div className="space-y-2">
                  {historyRecords.map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between border border-stone-200 rounded-md px-3 py-2">
                      <span className="text-sm text-stone-700">
                        {rec.term} · {rec.academic_year}
                      </span>
                      <button onClick={() => previewReport(rec)} className="text-blue-700 hover:underline text-xs">
                        View
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {previewRecord &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-4xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">
                  {reportsFor?.name}'s report — {previewRecord.term}, {previewRecord.year}
                </h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setPreviewRecord(null)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4">
                <ReportCard school={school} data={previewRecord.data} term={previewRecord.term} year={previewRecord.year} totalStudents={previewRecord.data.classSize || 1} />
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Daily attendance register                                            */
/* ------------------------------------------------------------------ */
function AttendanceTab({ school, classes, profile, isAdmin, year, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [term, setTerm] = useState(school.current_term);
  const [date, setDate] = useState(todayISO());
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({}); // student_id -> row
  const [myAssignments, setMyAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [termDatesRecorded, setTermDatesRecorded] = useState(0);

  useEffect(() => {
    if (!isAdmin && profile) {
      api.fetchTeacherClasses(school.id).then((rows) => setMyAssignments(rows.filter((r) => r.teacher_id === profile.id)));
    }
  }, [isAdmin, profile, school.id]);

  const myAssignment = isAdmin ? null : myAssignments.find((a) => a.class_id === classId);
  const canMark = isAdmin || Boolean(myAssignment?.is_class_teacher);

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const [allStudents, dayRows] = await Promise.all([api.fetchStudents(school.id), api.fetchDailyAttendanceForDate(school.id, classId, date)]);
    setStudents(allStudents.filter((s) => s.class_id === classId));
    const map = {};
    dayRows.forEach((r) => {
      map[r.student_id] = r;
    });
    setRecords(map);
    setLoading(false);
  }, [school.id, classId, date]);

  useEffect(() => {
    load();
  }, [load]);
useEffect(() => {
  if (!classId) return;
  api.fetchDailyAttendanceForTerm(school.id, classId, year, term).then((rows) => {
    setTermDatesRecorded(new Set(rows.map((r) => r.attendance_date)).size);
  });
}, [school.id, classId, year, term, records]);
  
  const mark = async (studentId, status) => {
    setSavingKey(studentId);
    try {
      const saved = await api.upsertDailyAttendance({
        school_id: school.id,
        class_id: classId,
        student_id: studentId,
        attendance_date: date,
        status,
        academic_year: school.academic_year,
        term: school.current_term,
      });
      setRecords((prev) => ({ ...prev, [studentId]: saved }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingKey("");
    }
  };
  


  const markAllPresent = async () => {
    if (students.length === 0) return;
    if (!confirm(`Mark all ${students.length} student(s) present for ${date}?`)) return;
    for (const s of students) {
      await mark(s.id, "present");
    }
    showToast("Marked all present");
  };

  const presentCount = Object.values(records).filter((r) => r.status === "present" || r.status === "late").length;
const boysPresent = students.filter((s) => s.gender === "M" && (records[s.id]?.status === "present" || records[s.id]?.status === "late")).length;
const girlsPresent = students.filter((s) => s.gender === "F" && (records[s.id]?.status === "present" || records[s.id]?.status === "late")).length;
const totalBoys = students.filter((s) => s.gender === "M").length;
const totalGirls = students.filter((s) => s.gender === "F").length;
  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="grid sm:grid-cols-2 gap-3 mb-3">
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
    {TERMS.map((t) => (<option key={t}>{t}</option>))}
  </select>
</Field>
          <Field label="Date">
            <input type="date" className="input" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
            
          </Field>
        </div>

        {!canMark ? (
          <p className="text-xs text-stone-400">Only the designated Class Teacher (or admin) can mark attendance for this class.</p>
        ) : loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : (
          <>
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <p className="text-xs text-stone-500">
                {presentCount} of {students.length} marked present/late so far for {date}
              </p>
              <button onClick={markAllPresent} className="btn-secondary text-xs" disabled={students.length === 0}>
                Mark all present
              </button>
              <div className="grid grid-cols-2 gap-3 mb-3 text-center text-xs">
  <div className="bg-blue-50 rounded-md py-2">
    <div className="text-base font-semibold text-blue-900">{boysPresent} / {totalBoys}</div>
    <div className="text-stone-500">Boys present</div>
  </div>
  <div className="bg-amber-50 rounded-md py-2">
    <div className="text-base font-semibold text-blue-900">{girlsPresent} / {totalGirls}</div>
    <div className="text-stone-500">Girls present</div>
  </div>
</div>
            </div>
            <div className="divide-y divide-stone-100">
              {students.length === 0 && <p className="text-stone-400 text-sm py-4">No students in this class yet.</p>}
              {students.map((s) => {
                const rec = records[s.id];
                return (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <span className="text-sm text-stone-700">
                      {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                    </span>
                    <div className="flex gap-1.5">
                      {["present", "late", "absent"].map((status) => {
                        const active = rec?.status === status;
                        const activeClass =
                          status === "present"
                            ? "bg-blue-700 text-white border-blue-700"
                            : status === "late"
                            ? "bg-amber-400 text-blue-950 border-amber-400"
                            : "bg-red-600 text-white border-red-600";
                        return (
                          <button
                            key={status}
                            onClick={() => mark(s.id, status)}
                            className={`text-xs px-2.5 py-1 rounded-full border capitalize ${
                              active ? activeClass : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {canMark && (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-1">This term so far</h2>
          <p className="text-xs text-stone-500">
            {termDatesRecorded} day(s) recorded for {classes.find((c) => c.id === classId)?.name} in {school.current_term}. Once you're
            using the daily register, "Times school opened" and each pupil's attendance % on their report card are worked out from
            these records automatically — no separate entry needed.
          </p>
        </section>
      )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Parent communication (announcements)                                 */
/* ------------------------------------------------------------------ */
function AnnouncementsTab({ school, classes, profile, isAdmin, plans, showToast }) {
  const [myClassTeacherClasses, setMyClassTeacherClasses] = useState([]);
  const [audience, setAudience] = useState("guardians"); // 'guardians' | 'staff'
  const [target, setTarget] = useState(isAdmin ? "whole" : "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendRun, setSendRun] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (!isAdmin) {
      api.fetchTeacherClasses(school.id).then((rows) => {
        const mine = rows.filter((r) => r.teacher_id === profile.id && r.is_class_teacher).map((r) => r.class_id);
        setMyClassTeacherClasses(mine);
        if (audience === "guardians" && mine.length > 0) setTarget(mine[0]);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, profile.id, school.id]);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    const rows = await api.fetchAnnouncements(school.id);
    setHistory(rows);
    setLoadingHistory(false);
  }, [school.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const targetOptions = isAdmin ? [{ id: "whole", name: "Whole school" }, ...classes] : classes.filter((c) => myClassTeacherClasses.includes(c.id));

  const switchAudience = (a) => {
    setAudience(a);
    if (a === "staff") setTarget("staff");
    else setTarget(isAdmin ? "whole" : myClassTeacherClasses[0] || "");
  };

  const send = async () => {
    if (!title.trim() || !body.trim()) return;

    if (audience === "guardians") {
      if (!target) return;
      if (!api.schoolCanSendEmail(school, plans)) {
        alert("Emailing guardians isn't included in your current plan. Upgrade from the Billing tab to enable this.");
        return;
      }
      if (!confirm(`Send this announcement to guardians ${target === "whole" ? "across the whole school" : `in ${classes.find((c) => c.id === target)?.name}`}?`))
        return;

      setSending(true);
      try {
        const allStudents = await api.fetchStudents(school.id);
        const scoped = target === "whole" ? allStudents : allStudents.filter((s) => s.class_id === target);
        const recipients = scoped.filter((s) => s.guardian_email);

        if (recipients.length === 0) {
          alert("No guardians with an email on file for this audience.");
          setSending(false);
          return;
        }

        setSendRun({ total: recipients.length, results: [] });
        for (const s of recipients) {
          try {
            const html = buildAnnouncementEmailHtml({ school, title, body, studentName: s.name });
            await api.sendReportEmail({ to: s.guardian_email, subject: title, html });
            setSendRun((prev) => ({ ...prev, results: [...prev.results, { name: s.name, status: "sent" }] }));
          } catch (err) {
            setSendRun((prev) => ({ ...prev, results: [...prev.results, { name: s.name, status: "failed", error: err.message }] }));
          }
          await new Promise((r) => setTimeout(r, 300));
        }

        await api.addAnnouncement({
          school_id: school.id,
          class_id: target === "whole" ? null : target,
          title,
          body,
          created_by: profile.id,
          recipient_count: recipients.length,
          audience: "guardians",
        });

        const guardianIds = await api.fetchGuardianIdsForClass(school.id, target === "whole" ? null : target);
        await api.createNotifications(
          guardianIds.map((gid) => ({
            school_id: school.id,
            user_id: gid,
            type: "announcement",
            title: `New announcement: ${title}`,
            body: body.slice(0, 140),
            link_tab: null,
          }))
        );

        setTitle("");
        setBody("");
        showToast("Announcement sent");
        await loadHistory();
      } catch (err) {
        alert(err.message);
      } finally {
        setSending(false);
      }
    } else {
      // Staff announcement — no email, in-app notification only, visible to every teacher and admin.
      if (!confirm("Send this announcement to all staff (teachers and admins)?")) return;
      setSending(true);
      try {
        const [teachers, admins] = await Promise.all([api.fetchTeachers(school.id), api.fetchAdmins(school.id)]);
        const staffIds = [...teachers, ...admins].map((p) => p.id).filter((id) => id !== profile.id);

        await api.addAnnouncement({
          school_id: school.id,
          class_id: null,
          title,
          body,
          created_by: profile.id,
          recipient_count: staffIds.length,
          audience: "staff",
        });

        await api.createNotifications(
          staffIds.map((uid) => ({
            school_id: school.id,
            user_id: uid,
            type: "staff_announcement",
            title: `Staff announcement: ${title}`,
            body: body.slice(0, 140),
            link_tab: "announcements",
          }))
        );

        setTitle("");
        setBody("");
        showToast("Sent to staff");
        await loadHistory();
      } catch (err) {
        alert(err.message);
      } finally {
        setSending(false);
      }
    }
  };

  const removeAnnouncement = async (id) => {
    if (!confirm("Delete this announcement from the history log? (Already-sent emails can't be recalled.)")) return;
    try {
      await api.deleteAnnouncement(id);
      await loadHistory();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">New announcement</h2>
        <p className="text-xs text-stone-500 mb-3">
          Send to parents/guardians by email, or post an internal announcement visible only to teachers and admins.
        </p>

        <div className="flex gap-2 mb-3">
          <button onClick={() => switchAudience("guardians")} className={audience === "guardians" ? "btn-primary" : "btn-secondary"}>
            Guardians
          </button>
          <button onClick={() => switchAudience("staff")} className={audience === "staff" ? "btn-primary" : "btn-secondary"}>
            Staff only
          </button>
        </div>

        {audience === "guardians" && targetOptions.length === 0 ? (
          <p className="text-sm text-stone-400">
            You're not set as the Class Teacher for any class yet, so you can't send guardian announcements. Ask your admin to assign you, or switch to "Staff only" above.
          </p>
        ) : (
          <div className="space-y-3">
            {audience === "guardians" && (
              <Field label="Send to">
                <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {targetOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mid-term break reminder" />
            </Field>
            <Field label="Message">
              <textarea className="input" rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your announcement..." />
            </Field>
            <button onClick={send} disabled={sending || !title.trim() || !body.trim()} className="btn-primary flex items-center gap-2 disabled:opacity-50">
              <Megaphone size={16} /> {sending ? "Sending…" : audience === "staff" ? "Send to staff" : "Send announcement"}
            </button>
          </div>
        )}
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">History</h2>
        {loadingHistory ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : history.length === 0 ? (
          <p className="text-stone-400 text-sm">No announcements sent yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((a) => (
              <div key={a.id} className="border border-stone-200 rounded-md p-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="font-medium text-sm text-stone-800 flex items-center gap-2">
                      {a.title}
                      {a.audience === "staff" && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">STAFF</span>
                      )}
                    </p>
                    <p className="text-xs text-stone-500">
                      {a.audience === "staff"
                        ? "All staff"
                        : a.class_id
                        ? classes.find((c) => c.id === a.class_id)?.name || a.class_id
                        : "Whole school"}{" "}
                      · {new Date(a.created_at).toLocaleDateString()} · sent to {a.recipient_count}
                    </p>
                  </div>
                  {(isAdmin || a.created_by === profile.id) && (
                    <button onClick={() => removeAnnouncement(a.id)} className="text-red-600 hover:underline text-xs">
                      Delete
                    </button>
                  )}
                </div>
                <p className="text-sm text-stone-600 mt-2 whitespace-pre-wrap">{a.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {sendRun &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">{sendRun.results.length < sendRun.total ? "Sending…" : "Done"}</h3>
              <p className="text-xs text-stone-500 mb-3">
                {sendRun.results.length} of {sendRun.total} processed
              </p>
              <div className="max-h-64 overflow-y-auto border border-stone-200 rounded-md divide-y divide-stone-100 mb-4">
                {sendRun.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5 text-sm">
                    <span>{r.name}</span>
                    {r.status === "sent" ? (
                      <span className="text-blue-700 text-xs flex items-center gap-1">
                        <CheckCircle2 size={13} /> Sent
                      </span>
                    ) : (
                      <span className="text-red-600 text-xs" title={r.error}>
                        Failed
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {sendRun.results.length >= sendRun.total && (
                <button onClick={() => setSendRun(null)} className="btn-primary w-full">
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
/* Homework — teachers post text/audio/video homework per class,        */
/* it appears automatically on that class's guardian dashboards.        */
/* ------------------------------------------------------------------ */

function HomeworkTab({ school, classes, profile, isAdmin, plans, showToast }) {
  const allowsMedia = api.schoolAllowsHomeworkMedia(school, plans);
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [mediaFile, setMediaFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [uploadNote, setUploadNote] = useState("");

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const rows = await api.fetchHomeworkForClass(school.id, classId);
    setList(rows);
    setLoading(false);
  }, [school.id, classId]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setDueDate("");
    setMediaFile(null);
    setUploadNote("");
  };
const post = async (e) => {
    e.preventDefault();
    if (!title.trim() || !classId) return;
    if (mediaFile && !allowsMedia) {
      const isImage = mediaFile.type.startsWith("image/");
      if (!isImage) {
        alert("Audio and video homework require the Premium plan. Please attach a picture instead, or ask your admin to upgrade the school's plan.");
        return;
      }
    }
    setPosting(true);
    try {
      let mediaUrl = null;
      let mediaType = null;
      if (mediaFile) {
        const isVideo = mediaFile.type.startsWith("video/");
        const isAudio = mediaFile.type.startsWith("audio/");
        const isImage = mediaFile.type.startsWith("image/");
  mediaType = isVideo ? "video" : isAudio ? "audio" : isImage ? "image" : null;
  const ext = api.fileExt(mediaFile);
  const path = `${school.id}/${classId}/${Date.now()}.${isVideo ? "webm" : ext}`;
  if (isImage) {
    setUploadNote("Uploading…");
    mediaUrl = await api.uploadImage("homework-media", path, mediaFile);
  } else {
    if (isVideo) setUploadNote("Compressing video…");
    else setUploadNote("Uploading…");
    mediaUrl = await api.uploadHomeworkMedia("homework-media", path, mediaFile);
  }
}
      await api.addHomework({
        school_id: school.id,
        class_id: classId,
        teacher_id: profile.id,
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
        media_url: mediaUrl,
        media_type: mediaType,
      });

      const guardianIds = await api.fetchGuardianIdsForClass(school.id, classId);
      await api.createNotifications(
        guardianIds.map((gid) => ({
          school_id: school.id,
          user_id: gid,
          type: "homework",
          title: `New homework: ${title.trim()}`,
          body: description.trim().slice(0, 140) || null,
          link_tab: "homework",
        }))
      );

      showToast("Homework posted");
      resetForm();
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setPosting(false);
      setUploadNote("");
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this homework? Guardians will no longer see it.")) return;
    try {
      await api.deleteHomework(id);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Post homework</h2>
        <p className="text-xs text-stone-500 mb-3">
          Add homework as text, or attach an audio or video explanation. It appears automatically on this class's
          guardian dashboards. Videos are compressed automatically before upload to keep storage use low.
        </p>
        <form onSubmit={post} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Class">
              <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Due date (optional)">
              <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Title">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Maths — Exercise 4" required />
          </Field>
          <Field label="Instructions (optional)">
            <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Type out the homework here…" />
          </Field>
         <Field label={allowsMedia ? "Attach a picture, audio, or video (optional)" : "Attach a picture (optional)"}>
  <input
    type="file"
    accept={allowsMedia ? "image/*,audio/*,video/*" : "image/*"}
    className="input"
    onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
  />
  {!allowsMedia && (
    <p className="text-xs text-stone-400 mt-1">
      Audio and video homework require the Premium plan — your school's current plan supports text and pictures only.
    </p>
  )}
</Field>
          <button type="submit" disabled={posting} className="btn-primary disabled:opacity-50">
            {posting ? uploadNote || "Posting…" : "Post homework"}
          </button>
        </form>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">
          Posted homework — {classes.find((c) => c.id === classId)?.name}
        </h2>
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : list.length === 0 ? (
          <p className="text-stone-400 text-sm">No homework posted for this class yet.</p>
        ) : (
          <div className="space-y-3">
            {list.map((hw) => (
              <div key={hw.id} className="border border-stone-200 rounded-md p-3">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                  <p className="font-medium text-sm text-stone-800">{hw.title}</p>
                  <div className="flex items-center gap-2">
                    {hw.due_date && (
                      <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                        Due {hw.due_date}
                      </span>
                    )}
                    {(isAdmin || hw.teacher_id === profile.id) && (
                      <button onClick={() => remove(hw.id)} className="text-red-600 hover:underline text-xs">
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-stone-400 mb-2">{new Date(hw.created_at).toLocaleDateString()}</p>
                {hw.description && <p className="text-sm text-stone-600 whitespace-pre-wrap mb-2">{hw.description}</p>}
               {hw.media_url && hw.media_type === "image" && <img src={hw.media_url} alt={hw.title} className="w-full rounded-md max-h-64 object-contain" />}
                {hw.media_url && hw.media_type === "audio" && <audio controls src={hw.media_url} className="w-full" />}
                {hw.media_url && hw.media_type === "video" && <video controls src={hw.media_url} className="w-full rounded-md max-h-64" />}
              </div>
            ))}
          </div>
        )}
      </section>
      <StyleHelpers />
    </div>
  );
}
/* ------------------------------------------------------------------ */
/* Lesson Notes — teachers submit weekly lesson notes and termly        */
/* schemes of learning; admin vets each with optional feedback.         */
/* ------------------------------------------------------------------ */

function LessonNotesTab({ school, classes, profile, isAdmin, showToast }) {
  return isAdmin ? (
    <LessonNotesAdminView school={school} classes={classes} profile={profile} showToast={showToast} />
  ) : (
    <LessonNotesTeacherView school={school} classes={classes} profile={profile} showToast={showToast} />
  );
}

function statusBadge(status) {
  if (status === "vetted")
    return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700">Vetted</span>;
  if (status === "needs_revision")
    return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-50 text-red-700">Needs Revision</span>;
  return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-700">Pending Review</span>;
}

function LessonNotesTeacherView({ school, classes, profile, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [subject, setSubject] = useState("");
  const [noteType, setNoteType] = useState("weekly");
  const [weekStart, setWeekStart] = useState("");
  const [term, setTerm] = useState(school.current_term);
  const [academicYear, setAcademicYear] = useState(school.academic_year);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const rows = await api.fetchLessonNotesForTeacher(school.id, profile.id);
    setList(rows);
    setLoading(false);
  }, [school.id, profile.id]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setSubject("");
    setTitle("");
    setWeekStart("");
    setFile(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !classId || !file) {
      alert("Please choose a class, add a title, and attach a file.");
      return;
    }
    setPosting(true);
    try {
      const ext = api.fileExt(file);
      const path = `${school.id}/${profile.id}/${Date.now()}.${ext}`;
      const fileUrl = await api.uploadFile("lesson-notes", path, file);
      await api.addLessonNote({
        school_id: school.id,
        teacher_id: profile.id,
        class_id: classId,
        subject: subject.trim() || null,
        note_type: noteType,
        week_start: noteType === "weekly" ? weekStart || null : null,
        term: noteType === "scheme" ? term : null,
        academic_year: noteType === "scheme" ? academicYear : null,
        title: title.trim(),
        file_url: fileUrl,
        status: "pending",
      });

      const admins = await api.fetchAdmins(school.id);
      await api.createNotifications(
        admins.map((a) => ({
          school_id: school.id,
          user_id: a.id,
          type: "lesson_note",
          title: `${profile.full_name || "A teacher"} submitted lesson notes for vetting`,
          body: title.trim(),
          link_tab: "lessonNotes",
        }))
      );

      showToast("Submitted for vetting");
      resetForm();
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setPosting(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this submission?")) return;
    try {
      await api.deleteLessonNote(id);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Submit lesson notes</h2>
        <p className="text-xs text-stone-500 mb-3">
          Upload your weekly lesson notes or termly scheme of learning here for your head teacher/admin to vet.
        </p>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Class">
              <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Subject (optional)">
              <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Mathematics" />
            </Field>
          </div>

          <Field label="Type">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNoteType("weekly")}
                className={noteType === "weekly" ? "btn-primary" : "btn-secondary"}
              >
                Weekly Lesson Notes
              </button>
              <button
                type="button"
                onClick={() => setNoteType("scheme")}
                className={noteType === "scheme" ? "btn-primary" : "btn-secondary"}
              >
                Termly Scheme of Learning
              </button>
            </div>
          </Field>

          {noteType === "weekly" ? (
            <Field label="Week starting">
              <input type="date" className="input" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
            </Field>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Term">
                <select className="input" value={term} onChange={(e) => setTerm(e.target.value)}>
                  {TERMS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Academic year">
                <input className="input" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
              </Field>
            </div>
          )}

          <Field label="Title">
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={noteType === "weekly" ? "e.g. Week 5 Lesson Notes" : "e.g. Term 1 Scheme of Learning"}
              required
            />
          </Field>

          <Field label="Attach file (PDF, Word document, or photo of your notes)">
            <input type="file" accept=".pdf,.doc,.docx,image/*" className="input" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
          </Field>

          <button type="submit" disabled={posting} className="btn-primary disabled:opacity-50">
            {posting ? "Submitting…" : "Submit for vetting"}
          </button>
        </form>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">My submissions</h2>
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : list.length === 0 ? (
          <p className="text-stone-400 text-sm">You haven't submitted anything yet.</p>
        ) : (
          <div className="space-y-3">
            {list.map((n) => (
              <div key={n.id} className="border border-stone-200 rounded-md p-3">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                  <p className="font-medium text-sm text-stone-800">{n.title}</p>
                  {statusBadge(n.status)}
                </div>
                <p className="text-xs text-stone-500 mb-2">
                  {classes.find((c) => c.id === n.class_id)?.name || n.class_id}
                  {n.subject && ` · ${n.subject}`} ·{" "}
                  {n.note_type === "weekly" ? `Week of ${n.week_start || "—"}` : `${n.term} · ${n.academic_year}`} ·{" "}
                  {new Date(n.created_at).toLocaleDateString()}
                </p>
                <a href={n.file_url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline text-xs">
                  View file
                </a>
                {n.status === "needs_revision" && n.admin_feedback && (
                  <div className="mt-2 bg-red-50 border border-red-200 rounded-md px-3 py-2 text-xs text-red-700">
                    <strong>Feedback:</strong> {n.admin_feedback}
                  </div>
                )}
                {n.status === "vetted" && n.admin_feedback && (
                  <div className="mt-2 bg-blue-50 border border-blue-200 rounded-md px-3 py-2 text-xs text-blue-700">
                    <strong>Feedback:</strong> {n.admin_feedback}
                  </div>
                )}
                {n.status === "pending" && (
                  <button onClick={() => remove(n.id)} className="mt-2 text-red-600 hover:underline text-xs block">
                    Delete
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <StyleHelpers />
    </div>
  );
}

function LessonNotesAdminView({ school, classes, profile, showToast }) {
  const [list, setList] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState("all");
  const [filterStatus, setFilterStatus] = useState("pending");
  const [reviewing, setReviewing] = useState(null); // the note being reviewed
  const [reviewStatus, setReviewStatus] = useState("vetted");
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [rows, t] = await Promise.all([api.fetchLessonNotesForSchool(school.id), api.fetchTeachers(school.id)]);
    setList(rows);
    setTeachers(t);
    setLoading(false);
  }, [school.id]);

  useEffect(() => {
    load();
  }, [load]);

  const teacherName = (id) => teachers.find((t) => t.id === id)?.full_name || teachers.find((t) => t.id === id)?.email || "Unknown";

  const filtered = list.filter((n) => {
    if (filterClass !== "all" && n.class_id !== filterClass) return false;
    if (filterStatus !== "all" && n.status !== filterStatus) return false;
    return true;
  });

  const openReview = (note) => {
    setReviewing(note);
    setReviewStatus("vetted");
    setReviewFeedback(note.admin_feedback || "");
  };

  const saveReview = async () => {
    if (reviewStatus === "needs_revision" && !reviewFeedback.trim()) {
      alert("Please add feedback explaining what needs to change.");
      return;
    }
    setSaving(true);
    try {
      await api.vetLessonNote(reviewing.id, {
        status: reviewStatus,
        admin_feedback: reviewFeedback.trim() || null,
        vetted_by: profile.id,
        vetted_at: new Date().toISOString(),
      });

      await api.createNotifications([
        {
          school_id: school.id,
          user_id: reviewing.teacher_id,
          type: "lesson_note_vetted",
          title: reviewStatus === "vetted" ? `"${reviewing.title}" has been vetted` : `"${reviewing.title}" needs revision`,
          body: reviewFeedback.trim() || null,
          link_tab: "lessonNotes",
        },
      ]);

      showToast(reviewStatus === "vetted" ? "Marked as vetted" : "Sent back for revision");
      setReviewing(null);
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Lesson notes vetting</h2>
        <p className="text-xs text-stone-500 mb-3">
          Review weekly lesson notes and termly schemes of learning submitted by teachers.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Class">
            <select className="input" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
              <option value="all">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="pending">Pending review</option>
              <option value="needs_revision">Needs revision</option>
              <option value="vetted">Vetted</option>
              <option value="all">All</option>
            </select>
          </Field>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-3">{filtered.length} submission(s)</h2>
        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="text-stone-400 text-sm">Nothing matches this filter.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((n) => (
              <div key={n.id} className="border border-stone-200 rounded-md p-3">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                  <p className="font-medium text-sm text-stone-800">{n.title}</p>
                  {statusBadge(n.status)}
                </div>
                <p className="text-xs text-stone-500 mb-2">
                  {teacherName(n.teacher_id)} · {classes.find((c) => c.id === n.class_id)?.name || n.class_id}
                  {n.subject && ` · ${n.subject}`} ·{" "}
                  {n.note_type === "weekly" ? `Week of ${n.week_start || "—"}` : `${n.term} · ${n.academic_year}`} ·{" "}
                  {new Date(n.created_at).toLocaleDateString()}
                </p>
                <div className="flex items-center gap-3">
                  <a href={n.file_url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline text-xs">
                    View file
                  </a>
                  <button onClick={() => openReview(n)} className="text-blue-700 hover:underline text-xs">
                    {n.status === "pending" ? "Review" : "Update review"}
                  </button>
                </div>
                {n.admin_feedback && (
                  <div className="mt-2 bg-stone-50 border border-stone-200 rounded-md px-3 py-2 text-xs text-stone-600">
                    <strong>Your feedback:</strong> {n.admin_feedback}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {reviewing &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
              <h3 className="font-semibold text-stone-800 mb-1">Review "{reviewing.title}"</h3>
              <p className="text-xs text-stone-500 mb-3">
                Submitted by {teacherName(reviewing.teacher_id)}
              </p>
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => setReviewStatus("vetted")}
                  className={reviewStatus === "vetted" ? "btn-primary flex-1" : "btn-secondary flex-1"}
                >
                  Mark as Vetted
                </button>
                <button
                  onClick={() => setReviewStatus("needs_revision")}
                  className={reviewStatus === "needs_revision" ? "btn-primary flex-1" : "btn-secondary flex-1"}
                >
                  Needs Revision
                </button>
              </div>
              <Field label={reviewStatus === "needs_revision" ? "Feedback (required)" : "Feedback (optional)"}>
                <textarea
                  className="input"
                  rows={4}
                  value={reviewFeedback}
                  onChange={(e) => setReviewFeedback(e.target.value)}
                  placeholder="Comments for the teacher…"
                />
              </Field>
              <div className="flex gap-2 mt-3">
                <button onClick={saveReview} disabled={saving} className="btn-primary flex-1 disabled:opacity-50">
                  {saving ? "Saving…" : "Save"}
                </button>
                <button onClick={() => setReviewing(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Timetable / class scheduling                                         */
/* ------------------------------------------------------------------ */

const TIMETABLE_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
// "Assembly" added alongside the existing Worship / Extra-Curricular Activities
// options so schools can reserve a school-wide period for any of these.
const FIXED_ACTIVITY_OPTIONS = ["", "Assembly", "Worship", "Break", "Lunch", "Extra-Curricular Activities"];
function printTimetableLandscape() {
  const styleTag = document.createElement("style");
  styleTag.id = "force-landscape-print";
  styleTag.textContent = "@page { size: A4 landscape; margin: 10mm; }";
  document.head.appendChild(styleTag);
  const cleanup = () => {
    styleTag.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}
function FixedActivityFields({ newPeriod, setNewPeriod }) {
  const toggleDay = (day) => {
    setNewPeriod((f) => ({
      ...f,
      fixedDays: f.fixedDays.includes(day) ? f.fixedDays.filter((d) => d !== day) : [...f.fixedDays, day],
    }));
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select
        className="input w-auto"
        value={newPeriod.fixedActivity}
        onChange={(e) => {
          const val = e.target.value;
          setNewPeriod((f) => ({ ...f, fixedActivity: val, fixedDays: val && f.fixedDays.length === 0 ? [...TIMETABLE_DAYS] : f.fixedDays }));
        }}
      >
        <option value="">Regular teaching period</option>
        {FIXED_ACTIVITY_OPTIONS.filter(Boolean).map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      {newPeriod.fixedActivity && (
        <div className="flex gap-1">
          {TIMETABLE_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => toggleDay(d)}
              className={`text-xs px-2 py-1 rounded border ${
                newPeriod.fixedDays.includes(d) ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-500"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TimetableTab({ school, classes, isAdmin, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [periods, setPeriods] = useState([]);
  const [entries, setEntries] = useState({}); // `${day}-${periodIndex}` -> row
  const [loading, setLoading] = useState(true);
  const [newPeriod, setNewPeriod] = useState({ label: "", start_time: "", end_time: "", fixedActivity: "", fixedDays: [] });
  const [insertAtStart, setInsertAtStart] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState(null);
  const [editForm, setEditForm] = useState({ label: "", start_time: "", end_time: "", fixedActivity: "", fixedDays: [] });
  const [savingCell, setSavingCell] = useState("");
  // Controls the print-preview modal — rendered via a portal straight to
  // document.body so it escapes the "no-print" wrapper around the tab
  // content (that wrapper sets display:none on everything inside it when
  // printing, which was silently blanking the timetable print-out before).
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  // Period structure is level-scoped (KG, Lower Primary, Upper Primary,
  // JHS, etc. can each have their own period count and times — e.g. KG
  // finishing earlier than JHS). The level is derived automatically from
  // whichever class is currently selected below.
  const classLevel = useMemo(() => LEVEL_GROUP_BY_CLASS[baseClassId(classId)] || "kg", [classId]);
  const classLevelClassIds = useMemo(
    () => getSchoolClasses(school).filter((c) => LEVEL_GROUP_BY_CLASS[c.baseClassId] === classLevel).map((c) => c.id),
    [school, classLevel]
  );

  const [level, setLevel] = useState("kg");
  const [freq, setFreq] = useState({}); // subject -> periodsPerWeek
  const [doubleFreq, setDoubleFreq] = useState({}); // subject -> true/false
  const [loadingFreq, setLoadingFreq] = useState(false);
  const [savingFreq, setSavingFreq] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState(null); // { placed, unplaced: [{classId, subject}] }

  // Teacher directory, so we can show the assigned teacher's name alongside
  // the subject in each cell.
  const [teachers, setTeachers] = useState([]);
  const [teacherAssignments, setTeacherAssignments] = useState([]);

  useEffect(() => {
    (async () => {
      const [t, a] = await Promise.all([api.fetchTeachers(school.id), api.fetchTeacherClasses(school.id)]);
      setTeachers(t);
      setTeacherAssignments(a);
    })();
  }, [school.id]);

  // Finds the teacher assigned to this class for this subject (if any).
  // Only matches teachers with an explicit subject list that includes it —
  // teachers with an empty subjects list ("access to all subjects") are
  // ambiguous, so we don't guess for display purposes.
  const teacherNameForSubject = useCallback(
    (subject) => {
      if (!subject) return null;
      const assignment = teacherAssignments.find(
        (a) => a.class_id === classId && (a.subjects || []).includes(subject)
      );
      if (!assignment) return null;
      const teacher = teachers.find((t) => t.id === assignment.teacher_id);
      return teacher?.full_name || null;
    },
    [teacherAssignments, teachers, classId]
  );

  const levelSubjects = school.class_subjects[classIdsForLevel(level)[0]] || [];

  const loadFreq = useCallback(async () => {
  setLoadingFreq(true);
  const rows = await api.fetchSubjectFrequency(school.id, level);
  const map = {};
  const doubleMap = {};
  rows.forEach((r) => {
    map[r.subject] = r.periods_per_week;
    doubleMap[r.subject] = Boolean(r.is_double);
  });
  setFreq(map);
  setDoubleFreq(doubleMap);
  setLoadingFreq(false);
}, [school.id, level]);
  useEffect(() => {
    loadFreq();
  }, [loadFreq]);

 const saveFreq = async () => {
  setSavingFreq(true);
  try {
    for (const subject of levelSubjects) {
      await api.saveSubjectFrequency(school.id, level, subject, Number(freq[subject]) || 0, Boolean(doubleFreq[subject]));
    }
    showToast("Saved");
  } catch (err) {
    alert(err.message);
  } finally {
    setSavingFreq(false);
  }
};
  const generateForLevel = async () => {
    const baseIds = classIdsForLevel(level);
    const levelClassIds = getSchoolClasses(school)
      .filter((c) => baseIds.includes(c.baseClassId))
      .map((c) => c.id);
    const totalPeriods = Object.values(freq).reduce((a, n) => a + (Number(n) || 0), 0);
    if (totalPeriods === 0) {
      alert("Set at least one subject's periods-per-week above first.");
      return;
    }
    if (!confirm(`Generate the timetable for every ${LEVEL_LABELS[level]} class? This overwrites their current timetable.`)) return;
    setGenerating(true);
    setGenResult(null);
    try {
      const [allPeriods, teacherClassRows] = await Promise.all([api.fetchPeriods(school.id, level), api.fetchTeacherClasses(school.id)]);
      if (allPeriods.length === 0) {
        alert("Set up your school's periods first (below).");
        setGenerating(false);
        return;
      }
      const teacherMap = {};
      teacherClassRows.forEach((tc) => {
        if (levelClassIds.includes(tc.class_id) && tc.subjects && tc.subjects.length > 0) {
          tc.subjects.forEach((subj) => {
            teacherMap[`${tc.class_id}::${subj}`] = tc.teacher_id;
          });
        }
      });
       const subjectFrequency = levelSubjects.map((subject) => ({
  subject,
  periodsPerWeek: Number(freq[subject]) || 0,
  isDouble: Boolean(doubleFreq[subject]),
}));   
  const { grid, unplaced } = generateLevelTimetable({
        classIds: levelClassIds,
        periods: allPeriods,
        subjectFrequency,
        teacherMap,
      });
const isFixedForDay = (period, day) => {
  if (!period.fixed_activity) return false;
  if (!period.fixed_days || period.fixed_days.length === 0) return true;
  return period.fixed_days.includes(day);
};

const rows = [];
levelClassIds.forEach((cid) => {
  TIMETABLE_DAYS.forEach((day) => {
    allPeriods.forEach((p) => {
      if (isFixedForDay(p, day)) return; // don't save the fixed activity as if it were a subject
      const subject = grid[cid][day][p.period_index];
      if (subject) rows.push({ school_id: school.id, class_id: cid, day_of_week: day, period_index: p.period_index, subject });
    });
  });
});
await api.clearTimetableEntriesForClasses(school.id, levelClassIds);
await api.bulkUpsertTimetableEntries(rows);
            setGenResult({ placed: rows.length, unplaced });
      showToast("Timetable generated");
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const [p, e] = await Promise.all([api.fetchPeriods(school.id, classLevel), api.fetchTimetable(school.id, classId)]);
    setPeriods(p);
    const map = {};
    e.forEach((row) => {
      map[`${row.day_of_week}-${row.period_index}`] = row;
    });
    setEntries(map);
    setLoading(false);
  }, [school.id, classId, classLevel]);

  useEffect(() => {
    load();
  }, [load]);

  const addPeriod = async (e) => {
    e.preventDefault();
    if (!newPeriod.label.trim()) return;
    try {
      let nextIndex;
      if (insertAtStart && periods.length > 0) {
        // Shift every existing period's index up by 1, highest first, so we
        // never briefly collide with a period that hasn't moved yet — and
        // shift each class's already-saved timetable_entries along with it,
        // so a subject saved against "Period 1" doesn't silently end up
        // displayed under the new period instead.
        const sortedDesc = [...periods].sort((a, b) => b.period_index - a.period_index);
        for (const p of sortedDesc) {
          const newIndex = p.period_index + 1;
          await api.updatePeriod(p.id, { period_index: newIndex });
          await api.shiftTimetableEntriesPeriodIndex(school.id, classLevelClassIds, p.period_index, newIndex);
        }
        nextIndex = 1;
      } else {
        nextIndex = periods.length > 0 ? Math.max(...periods.map((p) => p.period_index)) + 1 : 1;
      }
      await api.addPeriod({
        school_id: school.id,
        level: classLevel,
        period_index: nextIndex,
        label: newPeriod.label,
        start_time: newPeriod.start_time,
        end_time: newPeriod.end_time,
        fixed_activity: newPeriod.fixedActivity || null,
        fixed_days: newPeriod.fixedActivity ? newPeriod.fixedDays : null,
      });
      setNewPeriod({ label: "", start_time: "", end_time: "", fixedActivity: "", fixedDays: [] });
      setInsertAtStart(false);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const fillAssemblyPreset = () => {
    setNewPeriod({
      label: "Assembly",
      start_time: "07:30",
      end_time: "07:45",
      fixedActivity: "Assembly",
      fixedDays: [...TIMETABLE_DAYS],
    });
    setInsertAtStart(true);
  };

  const removePeriod = async (id) => {
    if (!confirm(`Remove this period from the ${LEVEL_LABELS[classLevel]} timetable structure? This affects every ${LEVEL_LABELS[classLevel]} class.`)) return;
    try {
      await api.deletePeriod(id);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  // Worship and Extra-Curricular Activities aren't usually a brand new slot —
  // Ghanaian schools typically hold Worship in the existing first period
  // (on the day(s) it happens) and Extra-Curricular Activities in the
  // existing last period (usually Friday only), with normal subjects the
  // rest of the week. So instead of adding new periods for these, we edit
  // an existing period's fixed-activity setting.
  const startEditPeriod = (p) => {
    setEditingPeriodId(p.id);
    setEditForm({
      label: p.label,
      start_time: p.start_time || "",
      end_time: p.end_time || "",
      fixedActivity: p.fixed_activity || "",
      fixedDays: p.fixed_days || [],
    });
  };

  const cancelEditPeriod = () => {
    setEditingPeriodId(null);
    setEditForm({ label: "", start_time: "", end_time: "", fixedActivity: "", fixedDays: [] });
  };

  const saveEditPeriod = async (id) => {
    if (!editForm.label.trim()) return;
    try {
      await api.updatePeriod(id, {
        label: editForm.label,
        start_time: editForm.start_time,
        end_time: editForm.end_time,
        fixed_activity: editForm.fixedActivity || null,
        fixed_days: editForm.fixedActivity ? editForm.fixedDays : null,
      });
      cancelEditPeriod();
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  // FIX: use baseClassId() — school.class_subjects is keyed by base class id
  // (e.g. "b1"), not by stream id (e.g. "b1a"), so streamed classes were
  // getting an empty subject list here before.
  const subjectOptions = ["", ...(school.class_subjects[baseClassId(classId)] || []), "Break", "Lunch", "Assembly", "Games"];

  const setCell = async (day, periodIndex, subject) => {
    const key = `${day}-${periodIndex}`;
    setSavingCell(key);
    try {
      const saved = await api.upsertTimetableEntry({ school_id: school.id, class_id: classId, day_of_week: day, period_index: periodIndex, subject });
      setEntries((prev) => ({ ...prev, [key]: saved }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingCell("");
    }
  };

  const currentClassName = classes.find((c) => c.id === classId)?.name;

  return (
    <div className="space-y-4">
      {isAdmin && (
        <section className="no-print bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <h2 className="font-semibold text-stone-800 mb-1">Auto-generate by level</h2>
          <p className="text-xs text-stone-500 mb-3">
            Set how many periods per week each subject should get for a level, then generate every class in that
            level at once — including every stream. If a subject is taught by the same teacher across multiple
            classes (set up in Teachers → Configure), that teacher's periods are automatically kept from overlapping.
          </p>
          <Field label="Level">
            <select className="input max-w-xs" value={level} onChange={(e) => setLevel(e.target.value)}>
              {Object.entries(LEVEL_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {loadingFreq ? (
            <p className="text-stone-400 text-sm mt-3">Loading…</p>
          ) : levelSubjects.length === 0 ? (
            <p className="text-stone-400 text-sm mt-3">No subjects configured for this level yet — add them in Setup first.</p>
          ) : (
            <>
              <div className="mt-3 grid sm:grid-cols-2 gap-2">
  {levelSubjects.map((subject) => (
    <div key={subject} className="flex items-center justify-between gap-2 border border-stone-200 rounded-md px-3 py-2">
      <span className="text-sm text-stone-700">{subject}</span>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs text-stone-500 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(doubleFreq[subject])}
            onChange={(e) => setDoubleFreq((f) => ({ ...f, [subject]: e.target.checked }))}
          />
          Double
        </label>
        <input
          type="number"
          min={0}
          max={TIMETABLE_DAYS.length * (periods.length || 20)}
          className="input w-20 py-1"
          value={freq[subject] ?? ""}
          onChange={(e) => setFreq((f) => ({ ...f, [subject]: e.target.value }))}
          placeholder="0"
        />
      </div>
    </div>
  ))}
</div>     
         <div className="flex items-center gap-2 mt-3 flex-wrap">
                <button onClick={saveFreq} disabled={savingFreq} className="btn-secondary disabled:opacity-50">
                  {savingFreq ? "Saving…" : "Save frequencies"}
                </button>
                <button onClick={generateForLevel} disabled={generating} className="btn-primary disabled:opacity-50">
                  {generating ? "Generating…" : `Generate timetable for ${LEVEL_LABELS[level]}`}
                </button>
              </div>
            </>
          )}
          {genResult && (
            <div
              className={`mt-3 rounded-md px-3 py-2 text-sm ${
                genResult.unplaced.length > 0 ? "bg-amber-50 border border-amber-300 text-amber-800" : "bg-blue-50 border border-blue-300 text-blue-800"
              }`}
            >
              {genResult.placed} period(s) scheduled.
              {genResult.unplaced.length > 0 && (
                <>
                  {" "}
                  {genResult.unplaced.length} couldn't fit without a clash — add more periods, or place these manually
                  below: {genResult.unplaced.map((u) => `${classes.find((c) => c.id === u.classId)?.name || u.classId} ${u.subject}`).join(", ")}.
                </>
              )}
            </div>
          )}
        </section>
      )}

      <section className="no-print bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="flex items-end justify-between flex-wrap gap-3">
          <Field label="Class">
            <select className="input max-w-xs" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <button
            onClick={() => setPrintPreviewOpen(true)}
            disabled={periods.length === 0}
            className="btn-secondary flex items-center gap-2 disabled:opacity-50"
          >
            <Printer size={16} /> Print timetable
          </button>
        </div>
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : periods.length === 0 ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <p className="text-stone-400 text-sm mb-3">No periods defined for {LEVEL_LABELS[classLevel]} yet.</p>
          {isAdmin ? (
            <form onSubmit={addPeriod} className="space-y-2">
              <div className="flex gap-2 flex-wrap">
                <input
                  className="input flex-1 min-w-[140px]"
                  placeholder="Label (e.g. Period 1)"
                  value={newPeriod.label}
                  onChange={(e) => setNewPeriod((f) => ({ ...f, label: e.target.value }))}
                />
                <input type="time" className="input w-32" value={newPeriod.start_time} onChange={(e) => setNewPeriod((f) => ({ ...f, start_time: e.target.value }))} />
                <input type="time" className="input w-32" value={newPeriod.end_time} onChange={(e) => setNewPeriod((f) => ({ ...f, end_time: e.target.value }))} />
              </div>
              <FixedActivityFields newPeriod={newPeriod} setNewPeriod={setNewPeriod} />
              <button type="submit" className="btn-primary">
                Add period
              </button>
            </form>
          ) : (
            <p className="text-xs text-stone-400">Ask your admin to set up the school's period structure.</p>
          )}
        </section>
      ) : (
        <>
          <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5 overflow-x-auto">
            <h2 className="font-semibold text-stone-800 mb-3">{currentClassName} Timetable</h2>
            <table className="w-full text-xs border-collapse min-w-[900px]">
              <thead>
                <tr>
                  <th className="p-2 border border-stone-200 bg-stone-50 text-left">Day</th>
                  {periods.map((p) => (
                    <th key={p.id} className="p-2 border border-stone-200 bg-stone-50 text-center">
                      <div className="font-medium">{p.label}</div>
                      {(p.start_time || p.end_time) && (
                        <div className="text-[10px] text-stone-400">
                          {p.start_time}–{p.end_time}
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIMETABLE_DAYS.map((day) => (
                  <tr key={day} className="hover:bg-stone-50/60">
                    <td className="p-2 border border-stone-200 font-semibold bg-stone-50">{day}</td>
                    {periods.map((p) => {
                      const key = `${day}-${p.period_index}`;
                      const entry = entries[key];
                      const isFixedToday =
                        p.fixed_activity && (!p.fixed_days || p.fixed_days.length === 0 || p.fixed_days.includes(day));
                      const teacherName = !isFixedToday ? teacherNameForSubject(entry?.subject) : null;

                      return (
                        <td key={p.id} className="p-1 border border-stone-200 text-center">
                          {isFixedToday ? (
                            <span className="text-blue-700 font-medium text-xs">{p.fixed_activity}</span>
                          ) : isAdmin ? (
                            <div>
                              <select
                                className="input py-1 text-xs"
                                value={entry?.subject || ""}
                                onChange={(e) => setCell(day, p.period_index, e.target.value)}
                              >
                                {subjectOptions.map((s) => (
                                  <option key={s} value={s}>
                                    {s || "—"}
                                  </option>
                                ))}
                              </select>
                              {teacherName && <div className="text-[10px] text-stone-500 mt-0.5">{teacherName}</div>}
                            </div>
                          ) : (
                            <div>
                              <span className="text-stone-700">{entry?.subject || "—"}</span>
                              {teacherName && <div className="text-[10px] text-stone-500">{teacherName}</div>}
                            </div>
                          )}
                          {savingCell === key && <div className="text-[10px] text-stone-400">saving...</div>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {isAdmin && (
            <section className="no-print bg-white rounded-lg border border-stone-200 p-4 md:p-5">
              <h2 className="font-semibold text-stone-800 mb-2">
                Period structure — {LEVEL_LABELS[classLevel]}
              </h2>
              <p className="text-xs text-stone-500 mb-3">
                Applies to every {LEVEL_LABELS[classLevel]} class (including every stream). Other levels — e.g. KG
                finishing earlier than JHS — can have a completely different number of periods and times; switch the
                Class dropdown above to a class in another level to set up that level's periods separately. A period
                marked with a fixed activity is skipped by the subject timetable and shows that activity instead, on
                the day(s) you choose — every other day it behaves as a normal teaching period.
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-md px-3 py-2 mb-3 text-xs text-blue-800 space-y-1">
                <p>
                  <strong>Assembly</strong> (10–15 min, every morning): use "Fill in Assembly" below, then Add period —
                  it's inserted as a short new period before Period 1.
                </p>
                <p>
                  <strong>Worship</strong> (usually the first period, on a specific day): click <strong>Edit</strong> on
                  your first period below and set it as a fixed activity for that day only.
                </p>
                <p>
                  <strong>Extra-Curricular Activities</strong> (usually the last period, usually Fridays): click{" "}
                  <strong>Edit</strong> on your last period below and set it as a fixed activity for Friday only.
                </p>
              </div>
              <div className="space-y-2 mb-3">
                {periods.map((p) => (
                  <div key={p.id} className="border border-stone-200 rounded-md px-3 py-2 text-sm">
                    {editingPeriodId === p.id ? (
                      <div className="space-y-2">
                        <div className="flex gap-2 flex-wrap">
                          <input
                            className="input flex-1 min-w-[140px]"
                            placeholder="Label"
                            value={editForm.label}
                            onChange={(e) => setEditForm((f) => ({ ...f, label: e.target.value }))}
                          />
                          <input
                            type="time"
                            className="input w-32"
                            value={editForm.start_time}
                            onChange={(e) => setEditForm((f) => ({ ...f, start_time: e.target.value }))}
                          />
                          <input
                            type="time"
                            className="input w-32"
                            value={editForm.end_time}
                            onChange={(e) => setEditForm((f) => ({ ...f, end_time: e.target.value }))}
                          />
                        </div>
                        <FixedActivityFields newPeriod={editForm} setNewPeriod={setEditForm} />
                        <div className="flex gap-2">
                          <button onClick={() => saveEditPeriod(p.id)} className="btn-primary text-xs">
                            Save
                          </button>
                          <button onClick={cancelEditPeriod} className="btn-secondary text-xs">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span>
                          {p.label} {(p.start_time || p.end_time) && `(${p.start_time}–${p.end_time})`}
                          {p.fixed_activity && (
                            <span className="ml-2 text-xs text-blue-700">
                              — {p.fixed_activity} ({p.fixed_days && p.fixed_days.length > 0 ? p.fixed_days.join("/") : "every day"})
                            </span>
                          )}
                        </span>
                        <div className="flex gap-3">
                          <button onClick={() => startEditPeriod(p)} className="text-blue-700 hover:underline text-xs">
                            Edit
                          </button>
                          <button onClick={() => removePeriod(p.id)} className="text-red-600 hover:underline text-xs">
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <form onSubmit={addPeriod} className="space-y-2">
                <button type="button" onClick={fillAssemblyPreset} className="text-xs px-2.5 py-1 rounded-full border border-stone-300 text-stone-600 hover:border-blue-400">
                  Fill in: Morning Assembly (15 min, before Period 1, every day)
                </button>
                <div className="flex gap-2 flex-wrap">
                  <input
                    className="input flex-1 min-w-[140px]"
                    placeholder="Label (e.g. Period 5)"
                    value={newPeriod.label}
                    onChange={(e) => setNewPeriod((f) => ({ ...f, label: e.target.value }))}
                  />
                  <input type="time" className="input w-32" value={newPeriod.start_time} onChange={(e) => setNewPeriod((f) => ({ ...f, start_time: e.target.value }))} />
                  <input type="time" className="input w-32" value={newPeriod.end_time} onChange={(e) => setNewPeriod((f) => ({ ...f, end_time: e.target.value }))} />
                </div>
                <FixedActivityFields newPeriod={newPeriod} setNewPeriod={setNewPeriod} />
                {periods.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
                    <input type="checkbox" checked={insertAtStart} onChange={(e) => setInsertAtStart(e.target.checked)} />
                    Insert this as the very first period of the day (before {periods[0]?.label})
                  </label>
                )}
                <button type="submit" className="btn-primary">
                  Add period
                </button>
              </form>
            </section>
          )}
        </>
      )}

      {/* Print preview — rendered via a portal directly to document.body so
          it is NOT a descendant of the "no-print" <main> wrapper. That
          wrapper sets display:none !important on itself when printing,
          which (since display:none can't be undone by a descendant) was
          silently hiding the timetable no matter what class the table
          itself had. Portalling out to document.body, exactly like the
          Report Card and Ward report previews already do, fixes this. */}
      {printPreviewOpen &&
        createPortal(
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-5xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">{currentClassName} Timetable — Print Preview</h3>
                <div className="flex gap-2">
                  <button onClick={printTimetableLandscape} className="btn-primary flex items-center gap-2">                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setPrintPreviewOpen(false)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
             <div className="print-area timetable-print-area p-4">
                <h2 className="font-semibold text-stone-800 mb-3 text-center">
                  {school.name} — {currentClassName} Timetable
                </h2>
                <table className="w-full text-xs border-collapse" style={{ tableLayout: "fixed" }}>
                  <thead>
                    <tr>
                      <th className="p-2 border border-stone-300 bg-stone-100 text-left">Day</th>
                      {periods.map((p) => (
                        <th key={p.id} className="p-2 border border-stone-300 bg-stone-100 text-center">
                          <div className="font-medium">{p.label}</div>
                          {(p.start_time || p.end_time) && (
                            <div className="text-[10px] text-stone-500">
                              {p.start_time}–{p.end_time}
                            </div>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TIMETABLE_DAYS.map((day) => (
                      <tr key={day} className="hover:bg-stone-50/60">
                        <td className="p-2 border border-stone-300 font-semibold bg-stone-50">{day}</td>
                        {periods.map((p) => {
                          const key = `${day}-${p.period_index}`;
                          const entry = entries[key];
                          const isFixedToday =
                            p.fixed_activity && (!p.fixed_days || p.fixed_days.length === 0 || p.fixed_days.includes(day));
                          const teacherName = !isFixedToday ? teacherNameForSubject(entry?.subject) : null;
                          return (
                            <td key={p.id} className="p-1.5 border border-stone-300 text-center align-top">
                              {isFixedToday ? (
                                <span className="text-blue-700 font-medium">{p.fixed_activity}</span>
                              ) : (
                                <div>
                                  <div>{entry?.subject || "—"}</div>
                                  {teacherName && <div className="text-[10px] text-stone-500">{teacherName}</div>}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}
/* ------------------------------------------------------------------ */
/* Assessments tab — where individual assessment components (Assessment    */
/* 1–4, Exercises, Project Works, etc.) are entered. Whatever's saved here */
/* shows up automatically on the SBA tab as a read-only, already-weighted  */
/* score — the SBA tab only takes the exam mark. Both tabs read/write the  */
/* same rec.subjects[subject] data, just different fields within it        */
/* (componentScores here, examScore on the SBA tab).                       */
/* ------------------------------------------------------------------ */

function SbaTab({ school, classes, profile, isAdmin, year, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [importingExcel, setImportingExcel] = useState(false);
  const [term, setTerm] = useState(school.current_term);
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({});
  const [myAssignments, setMyAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");

  const subjects = school.class_subjects[baseClassId(classId)] || [];
  const sbaComponents = school.sba_components || [];
  const scheme = describeScheme(school);

  const myAssignment = isAdmin ? null : myAssignments.find((a) => a.class_id === classId);
  const allowedSubjects =
    isAdmin || !myAssignment || !myAssignment.subjects || myAssignment.subjects.length === 0
      ? subjects
      : subjects.filter((s) => myAssignment.subjects.includes(s));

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

  const setComponentScore = (studentId, componentKey, value) => {
    const component = sbaComponents.find((c) => c.key === componentKey);
    const { valid, error } = validateComponentScore(value, component);
    if (!valid) {
      alert(error);
      return;
    }
    const rec = getRec(studentId);
    const existingSubjectData = rec.subjects?.[subject] || {};
    const nextComponentScores = { ...(existingSubjectData.componentScores || {}), [componentKey]: value === "" ? undefined : Number(value) };
    const nextSubjectData = { ...existingSubjectData, componentScores: nextComponentScores };
    const nextSubjects = { ...rec.subjects, [subject]: nextSubjectData };
    const patch = { subjects: nextSubjects };
    // Stamp the scheme snapshot the first time this record gets new-shape
    // data, so it stays fixed for this record even if the school later
    // changes its scheme or components (historical results don't shift).
    if (!rec.scheme_snapshot) patch.scheme_snapshot = buildSchemeSnapshot(school);
    saveField(studentId, patch);
  };
  const downloadComponentTemplate = () => {
  if (!subject || sbaComponents.length === 0) {
    alert("Pick a subject first — the template needs to know which components to include.");
    return;
  }
  const header = ["Admission No.", "Name", ...sbaComponents.map((c) => `${c.name} (/${c.max_mark})`)];
  const rows = students.map((s) => [s.admission_no || "", s.name, ...sbaComponents.map(() => "")]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Scores");
  XLSX.writeFile(wb, `${subject.replace(/\s+/g, "_")}_class_assessment_template.xlsx`);
};

const importComponentScores = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setImportingExcel(true);
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    const dataRows = raw.slice(1).filter((r) => r.some((c) => String(c).trim() !== ""));

    let updated = 0;
    let skipped = 0;
    for (const row of dataRows) {
      const [admissionNo, name, ...scoreCells] = row;
      const student = students.find(
        (s) =>
          (admissionNo && s.admission_no && String(s.admission_no).trim() === String(admissionNo).trim()) ||
          (!admissionNo && name && s.name.trim().toLowerCase() === String(name).trim().toLowerCase())
      );
      if (!student) {
        skipped++;
        continue;
      }
      const rec = getRec(student.id);
      const existingSubjectData = rec.subjects?.[subject] || {};
      const nextComponentScores = { ...(existingSubjectData.componentScores || {}) };
      let anyValid = false;
      sbaComponents.forEach((comp, i) => {
        const raw = scoreCells[i];
        if (raw === "" || raw === undefined || raw === null) return;
        const { valid } = validateComponentScore(raw, comp);
        if (valid) {
          nextComponentScores[comp.key] = Number(raw);
          anyValid = true;
        }
      });
      if (!anyValid) {
        skipped++;
        continue;
      }
      const nextSubjectData = { ...existingSubjectData, componentScores: nextComponentScores };
      const nextSubjects = { ...rec.subjects, [subject]: nextSubjectData };
      const patch = { subjects: nextSubjects };
      if (!rec.scheme_snapshot) patch.scheme_snapshot = buildSchemeSnapshot(school);
      await saveField(student.id, patch);
      updated++;
    }
    showToast(`Imported scores for ${updated} student(s)${skipped > 0 ? ` — ${skipped} row(s) skipped (no match)` : ""}`);
  } catch (err) {
    alert("Couldn't read that file. Make sure you're using the downloaded template without changing its columns.");
  } finally {
    setImportingExcel(false);
    e.target.value = "";
  }
};

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <div className="grid sm:grid-cols-3 gap-3">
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
          
        </div>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-stone-500">Subject:</span>
          {allowedSubjects.map((s) => (
            <button
              key={s}
              onClick={() => setSubject(s)}
              className={`text-xs px-3 py-1.5 rounded-full border ${
                subject === s ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-400 mt-2">
          Enter each assessment (Assessment 1–4, Exercises, Project Works, or however your school has configured
          them) here — it's saved automatically and appears as a read-only converted score on the SBA tab, ready to
          combine with the exam score using the school's {scheme.label} scheme.
        </p>
        {sbaComponents.length === 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mt-3">
            No assessment components configured yet — set them up in Setup → Assessment System first.
          </p>
        )}
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : subject && sbaComponents.length > 0 ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
  <h2 className="font-semibold text-stone-800">
    {subject} — {classes.find((c) => c.id === classId)?.name}
  </h2>
  <div className="flex items-center gap-2">
    <button onClick={downloadComponentTemplate} className="btn-secondary text-xs">
      Download Excel template
    </button>
    <label className="btn-primary text-xs cursor-pointer">
      {importingExcel ? "Importing…" : "Import from Excel"}
      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={importComponentScores} disabled={importingExcel} />
    </label>
  </div>
</div>
<p className="text-xs text-stone-500 mb-3">
            Component weights total 100% of the internal assessment score. The column on the right shows that
            average already converted to its {scheme.sbaWeight}% share of the final score, updating automatically
            as marks are entered.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2 sticky left-0 bg-white">Student</th>
                  {sbaComponents.map((c) => (
                    <th key={c.key} className="py-2 pr-2 w-24">
                      {c.name} /{c.max_mark}
                      <span className="block text-[10px] text-stone-400 font-normal">{c.weight}% weight</span>
                    </th>
                  ))}
                  <th className="py-2 pr-2 w-24">SBA ({scheme.sbaWeight}%)</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 && (
                  <tr>
                    <td colSpan={sbaComponents.length + 2} className="py-6 text-center text-stone-400">
                      No students in this class yet.
                    </td>
                  </tr>
                )}
                {students.map((s) => {
                  const rec = getRec(s.id);
                  const subjectData = rec.subjects?.[subject] || {};
                  const result = computeSubjectResult(subjectData, rec.scheme_snapshot, school);
const convertedSba = result.sbaScore !== null ? (result.sbaScore * scheme.sbaWeight) / 100 : null;
                  return (
                    <tr key={s.id} className="border-b border-stone-100 hover:bg-stone-50">
                      <td className="py-1.5 pr-2 sticky left-0 bg-white">
                        {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                      </td>
                      {sbaComponents.map((c) => (
                        <td key={c.key} className="py-1.5 pr-2">
                          <input
                            type="number"
                            min={0}
                            max={c.max_mark}
                            className="input py-1"
                            value={subjectData.componentScores?.[c.key] ?? ""}
                            onChange={(e) => setComponentScore(s.id, c.key, e.target.value)}
                          />
                        </td>
                      ))}
                      <td className="py-1.5 pr-2 font-medium text-blue-700">{convertedSba !== null ? convertedSba.toFixed(1) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scores tab                                                           */
/* ------------------------------------------------------------------ */

function ScoresTab({ school, classes, profile, isAdmin, year, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [importingExcel, setImportingExcel] = useState(false);
  const [term, setTerm] = useState(school.current_term);
  const [mode, setMode] = useState("subject");
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({});
  const [myAssignments, setMyAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [prevRecordsMap, setPrevRecordsMap] = useState({});
const [importingTraits, setImportingTraits] = useState(false);
const [applyingTraits, setApplyingTraits] = useState(false);

  const subjects = school.class_subjects[baseClassId(classId)] || [];
  const scheme = describeScheme(school);

  const myAssignment = isAdmin ? null : myAssignments.find((a) => a.class_id === classId);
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
  const prevTermInfo = useMemo(() => {
  const idx = TERMS.indexOf(term);
  if (idx <= 0) return null;
  return { term: TERMS[idx - 1], year };
}, [term, year]);

useEffect(() => {
  if (!prevTermInfo || !classId) {
    setPrevRecordsMap({});
    return;
  }
  api.fetchRecords(school.id, prevTermInfo.year, prevTermInfo.term).then((rows) => {
    const map = {};
    rows.forEach((r) => {
      map[r.student_id] = r;
    });
    setPrevRecordsMap(map);
  });
}, [school.id, classId, prevTermInfo]);

  // Background position sync — now driven by computeSubjectResult's
  // finalScore instead of raw cs+ex, so positions reflect the school's
  // actual scheme (not a hard-coded 50/50 assumption).
  useEffect(() => {
    if (!classId || students.length === 0) return;
    const timer = setTimeout(async () => {
      try {
        const data = computeClassData(students, subjects, records, school, classId, false);
        for (const p of data) {
          const subjectPositions = {};
          p.subjectRows.forEach((r) => {
            if (r.hasData && r.position) subjectPositions[r.subject] = r.position;
          });
          await api.saveRecordPositions(p.student.id, year, term, p.overallPosition, data.length, subjectPositions);
        }
      } catch (e) {
        // Non-critical background sync
      }
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, students, classId, year, term]);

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

const computeSubjectRowsFor = (studentId) => {
  const rec = getRec(studentId);
  return subjects.map((subj) => {
    const subjectData = rec.subjects?.[subj] || {};
    const result = computeSubjectResult(subjectData, rec.scheme_snapshot, school);
    const total = school.allow_manual_score_override && subjectData.manualFinalScore !== undefined ? subjectData.manualFinalScore : result.finalScore;
    return { subject: subj, total, hasData: result.hasData };
  });
};
  const [dailyRows, setDailyRows] = useState([]);
  useEffect(() => {
    if (!classId) return;
    api.fetchDailyAttendanceForTerm(school.id, classId, year, term).then(setDailyRows);
  }, [school.id, classId, year, term]);
  const dailyDaysOpened = useMemo(() => new Set(dailyRows.map((r) => r.attendance_date)).size, [dailyRows]);
  const dailyPresentByStudent = useMemo(() => {
    const map = {};
    dailyRows.forEach((r) => {
      if (r.status === "present" || r.status === "late") map[r.student_id] = (map[r.student_id] || 0) + 1;
    });
    return map;
  }, [dailyRows]);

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

  // Exam entry only — SBA components are entered on the separate SBA tab
  // and read here automatically via computeSubjectResult(). Every save
  // still attaches the current school's scheme snapshot to the RECORD the
  // first time it gets new-shape data, so it stays fixed even if the
  // school later changes its scheme (historical results don't shift).
  const setExamScore = (studentId, value) => {
    const num = value === "" ? "" : Math.max(0, Math.min(100, Number(value)));
    const rec = getRec(studentId);
    const existingSubjectData = rec.subjects?.[subject] || {};
    const nextSubjectData = { ...existingSubjectData, examScore: num, examMaxMark: 100 };
    const nextSubjects = { ...rec.subjects, [subject]: nextSubjectData };
    const patch = { subjects: nextSubjects };
    if (!rec.scheme_snapshot) patch.scheme_snapshot = buildSchemeSnapshot(school);
    saveField(studentId, patch);
  };

  // Manual override — only reachable when school.allow_manual_score_override
  // is true. Stores the override directly on the subject's data;
  // computeSubjectResult / report cards prefer it when present.
  const setManualOverride = (studentId, value) => {
    const num = value === "" ? undefined : Math.max(0, Math.min(100, Number(value)));
    const rec = getRec(studentId);
    const existingSubjectData = rec.subjects?.[subject] || {};
    const nextSubjectData = { ...existingSubjectData, manualFinalScore: num };
    const nextSubjects = { ...rec.subjects, [subject]: nextSubjectData };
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
  const downloadExamTemplate = () => {
  if (!subject) {
    alert("Pick a subject first.");
    return;
  }
  const header = ["Admission No.", "Name", "Exam Score (/100)"];
  const rows = students.map((s) => [s.admission_no || "", s.name, ""]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Exam Scores");
  XLSX.writeFile(wb, `${subject.replace(/\s+/g, "_")}_exam_score_template.xlsx`);
};

const importExamScores = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setImportingExcel(true);
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    const dataRows = raw.slice(1).filter((r) => r.some((c) => String(c).trim() !== ""));

    let updated = 0;
    let skipped = 0;
    for (const [admissionNo, name, scoreCell] of dataRows) {
      const student = students.find(
        (s) =>
          (admissionNo && s.admission_no && String(s.admission_no).trim() === String(admissionNo).trim()) ||
          (!admissionNo && name && s.name.trim().toLowerCase() === String(name).trim().toLowerCase())
      );
      if (!student || scoreCell === "" || scoreCell === undefined) {
        skipped++;
        continue;
      }
      const num = Math.max(0, Math.min(100, Number(scoreCell)));
      if (Number.isNaN(num)) {
        skipped++;
        continue;
      }
      setExamScore(student.id, num);
      updated++;
    }
    showToast(`Imported exam scores for ${updated} student(s)${skipped > 0 ? ` — ${skipped} row(s) skipped` : ""}`);
  } catch (err) {
    alert("Couldn't read that file. Make sure you're using the downloaded template without changing its columns.");
  } finally {
    setImportingExcel(false);
    e.target.value = "";
  }
};
const computeAttendancePctFor = (studentId, rec) => {
  if (dailyDaysOpened > 0) {
    const present = dailyPresentByStudent[studentId] || 0;
    return (present / dailyDaysOpened) * 100;
  }
  if (daysOpened && rec.attendance.present !== "") {
    return (Number(rec.attendance.present) / Number(daysOpened)) * 100;
  }
  return null;
};

const getTraitSuggestion = (studentId, field, percent, attendancePct) => {
  const autoMode = school.conduct_autofill_mode || "manual";
  if (autoMode === "derived") {
    if (field === "attitude") {
      const v = deriveAttitudeFromPercent(percent);
      if (v) return v;
    }
    if (field === "conduct") {
      const v = deriveConductFromAttendance(attendancePct);
      if (v) return v;
    }
    if (field === "interest") {
      const subjectRows = computeSubjectRowsFor(studentId);
      const v = deriveInterestFromSubjects(subjectRows);
      if (v) return v;
      const prevVal = prevRecordsMap[studentId]?.conduct?.interest;
      if (prevVal) return prevVal;
      return "ALL SUBJECTS";
    }
  }
  if (autoMode === "carry_forward" || autoMode === "derived") {
    const prevVal = prevRecordsMap[studentId]?.conduct?.[field];
    if (prevVal) return prevVal;
  }
  return null;
};
const applySuggestedTraitsToAll = async () => {
  const autoMode = school.conduct_autofill_mode || "manual";
  if (autoMode === "manual") {
    alert("Set 'Carry forward' or 'Auto-suggest' in Setup → Attitude, Interest & Conduct defaults first.");
    return;
  }
  if (!confirm("Apply suggested Attitude, Interest and Conduct to every student with a blank field? Fields that already have a value are never overwritten.")) return;
  setApplyingTraits(true);
  for (const s of students) {
    const rec = getRec(s.id);
    const percent = computeStudentPercent(rec, subjects);
    const attendancePct = computeAttendancePctFor(s.id, rec);
    const patch = {};
    if (!rec.conduct.attitude) {
      const v = getTraitSuggestion(s.id, "attitude", percent, attendancePct);
      if (v) patch.attitude = v;
    }
    if (!rec.conduct.interest) {
      const v = getTraitSuggestion(s.id, "interest", percent, attendancePct);
      if (v) patch.interest = v;
    }
    if (!rec.conduct.conduct) {
      const v = getTraitSuggestion(s.id, "conduct", percent, attendancePct);
      if (v) patch.conduct = v;
    }
    if (Object.keys(patch).length > 0) {
      await saveField(s.id, { conduct: { ...rec.conduct, ...patch } });
    }
  }
  setApplyingTraits(false);
  showToast("Suggested traits applied");
};
const downloadTraitsTemplate = async () => {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Traits");
  sheet.columns = [
    { header: "Admission No.", key: "admissionNo", width: 16 },
    { header: "Name", key: "name", width: 26 },
    { header: "Attitude", key: "attitude", width: 22 },
    { header: "Interest", key: "interest", width: 22 },
    { header: "Conduct", key: "conduct", width: 22 },
  ];
  sheet.getRow(1).font = { bold: true };

  students.forEach((s) => {
    const rec = getRec(s.id);
    sheet.addRow({
      admissionNo: s.admission_no || "",
      name: s.name,
      attitude: rec.conduct.attitude || "",
      interest: rec.conduct.interest || "",
      conduct: rec.conduct.conduct || "",
    });
  });

  const attitudeList = `"${ATTITUDE_OPTIONS.join(",")}"`;
  const interestList = `"${INTEREST_OPTIONS.join(",")}"`;
  const conductList = `"${CONDUCT_OPTIONS.join(",")}"`;
  const lastRow = students.length + 1;

  for (let row = 2; row <= lastRow; row++) {
    sheet.getCell(`C${row}`).dataValidation = { type: "list", allowBlank: true, formulae: [attitudeList] };
    sheet.getCell(`D${row}`).dataValidation = { type: "list", allowBlank: true, formulae: [interestList] };
    sheet.getCell(`E${row}`).dataValidation = { type: "list", allowBlank: true, formulae: [conductList] };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${classes.find((c) => c.id === classId)?.name || "class"}_traits_template.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
};

const importTraits = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setImportingTraits(true);
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    const dataRows = raw.slice(1).filter((r) => r.some((c) => String(c).trim() !== ""));
    let updated = 0;
    let skipped = 0;
    for (const [admissionNo, name, attitude, interest, conduct] of dataRows) {
      const student = students.find(
        (s) =>
          (admissionNo && s.admission_no && String(s.admission_no).trim() === String(admissionNo).trim()) ||
          (!admissionNo && name && s.name.trim().toLowerCase() === String(name).trim().toLowerCase())
      );
      if (!student) {
        skipped++;
        continue;
      }
      const rec = getRec(student.id);
      const patch = {};
      const a = String(attitude || "").trim().toUpperCase();
      const i = String(interest || "").trim().toUpperCase();
      const c = String(conduct || "").trim().toUpperCase();
      if (a && ATTITUDE_OPTIONS.includes(a)) patch.attitude = a;
      if (i && INTEREST_OPTIONS.includes(i)) patch.interest = i;
      if (c && CONDUCT_OPTIONS.includes(c)) patch.conduct = c;
      if (Object.keys(patch).length === 0) {
        skipped++;
        continue;
      }
      await saveField(student.id, { conduct: { ...rec.conduct, ...patch } });
      updated++;
    }
    showToast(`Imported traits for ${updated} student(s)${skipped > 0 ? ` — ${skipped} row(s) skipped` : ""}`);
  } catch (err) {
    alert("Couldn't read that file. Make sure you're using the downloaded template without changing its columns.");
  } finally {
    setImportingTraits(false);
    e.target.value = "";
  }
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
          
         <div className="sm:col-span-1" />
        </div>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
  <button
    onClick={() => setMode("subject")}
    className={`text-xs px-3 py-1.5 rounded-full border font-medium ${
      mode === "subject" ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
    }`}
  >
    Subject Scores
  </button>
  {canManageOther && (
    <button
      onClick={() => setMode("other")}
      className={`text-xs px-3 py-1.5 rounded-full border font-medium ${
        mode === "other" ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
      }`}
    >
      Attitude, Conduct & Remarks
    </button>
  )}
</div>

{mode === "subject" && (
  <>
    <div className="mt-3 flex items-center gap-2 flex-wrap">
      <span className="text-xs text-stone-500">Subject:</span>
              {allowedSubjects.map((s) => (
                <button
                  key={s}
                  onClick={() => setSubject(s)}
                  className={`text-xs px-3 py-1.5 rounded-full border ${
                    subject === s ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="text-xs text-stone-400 mt-2">
              {scheme.label}: SBA {scheme.sbaWeight}% · Exam {scheme.examWeight}%
            </p>
          </>
        )}
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : mode === "subject" && subject ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
         <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
  <h2 className="font-semibold text-stone-800">
    {subject} — {classes.find((c) => c.id === classId)?.name}
  </h2>
  <div className="flex items-center gap-2">
    <button onClick={downloadExamTemplate} className="btn-secondary text-xs">
      Download Excel template
    </button>
    <label className="btn-primary text-xs cursor-pointer">
      {importingExcel ? "Importing…" : "Import from Excel"}
      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={importExamScores} disabled={importingExcel} />
    </label>
  </div>
</div>
<p className="text-xs text-stone-500 mb-3">
  Enter the exam score here. The SBA score comes from the separate <strong>Assessments tab</strong>{" "}
            automatically — go there to enter or update component scores. Both SBA and Exam are shown here already
            converted to their share of the final score, using the school's {scheme.label} scheme.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2 w-24">SBA ({scheme.sbaWeight}%)</th>
                  <th className="py-2 pr-2 w-28">
                    Exam Score /100
                    <span className="block text-[10px] text-stone-400 font-normal">raw mark — enter here</span>
                  </th>
                  <th className="py-2 pr-2 w-24">Exam ({scheme.examWeight}%)</th>
                  <th className="py-2 pr-2 w-24">Final /100</th>
                  <th className="py-2 pr-2 w-20">Grade</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-stone-400">
                      No students in this class yet.
                    </td>
                  </tr>
                )}
                {students.map((s) => {
                  const rec = getRec(s.id);
                  const subjectData = rec.subjects?.[subject] || {};
                  const result = computeSubjectResult(subjectData, rec.scheme_snapshot, school);
                  const displayFinal = school.allow_manual_score_override && subjectData.manualFinalScore !== undefined ? subjectData.manualFinalScore : result.finalScore;
                  const isJhs = isJhsClass(classId);
                  const gradeDisplay = result.hasData
                    ? isJhs
                      ? getJhsGrade(displayFinal, school.jhs_grade_scale)
                      : getGrade(displayFinal, school.grade_bands).grade
                    : "—";
                  const convertedSba = result.sbaScore !== null ? (result.sbaScore * scheme.sbaWeight) / 100 : null;
                  const convertedExam = result.examContribution !== null ? (result.examContribution * scheme.examWeight) / 100 : null;
                  return (
                    <tr key={s.id} className="border-b border-stone-100 hover:bg-stone-50">
                      <td className="py-1.5 pr-2">
                        {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                      </td>
                      <td className="py-1.5 pr-2 text-stone-500">
                        {convertedSba !== null ? convertedSba.toFixed(1) : <span className="text-amber-600">Not entered</span>}
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="input py-1"
                          value={subjectData.examScore ?? ""}
                          onChange={(e) => setExamScore(s.id, e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 pr-2 text-stone-500">{convertedExam !== null ? convertedExam.toFixed(1) : "—"}</td>
                      <td className="py-1.5 pr-2 font-medium">
                        {school.allow_manual_score_override ? (
                          <input
                            type="number"
                            min={0}
                            max={100}
                            className="input py-1"
                            value={subjectData.manualFinalScore ?? (result.hasData ? result.finalScore.toFixed(1) : "")}
                            onChange={(e) => setManualOverride(s.id, e.target.value)}
                          />
                        ) : result.hasData ? (
                          displayFinal.toFixed(1)
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-1.5 pr-2">{gradeDisplay}</td>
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
  <h2 className="font-semibold text-stone-800">Attendance, conduct & remarks — {classes.find((c) => c.id === classId)?.name}</h2>
  <div className="flex items-center gap-2 flex-wrap">
    <button onClick={downloadTraitsTemplate} className="btn-secondary text-xs">
      Download Excel template
    </button>
    <label className="btn-secondary text-xs cursor-pointer">
      {importingTraits ? "Importing…" : "Import from Excel"}
      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={importTraits} disabled={importingTraits} />
    </label>
    <button onClick={applySuggestedTraitsToAll} disabled={applyingTraits || students.length === 0} className="btn-secondary text-xs disabled:opacity-50">
      {applyingTraits ? "Applying…" : "Use suggested traits for all"}
    </button>
    <button onClick={applySuggestedToAll} disabled={applyingAll || students.length === 0} className="btn-secondary text-xs disabled:opacity-50">
      {applyingAll ? "Applying…" : "Use suggested remarks for all students"}
    </button>
  </div>
</div>
          <div className="bg-stone-50 rounded-md p-3 mb-4 flex items-center gap-3 flex-wrap">
            <span className="text-xs text-stone-600 font-medium">Times school opened this term (applies to every class):</span>
            {dailyDaysOpened > 0 ? (
              <span className="text-sm font-medium text-blue-700">{dailyDaysOpened} (from the Attendance tab's daily register)</span>
            ) : isAdmin ? (
              <input type="number" min={0} className="input w-24 py-1" value={daysOpened} onChange={(e) => setDaysOpened(e.target.value)} onBlur={(e) => saveDaysOpened(e.target.value)} />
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
  const attendancePctForTraits = computeAttendancePctFor(s.id, rec);
  const attitudeSuggestion = getTraitSuggestion(s.id, "attitude", percent, attendancePctForTraits);
  const interestSuggestion = getTraitSuggestion(s.id, "interest", percent, attendancePctForTraits);
  const conductSuggestion = getTraitSuggestion(s.id, "conduct", percent, attendancePctForTraits);
  return (
                <div key={s.id} className="border border-stone-200 rounded-md p-3">
                  <div className="font-medium text-sm text-stone-700 mb-2">
                    {s.name} {savingKey === s.id && <span className="text-xs text-stone-400">saving…</span>}
                  </div>
                  <div className="grid md:grid-cols-3 gap-3">
                    {dailyDaysOpened > 0 ? (
                      <div>
                        <span className="block text-stone-600 mb-1 text-sm">Times present</span>
                        <div className="input bg-stone-100 text-stone-600">
                          {dailyPresentByStudent[s.id] ?? 0} / {dailyDaysOpened} days
                        </div>
                      </div>
                    ) : (
                      <Field label="Times present">
                        <input type="number" className="input" value={rec.attendance.present} onChange={(e) => setOtherField(s.id, "attendance", "present", e.target.value)} />
                      </Field>
                    )}
                    <Field label="Attitude">
  <select className="input" value={rec.conduct.attitude} onChange={(e) => setOtherField(s.id, "conduct", "attitude", e.target.value)}>
    <option value="">—</option>
    {ATTITUDE_OPTIONS.map((r) => (
      <option key={r}>{r}</option>

    ))}
  </select>
  {!rec.conduct.attitude && attitudeSuggestion && (
    <p className="text-xs text-stone-400 italic mt-1">
      Suggested: "{attitudeSuggestion}"{" "}
      <button type="button" onClick={() => setOtherField(s.id, "conduct", "attitude", attitudeSuggestion)} className="not-italic text-blue-700 underline">
        Use
      </button>
    </p>
  )}
</Field>
<Field label="Interest">
  <select className="input" value={rec.conduct.interest} onChange={(e) => setOtherField(s.id, "conduct", "interest", e.target.value)}>
    <option value="">—</option>
    {INTEREST_OPTIONS.map((r) => (
      <option key={r}>{r}</option>
    ))}
  </select>
  {!rec.conduct.interest && interestSuggestion && (
    <p className="text-xs text-stone-400 italic mt-1">
      Suggested: "{interestSuggestion}"{" "}
      <button type="button" onClick={() => setOtherField(s.id, "conduct", "interest", interestSuggestion)} className="not-italic text-blue-700 underline">
        Use
      </button>
    </p>
  )}
</Field>
<Field label="Conduct">
  <select className="input" value={rec.conduct.conduct} onChange={(e) => setOtherField(s.id, "conduct", "conduct", e.target.value)}>
    <option value="">—</option>
    {CONDUCT_OPTIONS.map((r) => (
      <option key={r}>{r}</option>
    ))}
  </select>
  {!rec.conduct.conduct && conductSuggestion && (
    <p className="text-xs text-stone-400 italic mt-1">
      Suggested: "{conductSuggestion}"{" "}
      <button type="button" onClick={() => setOtherField(s.id, "conduct", "conduct", conductSuggestion)} className="not-italic text-blue-700 underline">
        Use
      </button>
    </p>
  )}
</Field>
                    <div className="md:col-span-3 grid md:grid-cols-2 gap-3">
                      <div>
                        <Field label="Class teacher's remark">
                          <input className="input" value={rec.remarks.teacher} onChange={(e) => setOtherField(s.id, "remarks", "teacher", e.target.value)} />
                        </Field>
                        {auto && (
                          <p className="text-xs text-stone-400 italic mt-1">
                            Suggested: "{auto.teacher}"{" "}
                            <button type="button" onClick={() => setOtherField(s.id, "remarks", "teacher", auto.teacher)} className="not-italic text-blue-700 underline">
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
                            <button type="button" onClick={() => setOtherField(s.id, "remarks", "headteacher", auto.headteacher)} className="not-italic text-blue-700 underline">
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
/* Mock (BECE candidate) scoring — JHS 3, all streams combined          */
/* ------------------------------------------------------------------ */

function MockTab({ school, classes, profile, isAdmin, year, showToast }) {
  // Mock is a single combined event for every JHS 3 stream together — the
  // whole point is comparing candidates against each other regardless of
  // which stream they're in, so this is deliberately NOT scoped to one
  // class the way Scores/Timetable/etc. are.
  const jhs3Classes = useMemo(() => classes.filter((c) => baseClassId(c.id) === "jhs3"), [classes]);
  const subjects = school.class_subjects["jhs3"] || [];

  const [mockLabel, setMockLabel] = useState("Mock 1");
  const [existingLabels, setExistingLabels] = useState([]);
  const [subject, setSubject] = useState("");
  const [students, setStudents] = useState([]);
  const [scores, setScores] = useState({}); // `${studentId}::${subject}` -> score
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [myAssignments, setMyAssignments] = useState([]);

  useEffect(() => {
    if (!isAdmin && profile) {
      api.fetchTeacherClasses(school.id).then((rows) => setMyAssignments(rows.filter((r) => r.teacher_id === profile.id)));
    }
  }, [isAdmin, profile, school.id]);

  // Distinct mock labels already used this year, offered as quick-pick
  // buttons — "Mock 1" is always offered even before anything's saved, so
  // there's always at least one valid starting point.
  useEffect(() => {
    api.fetchMockLabels(school.id, year).then((labels) => setExistingLabels(labels.length > 0 ? labels : ["Mock 1"]));
  }, [school.id, year]);

  // Same restriction ScoresTab applies: a teacher only sees the subjects
  // they've actually been assigned for a JHS 3 stream — union across every
  // stream they teach, since mock combines them into one cohort. Any
  // assignment with an empty subjects list means "full access" for that
  // stream (matching the same backwards-compatible convention used
  // elsewhere). Admins always see every subject.
  const jhs3ClassIdSet = useMemo(() => new Set(jhs3Classes.map((c) => c.id)), [jhs3Classes]);
  const allowedSubjects = useMemo(() => {
    if (isAdmin) return subjects;
    const myJhs3Assignments = myAssignments.filter((a) => jhs3ClassIdSet.has(a.class_id));
    if (myJhs3Assignments.length === 0) return [];
    const hasFullAccess = myJhs3Assignments.some((a) => !a.subjects || a.subjects.length === 0);
    if (hasFullAccess) return subjects;
    const unionSet = new Set();
    myJhs3Assignments.forEach((a) => (a.subjects || []).forEach((s) => unionSet.add(s)));
    return subjects.filter((s) => unionSet.has(s));
  }, [isAdmin, subjects, myAssignments, jhs3ClassIdSet]);

  useEffect(() => {
    if (!allowedSubjects.includes(subject)) setSubject(allowedSubjects[0] || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedSubjects.join("|")]);

  const load = useCallback(async () => {
    if (jhs3Classes.length === 0 || !mockLabel.trim()) return;
    setLoading(true);
    const jhs3ClassIds = jhs3Classes.map((c) => c.id);
    const [allStudents, mockRows] = await Promise.all([api.fetchStudents(school.id), api.fetchMockScores(school.id, year, mockLabel)]);
    setStudents(allStudents.filter((s) => jhs3ClassIds.includes(s.class_id)));
    const map = {};
    mockRows.forEach((r) => {
      map[`${r.student_id}::${r.subject}`] = r.score;
    });
    setScores(map);
    setLoading(false);
  }, [school.id, year, mockLabel, jhs3Classes]);

  useEffect(() => {
    load();
  }, [load]);

  const setScore = async (studentId, value) => {
    const num = value === "" ? null : Math.max(0, Math.min(100, Number(value)));
    const key = `${studentId}::${subject}`;
    setSavingKey(key);
    try {
      const saved = await api.upsertMockScore({ school_id: school.id, student_id: studentId, academic_year: year, mock_label: mockLabel, subject, score: num });
      setScores((prev) => ({ ...prev, [key]: saved.score }));
      if (!existingLabels.includes(mockLabel)) setExistingLabels((prev) => [...prev, mockLabel].sort());
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingKey("");
    }
  };

  const mockAnalysis = useMemo(() => {
    if (subjects.length === 0 || students.length === 0) return null;
    const jhsScale = school.jhs_grade_scale && school.jhs_grade_scale.length ? school.jhs_grade_scale : DEFAULT_JHS_GRADE_SCALE;
    const coreSubjects = school.jhs_core_subjects && school.jhs_core_subjects.length ? school.jhs_core_subjects : DEFAULT_JHS_CORE_SUBJECTS;

    const perStudent = students.map((s) => {
      const subjectRows = subjects.map((subj) => {
        const score = scores[`${s.id}::${subj}`];
        const hasData = score !== undefined && score !== null;
        const jhsGrade = hasData ? getJhsGrade(score, jhsScale) : null;
        return { subject: subj, score: hasData ? score : null, hasData, jhsGrade };
      });
      const aggregate = computeJhsAggregate(subjectRows, coreSubjects);
      const className = jhs3Classes.find((c) => c.id === s.class_id)?.name || s.class_id;
      return { student: s, className, subjectRows, aggregate };
    });

    const subjectStats = subjects.map((subj, si) => {
      const rows = perStudent.map((p) => p.subjectRows[si]).filter((r) => r.hasData);
      const scoreVals = rows.map((r) => r.score);
      const gradeCounts = {};
      for (let g = 1; g <= 9; g++) gradeCounts[g] = 0;
      rows.forEach((r) => {
        gradeCounts[r.jhsGrade] = (gradeCounts[r.jhsGrade] || 0) + 1;
      });
      const credit = [1, 2, 3, 4, 5, 6].reduce((a, g) => a + gradeCounts[g], 0);
      const fail = [7, 8, 9].reduce((a, g) => a + gradeCounts[g], 0);
      return {
        subject: subj,
        sat: rows.length,
        highest: scoreVals.length ? Math.max(...scoreVals) : null,
        lowest: scoreVals.length ? Math.min(...scoreVals) : null,
        average: scoreVals.length ? scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length : null,
        gradeCounts,
        credit,
        fail,
      };
    });

    const withAggregate = perStudent.filter((p) => p.aggregate);
    const aggregates = withAggregate.map((p) => p.aggregate.aggregate);
    const bands = [
      { label: "6 – 15 (Excellent)", min: 6, max: 15 },
      { label: "16 – 24 (Very Good)", min: 16, max: 24 },
      { label: "25 – 30 (Good)", min: 25, max: 30 },
      { label: "31 – 36 (Average)", min: 31, max: 36 },
      { label: "37 – 42 (Below Average)", min: 37, max: 42 },
      { label: "43+ (Weak)", min: 43, max: 999 },
    ].map((b) => ({ ...b, count: aggregates.filter((a) => a >= b.min && a <= b.max).length }));

    const rankedByAggregate = withAggregate
      .slice()
      .sort((a, b) => a.aggregate.aggregate - b.aggregate.aggregate)
      .map((p, i) => ({ name: p.student.name, className: p.className, aggregate: p.aggregate.aggregate, rank: i + 1 }));

    return {
      subjectStats,
      totalCandidates: students.length,
      withAggregateCount: withAggregate.length,
      bestAggregate: aggregates.length ? Math.min(...aggregates) : null,
      worstAggregate: aggregates.length ? Math.max(...aggregates) : null,
      averageAggregate: aggregates.length ? aggregates.reduce((a, b) => a + b, 0) / aggregates.length : null,
      bands,
      rankedByAggregate,
    };
  }, [students, subjects, scores, school, jhs3Classes]);

  const cohortLabel = jhs3Classes.length > 0 ? jhs3Classes.map((c) => c.name).join(" & ") : "JHS 3";

  if (jhs3Classes.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <p className="text-stone-500 text-sm">
          No JHS 3 class is available to you yet. Mock scoring applies to BECE candidates (JHS 3), across every
          stream combined.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="no-print bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <p className="text-xs text-stone-500 mb-3">
          Mock scoring is a single event for every JHS 3 stream together ({cohortLabel}) — candidates are entered and
          ranked as one cohort, not per stream. Unlike regular term scoring, a mock score is one mark out of 100 per
          subject (no separate Class Score / Exam Score split).
        </p>
        <div className="grid sm:grid-cols-3 gap-3">
          
          <Field label="Mock (e.g. Mock 1, Mock 2)">
            <input className="input" value={mockLabel} onChange={(e) => setMockLabel(e.target.value)} placeholder="Mock 1" />
          </Field>
          <Field label="Subject">
            <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {allowedSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {existingLabels.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mt-2">
            <span className="text-xs text-stone-400">Already used this year:</span>
            {existingLabels.map((l) => (
              <button
                key={l}
                onClick={() => setMockLabel(l)}
                className={`text-xs px-2.5 py-1 rounded-full border ${
                  mockLabel === l ? "bg-blue-800 text-white border-blue-800" : "bg-white border-stone-300 text-stone-600 hover:border-blue-400"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        {subjects.length === 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mt-3">
            No subjects configured for JHS 3 yet — add them in Setup → Subjects per class first.
          </p>
        )}
        {subjects.length > 0 && !isAdmin && allowedSubjects.length === 0 && (
          <p className="text-xs text-stone-400 mt-3">You haven't been assigned any subjects for JHS 3 yet.</p>
        )}
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : subject ? (
        <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <h2 className="font-semibold text-stone-800">
              {subject} — {mockLabel} Score /100 ({cohortLabel})
            </h2>
            <button onClick={() => setAnalysisOpen(true)} disabled={!mockAnalysis} className="btn-secondary flex items-center gap-2 disabled:opacity-40">
              <BarChart3 size={16} /> View / Print Mock Analysis
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2">Stream</th>
                  <th className="py-2 pr-2 w-32">Mock Score /100</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-stone-400">
                      No JHS 3 students found.
                    </td>
                  </tr>
                )}
                {students.map((s) => {
                  const key = `${s.id}::${subject}`;
                  const value = scores[key];
                  return (
                    <tr key={s.id} className="border-b border-stone-100 hover:bg-stone-50">
                      <td className="py-1.5 pr-2">
                        {s.name} {savingKey === key && <span className="text-xs text-stone-400">saving…</span>}
                      </td>
                      <td className="py-1.5 pr-2 text-stone-500">{jhs3Classes.find((c) => c.id === s.class_id)?.name}</td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="input py-1"
                          value={value ?? ""}
                          onChange={(e) => setScore(s.id, e.target.value)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {analysisOpen &&
        mockAnalysis &&
        createPortal(
          <div className="animate-modalBackdrop print-modal-wrapper fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-4xl">
              <div className="no-print flex items-center justify-between px-4 py-3 border-b border-stone-300 sticky top-0 bg-stone-100 rounded-t-lg">
                <h3 className="font-semibold text-stone-700">{mockLabel} Analysis — {cohortLabel}</h3>
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="btn-primary flex items-center gap-2">
                    <Printer size={16} /> Print
                  </button>
                  <button onClick={() => setAnalysisOpen(false)} className="btn-secondary">
                    Close
                  </button>
                </div>
              </div>
              <div className="print-area p-4">
                <MockAnalysisReport school={school} classDisplayName={cohortLabel} term={mockLabel} year={year} analysis={mockAnalysis} />
              </div>
            </div>
          </div>,
          document.body
        )}
      <StyleHelpers />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reports tab                                                          */
/* ------------------------------------------------------------------ */

// Same per-student math as computeClassData, but for a lone student with no
// classmates' data available (the guardian portal) — so position/ranking is
// left null rather than computed, and the report card shows "—" for those.
function computeSingleStudentData(student, rec, subjects, school, classId) {
  const isJhs = isJhsClass(classId);
  const gradeBands = school.grade_bands;
  const jhsScale = school.jhs_grade_scale && school.jhs_grade_scale.length ? school.jhs_grade_scale : DEFAULT_JHS_GRADE_SCALE;
  const coreSubjects = school.jhs_core_subjects && school.jhs_core_subjects.length ? school.jhs_core_subjects : DEFAULT_JHS_CORE_SUBJECTS;
  const threshold = school.promotion_threshold ?? 40;

  const subjectRows = subjects.map((subj) => {
    const subjectData = rec.subjects?.[subj] || {};
    const result = computeSubjectResult(subjectData, rec.scheme_snapshot, school);
    const total = school.allow_manual_score_override && subjectData.manualFinalScore !== undefined ? subjectData.manualFinalScore : result.finalScore;
    const g = getGrade(total, gradeBands);
    const jhsGrade = isJhs ? getJhsGrade(total, jhsScale) : null;
    const savedPosition = rec.subject_positions && rec.subject_positions[subj];
    return {
      subject: subj,
      sbaScore: result.sbaScore,
      examScore: result.examContribution !== null ? subjectData.examScore : undefined,
      total,
      hasData: result.hasData,
      grade: g.grade,
      remark: g.remark,
      jhsGrade,
      position: savedPosition || null,
    };
  });
  const obtained = subjectRows.reduce((a, r) => a + r.total, 0);
  const obtainable = subjects.length * 100;
  const percent = obtainable ? (obtained / obtainable) * 100 : 0;
  const hasAnyData = subjectRows.some((r) => r.hasData);
  const aggregate = isJhs ? computeJhsAggregate(subjectRows, coreSubjects) : null;
  const promotionLabel = computePromotionLabel({ classId, percent: hasAnyData ? percent : null, promoteAll: false, threshold });
  return {
    student,
    rec,
    subjectRows,
    obtained,
    obtainable,
    percent,
    aggregate,
    promotionLabel,
    overallPosition: rec.overall_position || null,
    classSize: rec.class_size || null,
  };
}

function computeClassData(students, subjects, recordsMap, school, classId, promoteAll) {
  const isJhs = isJhsClass(classId);
  const gradeBands = school.grade_bands;
  const jhsScale = school.jhs_grade_scale && school.jhs_grade_scale.length ? school.jhs_grade_scale : DEFAULT_JHS_GRADE_SCALE;
  const coreSubjects = school.jhs_core_subjects && school.jhs_core_subjects.length ? school.jhs_core_subjects : DEFAULT_JHS_CORE_SUBJECTS;
  const threshold = school.promotion_threshold ?? 40;

  const perStudent = students.map((s) => {
    const rec = recordsMap[s.id] || emptyRecordShape();
    const subjectRows = subjects.map((subj) => {
      const subjectData = rec.subjects?.[subj] || {};
      const result = computeSubjectResult(subjectData, rec.scheme_snapshot, school);
      const total = school.allow_manual_score_override && subjectData.manualFinalScore !== undefined ? subjectData.manualFinalScore : result.finalScore;
      const g = getGrade(total, gradeBands);
      const jhsGrade = isJhs ? getJhsGrade(total, jhsScale) : null;
      return {
        subject: subj,
        sbaScore: result.sbaScore,
        examScore: result.examContribution !== null ? subjectData.examScore : undefined,
        total,
        hasData: result.hasData,
        grade: g.grade,
        remark: g.remark,
        jhsGrade,
      };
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

/* ------------------------------------------------------------------ */
/* Progress comparison — shared diff helper                             */
/* ------------------------------------------------------------------ */

// Compares two "student data" objects (either from computeClassData's
// per-student entries or computeSingleStudentData) and returns per-subject
// and overall differences. prevData may be null (e.g. no record for that
// term yet) — every field degrades gracefully to null in that case rather
// than throwing, since a pupil may simply not have a report card for the
// earlier term selected.
function diffStudentData(prevData, latestData) {
  const subjectDiffs = latestData.subjectRows.map((latestRow) => {
    const prevRow = prevData?.subjectRows.find((r) => r.subject === latestRow.subject) || null;
    const hasBoth = Boolean(prevRow?.hasData) && latestRow.hasData;
    return {
      subject: latestRow.subject,
      prevTotal: prevRow?.hasData ? prevRow.total : null,
      latestTotal: latestRow.hasData ? latestRow.total : null,
      change: hasBoth ? latestRow.total - prevRow.total : null,
      prevGrade: prevRow?.hasData ? (prevRow.jhsGrade ?? prevRow.grade) : null,
      latestGrade: latestRow.hasData ? (latestRow.jhsGrade ?? latestRow.grade) : null,
    };
  });

  const prevHasAnyData = Boolean(prevData) && prevData.subjectRows.some((r) => r.hasData);
  const latestHasAnyData = latestData.subjectRows.some((r) => r.hasData);
  const percentChange = prevHasAnyData && latestHasAnyData ? latestData.percent - prevData.percent : null;

  // Position change is "moved up N places" when positive — i.e. previous
  // position number minus latest position number, so going from 10th to
  // 5th reads as +5 rather than -5.
  const positionChange =
    prevData?.overallPosition && latestData.overallPosition ? prevData.overallPosition - latestData.overallPosition : null;

  return {
    subjectDiffs,
    percentChange,
    positionChange,
    prevPercent: prevHasAnyData ? prevData.percent : null,
    latestPercent: latestHasAnyData ? latestData.percent : null,
    prevPosition: prevData?.overallPosition || null,
    latestPosition: latestData.overallPosition || null,
  };
}

/* ------------------------------------------------------------------ */
/* Progress tab (admin & teachers) — term-over-term comparison          */
/* ------------------------------------------------------------------ */

function ProgressTab({ school, classes, profile, isAdmin, year, academicYears, showToast }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [prevTerm, setPrevTerm] = useState(TERMS[0]);
const [prevYear, setPrevYear] = useState(year);
const [latestTerm, setLatestTerm] = useState(school.current_term);
const latestYear = year;
  const [students, setStudents] = useState([]);
  const [prevRecords, setPrevRecords] = useState({});
  const [latestRecords, setLatestRecords] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedStudent, setExpandedStudent] = useState(null);

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const subjects = school.class_subjects[baseClassId(classId)] || [];

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    const [allStudents, prevRows, latestRows] = await Promise.all([
      api.fetchStudents(school.id),
      api.fetchRecords(school.id, prevYear, prevTerm),
      api.fetchRecords(school.id, latestYear, latestTerm),
    ]);
    setStudents(allStudents.filter((s) => s.class_id === classId));
    const prevMap = {};
    prevRows.forEach((r) => {
      prevMap[r.student_id] = r;
    });
    setPrevRecords(prevMap);
    const latestMap = {};
    latestRows.forEach((r) => {
      latestMap[r.student_id] = r;
    });
    setLatestRecords(latestMap);
    setLoading(false);
  }, [school.id, classId, prevYear, prevTerm, latestYear, latestTerm]);

  useEffect(() => {
    load();
  }, [load]);

  const prevClassData = useMemo(
    () => computeClassData(students, subjects, prevRecords, school, classId, false),
    [students, subjects, prevRecords, school, classId]
  );
  const latestClassData = useMemo(
    () => computeClassData(students, subjects, latestRecords, school, classId, false),
    [students, subjects, latestRecords, school, classId]
  );

  const comparisons = useMemo(
    () =>
      latestClassData.map((latestRow) => {
        const prevRow = prevClassData.find((p) => p.student.id === latestRow.student.id) || null;
        return { student: latestRow.student, diff: diffStudentData(prevRow, latestRow) };
      }),
    [prevClassData, latestClassData]
  );

  const withBoth = comparisons.filter((c) => c.diff.percentChange !== null);
  const improved = withBoth.filter((c) => c.diff.percentChange >= 5);
  const declined = withBoth.filter((c) => c.diff.percentChange <= -5);
  const stableCount = withBoth.length - improved.length - declined.length;

  const sorted = useMemo(
    () =>
      [...comparisons].sort((a, b) => {
        const av = a.diff.percentChange === null ? Infinity : a.diff.percentChange;
        const bv = b.diff.percentChange === null ? Infinity : b.diff.percentChange;
        return av - bv;
      }),
    [comparisons]
  );

  const classAvgPrev = withBoth.length ? withBoth.reduce((sum, c) => sum + c.diff.prevPercent, 0) / withBoth.length : null;
  const classAvgLatest = withBoth.length ? withBoth.reduce((sum, c) => sum + c.diff.latestPercent, 0) / withBoth.length : null;

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
        <h2 className="font-semibold text-stone-800 mb-1">Learning progress — term over term</h2>
        <p className="text-xs text-stone-500 mb-3">
          Compares each pupil's average score and class position between two terms, so you can spot who's improving
          and who may need support. A change of 5 percentage points or more is flagged as improved / declined.
        </p>
        <div className="grid sm:grid-cols-5 gap-3">
          <Field label="Class">
            <select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From term">
            <select className="input" value={prevTerm} onChange={(e) => setPrevTerm(e.target.value)}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="From year">
  <select className="input" value={prevYear} onChange={(e) => setPrevYear(e.target.value)}>
    {academicYears.map((y) => (<option key={y} value={y}>{y}</option>))}
  </select>
</Field>
          <Field label="To term">
            <select className="input" value={latestTerm} onChange={(e) => setLatestTerm(e.target.value)}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="To year">
  <div className="input bg-stone-50 text-stone-500">{latestYear}</div>
</Field>
        </div>
      </section>

      {loading ? (
        <p className="text-stone-400 text-sm">Loading…</p>
      ) : (
        <>
          <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="bg-stone-50 rounded-md py-3">
                <div className="text-lg font-semibold text-blue-900">{classAvgPrev !== null ? `${classAvgPrev.toFixed(1)}%` : "—"}</div>
                <div className="text-xs text-stone-500">Class avg — {prevTerm}</div>
              </div>
              <div className="bg-stone-50 rounded-md py-3">
                <div className="text-lg font-semibold text-blue-900">{classAvgLatest !== null ? `${classAvgLatest.toFixed(1)}%` : "—"}</div>
                <div className="text-xs text-stone-500">Class avg — {latestTerm}</div>
              </div>
              <div className="bg-blue-50 rounded-md py-3">
                <div className="text-lg font-semibold text-blue-800">{improved.length}</div>
                <div className="text-xs text-stone-500">Improved</div>
              </div>
              <div className="bg-red-50 rounded-md py-3">
                <div className="text-lg font-semibold text-red-700">{declined.length}</div>
                <div className="text-xs text-stone-500">Declined</div>
              </div>
              <div className="bg-stone-50 rounded-md py-3">
                <div className="text-lg font-semibold text-stone-700">{stableCount}</div>
                <div className="text-xs text-stone-500">Stable</div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-lg border border-stone-200 p-4 md:p-5">
            <h2 className="font-semibold text-stone-800 mb-3">
              {classes.find((c) => c.id === classId)?.name} — {sorted.length} students
            </h2>
            {sorted.length === 0 ? (
              <p className="text-stone-400 text-sm">No students in this class yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-stone-500 border-b border-stone-200">
                      <th className="py-2 pr-2">Student</th>
                      <th className="py-2 pr-2">{prevTerm} Avg</th>
                      <th className="py-2 pr-2">{latestTerm} Avg</th>
                      <th className="py-2 pr-2">Change</th>
                      <th className="py-2 pr-2">Position change</th>
                      <th className="py-2 pr-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map(({ student, diff }) => {
                      const noData = diff.percentChange === null;
                      const status = noData ? null : diff.percentChange >= 5 ? "improved" : diff.percentChange <= -5 ? "declined" : "stable";
                      return (
                        <React.Fragment key={student.id}>
                          <tr className="border-b border-stone-100 hover:bg-stone-50">
                            <td className="py-1.5 pr-2">{student.name}</td>
                            <td className="py-1.5 pr-2">{diff.prevPercent !== null ? `${diff.prevPercent.toFixed(1)}%` : "—"}</td>
                            <td className="py-1.5 pr-2">{diff.latestPercent !== null ? `${diff.latestPercent.toFixed(1)}%` : "—"}</td>
                            <td className="py-1.5 pr-2">
                              {noData ? (
                                <span className="text-stone-400">—</span>
                              ) : (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                    status === "improved"
                                      ? "bg-blue-50 text-blue-700"
                                      : status === "declined"
                                      ? "bg-red-50 text-red-700"
                                      : "bg-stone-100 text-stone-600"
                                  }`}
                                >
                                  {diff.percentChange > 0 ? "+" : ""}
                                  {diff.percentChange.toFixed(1)} pts
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 pr-2">
                              {diff.positionChange === null
                                ? "—"
                                : diff.positionChange === 0
                                ? "No change"
                                : diff.positionChange > 0
                                ? `Up ${diff.positionChange}`
                                : `Down ${Math.abs(diff.positionChange)}`}
                            </td>
                            <td className="py-1.5 pr-2 text-right">
                              <button
                                onClick={() => setExpandedStudent(expandedStudent === student.id ? null : student.id)}
                                className="text-blue-700 hover:underline text-xs"
                              >
                                {expandedStudent === student.id ? "Hide" : "By subject"}
                              </button>
                            </td>
                          </tr>
                          {expandedStudent === student.id && (
                            <tr>
                              <td colSpan={6} className="bg-stone-50 p-3">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left text-stone-500">
                                      <th className="py-1 pr-2">Subject</th>
                                      <th className="py-1 pr-2">{prevTerm}</th>
                                      <th className="py-1 pr-2">{latestTerm}</th>
                                      <th className="py-1 pr-2">Change</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {diff.subjectDiffs.map((sd) => (
                                      <tr key={sd.subject} className="border-t border-stone-200">
                                        <td className="py-1 pr-2">{sd.subject}</td>
                                        <td className="py-1 pr-2">{sd.prevTotal ?? "—"}</td>
                                        <td className="py-1 pr-2">{sd.latestTotal ?? "—"}</td>
                                        <td className="py-1 pr-2">
                                          {sd.change === null ? (
                                            "—"
                                          ) : (
                                            <span className={sd.change > 0 ? "text-blue-700" : sd.change < 0 ? "text-red-600" : "text-stone-500"}>
                                              {sd.change > 0 ? "+" : ""}
                                              {sd.change}
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
      <StyleHelpers />
    </div>
  );
}

function ReportsTab({ school, classes, isAdmin, plans, year }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [term, setTerm] = useState(school.current_term);
  const [selected, setSelected] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [students, setStudents] = useState([]);
  const [recordsMap, setRecordsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [admins, setAdmins] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [academicYears, setAcademicYears] = useState([school.academic_year]);

  useEffect(() => {
    if (!classes.find((c) => c.id === classId)) setClassId(classes[0]?.id || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes]);

  const subjects = school.class_subjects[baseClassId(classId)] || [];

  useEffect(() => {
    (async () => {
      const [a, t, tc] = await Promise.all([api.fetchAdmins(school.id), api.fetchTeachers(school.id), api.fetchTeacherClasses(school.id)]);
      setAdmins(a);
      setTeachers(t);
      setTeacherClasses(tc);
    })();
  }, [school.id]);
  
  useEffect(() => {
  api.fetchDistinctAcademicYears(school.id).then((years) => {
    setAcademicYears(Array.from(new Set([school.academic_year, ...years])));
  });
}, [school.id, school.academic_year]);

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
  const [dailyRows, setDailyRows] = useState([]);
  const [promoteAll, setPromoteAll] = useState(false);
  const [savingPromote, setSavingPromote] = useState(false);

  useEffect(() => {
    api.fetchTermAttendance(school.id, year, term).then((row) => setDaysOpened(row?.days_opened ?? null));
  }, [school.id, year, term]);

  useEffect(() => {
    if (!classId) return;
    api.fetchDailyAttendanceForTerm(school.id, classId, year, term).then(setDailyRows);
  }, [school.id, classId, year, term]);

  // Daily register takes priority once a school starts using it; otherwise
  // fall back to the manually-entered term total.
  const dailyDaysOpened = useMemo(() => new Set(dailyRows.map((r) => r.attendance_date)).size, [dailyRows]);
  const dailyPresentByStudent = useMemo(() => {
    const map = {};
    dailyRows.forEach((r) => {
      if (r.status === "present" || r.status === "late") {
        map[r.student_id] = (map[r.student_id] || 0) + 1;
      }
    });
    return map;
  }, [dailyRows]);
  const effectiveDaysOpened = dailyDaysOpened > 0 ? dailyDaysOpened : daysOpened;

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

  // Safety-net sync: covers cases ScoresTab's own sync wouldn't catch, like
  // toggling "promote everyone" here. Debounced and silent.
  useEffect(() => {
    if (classData.length === 0) return;
    const timer = setTimeout(async () => {
      try {
        for (const p of classData) {
          const subjectPositions = {};
          p.subjectRows.forEach((r) => {
            if (r.hasData && r.position) subjectPositions[r.subject] = r.position;
          });
          await api.saveRecordPositions(p.student.id, year, term, p.overallPosition, classData.length, subjectPositions);
        }
      } catch (e) {
        // non-critical background sync
      }
    }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classData, year, term]);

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
    if (!api.schoolCanSendEmail(school, plans)) {
      alert("Emailing report cards isn't included in your current plan. Upgrade from the Billing tab to enable this.");
      return;
    }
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
          daysOpened: effectiveDaysOpened,
          presentOverride: dailyPresentByStudent[p.student.id],
          classTeacherName: classTeacherProfile?.full_name,
          classTeacherSignature: classTeacherProfile?.signature_url,
          headTeacherName: headTeacherProfile?.full_name,
          headTeacherSignature: headTeacherProfile?.signature_url,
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

  const [savingPositions, setSavingPositions] = useState(false);
  const savePositionsForParents = async () => {
    if (classData.length === 0) return;
    setSavingPositions(true);
    try {
      for (const p of classData) {
        const subjectPositions = {};
        p.subjectRows.forEach((r) => {
          if (r.hasData && r.position) subjectPositions[r.subject] = r.position;
        });
        await api.saveRecordPositions(p.student.id, year, term, p.overallPosition, classData.length, subjectPositions);
      }
      showToast("Positions saved — guardians can now see them");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingPositions(false);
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
  <select className="input" value={year} onChange={(e) => setYear(e.target.value)}>
    {academicYears.map((y) => (
      <option key={y} value={y}>
        {y}
      </option>
    ))}
  </select>
</Field>
        </div>

        {loading ? (
          <p className="text-stone-400 text-sm">Loading…</p>
        ) : (
          <>
            <p className="text-xs text-stone-400 mb-2">
              Parents can't see other pupils' scores directly, so their view of each position is a snapshot synced
              automatically in the background as scores are entered — usually within a couple of seconds. If you want
              it to reflect right now, use "Sync positions now" below.
            </p>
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
                <button
                  onClick={savePositionsForParents}
                  disabled={savingPositions || classData.length === 0}
                  className="btn-secondary flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {savingPositions ? "Syncing…" : "Sync positions now"}
                </button>
                <div className="flex gap-2 text-sm">
                  <button onClick={selectAll} className="text-blue-700 hover:underline">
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
                      <tr key={p.student.id} className="border-b border-stone-100 hover:bg-stone-50">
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
                            className="text-blue-700 hover:underline text-xs flex items-center gap-1 ml-auto"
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
          <div className="animate-modalBackdrop print-modal-wrapper fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-6">
            <div className="animate-modalCard bg-stone-100 rounded-lg w-full max-w-4xl">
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
                    daysOpened={effectiveDaysOpened}
                    presentOverride={dailyPresentByStudent[p.student.id]}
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
          <div className="animate-modalBackdrop fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="animate-modalCard bg-white rounded-lg w-full max-w-md p-4 md:p-5">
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
                      <span className="text-blue-700 text-xs flex items-center gap-1">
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
/* Mock Analysis (BECE-style whole-class/subject breakdown)             */
/* ------------------------------------------------------------------ */

function MockAnalysisReport({ school, classDisplayName, term, year, analysis }) {
  const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  return (
    <div
      className="report-page bg-white mx-auto shadow-sm border border-stone-200 w-full"
      style={{ maxWidth: "210mm", padding: "8mm", boxSizing: "border-box" }}
    >
      <div className="flex items-center justify-between gap-3 border-b-4 border-amber-400 pb-3 mb-4">
        {school.crest_url ? (
          <img src={school.crest_url} alt="Crest" className="h-16 w-16 object-contain" />
        ) : (
          <div className="h-16 w-16" />
        )}
        <div className="flex-1 text-center">
          <h1 className="text-2xl font-bold text-blue-900" style={{ fontFamily: "Georgia, serif" }}>
            {school.name}
          </h1>
          {school.address && <p className="text-xs text-stone-500">{school.address}</p>}
          <p className="mt-2 text-sm font-semibold tracking-wide text-stone-700">
            MOCK EXAMINATION ANALYSIS — {classDisplayName}, {term.toUpperCase()} {year}
          </p>
        </div>
        <div className="h-16 w-16" />
      </div>

      <div className="grid grid-cols-4 gap-3 text-xs mb-4">
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-blue-900">{analysis.totalCandidates}</div>
          <div className="text-stone-500">Total candidates</div>
        </div>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-blue-900">{analysis.bestAggregate ?? "—"}</div>
          <div className="text-stone-500">Best aggregate</div>
        </div>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-blue-900">{analysis.averageAggregate ? analysis.averageAggregate.toFixed(1) : "—"}</div>
          <div className="text-stone-500">Average aggregate</div>
        </div>
        <div className="bg-stone-50 rounded p-2 text-center">
          <div className="font-semibold text-blue-900">{analysis.worstAggregate ?? "—"}</div>
          <div className="text-stone-500">Weakest aggregate</div>
        </div>
      </div>

      <h2 className="text-sm font-semibold text-stone-800 mb-2">Subject Performance Summary</h2>
      <table className="w-full text-xs border-collapse mb-4">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900">Subject</th>
            <th className="p-1.5 border border-blue-900 text-center">Sat</th>
            <th className="p-1.5 border border-blue-900 text-center">Highest</th>
            <th className="p-1.5 border border-blue-900 text-center">Lowest</th>
            <th className="p-1.5 border border-blue-900 text-center">Average</th>
            <th className="p-1.5 border border-blue-900 text-center">Credit (Gr 1–6)</th>
            <th className="p-1.5 border border-blue-900 text-center">Fail (Gr 7–9)</th>
          </tr>
        </thead>
        <tbody>
          {analysis.subjectStats.map((s) => (
            <tr key={s.subject} className="even:bg-stone-50">
              <td className="p-1.5 border border-stone-300">{s.subject}</td>
              <td className="p-1.5 border border-stone-300 text-center">{s.sat}</td>
              <td className="p-1.5 border border-stone-300 text-center">{s.highest ?? "—"}</td>
              <td className="p-1.5 border border-stone-300 text-center">{s.lowest ?? "—"}</td>
              <td className="p-1.5 border border-stone-300 text-center">{s.average !== null ? s.average.toFixed(1) : "—"}</td>
              <td className="p-1.5 border border-stone-300 text-center">
                {s.credit} ({s.sat ? ((s.credit / s.sat) * 100).toFixed(0) : 0}%)
              </td>
              <td className="p-1.5 border border-stone-300 text-center">
                {s.fail} ({s.sat ? ((s.fail / s.sat) * 100).toFixed(0) : 0}%)
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="text-sm font-semibold text-stone-800 mb-2">Grade Distribution</h2>
      <table className="w-full text-xs border-collapse mb-4">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900">Subject</th>
            {GRADES.map((g) => (
              <th key={g} className="p-1.5 border border-blue-900 text-center">
                {g}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {analysis.subjectStats.map((s) => (
            <tr key={s.subject} className="even:bg-stone-50">
              <td className="p-1.5 border border-stone-300">{s.subject}</td>
              {GRADES.map((g) => (
                <td key={g} className="p-1.5 border border-stone-300 text-center">
                  {s.gradeCounts[g] || 0}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="text-sm font-semibold text-stone-800 mb-2">Aggregate Distribution</h2>
      <p className="text-[10px] text-stone-400 mb-2">
        Indicative bands for internal school use — adjust to your own grading policy as needed.
      </p>
      <table className="w-full text-xs border-collapse mb-4">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900">Aggregate range</th>
            <th className="p-1.5 border border-blue-900 text-center">No. of candidates</th>
            <th className="p-1.5 border border-blue-900 text-center">%</th>
          </tr>
        </thead>
        <tbody>
          {analysis.bands.map((b) => (
            <tr key={b.label} className="even:bg-stone-50">
              <td className="p-1.5 border border-stone-300">{b.label}</td>
              <td className="p-1.5 border border-stone-300 text-center">{b.count}</td>
              <td className="p-1.5 border border-stone-300 text-center">
                {analysis.withAggregateCount ? ((b.count / analysis.withAggregateCount) * 100).toFixed(0) : 0}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="text-sm font-semibold text-stone-800 mb-2">Candidates Ranked by Aggregate</h2>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-blue-900 text-white text-left">
            <th className="p-1.5 border border-blue-900 text-center">Position</th>
            <th className="p-1.5 border border-blue-900">Name</th>
            {analysis.rankedByAggregate.some((r) => r.className) && <th className="p-1.5 border border-blue-900">Stream</th>}
            <th className="p-1.5 border border-blue-900 text-center">Aggregate</th>
          </tr>
        </thead>
        <tbody>
          {analysis.rankedByAggregate.map((r) => (
            <tr key={`${r.rank}-${r.name}`} className="even:bg-stone-50">
              <td className="p-1.5 border border-stone-300 text-center">{r.rank}</td>
              <td className="p-1.5 border border-stone-300">{r.name}</td>
              {analysis.rankedByAggregate.some((x) => x.className) && (
                <td className="p-1.5 border border-stone-300">{r.className || "—"}</td>
              )}
              <td className="p-1.5 border border-stone-300 text-center">{r.aggregate}</td>
            </tr>
          ))}
          {analysis.rankedByAggregate.length === 0 && (
            <tr>
              <td colSpan={4} className="p-2 text-center text-stone-400 border border-stone-300">
                No candidates with complete scores yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="text-center text-[9px] text-stone-300 mt-6">Powered by HATRICK_BYTES TECHNOLOGIES</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Report card                                                          */
/* ------------------------------------------------------------------ */

function ReportCard({ school, data, term, year, totalStudents, daysOpened, presentOverride, classTeacherName, classTeacherSignature, headTeacherName, headTeacherSignature }) {
  const { student, rec, subjectRows, obtained, obtainable, percent, overallPosition, aggregate, promotionLabel } = data;
  const isJhs = isJhsClass(student.class_id);
  const opened = Number(daysOpened) || 0;
  const present = presentOverride !== undefined ? presentOverride : Number(rec.attendance?.present) || 0;
  const attendancePct = opened ? ((present / opened) * 100).toFixed(0) : "—";
  const scheme = describeScheme(school);

  return (
    <div
      className="report-page bg-white mx-auto shadow-sm border border-stone-200 w-full"
      style={{ maxWidth: "210mm", padding: "5mm", boxSizing: "border-box" }}
    >
      <div className="flex items-center justify-between gap-3 border-b-4 border-amber-400 pb-2 mb-2">
        {school.crest_url ? (
          <img src={school.crest_url} alt="Crest" className="h-14 w-14 object-contain" />
        ) : (
          <div className="h-14 w-14" />
        )}
        <div className="flex-1 text-center">
          <h1 className="text-xl font-bold text-blue-900" style={{ fontFamily: "Georgia, serif" }}>
            {school.name}
          </h1>
          {school.address && <p className="text-xs text-stone-500">{school.address}</p>}
          {school.motto && <p className="text-xs italic text-stone-500">"{school.motto}"</p>}
          <p className="mt-1 text-xs font-semibold tracking-wide text-stone-700">
            {term.toUpperCase()} END-OF-TERM REPORT — {year}
          </p>
        </div>
        {student.photo_url ? (
          <img src={student.photo_url} alt={student.name} className="h-14 w-14 rounded-md object-cover border border-stone-200" />
        ) : (
          <div className="h-14 w-14 rounded-md border border-dashed border-stone-300 flex items-center justify-center text-[10px] text-stone-400 text-center">
            No photo
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-xs mb-2">
        <div>
          <span className="text-stone-500">Name: </span>
          <span className="font-medium">{student.name}</span>
        </div>
        <div>
          <span className="text-stone-500">Class: </span>
          <span className="font-medium">{getSchoolClasses(school).find((c) => c.id === student.class_id)?.name}</span>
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
          <span className="font-medium">{overallPosition ? `${ordinal(overallPosition)} of ${totalStudents}` : "Not available"}</span>
        </div>
      </div>

      <p className="text-[10px] text-stone-500 mb-1.5">
        Assessment scheme: <span className="font-medium text-stone-700">{scheme.label}</span> — SBA/Internal
        Assessment: {scheme.sbaWeight}% · Examination: {scheme.examWeight}%
      </p>

      <div className="report-table-scroll overflow-x-auto mb-2">
        <table className="w-full text-[10.5px] border-collapse min-w-[560px]">
          <thead>
            <tr className="bg-blue-900 text-white text-left">
              <th className="p-1 border border-blue-900">Subject</th>
              <th className="p-1 border border-blue-900 text-center">Class Score  ({scheme.sbaWeight}%)</th>
              <th className="p-1 border border-blue-900 text-center">Exam Score({scheme.examWeight}%)</th>
              <th className="p-1 border border-blue-900 text-center">Total /100</th>
              <th className="p-1 border border-blue-900 text-center">Grade</th>
              <th className="p-1 border border-blue-900 text-center">Position</th>
              <th className="p-1 border border-blue-900">Remark</th>
            </tr>
          </thead>
          <tbody>
            {subjectRows.map((r) => (
              <tr key={r.subject} className="even:bg-stone-50">
                <td className="p-1 border border-stone-300">
                  {r.subject}
                  {isJhs && aggregate?.subjectsUsed?.includes(r.subject) && <span className="text-blue-700"> *</span>}
                </td>
                <td className="p-1 border border-stone-300 text-center">
                  {r.hasData && r.sbaScore !== null ? ((r.sbaScore * scheme.sbaWeight) / 100).toFixed(1) : "—"}
                </td>
                <td className="p-1 border border-stone-300 text-center">
                  {r.hasData && r.examScore !== undefined ? ((Number(r.examScore) * scheme.examWeight) / 100).toFixed(1) : "—"}
                </td>
                <td className="p-1 border border-stone-300 text-center font-medium">{r.hasData ? r.total.toFixed(1) : "—"}</td>
                <td className="p-1 border border-stone-300 text-center">{r.hasData ? (isJhs ? r.jhsGrade : r.grade) : "—"}</td>
                <td className="p-1 border border-stone-300 text-center">{r.hasData && r.position ? ordinal(r.position) : "—"}</td>
                <td className="p-1 border border-stone-300">{r.hasData ? r.remark : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {isJhs && (
        <p className="text-[9px] text-stone-400 -mt-1.5 mb-2">* Subject counted toward the aggregate (4 core subjects + best 2 electives)</p>
      )}

      <div className={`grid ${isJhs ? "grid-cols-4" : "grid-cols-3"} gap-2 text-[10.5px] mb-2`}>
        <div className="bg-stone-50 rounded p-1.5 text-center">
          <div className="font-semibold text-blue-900">
            {obtained.toFixed(1)} / {obtainable}
          </div>
          <div className="text-stone-500">Total obtained / obtainable</div>
        </div>
        <div className="bg-stone-50 rounded p-1.5 text-center">
          <div className="font-semibold text-blue-900">{percent.toFixed(1)}%</div>
          <div className="text-stone-500">Average</div>
        </div>
        <div className="bg-stone-50 rounded p-1.5 text-center">
          <div className="font-semibold text-blue-900">{overallPosition ? ordinal(overallPosition) : "—"}</div>
          <div className="text-stone-500">Position in class of {totalStudents}</div>
        </div>
        {isJhs && (
          <div className="bg-amber-50 border border-amber-200 rounded p-1.5 text-center">
            <div className="font-semibold text-blue-900">{aggregate ? aggregate.aggregate : "—"}</div>
            <div className="text-stone-500">Aggregate (best {aggregate?.count || 6})</div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-0.5 text-[10.5px] mb-2">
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

      <div className="space-y-1 text-[10.5px] mb-3">
        <div>
          <span className="text-stone-500 block mb-0.5">Class teacher's remark</span>
          <div className="border-b border-stone-300 pb-0.5 min-h-[1.1em]">{rec.remarks?.teacher || ""}</div>
        </div>
        <div>
          <span className="text-stone-500 block mb-0.5">Head teacher's remark</span>
          <div className="border-b border-stone-300 pb-0.5 min-h-[1.1em]">{rec.remarks?.headteacher || ""}</div>
        </div>
        <div>
          <span className="text-stone-500">Promotion status: </span>
          <span className="font-medium">{promotionLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-[10.5px] mt-3">
        <div>
          <div className="h-7 flex items-end">
            {classTeacherSignature && <img src={classTeacherSignature} alt="Class Teacher's signature" className="h-6 object-contain" />}
          </div>
          <div className="border-t border-stone-400 pt-0.5">
            {classTeacherName && <div className="font-medium text-stone-700">{classTeacherName}</div>}
            Class Teacher's Signature
          </div>
        </div>
        <div>
          <div className="h-7 flex items-end">
            {headTeacherSignature && <img src={headTeacherSignature} alt="Head Teacher's signature" className="h-6 object-contain" />}
          </div>
          <div className="border-t border-stone-400 pt-0.5">
            {headTeacherName && <div className="font-medium text-stone-700">{headTeacherName}</div>}
            Head Teacher's Signature
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 text-[10.5px] mt-2">
        <div>Vacation date: {school.vacation_date || "—"}</div>
        <div>Next term begins: {school.next_term_date || "—"}</div>
      </div>
      <p className="text-center text-[9px] text-stone-300 mt-2">Powered by HATRICK_BYTES TECHNOLOGIES</p>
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
      .input { width: 100%; border: 1px solid #1b1511; border-radius: 0.375rem; padding: 0.5rem 0.6rem; font-size: 16px; background: white; min-height: 40px; }
      .input:focus { outline: 2px solid #2563eb; outline-offset: 1px; }

      @media (max-width: 768px) {
        .input { font-size: 16px !important; padding: 0.6rem 0.7rem; }
        input[type="number"].input { min-width: 68px; }
        table input.input, table select.input { min-width: 56px; }
      }

      .btn-primary { background: #1d4ed8; color: white; padding: 0.5rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; font-weight: 500; transition: background-color 0.15s ease, transform 0.08s ease; }
      .btn-primary:hover { background: #1e40af; }
      .btn-primary:active { transform: scale(0.97); }
      .btn-secondary { background: white; color: #44403c; border: 1px solid #d6d3d1; padding: 0.5rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; transition: background-color 0.15s ease, transform 0.08s ease; }
      .btn-secondary:hover { background: #f5f5f4; }
      .btn-secondary:active { transform: scale(0.97); }

      table tr { transition: background-color 0.12s ease; }

      @keyframes tabFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      .animate-tabFade { animation: tabFade 0.25s ease; }

      @keyframes modalBackdropIn { from { opacity: 0; } to { opacity: 1; } }
      .animate-modalBackdrop { animation: modalBackdropIn 0.2s ease; }
      @keyframes modalCardIn { from { opacity: 0; transform: scale(0.96) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
      .animate-modalCard { animation: modalCardIn 0.25s cubic-bezier(0.16, 1, 0.3, 1); }

      @keyframes toastIn { from { opacity: 0; transform: translateY(12px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      .animate-toastIn { animation: toastIn 0.25s cubic-bezier(0.16, 1, 0.3, 1); }

      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      .animate-fadeIn { animation: fadeIn 0.2s ease; }

      @keyframes expandIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
      .animate-expandIn { animation: expandIn 0.2s ease; }

      @media print {
        .timetable-print-area table { font-size: 8px !important; }
        .timetable-print-area th, .timetable-print-area td { padding: 2px !important; word-break: break-word; }
      }
    `}</style>
  );
}