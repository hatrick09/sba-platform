import { DEFAULT_CLASSES, ordinal, isJhsClass } from "./constants";

export function buildReportEmailHtml({ school, data, term, year, totalStudents, daysOpened, classTeacherName, headTeacherName }) {
  const { student, rec, subjectRows, obtained, obtainable, percent, overallPosition, aggregate, promotionLabel } = data;
  const isJhs = isJhsClass(student.class_id);
  const className = DEFAULT_CLASSES.find((c) => c.id === student.class_id)?.name || student.class_id;
  const opened = Number(daysOpened) || 0;
  const present = Number(rec.attendance?.present) || 0;
  const attendancePct = opened ? ((present / opened) * 100).toFixed(0) : "—";

  const rows = subjectRows
    .map(
      (r) => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${escapeHtml(r.subject)}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? r.classScore : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? r.examScore : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;font-weight:600;">${r.hasData ? r.total : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? (isJhs ? r.jhsGrade : r.grade) : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${r.hasData ? escapeHtml(r.remark) : "—"}</td>
    </tr>`
    )
    .join("");

  return `
  <div style="font-family:Georgia,serif;max-width:640px;margin:0 auto;color:#292524;">
    <div style="text-align:center;border-bottom:4px solid #fbbf24;padding-bottom:12px;margin-bottom:16px;">
      ${school.crest_url ? `<img src="${school.crest_url}" alt="Crest" style="height:56px;margin-bottom:6px;" />` : ""}
      <h1 style="color:#065f46;margin:4px 0;font-size:22px;">${escapeHtml(school.name)}</h1>
      ${school.address ? `<p style="color:#78716c;font-size:12px;margin:2px 0;">${escapeHtml(school.address)}</p>` : ""}
      <p style="font-weight:600;font-size:13px;margin-top:8px;">${term.toUpperCase()} END-OF-TERM REPORT — ${escapeHtml(year)}</p>
    </div>

    <table style="width:100%;font-size:13px;margin-bottom:16px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Name:</span> <strong>${escapeHtml(student.name)}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Class:</span> <strong>${escapeHtml(className)}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Attendance:</span> <strong>${present}/${opened || "—"} (${attendancePct}%)</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Position in class:</span> <strong>${ordinal(overallPosition)} of ${totalStudents}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Number on Roll:</span> <strong>${totalStudents}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Promotion status:</span> <strong>${escapeHtml(promotionLabel)}</strong></td>
      </tr>
    </table>

    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
      <thead>
        <tr style="background:#065f46;color:#fff;text-align:left;">
          <th style="padding:6px 8px;border:1px solid #065f46;">Subject</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Class Score</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Exam</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Total</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Grade</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Remark</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <table style="width:100%;font-size:12px;margin-bottom:16px;text-align:center;" cellpadding="8">
      <tr>
        <td style="background:#f5f5f4;border-radius:4px;">
          <strong style="color:#065f46;">${obtained} / ${obtainable}</strong><br/><span style="color:#78716c;">Total obtained/obtainable</span>
        </td>
        <td style="background:#f5f5f4;border-radius:4px;">
          <strong style="color:#065f46;">${percent.toFixed(1)}%</strong><br/><span style="color:#78716c;">Average</span>
        </td>
        ${
          isJhs
            ? `<td style="background:#fffbeb;border-radius:4px;">
          <strong style="color:#065f46;">${aggregate ? aggregate.aggregate : "—"}</strong><br/><span style="color:#78716c;">Aggregate</span>
        </td>`
            : ""
        }
      </tr>
    </table>

    ${
      rec.remarks?.teacher || rec.remarks?.headteacher
        ? `<table style="width:100%;font-size:12px;margin-bottom:16px;">
      ${
        rec.remarks?.teacher
          ? `<tr><td style="padding:4px 0;color:#78716c;">Class Teacher's remark:</td></tr><tr><td style="padding:0 0 8px 0;">${escapeHtml(rec.remarks.teacher)}${classTeacherName ? ` — <em>${escapeHtml(classTeacherName)}</em>` : ""}</td></tr>`
          : ""
      }
      ${
        rec.remarks?.headteacher
          ? `<tr><td style="padding:4px 0;color:#78716c;">Head Teacher's remark:</td></tr><tr><td style="padding:0 0 8px 0;">${escapeHtml(rec.remarks.headteacher)}${headTeacherName ? ` — <em>${escapeHtml(headTeacherName)}</em>` : ""}</td></tr>`
          : ""
      }
    </table>`
        : ""
    }

    <p style="font-size:11px;color:#a8a29e;margin-top:24px;">
      Vacation date: ${school.vacation_date || "—"} &nbsp;•&nbsp; Next term begins: ${school.next_term_date || "—"}
    </p>
    <p style="font-size:9px;color:#d6d3d1;text-align:center;margin-top:16px;">Powered by Kwaku Hatrick™</p>
  </div>`;
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
