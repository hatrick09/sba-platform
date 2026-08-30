import React, { useState, useEffect, useRef } from "react";
import {
  School,
  Users,
  LogIn,
  ArrowLeft,
  ClipboardList,
  Printer,
  Mail,
  Eye,
  EyeOff,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  BarChart3,
  UserPlus,
  CheckCircle2,
  Phone,
  DollarSign,
  UserCheck,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";

export default function AuthScreens() {
  const [mode, setMode] = useState("landing"); // landing | schoolSignup | teacherSignup | login

  if (mode === "landing") {
    return <Homepage onSelect={setMode} />;
  }

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col md:flex-row">
      {/* Photo panel — desktop only. Skipped on mobile to keep the sign-in flow
          fast and uncluttered on small screens. */}
      <div className="hidden md:block md:w-2/5 relative">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.pexels.com/photos/34162715/pexels-photo-34162715.jpeg?auto=compress&cs=tinysrgb&w=1200')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-blue-950/95 via-blue-950/60 to-blue-950/20" />
        <div className="relative h-full flex flex-col justify-end p-10 text-white">
          <div className="h-12 w-12 rounded-full bg-amber-400 flex items-center justify-center text-blue-950 mb-4">
            <School size={22} />
          </div>
          <h2 className="text-2xl font-bold mb-2">One Platform. Smarter Schools.</h2>
          <p className="text-blue-100 text-sm">
            Manage admissions, academics, attendance and guardian communication — built for schools from Creche
            through JHS.
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-6 md:hidden">
              <button onClick={() => setMode("landing")} className="inline-block">
                <div className="h-14 w-14 rounded-full bg-amber-400 flex items-center justify-center text-blue-950 mx-auto mb-3">
                  <School size={26} />
                </div>
              </button>
              <h1 className="text-xl font-bold text-blue-900">School Management System</h1>
              <p className="text-sm text-stone-500">Academics, attendance & report cards for Creche–JHS, built for Ghanaian schools</p>
            </div>
            <button
              onClick={() => setMode("landing")}
              className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 mb-4"
            >
              <School size={16} /> Hatrick_Bytes School Management System
            </button>

            <div className="bg-white rounded-lg border border-stone-200 p-5 shadow-sm">
              {mode === "schoolSignup" && <SchoolSignup onBack={() => setMode("landing")} />}
              {mode === "teacherSignup" && <TeacherSignup onBack={() => setMode("landing")} onLogin={() => setMode("login")} />}
              {mode === "guardianSignup" && <GuardianSignup onBack={() => setMode("landing")} onLogin={() => setMode("login")} />}
              {mode === "login" && <Login onBack={() => setMode("landing")} />}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    </div>
  );
}

function Footer() {
  return <footer className="text-center text-xs text-stone-400 py-5">© {new Date().getFullYear()} HATRICK_BYTES TECHNOLOGIES. All rights reserved.</footer>;
}

/* ------------------------------------------------------------------ */
/* Scroll-reveal helper — fades/slides sections in as they enter view  */
/* ------------------------------------------------------------------ */

function useScrollReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("reveal-visible");
          observer.unobserve(el);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/* ------------------------------------------------------------------ */
/* Homepage                                                             */
/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    icon: Clock,
    title: "Smart Timetable Generation",
    desc: "Create organized school timetables faster and reduce the stress of manually arranging classes, subjects and teachers.",
    button: "Explore Timetables",
  },
  {
    icon: BarChart3,
    title: "Powerful Mock Analysis",
    desc: "Turn mock examination results into meaningful insights. Analyze student and class performance and identify areas that need attention.",
    button: "Explore Mock Analysis",
  },
  {
    icon: UserPlus,
    title: "Smart Admissions",
    desc: "Generate unique admission numbers automatically — individually or in bulk — and make student admission faster and easier.",
    highlight: "Individual or Bulk Generation",
    button: "Manage Admissions",
  },
  {
    icon: ClipboardList,
    title: "Automatic Grading",
    desc: "Enter student scores and let the system automatically calculate grades, totals, averages and other required academic results.",
    button: "Manage Scores",
  },
  {
    icon: Users,
    title: "Guardian Dashboard",
    desc: "Give parents and guardians secure access to relevant information about their children's academic progress — results, report cards and attendance.",
    button: "Guardian Portal",
  },
  {
    icon: Mail,
    title: "Email Guardians Directly",
    desc: "Send student report cards and important academic information directly to parents and guardians without unnecessary paperwork.",
    button: "Send Reports",
  },
  {
    icon: Printer,
    title: "Print in One Click",
    desc: "Generate professional report cards, timetables and class records, and print them instantly without complicated steps.",
    button: "Explore Reports",
  },
];

function Homepage({ onSelect }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  return (
    <div className="min-h-screen bg-stone-100">
      <SiteHeader onSelect={onSelect} mobileMenuOpen={mobileMenuOpen} setMobileMenuOpen={setMobileMenuOpen} />
      <HeroSection onSelect={onSelect} />
      <LevelsSection />
      <ScreenshotsSection />
      <FeaturesCarouselSection onSelect={onSelect} />
      <AutomationSection />
      <HowItWorksSection onSelect={onSelect} />
      <GuardianSection onSelect={onSelect} />
      <GallerySection />
      <AboutSection />
      <FinalCTASection onSelect={onSelect} />
      <ContactSection />
      <SiteFooter onSelect={onSelect} />
      <AuthStyles />
      <HomepageStyles />
    </div>
  );
}

/* ---- Header ---- */

