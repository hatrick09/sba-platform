export const DEFAULT_CLASSES = [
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

// Which class a student moves up to. jhs3 has no next class in this system —
// they've completed JHS and move on to SHS.
export const NEXT_CLASS_ID = {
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
  const currentName = DEFAULT_CLASSES.find((c) => c.id === classId)?.name || classId;
  const nextId = NEXT_CLASS_ID[classId];
  const nextName = nextId ? DEFAULT_CLASSES.find((c) => c.id === nextId)?.name : null;
  const promotedText = nextName ? `Promoted to ${nextName}` : "Completed JHS — proceeds to SHS";

  if (promoteAll) return promotedText;
  if (percent === null || percent === undefined) return "—";
  const pass = percent >= (threshold ?? 40);
  return pass ? promotedText : `Repeats ${currentName}`;
}

export const DEFAULT_SUBJECTS = {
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

export function isJhsClass(classId) {
  return LEVEL_GROUP_BY_CLASS[classId] === "jhs";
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
  const group = LEVEL_GROUP_BY_CLASS[classId] || "jhs";
  const bands = REMARK_BANDS[group];
  return {
    teacher: pickBand(bands.teacher, percent),
    headteacher: pickBand(bands.headteacher, percent),
  };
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
