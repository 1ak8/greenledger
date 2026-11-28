const Upload = require("../models/Upload.model");
const { extractFromFile, analyzeFromFile } = require("./gemini.service");
const { validateExtraction } = require("./validate.service");

const UNIT_MAP = {
  kwh: "kWh",
  mwh: "kWh",
  litre: "litre",
  liter: "litre",
  litres: "litre",
  liters: "litre",
  l: "litre",
  kg: "kg",
  kilogram: "kg",
  tonne: "tonnes",
  tonnes: "tonnes",
  ton: "tonnes",
  mt: "tonnes",
  m3: "m3",
  scf: "SCF",
  scm: "m3",
};

const CONVERSION = {
  mwh_to_kwh: 1000,
  scf_to_m3: 0.02832,
};

function normaliseUnit(value, rawUnit) {
  const key = rawUnit.toLowerCase().trim();
  const unit = UNIT_MAP[key] || rawUnit;

  if (key === "mwh") return { value: value * CONVERSION.mwh_to_kwh, unit: "kWh" };
  if (key === "scf") return { value: value * CONVERSION.scf_to_m3, unit: "m3" };

  return { value, unit };
}

async function processUpload(companyId, fileType, filePath, originalName) {
  // Prefer the analysis call: it returns items AND a verdict on whether the
  // document is readable and belongs in this slot. Falls back to plain
  // extraction (or mock data) when Gemini is not configured.
  const analysis = await analyzeFromFile(filePath, fileType);
  const rawItems = analysis
    ? analysis.items
    : await extractFromFile(filePath, fileType);

  const extractedData = rawItems.map((item) => {
    const norm = normaliseUnit(item.value, item.unit);
    return {
      field: item.field,
      value: norm.value,
      unit: norm.unit,
      period: item.period || "",
      sourceDoc: originalName,
      confidence: 0.9,
      manualOverride: false,
    };
  });

  const validation = validateExtraction({
    items: extractedData,
    fileType,
    originalName,
    ai: analysis,
  });

  const upload = await Upload.create({
    companyId,
    fileType,
    originalName,
    filePath,
    extractedData,
    validation,
    status:
      validation.status === "needs_review"
        ? "needs_review"
        : extractedData.length > 0
          ? "extracted"
          : "failed",
  });

  return upload;
}

module.exports = { processUpload, normaliseUnit };
