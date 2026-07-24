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
  const { data, error } = await supabase.from("students").select("*").eq("school_id", schoolId).order("name");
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

/* ---------------- Image uploads ---------------- */

export async function uploadImage(bucket, path, file) {
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: true,
    cacheControl: "3600",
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

/* ---------------- Email ---------------- */

export async function sendReportEmail({ to, subject, html }) {
  const { data, error } = await supabase.functions.invoke("send-report-email", {
    body: { to, subject, html },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}
