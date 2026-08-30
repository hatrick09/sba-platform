import { DEFAULT_CLASSES, ordinal, isJhsClass } from "./constants";

export function buildReportEmailHtml({
  school,
  data,
  term,
  year,
  totalStudents,
  daysOpened,
  presentOverride,
  classTeacherName,
  classTeacherSignature,
  headTeacherName,
  headTeacherSignature,
}) {
  const { student, rec, subjectRows, obtained, obtainable, percent, overallPosition, aggregate, promotionLabel } = data;
  const isJhs = isJhsClass(student.class_id);
  const className = DEFAULT_CLASSES.find((c) => c.id === student.class_id)?.name || student.class_id;
  const opened = Number(daysOpened) || 0;
  const present = presentOverride !== undefined ? presentOverride : Number(rec.attendance?.present) || 0;
  const attendancePct = opened ? ((present / opened) * 100).toFixed(0) : "—";

  const rows = subjectRows
    .map(
      (r) => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${escapeHtml(r.subject)}${isJhs && aggregate?.subjectsUsed?.includes(r.subject) ? ' <span style="color:#065f46;">*</span>' : ""}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? r.classScore : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? r.examScore : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;font-weight:600;">${r.hasData ? r.total : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData ? (isJhs ? r.jhsGrade : r.grade) : "—"}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:center;">${r.hasData && r.position ? ordinal(r.position) : "—"}</td>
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
      ${school.motto ? `<p style="color:#78716c;font-size:12px;font-style:italic;margin:2px 0;">"${escapeHtml(school.motto)}"</p>` : ""}
      <p style="font-weight:600;font-size:13px;margin-top:8px;">${term.toUpperCase()} END-OF-TERM REPORT — ${escapeHtml(year)}</p>
    </div>

    <table style="width:100%;font-size:13px;margin-bottom:16px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Name:</span> <strong>${escapeHtml(student.name)}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Class:</span> <strong>${escapeHtml(className)}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Gender:</span> <strong>${student.gender === "M" ? "Male" : "Female"}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Admission No.:</span> <strong>${escapeHtml(student.admission_no || "—")}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Number on Roll:</span> <strong>${totalStudents}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Attendance:</span> <strong>${present}/${opened || "—"} (${attendancePct}%)</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Position in class:</span> <strong>${overallPosition ? `${ordinal(overallPosition)} of ${totalStudents}` : "Not available"}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Promotion status:</span> <strong>${escapeHtml(promotionLabel)}</strong></td>
      </tr>
    </table>

    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:4px;">
      <thead>
        <tr style="background:#065f46;color:#fff;text-align:left;">
          <th style="padding:6px 8px;border:1px solid #065f46;">Subject</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Class Score</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Exam</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Total</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Grade</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Position</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Remark</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${isJhs ? `<p style="font-size:10px;color:#a8a29e;margin:0 0 16px 0;">* Subject counted toward the aggregate (4 core subjects + best 2 electives)</p>` : `<div style="margin-bottom:16px;"></div>`}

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

    <table style="width:100%;font-size:12px;margin-bottom:16px;">
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Conduct:</span> <strong>${escapeHtml(rec.conduct?.conduct || "—")}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Attitude:</span> <strong>${escapeHtml(rec.conduct?.attitude || "—")}</strong></td>
      </tr>
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Interest:</span> <strong>${escapeHtml(rec.conduct?.interest || "—")}</strong></td>
      </tr>
    </table>

    ${
      rec.remarks?.teacher || rec.remarks?.headteacher
        ? `<table style="width:100%;font-size:12px;margin-bottom:16px;">
      ${
        rec.remarks?.teacher
          ? `<tr><td style="padding:4px 0;color:#78716c;">Class Teacher's remark:</td></tr><tr><td style="padding:0 0 8px 0;">${escapeHtml(rec.remarks.teacher)}</td></tr>`
          : ""
      }
      ${
        rec.remarks?.headteacher
          ? `<tr><td style="padding:4px 0;color:#78716c;">Head Teacher's remark:</td></tr><tr><td style="padding:0 0 8px 0;">${escapeHtml(rec.remarks.headteacher)}</td></tr>`
          : ""
      }
    </table>`
        : ""
    }

    <table style="width:100%;font-size:11px;margin-top:24px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="width:50%;vertical-align:bottom;padding-right:12px;">
          <div style="height:36px;">${classTeacherSignature ? `<img src="${classTeacherSignature}" alt="Class Teacher's signature" style="height:34px;" />` : ""}</div>
          <div style="border-top:1px solid #a8a29e;padding-top:4px;">
            ${classTeacherName ? `<div style="font-weight:600;color:#44403c;">${escapeHtml(classTeacherName)}</div>` : ""}
            Class Teacher's Signature
          </div>
        </td>
        <td style="width:50%;vertical-align:bottom;padding-left:12px;">
          <div style="height:36px;">${headTeacherSignature ? `<img src="${headTeacherSignature}" alt="Head Teacher's signature" style="height:34px;" />` : ""}</div>
          <div style="border-top:1px solid #a8a29e;padding-top:4px;">
            ${headTeacherName ? `<div style="font-weight:600;color:#44403c;">${escapeHtml(headTeacherName)}</div>` : ""}
            Head Teacher's Signature
          </div>
        </td>
      </tr>
    </table>

    <p style="font-size:11px;color:#a8a29e;margin-top:16px;">
      Vacation date: ${school.vacation_date || "—"} &nbsp;•&nbsp; Next term begins: ${school.next_term_date || "—"}
    </p>
    <p style="font-size:9px;color:#d6d3d1;text-align:center;margin-top:16px;">Powered by HATRICK_BYTES TECHNOLOGIES</p>
  </div>`;
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function buildAnnouncementEmailHtml({ school, title, body, studentName }) {
  const paragraphs = String(body ?? "")
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

  return `
  <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#292524;">
    <div style="text-align:center;border-bottom:4px solid #fbbf24;padding-bottom:12px;margin-bottom:16px;">
      ${school.crest_url ? `<img src="${school.crest_url}" alt="Crest" style="height:48px;margin-bottom:6px;" />` : ""}
      <h1 style="color:#065f46;margin:4px 0;font-size:20px;">${escapeHtml(school.name)}</h1>
    </div>
    ${studentName ? `<p style="font-size:12px;color:#78716c;margin-bottom:4px;">Regarding: <strong>${escapeHtml(studentName)}</strong></p>` : ""}
    <h2 style="font-size:16px;color:#292524;margin:8px 0 12px 0;">${escapeHtml(title)}</h2>
    <div style="font-size:14px;line-height:1.5;">${paragraphs}</div>
    <p style="font-size:9px;color:#d6d3d1;text-align:center;margin-top:24px;">Powered by HATRICK_BYTES TECHNOLOGIES</p>
  </div>`;
}

export function buildFeeStatementEmailHtml({ school, student, className, term, year, feeItems, payments, owed, paid, balance }) {
  const itemRows = feeItems
    .map(
      (item) => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${escapeHtml(item.name)}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:right;">GHS ${Number(item.amount).toFixed(2)}</td>
    </tr>`
    )
    .join("");

  const paymentRows = payments.length
    ? payments
        .map(
          (p) => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${escapeHtml(p.paid_on)}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;">${escapeHtml(p.method)}${p.reference ? ` · ${escapeHtml(p.reference)}` : ""}</td>
      <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:right;">GHS ${Number(p.amount).toFixed(2)}</td>
    </tr>`
        )
        .join("")
    : `<tr><td colspan="3" style="padding:8px;border:1px solid #d6d3d1;text-align:center;color:#a8a29e;">No payments recorded yet</td></tr>`;

  const balanceColor = balance > 0 ? "#dc2626" : "#065f46";
  const balanceLabel = balance > 0 ? "Balance owed" : "Fully paid";

  return `
  <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#292524;">
    <div style="text-align:center;border-bottom:4px solid #fbbf24;padding-bottom:12px;margin-bottom:16px;">
      ${school.crest_url ? `<img src="${school.crest_url}" alt="Crest" style="height:56px;margin-bottom:6px;" />` : ""}
      <h1 style="color:#065f46;margin:4px 0;font-size:22px;">${escapeHtml(school.name)}</h1>
      ${school.address ? `<p style="color:#78716c;font-size:12px;margin:2px 0;">${escapeHtml(school.address)}</p>` : ""}
      <p style="font-weight:600;font-size:13px;margin-top:8px;">FEE STATEMENT — ${escapeHtml(term)}, ${escapeHtml(year)}</p>
    </div>

    <table style="width:100%;font-size:13px;margin-bottom:16px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:2px 0;"><span style="color:#78716c;">Pupil:</span> <strong>${escapeHtml(student.name)}</strong></td>
        <td style="padding:2px 0;"><span style="color:#78716c;">Class:</span> <strong>${escapeHtml(className)}</strong></td>
      </tr>
    </table>

    <p style="font-size:12px;color:#78716c;margin:0 0 6px 0;">Fee items for this term</p>
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:8px;">
      <thead>
        <tr style="background:#065f46;color:#fff;text-align:left;">
          <th style="padding:6px 8px;border:1px solid #065f46;">Item</th>
          <th style="padding:6px 8px;border:1px solid #065f46;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRows || `<tr><td colspan="2" style="padding:8px;border:1px solid #d6d3d1;text-align:center;color:#a8a29e;">No fee items set</td></tr>`}</tbody>
      <tfoot>
        <tr>
          <td style="padding:6px 8px;border:1px solid #d6d3d1;font-weight:600;">Total owed</td>
          <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:right;font-weight:600;">GHS ${owed.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>

    <p style="font-size:12px;color:#78716c;margin:16px 0 6px 0;">Payment history</p>
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
      <thead>
        <tr style="background:#065f46;color:#fff;text-align:left;">
          <th style="padding:6px 8px;border:1px solid #065f46;">Date</th>
          <th style="padding:6px 8px;border:1px solid #065f46;">Method</th>
          <th style="padding:6px 8px;border:1px solid #065f46;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${paymentRows}</tbody>
      <tfoot>
        <tr>
          <td colspan="2" style="padding:6px 8px;border:1px solid #d6d3d1;font-weight:600;">Total paid</td>
          <td style="padding:6px 8px;border:1px solid #d6d3d1;text-align:right;font-weight:600;">GHS ${paid.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>

    <table style="width:100%;font-size:13px;margin-bottom:16px;text-align:center;" cellpadding="10">
      <tr>
        <td style="background:${balance > 0 ? "#fef2f2" : "#ecfdf5"};border-radius:6px;">
          <strong style="color:${balanceColor};font-size:18px;">GHS ${Math.abs(balance).toFixed(2)}</strong><br/>
          <span style="color:#78716c;">${balanceLabel}</span>
        </td>
      </tr>
    </table>

    <p style="font-size:9px;color:#d6d3d1;text-align:center;margin-top:16px;">Powered by HATRICK_BYTES TECHNOLOGIES</p>
  </div>`;
}