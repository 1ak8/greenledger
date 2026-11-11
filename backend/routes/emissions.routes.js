const express = require("express");
const router = express.Router();
const { computeBaseline } = require("../services/emissions.service");
const Baseline = require("../models/Baseline.model");
const { resolveCompanyId } = require("../services/companyResolver");

router.post("/:companyId", async (req, res, next) => {
  try {
    const cId = await resolveCompanyId(req.params.companyId);
    const baseline = await computeBaseline(cId);
    res.json(baseline);
  } catch (err) {
    next(err);
  }
});

router.get("/:companyId", async (req, res, next) => {
  try {
    const cId = await resolveCompanyId(req.params.companyId);
    const baseline = await Baseline.findOne({ companyId: cId }).sort({ createdAt: -1 });
    if (!baseline) return res.status(404).json({ error: "Baseline not found" });
    res.json(baseline);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
