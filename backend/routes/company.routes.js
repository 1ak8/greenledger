const express = require("express");
const router = express.Router();
const Company = require("../models/Company.model");
const Upload = require("../models/Upload.model");
const { ensureDemoWorkspace } = require("../services/demo.service");
const { computeBaseline } = require("../services/emissions.service");

router.get("/demo", async (req, res, next) => {
  try {
    res.json(await ensureDemoWorkspace());
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const company = await Company.create(req.body);
    res.status(201).json(company);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: "Company not found" });
    res.json(company);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const company = await Company.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!company) return res.status(404).json({ error: "Company not found" });

    // State, sector, output and export share all feed the baseline, so an edit
    // must refresh the figures before the next screen reads them. Skip when the
    // plant has no accepted documents yet — there is nothing to recompute.
    const acceptedDocs = await Upload.countDocuments({
      companyId: company._id,
      status: { $in: ["extracted", "reviewed"] },
    });
    if (acceptedDocs > 0) {
      await computeBaseline(company._id).catch((err) =>
        console.error("Baseline refresh after profile edit failed:", err.message)
      );
    }

    res.json(company);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
