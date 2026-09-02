export const DEFAULT_CLASSES = [
  { id: "creche", name: "Crèche" },
  { id: "nursery", name: "Nursery" },
  { id: "kg1", name: "KG 1" },
  { id: "kg2", name: "KG 2" },
  { id: "b1", name: "Basic 1" },
  { id: "b2", name: "Basic 2" },
  { id: "b3", name: "Basic 3" },
  { id: "b4", name: "Basic 4" },
  { id: "b5", name: "Basic 5" },
  { id: "b6", name: "Basic 6" },
  { id: "jhs1", name: "JHS 1" },
  { id: "jhs2", name: "JHS 2" },
  { id: "jhs3", name: "JHS 3" },
];

const BASE_CLASS_IDS = new Set(DEFAULT_CLASSES.map((c) => c.id));
const STREAM_LETTERS = "ABCDE";

// A streamed class id is just the base id with a letter appended (e.g. "b1a").
// This recovers the base id (e.g. "b1") for any class id, streamed or not.
export function baseClassId(classId) {
  if (!classId) return classId;
  if (BASE_CLASS_IDS.has(classId)) return classId;
  const stripped = classId.slice(0, -1);
  if (BASE_CLASS_IDS.has(stripped)) return stripped;
  return classId;
}

// Expands DEFAULT_CLASSES into the school's actual classes, splitting any
// class configured with more than one stream (school.class_streams =
// { b1: 3 } means Basic 1 becomes Basic 1A / 1B / 1C). Classes not
// mentioned, or set to 1, stay as a single un-suffixed class as before.
export function getSchoolClasses(school) {
  const streams = school?.class_streams || {};
  const result = [];
  DEFAULT_CLASSES.forEach((c) => {
    const count = Math.max(1, Math.min(5, Number(streams[c.id]) || 1));
    if (count <= 1) {
      result.push({ id: c.id, name: c.name, baseClassId: c.id });
    } else {
      for (let i = 0; i < count; i++) {
        const letter = STREAM_LETTERS[i];
        result.push({ id: `${c.id}${letter.toLowerCase()}`, name: `${c.name}${letter}`, baseClassId: c.id });
      }
    }
  });
  return result;
}

// Which class a student moves up to. jhs3 has no next class in this system —
// they've completed JHS and move on to SHS.
export const NEXT_CLASS_ID = {
  creche: "nursery",
  nursery: "kg1",
  kg1: "kg2",
  kg2: "b1",
  b1: "b2",
  b2: "b3",
  b3: "b4",
  b4: "b5",
  b5: "b6",
  b6: "jhs1",
  jhs1: "jhs2",
  jhs2: "jhs3",
  jhs3: null,
};

// Computes the promotion line shown on a report card. Never manually typed
// by a teacher — either derived from the student's average against the
// school's promotion threshold, or forced by a school-wide "promote
// everyone" policy override for that class/term.
export function computePromotionLabel({ classId, percent, promoteAll, threshold }) {
  const base = baseClassId(classId);
  const suffix = classId.length > base.length ? classId.slice(base.length).toUpperCase() : "";
  const baseName = DEFAULT_CLASSES.find((c) => c.id === base)?.name || base;
  const currentName = baseName + suffix;

  const nextBase = NEXT_CLASS_ID[base];
  const nextBaseName = nextBase ? DEFAULT_CLASSES.find((c) => c.id === nextBase)?.name : null;
  // Keeps the same stream letter going up a class where possible (Basic 1A -> Basic 2A).
  const nextName = nextBaseName ? nextBaseName + suffix : null;
  const promotedText = nextName ? `Promoted to ${nextName}` : "Completed JHS — proceeds to SHS";

  if (promoteAll) return promotedText;
  if (percent === null || percent === undefined) return "—";
  const pass = percent >= (threshold ?? 40);
  return pass ? promotedText : `Repeats ${currentName}`;
}

