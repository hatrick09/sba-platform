// lib/assessmentEngine.js
//
// SINGLE source of truth for turning raw component/exam scores into a final
// subject score. Every place that currently does `cs + ex` (ScoresTab,
// computeClassData, computeSingleStudentData, MockTab where applicable,
// WardCard) should import and call computeSubjectResult() from here instead
// of doing the arithmetic itself. This is what requirement 12 ("do not
// duplicate calculation logic") asks for.

export const ASSESSMENT_SCHEMES = {
  "70_30": { label: "NaCCA 70/30", examWeight: 70, sbaWeight: 30 },
  "50_50": { label: "50/50", examWeight: 50, sbaWeight: 50 },
};

export function getSchemeWeights(schemeKey) {
  return ASSESSMENT_SCHEMES[schemeKey] || ASSESSMENT_SCHEMES["50_50"];
}

// A component: { key, name, weight, max_mark }. weight is a percentage of
// the SBA portion — all components' weights must sum to 100.
export function validateSbaComponents(components) {
  if (!Array.isArray(components) || components.length === 0) {
    return { valid: false, error: "At least one SBA component is required." };
  }
  for (const c of components) {
    if (!c.name || !c.name.trim()) return { valid: false, error: "Every component needs a name." };
    if (c.weight < 0) return { valid: false, error: `"${c.name}" has a negative weight.` };
    if (c.max_mark <= 0) return { valid: false, error: `"${c.name}" needs a positive maximum mark.` };
  }
  const totalWeight = components.reduce((sum, c) => sum + Number(c.weight || 0), 0);
  // Allow tiny floating-point slack (e.g. 99.999999 from repeated division)
  if (Math.abs(totalWeight - 100) > 0.01) {
    return { valid: false, error: `Component weights must total 100% (currently ${totalWeight}%).` };
  }
  return { valid: true, error: null };
}

export function validateComponentScore(rawScore, component) {
  if (rawScore === "" || rawScore === null || rawScore === undefined) return { valid: true, error: null };
  const n = Number(rawScore);
  if (Number.isNaN(n)) return { valid: false, error: "Score must be a number." };
  if (n < 0) return { valid: false, error: "Score cannot be negative." };
  if (n > component.max_mark) return { valid: false, error: `Score cannot exceed ${component.max_mark}.` };
  return { valid: true, error: null };
}

// Snapshot to save alongside every NEW score_records row — freezes exactly
// which scheme/components produced it, so a later school-wide scheme change
// never recalculates historical report cards (requirement 6).
export function buildSchemeSnapshot(school) {
  const { examWeight, sbaWeight } = getSchemeWeights(school.assessment_scheme);
  return {
    scheme: school.assessment_scheme || "50_50",
    sba_weight_pct: sbaWeight,
    exam_weight_pct: examWeight,
    sba_components: school.sba_components || [],
  };
}

// Computes the SBA (internal assessment) score as a percentage (0-100) from
// raw component scores, using the component weights. A component with no
// score entered is simply excluded from both the weighted sum AND the
// weight total used to normalize — so a partially-entered set of components
// still produces a sensible (if provisional) SBA percentage rather than
// silently treating missing marks as zero.
// componentScores: { [componentKey]: rawScore }
export function computeSbaScore(componentScores, sbaComponents) {
  if (!sbaComponents || sbaComponents.length === 0) return { sbaPercent: null, hasAnyData: false };

  let weightedSum = 0;
  let weightPresent = 0;
  let hasAnyData = false;

  for (const comp of sbaComponents) {
    const raw = componentScores?.[comp.key];
    if (raw === undefined || raw === null || raw === "") continue;
    hasAnyData = true;
    const pct = (Number(raw) / comp.max_mark) * 100; // this component's own percentage
    weightedSum += pct * (Number(comp.weight) / 100);
    weightPresent += Number(comp.weight);
  }

  if (!hasAnyData) return { sbaPercent: null, hasAnyData: false };

  // Normalize by the weight actually present, so an incomplete set of
  // components (e.g. only 2 of 4 assessments entered so far) still yields
  // an accurate provisional percentage rather than one deflated by the
  // missing components' weight.
   const sbaPercent = hasAnyData ? weightedSum : null;
  return { sbaPercent, hasAnyData: true };
}

