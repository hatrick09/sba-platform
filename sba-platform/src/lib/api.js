import { supabase } from "./supabaseClient";

/* ---------------- Schools ---------------- */

export async function fetchSchool(schoolId) {
  const { data, error } = await supabase.from("schools").select("*").eq("id", schoolId).single();
  if (error) throw error;
  return data;
}

export async function updateSchool(schoolId, patch) {
  const { data, error } = await supabase.from("schools").update(patch).eq("id", schoolId).select().single();
  if (error) throw error;
  return data;
}

/* ---------------- Students ---------------- */

export async function fetchStudents(schoolId) {
  const { data, error } = await supabase.from("students").select("*").eq("school_id", schoolId).eq("status", "active").order("name");
  if (error) throw error;
  return data;
}

export async function addStudent(row) {
  const { data, error } = await supabase.from("students").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function updateStudent(id, patch) {
  const { data, error } = await supabase.from("students").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteStudent(id) {
  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- Score records ---------------- */

export async function fetchRecords(schoolId, academicYear, term) {
  const { data, error } = await supabase
    .from("score_records")
    .select("*")
    .eq("school_id", schoolId)
    .eq("academic_year", academicYear)
    .eq("term", term);
  if (error) throw error;
  return data;
}

export async function upsertRecord(row) {
  const { data, error } = await supabase
    .from("score_records")
    .upsert(row, { onConflict: "student_id,academic_year,term" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ---------------- Mock (BECE candidate) scores ---------------- */
// Deliberately separate from score_records: a mock score is a single
// out-of-100 exam mark per subject (no Class Score / Exam Score split),
// scoped by academic year and mock_label (e.g. "Mock 1", "Mock 2") — not
// term, not per-stream — since a mock exam is one combined event across
// every JHS 3 stream, and a school can run more than one per year.

export async function fetchMockScores(schoolId, academicYear, mockLabel) {
  const { data, error } = await supabase
    .from("mock_scores")
    .select("*")
    .eq("school_id", schoolId)
    .eq("academic_year", academicYear)
    .eq("mock_label", mockLabel);
  if (error) throw error;
  return data;
}

// Distinct mock labels already used for a school/year, so the UI can offer
// them as quick-pick options instead of the admin retyping "Mock 1" from
// scratch every time.
export async function fetchMockLabels(schoolId, academicYear) {
  const { data, error } = await supabase
    .from("mock_scores")
    .select("mock_label")
    .eq("school_id", schoolId)
    .eq("academic_year", academicYear);
  if (error) throw error;
  return Array.from(new Set((data || []).map((r) => r.mock_label))).sort();
}

export async function upsertMockScore(row) {
  const { data, error } = await supabase
    .from("mock_scores")
    .upsert(row, { onConflict: "student_id,academic_year,mock_label,subject" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ---------------- Teachers & class assignments ---------------- */

export async function fetchTeachers(schoolId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("school_id", schoolId)
    .eq("role", "teacher")
    .order("full_name");
  if (error) throw error;
  return data;
}

export async function fetchTeacherClasses(schoolId) {
  const { data, error } = await supabase.from("teacher_classes").select("*").eq("school_id", schoolId);
  if (error) throw error;
  return data;
}

export async function assignClass(teacherId, schoolId, classId) {
  const { data, error } = await supabase.from("teacher_classes").insert({ teacher_id: teacherId, school_id: schoolId, class_id: classId }).select().single();
  if (error) throw error;
  return data;
}

export async function unassignClass(id) {
  const { error } = await supabase.from("teacher_classes").delete().eq("id", id);
  if (error) throw error;
}

export async function updateTeacherClassAssignment(id, patch) {
  const { data, error } = await supabase.from("teacher_classes").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

// Only one teacher can be "class teacher" for a given class. Clears any
// existing holder first, then (optionally) sets the new one, so the
// database's one-class-teacher-per-class constraint is never violated.
export async function setClassTeacher(schoolId, classId, assignmentId) {
  const { error: clearError } = await supabase
    .from("teacher_classes")
    .update({ is_class_teacher: false })
    .eq("school_id", schoolId)
    .eq("class_id", classId)
    .eq("is_class_teacher", true);
  if (clearError) throw clearError;
  if (assignmentId) {
    const { error } = await supabase.from("teacher_classes").update({ is_class_teacher: true }).eq("id", assignmentId);
    if (error) throw error;
  }
}

export async function fetchAdmins(schoolId) {
  const { data, error } = await supabase.from("profiles").select("*").eq("school_id", schoolId).eq("role", "admin");
  if (error) throw error;
  return data;
}

export async function setTeacherActive(teacherId, active) {
  const { error } = await supabase.from("profiles").update({ active }).eq("id", teacherId);
  if (error) throw error;
}

export async function updateOwnSignature(profileId, signatureUrl) {
  const { data, error } = await supabase.from("profiles").update({ signature_url: signatureUrl }).eq("id", profileId).select().single();
  if (error) throw error;
  return data;
}

export async function updateOwnName(profileId, fullName) {
  const { data, error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", profileId).select().single();
  if (error) throw error;
  return data;
}

// Changes the account's login email via Supabase Auth. This does NOT take
// effect immediately — Supabase sends a confirmation link to the NEW
// address (and, depending on project settings, sometimes also a notice to
// the old one) and the change only completes once that link is clicked.
// profiles.email is deliberately left untouched here — updating it now
// would show a "new" email that isn't actually active yet. Once confirmed,
// call updateProfileEmailAfterConfirm() (e.g. on next login/profile
// reload) to keep the profiles row in sync with auth.users.
export async function requestEmailChange(newEmail) {
  const { data, error } = await supabase.auth.updateUser({ email: newEmail });
  if (error) throw error;
  return data;
}

// Call after a session reload if profiles.email has drifted from the
// authenticated user's actual (confirmed) email — e.g. right after an
// email-change confirmation link was clicked. Keeps the profiles table,
// which the rest of the app reads from, in sync with Supabase Auth.
export async function syncProfileEmailFromAuth(profileId) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const { data, error } = await supabase.from("profiles").update({ email: user.email }).eq("id", profileId).select().single();
  if (error) throw error;
  return data;
}

/* ---------------- Image uploads ---------------- */

// Resizes an image client-side before upload, if it's bigger than needed.
// Crests, signatures, and student photos in this app are only ever shown
// as thumbnails or on a report card — there's no reason to store (and
// repeatedly re-serve, which is what drives Storage egress) a 12MP phone
// photo for that. PNGs are kept as PNG (so signature transparency isn't
// lost); everything else is re-encoded as JPEG. If resizing fails for any
// reason (unsupported format, older browser, etc.), the original file is
// uploaded unchanged rather than blocking the upload.
async function resizeImageIfNeeded(file, maxDimension = 1000, quality = 0.85) {
  if (!file.type || !file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    if (width <= maxDimension && height <= maxDimension) {
      bitmap.close?.();
      return file; // already small enough — skip re-encoding entirely
    }
    const scale = Math.min(maxDimension / width, maxDimension / height);
    const targetWidth = Math.round(width * scale);
    const targetHeight = Math.round(height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close?.();
    const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, quality));
    if (!blob) return file;
    return new File([blob], file.name, { type: outputType });
  } catch (e) {
    return file;
  }
}

export async function uploadImage(bucket, path, file) {
  const uploadFile = await resizeImageIfNeeded(file);
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, uploadFile, {
    upsert: true,
    // Crests, signatures, and student photos essentially never change once
    // uploaded, so cache them for a year instead of an hour — browsers stop
    // re-requesting them from Supabase's CDN nearly as often, which is what
    // actually reduces cached egress (not just cost per GB, total GB served).
    cacheControl: "31536000",
  });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export function fileExt(file) {
  const parts = file.name.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "jpg";
}

/* ---------------- Term attendance (shared "days opened" value) ---------------- */

export async function fetchTermAttendance(schoolId, academicYear, term) {
  const { data, error } = await supabase
    .from("term_attendance")
    .select("*")
    .eq("school_id", schoolId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertTermAttendance(schoolId, academicYear, term, daysOpened) {
  const { data, error } = await supabase
    .from("term_attendance")
    .upsert({ school_id: schoolId, academic_year: academicYear, term, days_opened: daysOpened }, { onConflict: "school_id,academic_year,term" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ---------------- Promotion overrides ---------------- */

export async function fetchPromotionOverride(schoolId, classId, academicYear, term) {
  const { data, error } = await supabase
    .from("promotion_overrides")
    .select("*")
    .eq("school_id", schoolId)
    .eq("class_id", classId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function setPromotionOverride(schoolId, classId, academicYear, term, promoteAll) {
  const { data, error } = await supabase
    .from("promotion_overrides")
    .upsert({ school_id: schoolId, class_id: classId, academic_year: academicYear, term, promote_all: promoteAll }, { onConflict: "school_id,class_id,academic_year,term" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ---------------- Daily attendance register ---------------- */

export async function fetchDailyAttendanceForDate(schoolId, classId, date) {
  const { data, error } = await supabase.from("attendance_daily").select("*").eq("school_id", schoolId).eq("class_id", classId).eq("attendance_date", date);
  if (error) throw error;
  return data;
}

// School-wide (not scoped to one class) — used by the admin Overview
// dashboard to show today's attendance percentage across every class at
// once, rather than requiring a class to be picked first.
export async function fetchDailyAttendanceForSchoolDate(schoolId, date) {
  const { data, error } = await supabase.from("attendance_daily").select("*").eq("school_id", schoolId).eq("attendance_date", date);
  if (error) throw error;
  return data;
}

export async function fetchDailyAttendanceForTerm(schoolId, classId, academicYear, term) {
  const { data, error } = await supabase
    .from("attendance_daily")
    .select("*")
    .eq("school_id", schoolId)
    .eq("class_id", classId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .order("attendance_date");
  if (error) throw error;
  return data;
}

export async function upsertDailyAttendance(row) {
  const { data, error } = await supabase.from("attendance_daily").upsert(row, { onConflict: "student_id,attendance_date" }).select().single();
  if (error) throw error;
  return data;
}

/* ---------------- Fees & Finance ---------------- */

export async function fetchFeeItems(schoolId, classId, academicYear, term) {
  const { data, error } = await supabase
    .from("fee_items")
    .select("*")
    .eq("school_id", schoolId)
    .eq("class_id", classId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .order("created_at");
  if (error) throw error;
  return data;
}

export async function addFeeItem(row) {
  const { data, error } = await supabase.from("fee_items").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function updateFeeItem(id, patch) {
  const { data, error } = await supabase.from("fee_items").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteFeeItem(id) {
  const { error } = await supabase.from("fee_items").delete().eq("id", id);
  if (error) throw error;
}

export async function copyFeeItemsToAllClasses(schoolId, sourceClassId, academicYear, term, classIds) {
  const items = await fetchFeeItems(schoolId, sourceClassId, academicYear, term);
  const targets = classIds.filter((c) => c !== sourceClassId);
  const rows = [];
  targets.forEach((classId) => {
    items.forEach((item) => {
      rows.push({ school_id: schoolId, class_id: classId, academic_year: academicYear, term, name: item.name, amount: item.amount });
    });
  });
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from("fee_items").insert(rows).select();
  if (error) throw error;
  return data;
}

export async function fetchFeePayments(schoolId, academicYear, term) {
  const { data, error } = await supabase
    .from("fee_payments")
    .select("*")
    .eq("school_id", schoolId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .order("paid_on", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchFeePaymentsForStudent(studentId, academicYear, term) {
  const { data, error } = await supabase
    .from("fee_payments")
    .select("*")
    .eq("student_id", studentId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .order("paid_on", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addFeePayment(row) {
  const { data, error } = await supabase.from("fee_payments").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteFeePayment(id) {
  const { error } = await supabase.from("fee_payments").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- Announcements ---------------- */

export async function fetchAnnouncements(schoolId) {
  const { data, error } = await supabase.from("announcements").select("*").eq("school_id", schoolId).order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addAnnouncement(row) {
  const { data, error } = await supabase.from("announcements").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteAnnouncement(id) {
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- Timetable ---------------- */

// Periods are now level-scoped (level = "early" | "kg" | "lower" | "upper" |
// "jhs"), so different levels can have their own period count and times —
// e.g. KG finishing earlier than JHS. Requires the `level` column added by
// migration_level_based_periods.sql.
export async function fetchPeriods(schoolId, level) {
  const { data, error } = await supabase
    .from("timetable_periods")
    .select("*")
    .eq("school_id", schoolId)
    .eq("level", level)
    .order("period_index");
  if (error) throw error;
  return data;
}

export async function addPeriod(row) {
  const { data, error } = await supabase.from("timetable_periods").insert(row).select().single();
  if (error) throw error;
  return data;
}

// Used to edit an existing period's label/time/fixed-activity settings
// (e.g. turning an existing "Period 1" into Worship on Mondays only, or
// reordering periods by shifting period_index) without deleting and
// recreating it — which would also wipe out any timetable_entries tied to
// its old id.
export async function updatePeriod(id, patch) {
  const { data, error } = await supabase.from("timetable_periods").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deletePeriod(id) {
  const { error } = await supabase.from("timetable_periods").delete().eq("id", id);
  if (error) throw error;
}

// When a period's period_index is shifted (e.g. inserting a new period
// before Period 1 pushes every existing period's index up by 1), every
// class's already-saved timetable_entries at the old index need to move
// to the new index too — otherwise a subject saved against "Period 1"
// would silently reappear under whatever period now holds that old index.
// Scoped to the classes in one level only, since period_index now only has
// meaning within that level's own period structure.
export async function shiftTimetableEntriesPeriodIndex(schoolId, classIds, oldIndex, newIndex) {
  if (!classIds || classIds.length === 0) return;
  const { error } = await supabase
    .from("timetable_entries")
    .update({ period_index: newIndex })
    .eq("school_id", schoolId)
    .in("class_id", classIds)
    .eq("period_index", oldIndex);
  if (error) throw error;
}
// Wipes every existing timetable entry for these classes before a fresh
// generation writes the new grid — otherwise slots the new schedule
// doesn't touch keep showing whatever was left over from a previous run.
export async function clearTimetableEntriesForClasses(schoolId, classIds) {
  if (!classIds || classIds.length === 0) return;
  const { error } = await supabase.from("timetable_entries").delete().eq("school_id", schoolId).in("class_id", classIds);
  if (error) throw error;
}

/* ---------------- Guardian / parent portal ---------------- */

const ACCESS_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomAccessCode(length = 8) {
  let code = "";
  for (let i = 0; i < length; i++) code += ACCESS_CODE_CHARS[Math.floor(Math.random() * ACCESS_CODE_CHARS.length)];
  return code;
}

// Generates and saves a unique guardian access code for a student (retrying
// on the rare chance of a collision), then returns it.
export async function ensureGuardianAccessCode(studentId, existingCode) {
  if (existingCode) return existingCode;
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomAccessCode();
    const { data, error } = await supabase.from("students").update({ guardian_access_code: code }).eq("id", studentId).select("guardian_access_code").single();
    if (!error) return data.guardian_access_code;
    // Likely a rare unique-constraint collision — try again with a new code.
  }
  throw new Error("Could not generate a unique access code — please try again.");
}

export async function linkGuardianToStudent(accessCode) {
  const { data, error } = await supabase.rpc("link_guardian_to_student", { access_code: accessCode.trim().toUpperCase() });
  if (error) throw error;
  return data;
}
export async function fetchDistinctAcademicYears(schoolId) {
  const { data, error } = await supabase.from("score_records").select("academic_year").eq("school_id", schoolId);
  if (error) throw error;
  return Array.from(new Set((data || []).map((r) => r.academic_year))).sort().reverse();
}

export async function fetchGuardianWards(guardianId) {
  const { data: links, error } = await supabase.from("guardian_students").select("student_id").eq("guardian_id", guardianId);
  if (error) throw error;
  if (!links || links.length === 0) return [];
  const ids = links.map((l) => l.student_id);
  const { data: students, error: sErr } = await supabase.from("students").select("*").in("id", ids);
  if (sErr) throw sErr;
  return students;
}

// Removes the guardian_students link only — never touches the student's
// own record, scores, or the school's data. The guardian just loses their
// own view of that child; nothing about the child changes.
//
// Deliberately checks the returned rows rather than just `error`: if Row
// Level Security blocks the delete, Supabase reports success with zero
// rows affected instead of throwing — which would otherwise look like it
// worked while silently doing nothing.
export async function unlinkGuardianFromStudent(guardianId, studentId) {
  const { data, error } = await supabase
    .from("guardian_students")
    .delete()
    .eq("guardian_id", guardianId)
    .eq("student_id", studentId)
    .select();
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Could not remove this child — you may not have permission to. Please contact support.");
  }
}

export async function fetchScoreRecordHistory(studentId) {
  const { data, error } = await supabase.from("score_records").select("*").eq("student_id", studentId).order("academic_year", { ascending: false }).order("term", { ascending: false });
  if (error) throw error;
  return data;
}

/* ---------------- Admissions ---------------- */

export async function admitStudent({ schoolId, classId, name, gender, dob, guardianEmail, admissionDetails }) {
  const { data, error } = await supabase.rpc("admit_student", {
    p_school_id: schoolId,
    p_class_id: classId,
    p_name: name,
    p_gender: gender,
    p_dob: dob || null,
    p_guardian_email: guardianEmail || "",
    p_admission_details: admissionDetails || {},
  });
  if (error) throw error;
  return data;
}

export async function saveRecordPositions(studentId, academicYear, term, overallPosition, classSize, subjectPositions) {
  const { data, error } = await supabase
    .from("score_records")
    .update({ overall_position: overallPosition, class_size: classSize, subject_positions: subjectPositions })
    .eq("student_id", studentId)
    .eq("academic_year", academicYear)
    .eq("term", term)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchTimetable(schoolId, classId) {
  const { data, error } = await supabase.from("timetable_entries").select("*").eq("school_id", schoolId).eq("class_id", classId);
  if (error) throw error;
  return data;
}

export async function upsertTimetableEntry(row) {
  const { data, error } = await supabase
    .from("timetable_entries")
    .upsert(row, { onConflict: "school_id,class_id,day_of_week,period_index" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function bulkUpsertTimetableEntries(rows) {
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from("timetable_entries").upsert(rows, { onConflict: "school_id,class_id,day_of_week,period_index" }).select();
  if (error) throw error;
  return data;
}

export async function fetchSubjectFrequency(schoolId, level) {
  const { data, error } = await supabase.from("timetable_subject_frequency").select("*").eq("school_id", schoolId).eq("level", level);
  if (error) throw error;
  return data;
}
export async function saveSubjectFrequency(schoolId, level, subject, periodsPerWeek, isDouble) {
  const { data, error } = await supabase
    .from("timetable_subject_frequency")
    .upsert(
      { school_id: schoolId, level, subject, periods_per_week: periodsPerWeek, is_double: Boolean(isDouble) },
      { onConflict: "school_id,level,subject" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}
/* ---------------- Email ---------------- */

export async function sendReportEmail({ to, subject, html }) {
  const { data, error } = await supabase.functions.invoke("send-report-email", {
    body: { to, subject, html },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

/* ---------------- Billing ---------------- */

export async function fetchBillingPlans() {
  const { data, error } = await supabase.from("billing_plans").select("*").order("price_per_term");
  if (error) throw error;
  return data;
}

export async function fetchPaymentHistory(schoolId) {
  const { data, error } = await supabase.from("payments").select("*").eq("school_id", schoolId).order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Calls the paystack-initiate Edge Function. Returns { authorization_url,
// reference } — redirect the browser to authorization_url to complete
// payment (card, Mobile Money, or bank). Same invoke pattern as sendReportEmail.
export async function initiatePayment({ schoolId, planId, billingCycle }) {
  const { data, error } = await supabase.functions.invoke("paystack-initiate", {
    body: {
      schoolId,
      planId,
      billingCycle,
      // Tells the paystack-initiate function where to send the admin's
      // browser back to after paying — BillingTab watches for
      // ?billing=return to know it should refresh and poll for the
      // webhook's update.
      callbackUrl: `${window.location.origin}${window.location.pathname}?billing=return`,
    },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

/* ---------------- Access-check helpers ---------------- */
// Pure functions — no network calls — so they can be used directly in the
// UI to decide what to show/allow, given the `school` object you already
// have loaded (from AuthContext).

// Whether the school currently has paid/trial access at all. The founder
// comp override always wins over subscription status.
export function schoolHasAccess(school) {
  if (!school) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (school.comp_access && (!school.comp_until || school.comp_until >= today)) return true;
  if (school.subscription_status === "trial" && school.trial_ends_at && school.trial_ends_at >= today) return true;
  if (school.subscription_status === "active" && school.subscription_expires_at && school.subscription_expires_at >= today) return true;
  return false;
}

// Human-readable status for the Billing tab. Unlike the raw
// subscription_status column (which never flips itself from "trial" to
// "expired" just because a date has passed), this checks the actual dates
// — same logic as schoolHasAccess — so it never shows a stale "Free trial
// — ends [a date already in the past]".
export function schoolStatusLabel(school) {
  if (!school) return "—";
  const today = new Date().toISOString().slice(0, 10);
  if (school.comp_access && (!school.comp_until || school.comp_until >= today)) return "Complimentary access";
  if (school.subscription_status === "trial") {
    return school.trial_ends_at && school.trial_ends_at >= today ? `Free trial — ends ${school.trial_ends_at}` : "Trial expired";
  }
  if (school.subscription_status === "active") {
    return school.subscription_expires_at && school.subscription_expires_at >= today ? `Active — until ${school.subscription_expires_at}` : "Expired";
  }
  return "Expired";
}

// Whether pupil photo uploads are allowed for this school's plan. Comped
// schools always get the full feature set.
// Whether pupil photo uploads are allowed for this school's plan.
// IMPORTANT: comp_access does NOT grant this — a complimentary school
// still follows its assigned plan's rules (or gets none if it has no
// plan). Only schoolHasAccess() still treats comp_access as full access.
export function schoolAllowsPhotos(school, plans) {
  if (!school) return false;
  const plan = plans?.find((p) => p.id === school.billing_plan_id);
  return Boolean(plan?.allows_pupil_photos);
}

// Plan names (case-insensitive) that never get email access, no matter
// what their monthly_email_quota is set to. Kept as an explicit exclusion
// list — rather than relying on quota = 0 — so a future price change or
// admin edit to the Basic plan's quota can't silently re-enable emailing
// for it by accident.
const PLANS_WITHOUT_EMAIL = ["basic"];

// Shared by schoolCanSendEmail() and the Billing tab's plan-card display,
// so the "✓ N guardian emails / month" badge and the actual send-gate can
// never drift out of sync with each other.
export function planAllowsEmail(plan) {
  if (!plan) return false;
  return !PLANS_WITHOUT_EMAIL.includes((plan.name || "").trim().toLowerCase());
}

// Whether the school still has email quota left this period.
// IMPORTANT: comp_access does NOT grant email — a complimentary school
// still follows its assigned plan's email rules (or gets none if it has no
// plan/an excluded plan). Comp access only ever affects schoolHasAccess()
// now — photo access and email access both follow the plan directly.
export function schoolCanSendEmail(school, plans) {
  if (!school) return false;
  if (school.is_demo) return false;
  const plan = plans?.find((p) => p.id === school.billing_plan_id);
  if (!planAllowsEmail(plan)) return false;
  return (school.emails_sent_this_period || 0) < plan.monthly_email_quota;
}
// Whether this school's plan allows guardian/parent access at all.
// Basic plan blocks it outright — no guardian can log in or be linked.
export function schoolAllowsGuardianAccess(school, plans) {
  if (!school) return false;
  const plan = plans?.find((p) => p.id === school.billing_plan_id);
  return plan?.id !== "basic";
}

// Whether this school's plan allows audio/video homework attachments.
// Standard allows text + pictures only; Premium allows everything.
export function schoolAllowsHomeworkMedia(school, plans) {
  if (!school) return false;
  const plan = plans?.find((p) => p.id === school.billing_plan_id);
  return plan?.id === "premium";
}

export async function fetchTeacherAttendanceForDate(schoolId, date) {
  const { data, error } = await supabase.from("teacher_attendance").select("*").eq("school_id", schoolId).eq("attendance_date", date);
  if (error) throw error;
  return data;
}

export async function fetchTeacherAttendanceRange(schoolId, startDate, endDate, teacherId) {
  let query = supabase
    .from("teacher_attendance")
    .select("*")
    .eq("school_id", schoolId)
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate)
    .order("attendance_date", { ascending: false });
  if (teacherId) query = query.eq("teacher_id", teacherId);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Compares a check-in time against the school's expected start time
// ("HH:MM:SS" or "HH:MM") and returns "present" or "late".
export function computeLateStatus(checkInDate, expectedStartTime) {
  if (!expectedStartTime) return "present";
  const [h, m] = expectedStartTime.split(":").map(Number);
  const expected = new Date(checkInDate);
  expected.setHours(h, m, 0, 0);
  return checkInDate > expected ? "late" : "present";
}

// Self check-in — a teacher (or admin) clocking themselves in for today.
// Upserts so re-clicking "Clock in" on the same day just updates the
// existing row rather than erroring.
export async function checkInTeacher({ schoolId, teacherId, expectedStartTime, lat, lng, distanceM }) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const status = computeLateStatus(now, expectedStartTime);
  const { data, error } = await supabase
    .from("teacher_attendance")
    .upsert(
      {
        school_id: schoolId,
        teacher_id: teacherId,
        attendance_date: today,
        check_in_time: now.toISOString(),
        status,
        marked_by: teacherId,
        check_in_lat: lat ?? null,
        check_in_lng: lng ?? null,
        check_in_distance_m: distanceM ?? null,
      },
      { onConflict: "teacher_id,attendance_date" }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function checkOutTeacher({ teacherId, lat, lng, distanceM }) {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("teacher_attendance")
    .update({
      check_out_time: new Date().toISOString(),
      check_out_lat: lat ?? null,
      check_out_lng: lng ?? null,
      check_out_distance_m: distanceM ?? null,
    })
    .eq("teacher_id", teacherId)
    .eq("attendance_date", today)
    .select()
    .single();
  if (error) throw error;
  return data;
}
// Admin create/correct — e.g. marking someone absent, or fixing a status a
// teacher forgot to record themselves.
export async function upsertTeacherAttendance(row) {
  const { data, error } = await supabase.from("teacher_attendance").upsert(row, { onConflict: "teacher_id,attendance_date" }).select().single();
  if (error) throw error;
  return data;
}

export async function deleteTeacherAttendance(id) {
  const { error } = await supabase.from("teacher_attendance").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchPastStudents(schoolId) {
  const { data, error } = await supabase.from("students").select("*").eq("school_id", schoolId).neq("status", "active").order("left_date", { ascending: false });
  if (error) throw error;
  return data;
}

// Moves an active student to past-student status. Their class_id, scores,
// fee history, etc. are untouched — they just stop appearing in active
// rosters because fetchStudents() now filters on status = 'active'.
export async function markStudentLeft(studentId, { status, left_date, left_reason, transferred_to }) {
  const { data, error } = await supabase
    .from("students")
    .update({ status, left_date: left_date || null, left_reason: left_reason || null, transferred_to: transferred_to || null })
    .eq("id", studentId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Undo — moves a past student back to active (e.g. marked by mistake, or a
// transferred pupil has come back).
export async function reinstateStudent(studentId) {
  const { data, error } = await supabase
    .from("students")
    .update({ status: "active", left_date: null, left_reason: null, transferred_to: null })
    .eq("id", studentId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
/* ---------------- Homework ---------------- */

export async function fetchHomeworkForClass(schoolId, classId) {
  const { data, error } = await supabase
    .from("homework")
    .select("*")
    .eq("school_id", schoolId)
    .eq("class_id", classId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addHomework(row) {
  const { data, error } = await supabase.from("homework").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteHomework(id) {
  const { error } = await supabase.from("homework").delete().eq("id", id);
  if (error) throw error;
}

// Compresses a video file client-side before upload by re-drawing it onto a
// canvas at a reduced resolution/bitrate and re-recording via MediaRecorder.
// Phone videos are easily 50-100MB, which would overwhelm Storage fast.
// Falls back to uploading the original file untouched if compression isn't
// supported or fails for any reason (older browser, unusual codec, etc.) —
// same safety pattern as resizeImageIfNeeded() above.
export async function compressVideoIfNeeded(file, maxWidth = 640, videoBitsPerSecond = 800000) {
  if (!file.type || !file.type.startsWith("video/")) return file;
  if (!window.MediaRecorder || !HTMLVideoElement.prototype.captureStream) return file;

  try {
    const video = document.createElement("video");
    video.src = URL.createObjectURL(file);
    video.muted = true;
    video.playsInline = true;

    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
    });

    if (video.videoWidth <= maxWidth && file.size < 8 * 1024 * 1024) {
      URL.revokeObjectURL(video.src);
      return file; // already small enough
    }

    const scale = Math.min(1, maxWidth / video.videoWidth);
    const targetWidth = Math.round(video.videoWidth * scale);
    const targetHeight = Math.round(video.videoHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");

    const canvasStream = canvas.captureStream(30);
    const sourceStream = video.captureStream ? video.captureStream() : null;
    (sourceStream ? sourceStream.getAudioTracks() : []).forEach((t) => canvasStream.addTrack(t));

    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
    const recorder = new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    const recordingDone = new Promise((resolve) => { recorder.onstop = resolve; });

    let drawing = true;
    const drawFrame = () => {
      if (!drawing) return;
      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
      requestAnimationFrame(drawFrame);
    };

    recorder.start();
    await video.play();
    drawFrame();
    await new Promise((resolve) => { video.onended = resolve; });
    drawing = false;
    recorder.stop();
    await recordingDone;
    URL.revokeObjectURL(video.src);

    const blob = new Blob(chunks, { type: "video/webm" });
    if (blob.size >= file.size) return file; // compression didn't help — keep original
    return new File([blob], file.name.replace(/\.\w+$/, ".webm"), { type: "video/webm" });
  } catch (e) {
    return file;
  }
}

export async function uploadHomeworkMedia(bucket, path, file) {
  const uploadFile = await compressVideoIfNeeded(file);
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, uploadFile, {
    upsert: true,
    cacheControl: "31536000",
  });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
/* ---------------- Lesson notes ---------------- */

export async function fetchLessonNotesForTeacher(schoolId, teacherId) {
  const { data, error } = await supabase
    .from("lesson_notes")
    .select("*")
    .eq("school_id", schoolId)
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchLessonNotesForSchool(schoolId) {
  const { data, error } = await supabase
    .from("lesson_notes")
    .select("*")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function addLessonNote(row) {
  const { data, error } = await supabase.from("lesson_notes").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function vetLessonNote(id, patch) {
  const { data, error } = await supabase.from("lesson_notes").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteLessonNote(id) {
  const { error } = await supabase.from("lesson_notes").delete().eq("id", id);
  if (error) throw error;
}

// Plain file upload, no image resizing — lesson notes are usually PDF/Word
// documents, sometimes a photographed page.
export async function uploadFile(bucket, path, file) {
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: true,
    cacheControl: "31536000",
  });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
/* ---------------- Notifications ---------------- */

export async function fetchNotifications(userId, limit = 30) {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function fetchUnreadNotificationCount(userId) {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw error;
  return count || 0;
}

export async function markNotificationRead(id) {
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
  if (error) throw error;
}

// Silently swallows errors — a notification failing to send should never
// block the actual action (posting an announcement, admitting a student,
// etc.) from succeeding.
export async function createNotifications(rows) {
  if (!rows || rows.length === 0) return;
  try {
    const { error } = await supabase.from("notifications").insert(rows);
    if (error) throw error;
  } catch (e) {
    // non-critical
  }
}

// Guardians linked to active students in a class (or the whole school if classId is null)
export async function fetchGuardianIdsForClass(schoolId, classId) {
  let studentQuery = supabase.from("students").select("id").eq("school_id", schoolId).eq("status", "active");
  if (classId) studentQuery = studentQuery.eq("class_id", classId);
  const { data: students, error: sErr } = await studentQuery;
  if (sErr) throw sErr;
  if (!students || students.length === 0) return [];
  const studentIds = students.map((s) => s.id);
  const { data: links, error: lErr } = await supabase.from("guardian_students").select("guardian_id").in("student_id", studentIds);
  if (lErr) throw lErr;
  return Array.from(new Set((links || []).map((l) => l.guardian_id)));
}

// Teachers assigned to a specific class (for new-admission notifications)
export async function fetchTeacherIdsForClass(schoolId, classId) {
  const { data, error } = await supabase.from("teacher_classes").select("teacher_id").eq("school_id", schoolId).eq("class_id", classId);
  if (error) throw error;
  return Array.from(new Set((data || []).map((r) => r.teacher_id)));
}