export const DEFAULT_SUBJECTS = {
  creche: ["Language & Literacy", "Numeracy", "Creative Arts", "Physical Development", "Health & Hygiene"],
  nursery: ["Language & Literacy", "Numeracy", "Our World Our People", "Creative Arts", "Physical Development", "Health & Hygiene"],
  kg1: ["Language & Literacy", "Numeracy", "Our World Our People", "Creative Arts", "Physical Education"],
  kg2: ["Language & Literacy", "Numeracy", "Our World Our People", "Creative Arts", "Physical Education"],
  b1: ["English Language", "Mathematics", "Science", "Our World Our People", "Religious & Moral Education", "Ghanaian Language", "Creative Arts", "Physical Education"],
  b2: ["English Language", "Mathematics", "Science", "Our World Our People", "Religious & Moral Education", "Ghanaian Language", "Creative Arts", "Physical Education"],
  b3: ["English Language", "Mathematics", "Science", "Our World Our People", "Religious & Moral Education", "Ghanaian Language", "Creative Arts", "Physical Education"],
  b4: ["English Language", "Mathematics", "Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Computing", "Creative Arts", "Physical Education"],
  b5: ["English Language", "Mathematics", "Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Computing", "Creative Arts", "Physical Education"],
  b6: ["English Language", "Mathematics", "Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Computing", "Creative Arts", "Physical Education"],
  jhs1: ["English Language", "Mathematics", "Integrated Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Career Technology", "Computing"],
  jhs2: ["English Language", "Mathematics", "Integrated Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Career Technology", "Computing"],
  jhs3: ["English Language", "Mathematics", "Integrated Science", "Social Studies", "Religious & Moral Education", "Ghanaian Language", "Career Technology", "Computing"],
};

// Ghana's Standards-Based Curriculum performance-level descriptors (NaCCA),
// used as the subject-level "grade/remark" for KG through Upper Primary,
// and as the qualitative remark alongside the numeric grade for JHS.
// Percentage cutoffs below are a reasonable default — NaCCA does not
// publish a single universal cut-off table, so double check these against
// your school/GES circular and adjust in Setup if needed.
export const DEFAULT_GRADE_BANDS = [
  { min: 80, max: 100, grade: "HP", remark: "Highly Proficient" },
  { min: 65, max: 79, grade: "P", remark: "Proficient" },
  { min: 50, max: 64, grade: "AP", remark: "Approaching Proficiency" },
  { min: 35, max: 49, grade: "D", remark: "Developing" },
  { min: 0, max: 34, grade: "E", remark: "Emerging" },
];

// JHS-specific 9-point numeric grading scale (used for the BECE-style
// "Grade" and the 6-subject aggregate). Based on the common 5-mark-step
// scale (80-100=1, 75-79=2, ...). WAEC's actual BECE boundaries have
// changed between years, so treat this as a starting point — it's fully
// editable in Setup.
export const DEFAULT_JHS_GRADE_SCALE = [
  { min: 80, max: 100, grade: 1 },
  { min: 75, max: 79, grade: 2 },
  { min: 70, max: 74, grade: 3 },
  { min: 65, max: 69, grade: 4 },
  { min: 60, max: 64, grade: 5 },
  { min: 55, max: 59, grade: 6 },
  { min: 50, max: 54, grade: 7 },
  { min: 45, max: 49, grade: 8 },
  { min: 0, max: 44, grade: 9 },
];

// The 4 core subjects used for the JHS aggregate, out of which the best 2
// of the remaining ("elective") subjects are added to make 6 total —
// matching the BECE aggregate scheme.
export const DEFAULT_JHS_CORE_SUBJECTS = ["English Language", "Mathematics", "Integrated Science", "Social Studies"];

export const CONDUCT_OPTIONS = ["RESPECTFUL", "HUMBLE", "CALM", "APPROACHABLE", "BULLY", "TRUANT"];
export const ATTITUDE_OPTIONS = ["LAZY", "SLOW", "DEPENDABLE", "NOT SERIOUS IN CLASS", "HARDWORKING", "FRIENDLY", "AMBITIOUS", "CONFIDENT"];
export const INTEREST_OPTIONS = [
  "SPORTS",
  "MUSIC",
  "DANCING",
  "ARTWORK",
  "READING",
  "DRUMMING",
  "MATHS AND SCIENCE",
  "ALL SUBJECTS",
  "WEAVING AND SEWING",
  "LANGUAGES",
  "MATHEMATICS ONLY",
];
export const TERMS = ["Term 1", "Term 2", "Term 3"];