function SiteHeader({ onSelect, mobileMenuOpen, setMobileMenuOpen }) {
  const navLinks = [
    { label: "Home", href: "#home" },
    { label: "Features", href: "#features" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "About", href: "#about" },
    { label: "Contact", href: "#contact" },
  ];
  return (
    <header id="home" className="sticky top-0 z-40 bg-white border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-9 w-9 rounded-full bg-amber-400 flex items-center justify-center text-blue-950 flex-shrink-0">
            <School size={18} />
          </div>
          <span className="font-semibold text-blue-900 text-sm sm:text-base truncate">Hatrick_Bytes School Management System</span>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} className="text-sm text-stone-600 hover:text-blue-800 font-medium">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button onClick={() => onSelect("login")} className="text-sm font-medium text-blue-800 hover:text-blue-900 px-3 py-2">
            Log in
          </button>
          <button onClick={() => onSelect("schoolSignup")} className="btn-primary px-4 py-2 shadow-sm">
            Register Your School
          </button>
        </div>

        <button className="md:hidden text-blue-900 p-1" onClick={() => setMobileMenuOpen((o) => !o)} aria-label="Toggle menu">
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-1 animate-slideDown">
          {navLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-stone-700 font-medium py-2"
            >
              {l.label}
            </a>
          ))}
          <div className="flex gap-2 pt-3 mt-2 border-t border-stone-100">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onSelect("login");
              }}
              className="flex-1 btn-secondary py-2.5"
            >
              Log in
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onSelect("schoolSignup");
              }}
              className="flex-1 btn-primary py-2.5"
            >
              Register
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---- Hero ---- */

function HeroSection({ onSelect }) {
  const revealRef = useScrollReveal();
  return (
    <section className="relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/34211750/pexels-photo-34211750.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-blue-950/95 via-blue-950/85 to-blue-950/65" />
      <div className="relative max-w-6xl mx-auto px-4 pt-12 md:pt-16 pb-16 grid md:grid-cols-2 gap-10 items-center">
        <div ref={revealRef} className="reveal text-center md:text-left">
          <span className="inline-block bg-white/10 text-amber-300 text-[11px] font-semibold tracking-wide px-3 py-1.5 rounded-full border border-amber-300/40 mb-4 backdrop-blur-sm">
            HATRICK_BYTES SCHOOL MANAGEMENT SYSTEM
          </span>
          <h1 className="text-3xl md:text-5xl font-bold text-white leading-tight mb-4">One Platform. Smarter Schools.</h1>
          <p className="text-blue-50 text-base md:text-lg mb-6 max-w-xl mx-auto md:mx-0">
            Manage your entire school from admission to report card — automate the routine, simplify your
            administration, and keep teachers and guardians connected.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 justify-center md:justify-start mb-4">
            <button
              onClick={() => onSelect("schoolSignup")}
              className="bg-amber-400 text-blue-950 font-semibold px-6 py-3 rounded-md hover:bg-amber-300 transition-colors shadow-sm"
            >
              Register Your School
            </button>
            <button
              onClick={() => onSelect("login")}
              className="bg-white/90 text-blue-900 font-medium px-6 py-3 rounded-md hover:bg-white transition-colors"
            >
              Log in
            </button>
            <button
              onClick={() => onSelect("teacherSignup")}
              className="border-2 border-white/70 text-white font-medium px-6 py-3 rounded-md hover:bg-white/10 hover:border-white transition-colors"
            >
              Join as a Teacher
            </button>
            <button
              onClick={() => onSelect("guardianSignup")}
              className="border-2 border-white/70 text-white font-medium px-6 py-3 rounded-md hover:bg-white/10 hover:border-white transition-colors"
            >
              I'm a Parent/Guardian
            </button>
          </div>
          <p className="text-xs text-blue-100/80">Built for schools from Creche to JHS</p>
        </div>
        <div className="reveal">
          <DashboardMockup />
        </div>
      </div>
    </section>
  );
}

