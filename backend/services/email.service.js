const path = require("path");
const fs = require("fs");
const nodemailer = require("nodemailer");
const env = require("../config/env");
const Report = require("../models/Report.model");

/**
 * Report delivery over SMTP (Gmail App Password works out of the box).
 * Every recipient is the authenticated user's own login email — callers never
 * pass an arbitrary address.
 */

let cachedTransporter = null;
let cachedPreview = null;

function isEmailConfigured() {
  return Boolean(env.SMTP_USER && env.SMTP_PASS);
}

function getTransporter() {
  if (!isEmailConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  cachedTransporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      // Google shows App Passwords in 4 groups; SMTP expects them without spaces.
      pass: /gmail\.com$/i.test(env.SMTP_HOST)
        ? env.SMTP_PASS.replace(/\s+/g, "")
        : env.SMTP_PASS,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });

  return cachedTransporter;
}

/**
 * Real SMTP when configured. Otherwise (development only) an Ethereal test
 * inbox so the full pipeline stays demonstrable — preview link, no delivery.
 */
async function getMailTransport() {
  if (isEmailConfigured()) {
    return { transport: getTransporter(), mode: "smtp" };
  }

  if (!env.EMAIL_DEV_FALLBACK) return null;

  if (!cachedPreview) {
    const account = await nodemailer.createTestAccount();
    const transport = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: { user: account.user, pass: account.pass },
    });
    cachedPreview = { transport, from: `Green Ledger <${account.user}>` };
  }

  return {
    transport: cachedPreview.transport,
    mode: "preview",
    from: cachedPreview.from,
  };
}

