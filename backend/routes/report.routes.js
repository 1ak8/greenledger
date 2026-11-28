const express = require("express");
const router = express.Router();
const { generateReport } = require("../services/pdf.service");
const Company = require("../models/Company.model");
const Baseline = require("../models/Baseline.model");
const Simulation = require("../models/Simulation.model");
const Report = require("../models/Report.model");
const User = require("../models/User.model");
const { resolveCompanyId } = require("../services/companyResolver");
const { requireAuth } = require("../middleware/auth");
const {
  isEmailConfigured,
  sendReportEmail,
} = require("../services/email.service");
const path = require("path");
const fs = require("fs");

router.post("/", async (req, res, next) => {
  try {
    let { companyId, baselineId, simulationId } = req.body;
    companyId = await resolveCompanyId(companyId);

    const company = await Company.findById(companyId);
    const baseline = await Baseline.findById(baselineId);
    const simulation = await Simulation.findById(simulationId);

    if (!company || !baseline || !simulation) {
      return res.status(404).json({ error: "Company, baseline, or simulation not found" });
    }

    const { report, html } = await generateReport(company, baseline, simulation);
    res.json({ report, html });
  } catch (err) {
    next(err);
  }
});

router.get("/email/status", requireAuth, (req, res) => {
  res.json({ configured: isEmailConfigured() });
});

/**
 * Emails the generated report to the signed-in user's own account email.
 * The recipient is always taken from the verified token — never from the body.
 */
router.post("/:id/email", requireAuth, async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: "Report not found" });

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ error: "Please sign in again to send the report." });
    }

    if (String(report.companyId) !== String(user.companyId)) {
      return res
        .status(403)
        .json({ error: "This report belongs to a different workspace." });
    }

    const [company, baseline, simulation] = await Promise.all([
      Company.findById(report.companyId),
      report.baselineId ? Baseline.findById(report.baselineId) : null,
      report.simulationId ? Simulation.findById(report.simulationId) : null,
    ]);

    if (!company || !baseline || !simulation) {
      return res
        .status(409)
        .json({ error: "Report data is incomplete. Please regenerate the report." });
    }

    const result = await sendReportEmail({
      user,
      company,
      baseline,
      simulation,
      report,
    });

    res.json({
      sent: true,
      to: user.email,
      messageId: result.messageId,
      attachment: result.attachment,
      attachmentName: result.attachmentName,
      mode: result.mode,
      previewUrl: result.previewUrl,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:companyId", async (req, res, next) => {
  try {
    const cId = await resolveCompanyId(req.params.companyId);
    const reports = await Report.find({ companyId: cId }).sort({ createdAt: -1 });
    res.json(reports);
  } catch (err) {
    next(err);
  }
});

router.get("/download/:id", async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: "Report not found" });

    // If PDF is still rendering in the background, poll for up to 3.5s before falling back
    let file = report.pdfPath;
    if (!file || !fs.existsSync(file)) {
      for (let attempt = 0; attempt < 7; attempt++) {
        await new Promise((r) => setTimeout(r, 500));
        const updated = await Report.findById(req.params.id);
        if (updated && updated.pdfPath && fs.existsSync(updated.pdfPath)) {
          file = updated.pdfPath;
          break;
        }
      }
    }

    // Final fallback to HTML if PDF isn't finished
    if (!file || !fs.existsSync(file)) {
      file = report.htmlPath;
    }

    if (!file || !fs.existsSync(file)) {
      return res.status(404).json({ error: "File not found" });
    }

    const isPdf = file.toLowerCase().endsWith(".pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="GreenLedger-Report${isPdf ? ".pdf" : ".html"}"`
    );
    res.sendFile(path.resolve(file));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