// Which "level group" each class belongs to, for picking the right remark wording
export const LEVEL_GROUP_BY_CLASS = {
  creche: "early",
  nursery: "early",
  kg1: "kg",
  kg2: "kg",
  b1: "lower",
  b2: "lower",
  b3: "lower",
  b4: "upper",
  b5: "upper",
  b6: "upper",
  jhs1: "jhs",
  jhs2: "jhs",
  jhs3: "jhs",
};

export const LEVEL_LABELS = {
  early: "Crèche & Nursery",
  kg: "KG",
  lower: "Lower Primary (B1–B3)",
  upper: "Upper Primary (B4–B6)",
  jhs: "JHS",
};

export function classIdsForLevel(level) {
  return Object.keys(LEVEL_GROUP_BY_CLASS).filter((cid) => LEVEL_GROUP_BY_CLASS[cid] === level);
}

// Auto-suggested remarks, keyed by level group, based on overall percentage
// scored for the term. Bands are checked top to bottom (first match wins).
// JHS wording follows the school's own remark scheme; KG/Lower/Upper Primary
// use the same scoring tiers with wording adapted for younger learners.
export const REMARK_BANDS = {
  jhs: {
    teacher: [
      { min: 70, text: "Excellent performance, keep working hard" },
      { min: 65, text: "Excellent, keep it up" },
      { min: 60, text: "Good work done, keep improvement" },
      { min: 55, text: "More room for improvement" },
      { min: 50, text: "Well done but more room for improvement" },
      { min: 40, text: "Average performance, more room for improvement" },
      { min: 35, text: "You must sit up, there is the need for parental support" },
      { min: 30, text: "Below average you must work hard there is a need for parental support" },
      { min: 0, text: "Below average you must work hard there is a need for parental support" },
    ],
    headteacher: [
      { min: 70, text: "That's impressive performance, the sky is your limit!" },
      { min: 65, text: "Excellent, keep it up. Do not rest on your goals!" },
      { min: 60, text: "Very Good, Keep working hard!" },
      { min: 55, text: "Good can still do better!" },
      { min: 50, text: "Good can do better!" },
      { min: 45, text: "Average Performance" },
      { min: 40, text: "Must work hard" },
      { min: 35, text: "Below Average. Must backup" },
      { min: 0, text: "You must work hard, there is need for parental support!" },
    ],
  },
  upper: {
    teacher: [
      { min: 70, text: "Excellent performance, keep up the good work" },
      { min: 65, text: "Very good result, keep working hard" },
      { min: 60, text: "Good work, keep improving" },
      { min: 55, text: "Good effort, more room for improvement" },
      { min: 50, text: "Fair performance, more room for improvement" },
      { min: 40, text: "Average performance, needs to work harder" },
      { min: 35, text: "Must improve, needs parental support" },
      { min: 30, text: "Below average, needs parental support" },
      { min: 0, text: "Below average, needs serious parental support" },
    ],
    headteacher: [
      { min: 70, text: "Impressive result, keep aiming high!" },
      { min: 65, text: "Excellent, don't relent!" },
      { min: 60, text: "Very good, keep working hard!" },
      { min: 55, text: "Good, can still do better!" },
      { min: 50, text: "Good, can do better!" },
      { min: 45, text: "Average performance" },
      { min: 40, text: "Must work harder" },
      { min: 35, text: "Below average, needs support" },
      { min: 0, text: "Needs serious parental support" },
    ],
  },
  lower: {
    teacher: [
      { min: 70, text: "Excellent work, well done!" },
      { min: 65, text: "Very good effort, keep it up!" },
      { min: 60, text: "Good work, keep trying!" },
      { min: 55, text: "Good try, keep practising!" },
      { min: 50, text: "Fair work, needs more practice" },
      { min: 40, text: "Needs to try harder" },
      { min: 35, text: "Needs extra help at home" },
      { min: 30, text: "Needs a lot of support at home" },
      { min: 0, text: "Needs a lot of support at home" },
    ],
    headteacher: [
      { min: 70, text: "Wonderful work, keep it up!" },
      { min: 65, text: "Excellent effort!" },
      { min: 60, text: "Very good, well done!" },
      { min: 55, text: "Good, keep practising!" },
      { min: 50, text: "Fair, can do better!" },
      { min: 45, text: "Average, needs practice" },
      { min: 40, text: "Needs to work harder" },
      { min: 35, text: "Needs support at home" },
      { min: 0, text: "Needs a lot of support at home" },
    ],
  },
  kg: {
    teacher: [
      { min: 70, text: "Doing excellently, well done!" },
      { min: 65, text: "Doing very well, keep it up!" },
      { min: 60, text: "Doing good work!" },
      { min: 55, text: "Making good progress!" },
      { min: 50, text: "Making steady progress" },
      { min: 40, text: "Developing steadily, needs encouragement" },
      { min: 35, text: "Needs more support to develop" },
      { min: 30, text: "Needs a lot of support to develop" },
      { min: 0, text: "Needs a lot of support to develop" },
    ],
    headteacher: [
      { min: 70, text: "Excellent development, well done!" },
      { min: 65, text: "Very good development!" },
      { min: 60, text: "Good development!" },
      { min: 55, text: "Good progress, keep encouraging!" },
      { min: 50, text: "Fair progress" },
      { min: 45, text: "Average progress" },
      { min: 40, text: "Needs more encouragement" },
      { min: 35, text: "Needs support at home" },
      { min: 0, text: "Needs a lot of support at home" },
    ],
  },
};
// Crèche & Nursery reuse the same nurturing, developmental wording as KG.
REMARK_BANDS.early = REMARK_BANDS.kg;