function formatINR(num) {
  const n = Number(num) || 0;
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${n}`;
}

function formatTonnes(num) {
  return `${(Number(num) || 0).toLocaleString("en-IN")} tCO₂e`;
}

function safeSlug(value) {
  return String(value || "company")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Waits briefly for the background PDF render, then falls back to the HTML file. */
async function resolveAttachment(report) {
  let file = report.pdfPath;
  let kind = "pdf";

  if (!file || !fs.existsSync(file)) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const updated = await Report.findById(report._id);
      if (updated && updated.pdfPath && fs.existsSync(updated.pdfPath)) {
        file = updated.pdfPath;
        break;
      }
    }
  }

  if (!file || !fs.existsSync(file)) {
    file = report.htmlPath;
    kind = "html";
  }

  if (!file || !fs.existsSync(file)) return null;
  return { path: path.resolve(file), kind };
}

function buildEmailHtml({ user, company, baseline, simulation, attachmentKind }) {
  const topInterventions = (simulation.selectedInterventions || [])
    .slice(0, 5)
    .map(
      (item) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e5eaf2;font-size:13px;color:#0f172a;">${item.name}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5eaf2;font-size:13px;color:#0f172a;text-align:right;white-space:nowrap;">${formatINR(item.capex)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5eaf2;font-size:13px;color:#0f172a;text-align:right;white-space:nowrap;">${item.co2Abated} t</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5eaf2;font-size:13px;color:#0f172a;text-align:right;white-space:nowrap;">${item.payback} yrs</td>
        </tr>`
    )
    .join("");

  const sector = String(company.sector || "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Green Ledger Report — ${company.name}</title>
</head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border:1px solid #dbe3ee;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:22px 26px;border-bottom:1px solid #e5eaf2;">
              <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">Green Ledger</div>
              <div style="margin-top:3px;font-size:9px;font-weight:700;letter-spacing:0.16em;color:#64748b;">CARBON INTELLIGENCE</div>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 26px 8px;">
              <div style="font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#64748b;">Green Ledger Report · FY 2026–27</div>
              <h1 style="margin:8px 0 0;font-size:23px;line-height:1.2;letter-spacing:-0.02em;color:#0f172a;">${company.name}</h1>
              <p style="margin:5px 0 0;font-size:13px;color:#475569;">${sector} · ${company.state}</p>
              <p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#334155;">
                Hi ${user.name || "there"}, your carbon baseline, CBAM exposure and ranked investment plan are attached as a ${attachmentKind === "pdf" ? "PDF" : "print-ready HTML document"}.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 26px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbe3ee;border-radius:10px;overflow:hidden;">
                <tr>
                  <td style="padding:14px 16px;background:#f8fafc;border-bottom:1px solid #e5eaf2;width:50%;">
                    <div style="font-size:11px;color:#64748b;">Annual emissions</div>
                    <div style="margin-top:3px;font-size:19px;font-weight:700;color:#0f172a;">${formatTonnes(baseline.totalEmissions)}</div>
                  </td>
                  <td style="padding:14px 16px;background:#f8fafc;border-bottom:1px solid #e5eaf2;border-left:1px solid #e5eaf2;">
                    <div style="font-size:11px;color:#64748b;">Carbon intensity</div>
                    <div style="margin-top:3px;font-size:19px;font-weight:700;color:#0f172a;">${baseline.carbonIntensity} tCO₂e/t</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:11px;color:#64748b;">CBAM exposure</div>
                    <div style="margin-top:3px;font-size:19px;font-weight:700;color:#b45309;">${formatINR(baseline.cbamExposure)}/yr</div>
                  </td>
                  <td style="padding:14px 16px;border-left:1px solid #e5eaf2;">
                    <div style="font-size:11px;color:#64748b;">Abatement potential</div>
                    <div style="margin-top:3px;font-size:19px;font-weight:700;color:#15803d;">${Number(simulation.totalAbatement).toLocaleString("en-IN")} t/yr</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:22px 26px 0;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#475569;">Recommended portfolio</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;border:1px solid #dbe3ee;border-radius:10px;overflow:hidden;">
                <tr style="background:#edf2f7;">
                  <th style="padding:9px 12px;text-align:left;font-size:11px;font-weight:600;color:#475569;">Measure</th>
                  <th style="padding:9px 12px;text-align:right;font-size:11px;font-weight:600;color:#475569;">CAPEX</th>
                  <th style="padding:9px 12px;text-align:right;font-size:11px;font-weight:600;color:#475569;">Abated</th>
                  <th style="padding:9px 12px;text-align:right;font-size:11px;font-weight:600;color:#475569;">Payback</th>
                </tr>
                ${topInterventions || `<tr><td colspan="4" style="padding:12px;font-size:13px;color:#64748b;">Portfolio details are in the attached report.</td></tr>`}
              </table>
              <p style="margin:12px 0 0;font-size:13px;color:#475569;">
                Total capital <strong style="color:#0f172a;">${formatINR(simulation.totalCapex)}</strong> ·
                Annual savings <strong style="color:#15803d;">${formatINR(simulation.totalSavings)}</strong> ·
                Blended payback <strong style="color:#b45309;">${simulation.blendedPayback} yrs</strong>
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:22px 26px 0;">
              <div style="padding:13px 15px;background:#fffbeb;border-left:3px solid #d97706;border-radius:4px;font-size:12px;line-height:1.6;color:#7c5a23;">
                <strong>Evidence trail, not a verification opinion.</strong> Every figure in the attached document is traceable to its source document and published emission factor. Final assurance remains with an accredited third-party verifier.
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 26px 26px;">
              <a href="${env.APP_URL}" style="display:inline-block;padding:10px 16px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">Open Green Ledger</a>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 26px;border-top:1px solid #e5eaf2;background:#fbfcfe;">
              <p style="margin:0;font-size:11px;color:#64748b;">Sent to ${user.email} because this is the email on your Green Ledger account.</p>
              <p style="margin:5px 0 0;font-size:11px;color:#94a3b8;">Green Ledger · Carbon intelligence for Indian manufacturers</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendReportEmail({ user, company, baseline, simulation, report }) {
  const mailer = await getMailTransport();
  if (!mailer) {
    const err = new Error(
      "Email delivery is not configured yet. Add SMTP_USER and SMTP_PASS to the backend .env."
    );
    err.status = 503;
    err.code = "EMAIL_NOT_CONFIGURED";
    throw err;
  }

  const attachment = await resolveAttachment(report);
  if (!attachment) {
    const err = new Error("The report file is not ready yet. Please regenerate and try again.");
    err.status = 409;
    err.code = "REPORT_FILE_MISSING";
    throw err;
  }

  const attachmentName = `GreenLedger-${safeSlug(company.name)}-Report.${attachment.kind}`;

  const info = await mailer.transport.sendMail({
    from: env.MAIL_FROM || mailer.from || `Green Ledger <${env.SMTP_USER}>`,
    to: user.email,
    subject: `Green Ledger report — ${company.name} (FY 2026–27)`,
    text: [
      `Hi ${user.name || "there"},`,
      "",
      `Your Green Ledger report for ${company.name} is attached.`,
      `Emissions: ${formatTonnes(baseline.totalEmissions)}`,
      `Intensity: ${baseline.carbonIntensity} tCO2e/t`,
      `CBAM exposure: ${formatINR(baseline.cbamExposure)}/yr`,
      `Abatement potential: ${simulation.totalAbatement} tCO2e/yr`,
      "",
      "Evidence trail, not a verification opinion.",
      `Sent to ${user.email} because this is the email on your Green Ledger account.`,
    ].join("\n"),
    html: buildEmailHtml({
      user,
      company,
      baseline,
      simulation,
      attachmentKind: attachment.kind,
    }),
    attachments: [
      {
        filename: attachmentName,
        path: attachment.path,
        contentType:
          attachment.kind === "pdf" ? "application/pdf" : "text/html",
      },
    ],
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
    attachment: attachment.kind,
    attachmentName,
    mode: mailer.mode,
    previewUrl:
      mailer.mode === "preview"
        ? nodemailer.getTestMessageUrl(info) || undefined
        : undefined,
  };
}

module.exports = {
  isEmailConfigured,
  sendReportEmail,
};