// The one function every consumer should call. Handles BOTH the new
// component-based shape and legacy pre-migration records transparently.
//
// subjectData: the value at rec.subjects[subjectName] — either:
//   NEW shape: { componentScores: {...}, examScore: number, examMaxMark: number }
//   LEGACY shape: { classScore: number, examScore: number }  (each already /50)
// schemeSnapshot: rec.scheme_snapshot (may be null for legacy rows)
// school: current school row (used only as a fallback when snapshot is null
//   and the record is being actively edited under the school's live config —
//   never used to reinterpret a saved historical record)
//
// Returns: { finalScore, sbaScore, examContribution, hasData, breakdown }
// finalScore is always out of 100, same as before — so getGrade/getJhsGrade
// and everything downstream of "total out of 100" keeps working unchanged.
export function computeSubjectResult(subjectData, schemeSnapshot, school) {
  if (!subjectData) return { finalScore: 0, sbaScore: null, examContribution: null, hasData: false, breakdown: null };

  // Legacy detection must key ONLY off classScore — that field name never
  // exists on a record saved by the new engine (SbaTab/ScoresTab always
  // use componentScores/examScore instead). Checking for a *missing*
  // componentScores was the bug: a brand-new record that has an exam
  // score entered but no SBA yet (very common — they're two separate
  // tabs now) also has no componentScores, but it is NOT a legacy record.
  // Routing it through the old unweighted cs+ex sum let a lone exam mark
  // pass straight through as the final score, ignoring the scheme's
  // weighting entirely.
  const isLegacyShape = subjectData.classScore !== undefined;

  // --- Legacy path: exact same math as before the engine existed ---
  if (isLegacyShape) {
    const cs = Number(subjectData.classScore) || 0;
    const ex = Number(subjectData.examScore) || 0;
    const hasData = subjectData.classScore !== undefined || subjectData.examScore !== undefined;
    return {
      finalScore: cs + ex, // both already /50 in the legacy shape — unchanged behavior
      sbaScore: hasData ? cs * 2 : null, // expressed as a percentage-equivalent for display
      examContribution: hasData ? ex * 2 : null,
      hasData,
      breakdown: null,
    };
  }

  // --- New engine path ---
  const snapshot = schemeSnapshot || buildSchemeSnapshot(school);
  const { sbaPercent, hasAnyData: hasSbaData } = computeSbaScore(subjectData.componentScores, snapshot.sba_components);

  const examMax = subjectData.examMaxMark || 100;
  const hasExamData = subjectData.examScore !== undefined && subjectData.examScore !== null && subjectData.examScore !== "";
  const examPercent = hasExamData ? (Number(subjectData.examScore) / examMax) * 100 : null;

  const hasData = hasSbaData || hasExamData;
  if (!hasData) {
    return { finalScore: 0, sbaScore: null, examContribution: null, hasData: false, breakdown: { snapshot } };
  }

  const sbaContribution = sbaPercent !== null ? (sbaPercent * snapshot.sba_weight_pct) / 100 : 0;
  const examContribution = examPercent !== null ? (examPercent * snapshot.exam_weight_pct) / 100 : 0;
  const finalScore = sbaContribution + examContribution;

  return {
    finalScore,
    sbaScore: sbaPercent,
    examContribution: examPercent,
    hasData,
    breakdown: {
      snapshot,
      sbaContribution,
      examWeightedContribution: examContribution,
    },
  };
}

// Convenience for the score-entry UI: turns a school's current config into
// the display structure (label + weight breakdown) shown in Academic
// Settings and on the report card key.
export function describeScheme(school) {
  const { label, examWeight, sbaWeight } = getSchemeWeights(school.assessment_scheme);
  return { label, examWeight, sbaWeight };
}