export function isJhsClass(classId) {
  return LEVEL_GROUP_BY_CLASS[baseClassId(classId)] === "jhs";
}

function pickBand(bands, percent) {
  for (const b of bands) {
    if (percent >= b.min) return b.text;
  }
  return bands[bands.length - 1].text;
}

// Returns null if there isn't enough score data yet to suggest anything.
export function computeStudentPercent(rec, subjects) {
  if (!subjects || subjects.length === 0) return null;
  let obtained = 0;
  let any = false;
  subjects.forEach((subj) => {
    const cs = rec.subjects?.[subj]?.classScore;
    const ex = rec.subjects?.[subj]?.examScore;
    if (cs !== undefined || ex !== undefined) any = true;
    obtained += (Number(cs) || 0) + (Number(ex) || 0);
  });
  if (!any) return null;
  return (obtained / (subjects.length * 100)) * 100;
}

export function getAutoRemarks(classId, percent) {
  if (percent === null || percent === undefined) return null;
  const group = LEVEL_GROUP_BY_CLASS[baseClassId(classId)] || "jhs";
  const bands = REMARK_BANDS[group];
  return {
    teacher: pickBand(bands.teacher, percent),
    headteacher: pickBand(bands.headteacher, percent),
  };
}
// "Derived" mode suggestions — rough, honest proxies only, never a real
// measurement of a child's actual personality. Attitude is guessed from
// academic performance; Conduct is guessed from attendance regularity
// (mainly useful for flagging TRUANT). Interest has no reasonable data-based
// proxy at all, so it's intentionally never derived — only carried forward
// or entered manually.
export function deriveAttitudeFromPercent(percent) {
  if (percent === null || percent === undefined) return null;
  if (percent >= 70) return "HARDWORKING";
  if (percent >= 55) return "DEPENDABLE";
  if (percent >= 40) return "SLOW";
  return "NOT SERIOUS IN CLASS";
}
// Maps a subject to a plausible real-world "interest" — only for subjects
// with an obvious match. Anything not listed here has no reasonable
// interest to guess from performance alone.
export const SUBJECT_INTEREST_MAP = {
  "Language & Literacy": "READING",
  "English Language": "READING",
  "Numeracy": "MATHEMATICS ONLY",
  "Mathematics": "MATHEMATICS ONLY",
  "Science": "MATHS AND SCIENCE",
  "Integrated Science": "MATHS AND SCIENCE",
  "Creative Arts": "ARTWORK",
  "Physical Education": "SPORTS",
  "Physical Development": "SPORTS",
  "Ghanaian Language": "LANGUAGES",
  "Career Technology": "WEAVING AND SEWING",
};

// Suggests "Interest" from the pupil's best-performing subject — only
// when one subject clearly stands out (>=3 points ahead of the next-best)
// AND it has an obvious interest attached. Otherwise returns null so the
// caller can fall back to something safer than a guess.
export function deriveInterestFromSubjects(subjectRows) {
  const withData = (subjectRows || []).filter((r) => r.hasData);
  if (withData.length < 2) return null;
  const sorted = [...withData].sort((a, b) => b.total - a.total);
  const [best, second] = sorted;
  if (best.total - second.total < 3) return null; // too close — "average"
  return SUBJECT_INTEREST_MAP[best.subject] || null;
}

