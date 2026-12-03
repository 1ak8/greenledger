const Upload = require("../models/Upload.model");
const { analyzeFromFile, generateMockData } = require("./gemini.service");
const { validateExtraction } = require("./validate.service");
const { GEMINI_API_KEY } = require("../config/env");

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
  // One analysis call only. It returns the items plus a verdict on whether the
  // document is readable and belongs in this slot. If Gemini is configured but
  // fails, the document is held for review instead of inventing values; mock
  // data is used only when no API key is configured at all (offline demo).
  const analysis = await analyzeFromFile(filePath, fileType);

  let rawItems = [];
  let aiFailure = false;
  if (analysis) {
    rawItems = analysis.items;
  } else if (!GEMINI_API_KEY) {
    rawItems = generateMockData(fileType);
  } else {
    aiFailure = true;
  }

  const docConfidence =
    analysis && typeof analysis.confidence === "number"
      ? Math.min(1, Math.max(0, analysis.confidence))
      : 0.9;

  const extractedData = rawItems.map((item) => {
    const norm = normaliseUnit(item.value, item.unit);
    return {
      field: item.field,
      value: norm.value,
      unit: norm.unit,
      period: item.period || "",
      sourceDoc: originalName,
      confidence: docConfidence,
      manualOverride: false,
    };
  });

  const validation = aiFailure
    ? {
        status: "needs_review",
        code: "ai_unavailable",
        reason: "The AI could not read this file. Retry or enter the value by hand.",
        issues: [
          "AI analysis failed: the document was not processed. No value was added to the baseline.",
        ],
        detectedType: fileType,
        engine: "ai",
        confidence: 0,
      }
    : validateExtraction({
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
