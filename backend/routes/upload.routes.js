const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { UPLOAD_DIR, MAX_UPLOAD_MB } = require("../config/env");
const { processUpload } = require("../services/extractor.service");
const { computeBaseline } = require("../services/emissions.service");
const Upload = require("../models/Upload.model");
const { resolveCompanyId } = require("../services/companyResolver");

const uploadDir = path.resolve(UPLOAD_DIR);
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_TYPES = new Set(["electricity", "fuel", "production"]);
const ALLOWED_EXT = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
});

router.post("/", upload.single("file"), async (req, res, next) => {
  try {
    let { companyId, fileType } = req.body;
    if (!companyId || !fileType) return res.status(400).json({ error: "companyId and fileType required" });

    if (!ALLOWED_TYPES.has(fileType)) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: "Unknown document type." });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No file received." });
    }
    const ext = path.extname(req.file.originalname || "").toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res
        .status(400)
        .json({ error: "Only PDF, PNG, JPG or WEBP documents are accepted." });
    }

    companyId = await resolveCompanyId(companyId);
    const result = await processUpload(companyId, fileType, req.file.path, req.file.originalname);
    // Keep the overview live: any accepted document immediately refreshes the
    // baseline instead of waiting for a separate "build baseline" click. Wait
    // for it so the next screen can never read the previous baseline.
    await computeBaseline(companyId).catch((err) =>
      console.error("Baseline refresh after upload failed:", err.message),
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get("/:companyId", async (req, res, next) => {
  try {
    const cId = await resolveCompanyId(req.params.companyId);
    const uploads = await Upload.find({ companyId: cId }).sort({ createdAt: -1 });
    res.json(uploads);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const doc = await Upload.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Upload not found" });

    if (req.body.extractedData) {
      doc.extractedData = req.body.extractedData;
      doc.status = "reviewed";
    }
    // A manual correction clears the "needs review" flag.
    if (req.body.validation) {
      doc.validation = req.body.validation;
    }
    await doc.save();
    // A manual correction changes what belongs in the baseline, so refresh it.
    await computeBaseline(doc.companyId).catch((err) =>
      console.error("Baseline refresh after edit failed:", err.message),
    );
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const doc = await Upload.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Upload not found" });
    const companyId = doc.companyId;
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      try {
        fs.unlinkSync(doc.filePath);
      } catch (err) {
        console.error("Could not delete upload file:", err.message);
      }
    }
    await Upload.deleteOne({ _id: doc._id });
    // Removing a document changes what belongs in the baseline, so refresh it.
    await computeBaseline(companyId).catch((err) =>
      console.error("Baseline refresh after delete failed:", err.message),
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