export function deriveConductFromAttendance(attendancePct) {
  if (attendancePct === null || attendancePct === undefined) return null;
  if (attendancePct >= 90) return "RESPECTFUL";
  if (attendancePct >= 75) return "CALM";
  if (attendancePct >= 60) return "APPROACHABLE";
  return "TRUANT";
}
export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function getGrade(total, bands) {
  const b = (bands && bands.length ? bands : DEFAULT_GRADE_BANDS).find((b) => total >= b.min && total <= b.max);
  return b || { grade: "-", remark: "-" };
}

// Numeric BECE-style grade (1 = best, 9 = worst) for a JHS subject total.
export function getJhsGrade(total, scale) {
  const s = scale && scale.length ? scale : DEFAULT_JHS_GRADE_SCALE;
  const b = s.find((b) => total >= b.min && total <= b.max);
  return b ? b.grade : 9;
}

// Aggregate = sum of grades for the core subjects + the best (lowest-numbered,
// i.e. best-performing) grades among the remaining subjects, up to 6 subjects
// total, matching the BECE aggregate scheme. subjectRows must each have
// { subject, jhsGrade, hasData }. Returns null if there's no score data yet.
export function computeJhsAggregate(subjectRows, coreSubjects) {
  const withData = subjectRows.filter((r) => r.hasData);
  if (withData.length === 0) return null;
  const core = withData.filter((r) => coreSubjects.includes(r.subject));
  const electives = withData
    .filter((r) => !coreSubjects.includes(r.subject))
    .slice()
    .sort((a, b) => a.jhsGrade - b.jhsGrade);
  const slotsLeft = Math.max(0, 6 - core.length);
  const chosenElectives = electives.slice(0, slotsLeft);
  const used = [...core, ...chosenElectives];
  const aggregate = used.reduce((sum, r) => sum + r.jhsGrade, 0);
  return { aggregate, count: used.length, subjectsUsed: used.map((r) => r.subject) };
}