function DashboardMockup() {
  const navItems = [
    { icon: Users, label: "Students" },
    { icon: Clock, label: "Timetable" },
    { icon: UserPlus, label: "Admissions" },
    { icon: ClipboardList, label: "Scores" },
    { icon: BarChart3, label: "Mock Analysis" },
    { icon: Printer, label: "Report Cards" },
    { icon: Mail, label: "Guardians" },
  ];
  const rows = [
    { name: "Ama Owusu", score: 92 },
    { name: "Kofi Mensah", score: 87 },
    { name: "Efua Boateng", score: 84 },
  ];
  return (
    <div className="rounded-xl border border-stone-200 shadow-lg bg-white overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-2 bg-stone-50 border-b border-stone-200">
        <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-blue-300" />
      </div>
      <div className="flex">
        <div className="hidden sm:flex flex-col w-32 bg-blue-950 py-3 gap-0.5 flex-shrink-0">
          {navItems.map((item) => (
            <div key={item.label} className="flex items-center gap-2 px-3 py-2 text-blue-100 text-[11px]">
              <item.icon size={13} />
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="flex-1 p-4 bg-stone-50 min-w-0">
          <div className="grid grid-cols-3 gap-2 mb-3">
            <MockStat label="Students" value="482" />
            <MockStat label="Classes" value="18" />
            <MockStat label="Avg. Score" value="71%" />
          </div>
          <div className="bg-white rounded-md border border-stone-200 p-3">
            <div className="text-[11px] font-semibold text-blue-900 mb-2">JHS 3 — Report Card Summary</div>
            {rows.map((r) => (
              <div key={r.name} className="flex items-center justify-between text-[11px] py-1 border-b border-stone-100 last:border-0">
                <span className="text-stone-600 truncate">{r.name}</span>
                <span className="text-blue-700 font-medium flex-shrink-0 ml-2">{r.score}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MockStat({ label, value }) {
  return (
    <div className="bg-white rounded-md border border-stone-200 p-2 text-center">
      <div className="text-sm font-bold text-blue-900">{value}</div>
      <div className="text-[9px] text-stone-400">{label}</div>
    </div>
  );
}

/* ---- School levels ---- */

function LevelsSection() {
  const levels = ["Creche", "Nursery", "KG", "Primary", "JHS"];
  const revealRef = useScrollReveal();
  return (
    <section ref={revealRef} className="reveal max-w-5xl mx-auto px-4 py-12 text-center">
      <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-2">BUILT FOR EVERY STAGE OF YOUR SCHOOL</h2>
      <p className="text-stone-500 text-sm mb-6 max-w-xl mx-auto">
        One platform for managing learners across every stage of your school's journey.
      </p>
      <div className="flex flex-wrap justify-center gap-2.5">
        {levels.map((l) => (
          <span
            key={l}
            className="px-4 py-2 rounded-full bg-white border border-blue-200 text-blue-800 text-sm font-medium shadow-sm hover:shadow-md hover:scale-105 hover:bg-blue-50 transition-all cursor-default"
          >
            {l}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---- Screenshots — "a closer look" mockups of key screens ---- */
/* These are hand-built visual mockups (same technique as DashboardMockup
   above), not real screenshots — kept in sync stylistically with the
   actual report card / fees / mock analysis / teacher attendance screens
   so a visitor gets an accurate preview without needing live data. */

function MockupFrame({ title, icon: Icon, children }) {
  return (
    <div className="rounded-xl border border-stone-200 shadow-md bg-white overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-2 bg-stone-50 border-b border-stone-200">
        <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-blue-300" />
        <span className="ml-2 flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
          <Icon size={12} /> {title}
        </span>
      </div>
      <div className="p-3 bg-stone-50">{children}</div>
    </div>
  );
}

function ReportCardMockup() {
  const subjects = [
    { name: "English Language", sba: 24.5, exam: 58.1, total: 82.6, grade: 1 },
    { name: "Mathematics", sba: 21.0, exam: 52.5, total: 73.5, grade: 3 },
    { name: "Integrated Science", sba: 27.0, exam: 61.6, total: 88.6, grade: 1 },
  ];
  return (
    <MockupFrame title="Report Card" icon={Printer}>
      <div className="bg-white rounded-md border border-stone-200 p-3">
        <div className="flex items-center justify-between border-b-2 border-amber-400 pb-1.5 mb-2">
          <div className="h-6 w-6 rounded-full bg-amber-400" />
          <div className="text-center">
            <div className="text-[11px] font-bold text-blue-900" style={{ fontFamily: "Georgia, serif" }}>
              St. Mary's Basic School
            </div>
            <div className="text-[8px] text-stone-400">TERM 2 END-OF-TERM REPORT — 2025/2026</div>
          </div>
          <div className="h-6 w-6 rounded bg-stone-100" />
        </div>
        <table className="w-full text-[8px] border-collapse">
          <thead>
            <tr className="bg-blue-900 text-white">
              <th className="p-1 text-left font-medium">Subject</th>
              <th className="p-1 font-medium">SBA</th>
              <th className="p-1 font-medium">Exam</th>
              <th className="p-1 font-medium">Total</th>
              <th className="p-1 font-medium">Grade</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.name} className="border-b border-stone-100 even:bg-stone-50">
                <td className="p-1 text-stone-700">{s.name}</td>
                <td className="p-1 text-center text-stone-500">{s.sba}</td>
                <td className="p-1 text-center text-stone-500">{s.exam}</td>
                <td className="p-1 text-center font-medium text-stone-800">{s.total}</td>
                <td className="p-1 text-center text-blue-700 font-medium">{s.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="grid grid-cols-3 gap-1 mt-2">
          <div className="bg-stone-50 rounded p-1 text-center">
            <div className="text-[9px] font-bold text-blue-900">81.6%</div>
            <div className="text-[7px] text-stone-400">Average</div>
          </div>
          <div className="bg-stone-50 rounded p-1 text-center">
            <div className="text-[9px] font-bold text-blue-900">2nd</div>
            <div className="text-[7px] text-stone-400">Position</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded p-1 text-center">
            <div className="text-[9px] font-bold text-blue-900">Promoted</div>
            <div className="text-[7px] text-stone-400">Status</div>
          </div>
        </div>
      </div>
    </MockupFrame>
  );
}

function FeesMockup() {
  const rows = [
    { name: "Ama Owusu", owed: 450, paid: 450, status: "ok" },
    { name: "Kofi Mensah", owed: 450, paid: 200, status: "due" },
    { name: "Efua Boateng", owed: 450, paid: 450, status: "ok" },
  ];
  return (
    <MockupFrame title="Fees & Billing" icon={DollarSign}>
      <div className="bg-white rounded-md border border-stone-200 p-3">
        <div className="grid grid-cols-3 gap-1 mb-2">
          <div className="bg-stone-50 rounded p-1.5 text-center">
            <div className="text-[10px] font-bold text-blue-900">GHS 20.7k</div>
            <div className="text-[7px] text-stone-400">Expected</div>
          </div>
          <div className="bg-stone-50 rounded p-1.5 text-center">
            <div className="text-[10px] font-bold text-blue-900">GHS 17.4k</div>
            <div className="text-[7px] text-stone-400">Collected</div>
          </div>
          <div className="bg-amber-50 rounded p-1.5 text-center">
            <div className="text-[10px] font-bold text-amber-700">GHS 3.3k</div>
            <div className="text-[7px] text-stone-400">Outstanding</div>
          </div>
        </div>
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between text-[9px] py-1 border-b border-stone-100 last:border-0">
            <span className="text-stone-700">{r.name}</span>
            <span className={`px-1.5 py-0.5 rounded-full font-medium ${r.status === "ok" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-600"}`}>
              {r.status === "ok" ? "Fully paid" : `Owes GHS ${r.owed - r.paid}`}
            </span>
          </div>
        ))}
      </div>
    </MockupFrame>
  );
}

function MockAnalysisMockup() {
  const subjects = [
    { name: "Mathematics", avg: 61.2, credit: 78 },
    { name: "English Language", avg: 58.4, credit: 71 },
    { name: "Integrated Science", avg: 64.0, credit: 82 },
  ];
  const ranked = [
    { name: "Efua Boateng", agg: 8 },
    { name: "Kwame Asante", agg: 11 },
    { name: "Yaa Serwaa", agg: 13 },
  ];
  return (
    <MockupFrame title="Mock (BECE) Analysis" icon={BarChart3}>
      <div className="bg-white rounded-md border border-stone-200 p-3">
        <div className="text-[9px] font-semibold text-blue-900 mb-1.5">JHS 3 — Subject Performance</div>
        <table className="w-full text-[8px] border-collapse mb-2">
          <thead>
            <tr className="bg-blue-900 text-white">
              <th className="p-1 text-left font-medium">Subject</th>
              <th className="p-1 font-medium">Avg</th>
              <th className="p-1 font-medium">Credit %</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.name} className="border-b border-stone-100 even:bg-stone-50">
                <td className="p-1 text-stone-700">{s.name}</td>
                <td className="p-1 text-center text-stone-500">{s.avg}</td>
                <td className="p-1 text-center text-blue-700 font-medium">{s.credit}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-[9px] font-semibold text-blue-900 mb-1">Top Candidates</div>
        {ranked.map((r, i) => (
          <div key={r.name} className="flex items-center justify-between text-[9px] py-0.5">
            <span className="text-stone-700">{i + 1}. {r.name}</span>
            <span className="text-blue-700 font-medium">Agg {r.agg}</span>
          </div>
        ))}
      </div>
    </MockupFrame>
  );
}

function TeacherAttendanceMockup() {
  const rows = [
    { name: "Mr. Owusu", time: "7:12 AM", status: "present" },
    { name: "Mrs. Addo", time: "7:41 AM", status: "late" },
    { name: "Mr. Boateng", time: "7:05 AM", status: "present" },
  ];
  const statusStyle = {
    present: "bg-blue-50 text-blue-700",
    late: "bg-amber-50 text-amber-700",
    absent: "bg-red-50 text-red-600",
  };
  return (
    <MockupFrame title="Teacher Attendance" icon={UserCheck}>
      <div className="bg-white rounded-md border border-stone-200 p-3">
        <div className="text-[9px] font-semibold text-blue-900 mb-1.5">Today — Mon 20 Jan</div>
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between text-[9px] py-1 border-b border-stone-100 last:border-0">
            <div>
              <div className="text-stone-700 font-medium">{r.name}</div>
              <div className="text-[8px] text-stone-400">In: {r.time}</div>
            </div>
            <span className={`px-1.5 py-0.5 rounded-full font-medium capitalize ${statusStyle[r.status]}`}>{r.status}</span>
          </div>
        ))}
      </div>
    </MockupFrame>
  );
}

function ScreenshotsSection() {
  const revealRef = useScrollReveal();
  return (
    <section ref={revealRef} className="reveal bg-white border-y border-stone-200 py-14">
      <div className="max-w-5xl mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-2">A CLOSER LOOK</h2>
          <p className="text-stone-500 text-sm max-w-xl mx-auto">
            A preview of some of the screens your school will actually use, every single day.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          <ReportCardMockup />
          <FeesMockup />
          <MockAnalysisMockup />
          <TeacherAttendanceMockup />
        </div>
      </div>
    </section>
  );
}

/* ---- Feature carousel ---- */

function FeaturesCarouselSection({ onSelect }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);
  const revealRef = useScrollReveal();

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % FEATURES.length), 5000);
    return () => clearInterval(t);
  }, [paused]);

  const go = (dir) => {
    setPaused(true);
    setIndex((i) => (i + dir + FEATURES.length) % FEATURES.length);
  };

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta > 40) go(-1);
    else if (delta < -40) go(1);
    touchStartX.current = null;
  };

  const feature = FEATURES[index];

  return (
    <section id="features" ref={revealRef} className="reveal relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/7742816/pexels-photo-7742816.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        }}
      />
      <div className="absolute inset-0 bg-white/93" />
      <div className="relative max-w-5xl mx-auto px-4 py-14">
        <div className="text-center mb-10">
          <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-2">EVERYTHING YOUR SCHOOL NEEDS</h2>
          <p className="text-stone-500 text-sm max-w-xl mx-auto">
            Powerful tools designed to simplify school administration, improve academic management and keep your
            school community connected.
          </p>
        </div>

        <div
          className="relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-stone-200 shadow-md p-6 md:p-10 transition-all duration-300">
            <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
              <div className="h-16 w-16 rounded-xl bg-blue-900 flex items-center justify-center text-amber-400 flex-shrink-0">
                <feature.icon size={30} />
              </div>
              <div className="text-center md:text-left flex-1 min-w-0">
                <h3 className="text-lg md:text-xl font-bold text-blue-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-stone-600 mb-3">{feature.desc}</p>
                {feature.highlight && (
                  <span className="inline-block text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-1 mb-3">
                    {feature.highlight}
                  </span>
                )}
                <div>
                  <button onClick={() => onSelect("login")} className="btn-primary px-5 py-2.5 mt-1">
                    {feature.button}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => go(-1)}
            aria-label="Previous feature"
            className="hidden sm:flex absolute -left-4 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white border border-stone-200 shadow items-center justify-center text-blue-800 hover:bg-stone-50"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => go(1)}
            aria-label="Next feature"
            className="hidden sm:flex absolute -right-4 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white border border-stone-200 shadow items-center justify-center text-blue-800 hover:bg-stone-50"
          >
            <ChevronRight size={18} />
          </button>

          {/* Mobile prev/next, since the side arrows are hidden on small screens */}
          <div className="flex sm:hidden justify-center gap-4 mt-4">
            <button onClick={() => go(-1)} aria-label="Previous feature" className="h-9 w-9 rounded-full bg-white border border-stone-200 shadow flex items-center justify-center text-blue-800">
              <ChevronLeft size={16} />
            </button>
            <button onClick={() => go(1)} aria-label="Next feature" className="h-9 w-9 rounded-full bg-white border border-stone-200 shadow flex items-center justify-center text-blue-800">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="flex justify-center gap-1.5 mt-5">
          {FEATURES.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setPaused(true);
                setIndex(i);
              }}
              aria-label={`Go to feature ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-blue-800" : "w-1.5 bg-stone-300"}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---- Automation benefits ---- */

function AutomationSection() {
  const revealRef = useScrollReveal();
  const items = [
    "Automatic grading",
    "Automatic admission numbers",
    "Bulk admission number generation",
    "Timetable generation",
    "Mock analysis",
    "Automated report cards",
    "Guardian access",
    "Email communication",
    "One-click printing",
  ];
  return (
    <section ref={revealRef} className="reveal relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/34211747/pexels-photo-34211747.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        }}
      />
      <div className="absolute inset-0 bg-blue-950/90" />
      <div className="relative max-w-5xl mx-auto px-4 py-14 text-center">
        <h2 className="text-xs font-bold tracking-wider text-amber-300 mb-2">AUTOMATE THE WORK. FOCUS ON THE SCHOOL.</h2>
        <p className="text-blue-100 text-sm mb-8 max-w-xl mx-auto">
          Reduce repetitive administrative work and give your school staff more time to focus on teaching, learning
          and student success.
        </p>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
          {items.map((item) => (
            <div
              key={item}
              className="flex items-center gap-2 bg-white/95 backdrop-blur-sm border border-white/50 rounded-lg px-4 py-3 text-left shadow-sm hover:bg-white hover:-translate-y-0.5 transition-all"
            >
              <CheckCircle2 size={16} className="text-blue-700 flex-shrink-0" />
              <span className="text-sm text-stone-700">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---- How it works (4 steps) ---- */

function HowItWorksSection({ onSelect }) {
  const revealRef = useScrollReveal();
  const steps = [
    { title: "Register Your School", desc: "Create your school's account and provide the required school details." },
    { title: "Set Up Your School", desc: "Add teachers, students, classes, subjects and academic settings." },
    { title: "Manage Your School", desc: "Handle admissions, timetables, scores, grading, mock analysis and school records." },
    { title: "Connect With Guardians", desc: "Generate reports and communicate academic information directly with parents and guardians." },
  ];
  return (
    <section id="how-it-works" ref={revealRef} className="reveal bg-white border-y border-stone-200 py-14">
      <div className="max-w-5xl mx-auto px-4">
        <h2 className="text-xs font-bold tracking-wider text-blue-700 text-center mb-10">GET YOUR SCHOOL UP AND RUNNING</h2>
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
          {steps.map((s, i) => (
            <div key={s.title} className="text-center">
              <div className="h-10 w-10 rounded-full bg-blue-900 text-white font-bold flex items-center justify-center mx-auto mb-3">
                {i + 1}
              </div>
              <h3 className="font-semibold text-stone-800 text-sm mb-1.5">{s.title}</h3>
              <p className="text-xs text-stone-500">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
          <button onClick={() => onSelect("schoolSignup")} className="btn-primary px-6 py-3">
            Register Your School
          </button>
          <button onClick={() => onSelect("teacherSignup")} className="btn-secondary px-6 py-3">
            Join as a teacher
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---- Guardian connection ---- */

function GuardianSection({ onSelect }) {
  const revealRef = useScrollReveal();
  const flow = ["Guardian Dashboard", "Student Results", "Report Cards", "Email Communication"];
  return (
    <section ref={revealRef} className="reveal relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/34526416/pexels-photo-34526416.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        }}
      />
      <div className="absolute inset-0 bg-blue-950/88" />
      <div className="relative max-w-5xl mx-auto px-4 py-14">
        <div className="text-center mb-8">
          <h2 className="text-xs font-bold tracking-wider text-amber-300 mb-2">KEEP GUARDIANS IN THE LOOP</h2>
          <p className="text-blue-100 text-sm max-w-xl mx-auto">
            Give parents and guardians a convenient way to stay informed about their child's academic progress.
          </p>
        </div>
        <div className="flex flex-col md:flex-row items-center justify-center gap-3">
          {flow.map((step, i) => (
            <React.Fragment key={step}>
              <div className="bg-white/95 backdrop-blur-sm border border-white/50 rounded-lg px-4 py-3 text-sm font-medium text-blue-900 shadow-sm text-center whitespace-nowrap hover:-translate-y-0.5 hover:bg-white transition-all">
                {step}
              </div>
              {i < flow.length - 1 && (
                <>
                  <span className="md:hidden text-amber-300 text-lg">↓</span>
                  <span className="hidden md:inline text-amber-300 text-lg">→</span>
                </>
              )}
            </React.Fragment>
          ))}
        </div>
        <div className="text-center mt-8">
          <button onClick={() => onSelect("guardianSignup")} className="bg-white/90 text-blue-900 font-medium px-6 py-3 rounded-md hover:bg-white transition-colors">
            I'm a parent/guardian
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---- Classroom gallery (interactive hover cards) ---- */

const GALLERY_IMAGES = [
  {
    url: "https://images.pexels.com/photos/34162709/pexels-photo-34162709.jpeg?auto=compress&cs=tinysrgb&w=800",
    caption: "Learners across every classroom",
  },
  {
    url: "https://images.pexels.com/photos/20101037/pexels-photo-20101037.jpeg?auto=compress&cs=tinysrgb&w=800",
    caption: "Every stage, one platform",
  },
  {
    url: "https://images.pexels.com/photos/34526413/pexels-photo-34526413.jpeg?auto=compress&cs=tinysrgb&w=800",
    caption: "Built with real schools in mind",
  },
];

function GallerySection() {
  const revealRef = useScrollReveal();
  return (
    <section ref={revealRef} className="reveal max-w-5xl mx-auto px-4 py-14">
      <div className="text-center mb-8">
        <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-2">REAL CLASSROOMS. REAL IMPACT.</h2>
        <p className="text-stone-500 text-sm max-w-xl mx-auto">
          Built around the everyday life of Ghanaian schools — from the classroom to the front office.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {GALLERY_IMAGES.map((img) => (
          <div key={img.url} className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 shadow-sm">
            <img
              src={img.url}
              alt={img.caption}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-950/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
              <span className="text-white text-sm font-medium">{img.caption}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---- About ---- */

function AboutSection() {
  const revealRef = useScrollReveal();
  return (
    <section id="about" ref={revealRef} className="reveal bg-white border-y border-stone-200 py-14">
      <div className="max-w-3xl mx-auto px-4 text-center">
        <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-3">ABOUT</h2>
        <p className="text-stone-600 text-sm md:text-base">
          School Management System brings admissions, academics, attendance, timetabling, mock analysis, report
          cards and guardian communication together in one platform — built for Ghanaian schools from Creche
          through JHS, so school owners, administrators, teachers and parents can spend less time on paperwork and
          more time on learning.
        </p>
      </div>
    </section>
  );
}

/* ---- Final CTA ---- */

function FinalCTASection({ onSelect }) {
  const revealRef = useScrollReveal();
  return (
    <section ref={revealRef} className="reveal relative overflow-hidden bg-blue-950 py-16">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-20"
        style={{
          backgroundImage:
            "url('https://images.pexels.com/photos/34162713/pexels-photo-34162713.jpeg?auto=compress&cs=tinysrgb&w=1600')",
        }}
      />
      <div className="absolute inset-0 bg-blue-950/80" />
      <div className="relative max-w-3xl mx-auto px-4 text-center">
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-3">Ready to Run Your School Smarter?</h2>
        <p className="text-blue-200 text-sm md:text-base mb-8 max-w-xl mx-auto">
          Bring admissions, academics, administration and guardian communication together in one powerful platform.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => onSelect("schoolSignup")}
            className="bg-amber-400 text-blue-950 font-semibold px-6 py-3 rounded-md hover:bg-amber-300 transition-colors"
          >
            Register Your School
          </button>
          <button
            onClick={() => onSelect("login")}
            className="border border-blue-700 text-white px-6 py-3 rounded-md hover:bg-blue-900 transition-colors"
          >
            Log in
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---- Contact ---- */

function ContactSection() {
  const revealRef = useScrollReveal();
  return (
    <section id="contact" ref={revealRef} className="reveal max-w-3xl mx-auto px-4 py-14 text-center">
      <h2 className="text-xs font-bold tracking-wider text-blue-700 mb-3">CONTACT</h2>
      <p className="text-stone-600 text-sm mb-4">Have a question, or need help getting your school set up?</p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <a href="mailto:hatrickbytes@gmail.com" className="flex items-center gap-1.5 text-blue-700 font-medium hover:underline text-sm">
          <Mail size={15} /> hatrickbytes@gmail.com
        </a>
        <a href="tel:0242376346" className="flex items-center gap-1.5 text-blue-700 font-medium hover:underline text-sm">
          <Phone size={15} /> 0242 376 346
        </a>
        <a href="tel:0544616094" className="flex items-center gap-1.5 text-blue-700 font-medium hover:underline text-sm">
          <Phone size={15} /> 0544 616 094
        </a>
      </div>
    </section>
  );
}

/* ---- Footer ---- */

function SiteFooter({ onSelect }) {
  return (
    <footer className="bg-white border-t border-stone-200 pt-12 pb-6">
      <div className="max-w-5xl mx-auto px-4 grid sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="h-8 w-8 rounded-full bg-amber-400 flex items-center justify-center text-blue-950">
              <School size={16} />
            </div>
            <span className="font-semibold text-blue-900 text-sm">Hatrick_Bytes School Management System</span>
          </div>
          <p className="text-xs text-stone-500">One platform for smarter school management.</p>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-stone-700 mb-3">Quick Links</h4>
          <ul className="space-y-2 text-xs text-stone-500">
            <li>
              <a href="#home" className="hover:text-blue-700">
                Home
              </a>
            </li>
            <li>
              <a href="#features" className="hover:text-blue-700">
                Features
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-blue-700">
                How It Works
              </a>
            </li>
            <li>
              <a href="#about" className="hover:text-blue-700">
                About
              </a>
            </li>
            <li>
              <a href="#contact" className="hover:text-blue-700">
                Contact
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-stone-700 mb-3">Platform</h4>
          <ul className="space-y-2 text-xs text-stone-500">
            <li>Admissions</li>
            <li>Students</li>
            <li>Teachers</li>
            <li>Timetables</li>
            <li>Scores</li>
            <li>Report Cards</li>
            <li>Guardians</li>
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-stone-700 mb-3">Account</h4>
          <ul className="space-y-2 text-xs text-stone-500 mb-4">
            <li>
              <button onClick={() => onSelect("login")} className="hover:text-blue-700">
                Login
              </button>
            </li>
            <li>
              <button onClick={() => onSelect("schoolSignup")} className="hover:text-blue-700">
                Register Your School
              </button>
            </li>
          </ul>
          <h4 className="text-xs font-semibold text-stone-700 mb-2">Call / WhatsApp</h4>
          <p className="text-xs text-stone-500">0242 376 346</p>
          <p className="text-xs text-stone-500">0544 616 094</p>
        </div>
      </div>
      <div className="text-center text-xs text-stone-400 border-t border-stone-100 pt-5">
        © {new Date().getFullYear()} HATRICK_BYTES TECHNOLOGIES. All rights reserved.
      </div>
    </footer>
  );
}

function HomepageStyles() {
  return (
    <style>{`
      .reveal { opacity: 0; transform: translateY(16px); transition: opacity 0.6s ease, transform 0.6s ease; }
      .reveal-visible { opacity: 1; transform: translateY(0); }
      @keyframes slideDown { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
      .animate-slideDown { animation: slideDown 0.2s ease; }
      .btn-primary { transition: background-color 0.15s ease, transform 0.06s ease; }
      .btn-primary:active { transform: scale(0.98); }
      .btn-secondary { transition: background-color 0.15s ease, transform 0.06s ease; }
      .btn-secondary:active { transform: scale(0.98); }
      html { scroll-behavior: smooth; }
    `}</style>
  );
}

function BackButton({ onBack }) {
  return (
    <button
      onClick={onBack}
      className="flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 hover:bg-blue-50 -ml-2 px-2 py-1.5 rounded-md transition-colors mb-3"
    >
      <ArrowLeft size={16} /> Back
    </button>
  );
}

function ErrorBox({ message }) {
  if (!message) return null;
  return <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2 mb-3">{message}</div>;
}

/* ------------------------------------------------------------------ */
/* Email confirmation notice — shown after signup when Supabase's       */
/* "Confirm email" setting means no session comes back until the user   */
/* clicks the link in their inbox. Reused by every signup form and by   */
/* Login when it hits an "email not confirmed" error.                   */
/* ------------------------------------------------------------------ */

function ConfirmEmailNotice({ email, onBack }) {
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [resendError, setResendError] = useState("");

  const resend = async () => {
    setResending(true);
    setResendError("");
    setResent(false);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      setResent(true);
    } catch (err) {
      setResendError(err.message || "Could not resend the confirmation email.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div>
      <div className="h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-700 mb-3">
        <Mail size={22} />
      </div>
      <h2 className="font-semibold text-stone-800 mb-2">Confirm your email</h2>
      <p className="text-sm text-stone-600 mb-3">
        We've sent a confirmation link to <strong>{email}</strong>. Click the link in that email, then come back here
        and log in.
      </p>
      <ErrorBox message={resendError} />
      {resent ? (
        <p className="text-xs text-blue-700 mb-4">Confirmation email resent — check your inbox (and spam folder).</p>
      ) : (
        <button type="button" onClick={resend} disabled={resending} className="text-xs text-blue-700 hover:underline disabled:opacity-50 mb-4">
          {resending ? "Resending…" : "Resend confirmation email"}
        </button>
      )}
      <button onClick={onBack} className="btn-secondary w-full">
        Back
      </button>
      <AuthStyles />
    </div>
  );
}

function SchoolSignup({ onBack }) {
  const [form, setForm] = useState({ schoolName: "", adminName: "", email: "", password: "", confirmPassword: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      // The school and admin profile aren't created here — they're created
      // automatically the first time this account has a real session (see
      // AuthContext), using the details stashed below. That way the exact
      // same code path handles both "confirm email" on and off.
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          // Explicit, so the confirmation link points at wherever this app
          // is actually running (not whatever the dashboard's Site URL
          // happens to be set to) — this URL must also be added to
          // Authentication → URL Configuration → Redirect URLs in Supabase,
          // or Supabase will reject it and fall back to Site URL anyway.
          emailRedirectTo: window.location.origin,
          data: {
            full_name: form.adminName,
            pending_role: "admin",
            pending_school_name: form.schoolName,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (!signUpData.session) {
        setNeedsConfirmation(true);
        setBusy(false);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (needsConfirmation) {
    return <ConfirmEmailNotice email={form.email} onBack={onBack} />;
  }

  if (done) {
    return (
      <div>
        <h2 className="font-semibold text-stone-800 mb-2">Account created 🎉</h2>
        <p className="text-sm text-stone-600 mb-3">
          Setting up your school now. Your school code will be shown in the Setup tab once you're in.
        </p>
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
      <PasswordField label="Password" value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} minLength={6} autoComplete="new-password" />
      <PasswordField
        label="Confirm password"
        value={form.confirmPassword}
        onChange={(v) => setForm((f) => ({ ...f, confirmPassword: v }))}
        minLength={6}
        autoComplete="new-password"
      />
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Creating…" : "Create school & admin account"}
      </button>
      <AuthStyles />
    </form>
  );
}

function TeacherSignup({ onBack, onLogin }) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "", confirmPassword: "", schoolCode: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      // Validated up front so a wrong code is caught immediately, before
      // signup — the resolved school_id is then carried on the account so
      // AuthContext can create the teacher's profile once there's a real
      // session, whether that's now or after email confirmation.
      const code = form.schoolCode.trim().toUpperCase();
      const { data: school, error: schoolError } = await supabase.from("schools").select("id, name").eq("school_code", code).maybeSingle();
      if (schoolError) throw schoolError;
      if (!school) throw new Error("That school code wasn't found. Check it with your admin.");

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: form.fullName,
            pending_role: "teacher",
            pending_school_id: school.id,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (!signUpData.session) {
        setNeedsConfirmation(true);
        setBusy(false);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (needsConfirmation) {
    return <ConfirmEmailNotice email={form.email} onBack={onBack} />;
  }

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
      <p className="text-xs text-stone-500 -mt-2">
        Already have an account?{" "}
        <button type="button" onClick={onLogin} className="text-blue-700 hover:underline font-medium">
          Log in
        </button>
      </p>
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
      <PasswordField label="Password" value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} minLength={6} autoComplete="new-password" />
      <PasswordField
        label="Confirm password"
        value={form.confirmPassword}
        onChange={(v) => setForm((f) => ({ ...f, confirmPassword: v }))}
        minLength={6}
        autoComplete="new-password"
      />
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Joining…" : "Join school"}
      </button>
      <AuthStyles />
    </form>
  );
}

function GuardianSignup({ onBack, onLogin }) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "", confirmPassword: "", accessCode: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: form.fullName,
            pending_role: "guardian",
            pending_access_code: form.accessCode,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (!signUpData.session) {
        setNeedsConfirmation(true);
        setBusy(false);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (needsConfirmation) {
    return <ConfirmEmailNotice email={form.email} onBack={onBack} />;
  }

  if (done) {
    return (
      <div>
        <h2 className="font-semibold text-stone-800 mb-2">You're in 🎉</h2>
        <p className="text-sm text-stone-600 mb-3">
          Reload to see your dashboard. If your child's access code didn't link automatically, you can add it from
          there.
        </p>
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
      <h2 className="font-semibold text-stone-800 mb-1">Parent / guardian access</h2>
      <p className="text-xs text-stone-500 -mt-2">
        Already have an account?{" "}
        <button type="button" onClick={onLogin} className="text-blue-700 hover:underline font-medium">
          Log in
        </button>
      </p>
      <ErrorBox message={error} />
      <Field label="Child's access code">
        <input
          required
          className="input uppercase tracking-widest"
          value={form.accessCode}
          onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value }))}
          placeholder="Ask your child's school for this"
        />
      </Field>
      <Field label="Your full name">
        <input required className="input" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
      </Field>
      <Field label="Email">
        <input required type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      </Field>
      <PasswordField label="Password" value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} minLength={6} autoComplete="new-password" />
      <PasswordField
        label="Confirm password"
        value={form.confirmPassword}
        onChange={(v) => setForm((f) => ({ ...f, confirmPassword: v }))}
        minLength={6}
        autoComplete="new-password"
      />
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Creating…" : "Create account"}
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
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
    } catch (err) {
      const msg = err.message || "";
      if (msg.toLowerCase().includes("confirm")) {
        setUnconfirmed(true);
      } else {
        setError(msg || "Could not log in.");
      }
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (err) throw err;
      setResetSent(true);
    } catch (err) {
      setError(err.message || "Could not send reset email.");
    } finally {
      setBusy(false);
    }
  };

  if (unconfirmed) {
    return <ConfirmEmailNotice email={email} onBack={() => setUnconfirmed(false)} />;
  }

  if (forgotMode) {
    return (
      <div>
        <BackButton
          onBack={() => {
            setForgotMode(false);
            setResetSent(false);
            setError("");
          }}
        />
        <h2 className="font-semibold text-stone-800 mb-1">Reset your password</h2>
        <ErrorBox message={error} />
        {resetSent ? (
          <p className="text-sm text-stone-600">Check your email for a link to reset your password.</p>
        ) : (
          <form onSubmit={sendReset} className="space-y-3">
            <Field label="Email">
              <input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <AuthStyles />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <BackButton onBack={onBack} />
      <h2 className="font-semibold text-stone-800 mb-1">Log in</h2>
      <ErrorBox message={error} />
      <Field label="Email">
        <input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
      <button type="button" onClick={() => setForgotMode(true)} className="text-xs text-blue-700 hover:underline">
        Forgot password?
      </button>
      <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
        {busy ? "Logging in…" : "Log in"}
      </button>
      <AuthStyles />
    </form>
  );
}

export function ResetPasswordScreen({ onDone }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      setDone(true);
    } catch (err) {
      setError(err.message || "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="h-14 w-14 rounded-full bg-amber-400 flex items-center justify-center text-blue-950 mx-auto mb-3">
            <School size={26} />
          </div>
          <h1 className="text-xl font-bold text-blue-900">Set a new password</h1>
        </div>
        <div className="bg-white rounded-lg border border-stone-200 p-5">
          {done ? (
            <div>
              <p className="text-sm text-stone-600 mb-3">Your password has been updated.</p>
              <button onClick={onDone} className="btn-primary w-full">
                Continue
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <ErrorBox message={error} />
              <PasswordField label="New password" value={password} onChange={setPassword} minLength={6} autoComplete="new-password" />
              <PasswordField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} minLength={6} autoComplete="new-password" />
              <button disabled={busy} type="submit" className="btn-primary w-full disabled:opacity-50">
                {busy ? "Saving…" : "Save new password"}
              </button>
            </form>
          )}
          <AuthStyles />
        </div>
      </div>
    </div>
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

function PasswordField({ label, value, onChange, minLength, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label}>
      <div className="relative">
        <input
          required
          type={show ? "text" : "password"}
          minLength={minLength}
          autoComplete={autoComplete}
          className="input pr-10"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </Field>
  );
}

function AuthStyles() {
  return (
    <style>{`
      .input { width: 100%; border: 1px solid #d6d3d1; border-radius: 0.375rem; padding: 0.5rem 0.6rem; font-size: 0.875rem; background: white; }
      .input:focus { outline: 2px solid #2563eb; outline-offset: 1px; }
      .btn-primary { background: #1d4ed8; color: white; padding: 0.55rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; font-weight: 500; }
      .btn-primary:hover { background: #1e40af; }
      .btn-secondary { background: white; color: #44403c; border: 1px solid #d6d3d1; padding: 0.55rem 1rem; border-radius: 0.375rem; font-size: 0.875rem; }
      .btn-secondary:hover { background: #f5f5f4; }
    `}</style>
  );
}