export function emptyRecordShape() {
  return {
    subjects: {},
    attendance: { opened: "", present: "" },
    conduct: { attitude: "", interest: "", conduct: "" },
    remarks: { teacher: "", headteacher: "" },
    promoted_to: "",
  };
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export const TIMETABLE_DAYS_LIST = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Auto-generates a clash-free weekly timetable for every class in a level.
// - classIds: classes in this level (e.g. b4, b5, b6)
// - periodIndexes: the school's period numbers (excluding any you don't want auto-filled)
// - subjectFrequency: [{ subject, periodsPerWeek }]
// - teacherMap: `${classId}::${subject}` -> teacherId, wherever a specific
//   teacher is known (from subject-level assignments in the Teachers tab) —
//   used to stop that teacher being double-booked across classes at once
// Returns { grid: { [classId]: { [day]: { [periodIndex]: subject|null } } }, unplaced: [{classId, subject}] }
export function generateLevelTimetable({ classIds, periods, subjectFrequency, teacherMap }) {
  const days = TIMETABLE_DAYS_LIST;

  const isFixedOnDay = (period, day) => {
    if (!period.fixed_activity) return false;
    if (!period.fixed_days || period.fixed_days.length === 0) return true;
    return period.fixed_days.includes(day);
  };

  const grid = {};
  classIds.forEach((cid) => {
    grid[cid] = {};
    days.forEach((d) => {
      grid[cid][d] = {};
      periods.forEach((p) => {
        grid[cid][d][p.period_index] = isFixedOnDay(p, d) ? p.fixed_activity : null;
      });
    });
  });

  const teacherBusy = {};

  // How many period slots this subject already occupies today for this
  // class — used to enforce the hard cap of 2 (a double period, never
  // three separate periods of the same subject in one day).
  const countSubjectToday = (classId, day, subject) =>
    Object.values(grid[classId][day]).filter((v) => v === subject).length;

  const adjacentPairs = [];
  for (let i = 0; i < periods.length - 1; i++) {
    if (periods[i + 1].period_index === periods[i].period_index + 1) {
      adjacentPairs.push([periods[i], periods[i + 1]]);
    }
  }

  let tasks = [];
  classIds.forEach((cid) => {
    subjectFrequency.forEach(({ subject, periodsPerWeek, isDouble }) => {
      const count = periodsPerWeek || 0;
      if (isDouble) {
        const pairCount = Math.floor(count / 2);
        for (let i = 0; i < pairCount; i++) tasks.push({ classId: cid, subject, double: true });
        if (count % 2 === 1) tasks.push({ classId: cid, subject, double: false });
      } else {
        for (let i = 0; i < count; i++) tasks.push({ classId: cid, subject, double: false });
      }
    });
  });
  tasks = shuffle(tasks);

  // allowSameDayRepeat=false: only place on a day this subject hasn't
  // touched at all yet (spreads it across the week).
  // allowSameDayRepeat=true (fallback, used only if no fresh day exists):
  // still capped so the subject NEVER exceeds 2 periods in one day.
  const tryPlaceSingle = (task, allowSameDayRepeat) => {
    const teacherId = teacherMap[`${task.classId}::${task.subject}`];
    for (const day of shuffle(days)) {
      const countToday = countSubjectToday(task.classId, day, task.subject);
      if (!allowSameDayRepeat && countToday > 0) continue;
      if (allowSameDayRepeat && countToday >= 2) continue; // hard cap — never a 3rd period
      for (const p of shuffle(periods)) {
        const pi = p.period_index;
        if (isFixedOnDay(p, day)) continue;
        if (grid[task.classId][day][pi] !== null) continue;
        if (teacherId && teacherBusy[teacherId]?.[day]?.[pi]) continue;
        grid[task.classId][day][pi] = task.subject;
        if (teacherId) {
          teacherBusy[teacherId] = teacherBusy[teacherId] || {};
          teacherBusy[teacherId][day] = teacherBusy[teacherId][day] || {};
          teacherBusy[teacherId][day][pi] = true;
        }
        return true;
      }
    }
    return false;
  };

  // A double period always needs a day with ZERO existing occurrences of
  // this subject — adding a pair to a day that already has one period of
  // it would push the day's total to 3, which is exactly what's not
  // allowed. So both tiers here require countToday === 0.
  const tryPlaceDouble = (task) => {
    const teacherId = teacherMap[`${task.classId}::${task.subject}`];
    for (const day of shuffle(days)) {
      const countToday = countSubjectToday(task.classId, day, task.subject);
      if (countToday !== 0) continue;
      for (const [p1, p2] of shuffle(adjacentPairs)) {
        if (isFixedOnDay(p1, day) || isFixedOnDay(p2, day)) continue;
        if (grid[task.classId][day][p1.period_index] !== null) continue;
        if (grid[task.classId][day][p2.period_index] !== null) continue;
        if (
          teacherId &&
          (teacherBusy[teacherId]?.[day]?.[p1.period_index] || teacherBusy[teacherId]?.[day]?.[p2.period_index])
        )
          continue;
        grid[task.classId][day][p1.period_index] = task.subject;
        grid[task.classId][day][p2.period_index] = task.subject;
        if (teacherId) {
          teacherBusy[teacherId] = teacherBusy[teacherId] || {};
          teacherBusy[teacherId][day] = teacherBusy[teacherId][day] || {};
          teacherBusy[teacherId][day][p1.period_index] = true;
          teacherBusy[teacherId][day][p2.period_index] = true;
        }
        return true;
      }
    }
    return false;
  };

  const unplaced = [];
  for (const task of tasks) {
    if (task.double) {
      if (tryPlaceDouble(task)) continue;
      unplaced.push(task);
    } else {
      if (tryPlaceSingle(task, false)) continue;
      if (tryPlaceSingle(task, true)) continue;
      unplaced.push(task);
    }
  }

  return { grid, unplaced };
}
// Straight-line distance in meters between two lat/lng points (haversine
// formula) — used to check how far a teacher was from the school when
// they clocked in/out.
export function distanceMeters(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// Wraps the browser's geolocation API in a promise, with a short timeout
// so a denied/slow GPS never blocks clock-in — it just proceeds with no
// coordinates, which the UI then shows as "Location not available".
export function getCurrentLocation(timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timer = setTimeout(() => resolve(null), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: timeoutMs }
    );
  });
}