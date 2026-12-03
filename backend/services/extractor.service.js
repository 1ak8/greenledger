const Upload = require("../models/Upload.model");
const Company = require("../models/Company.model");
const { analyzeFromFile, generateMockData } = require("./gemini.service");
const { validateExtraction } = require("./validate.service");
const { GEMINI_API_KEY, ALLOW_MOCK_UPLOADS } = require("../config/env");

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

// Models sometimes return a human label ("Energy Consumed") instead of the
// canonical field key. Map the common variants so a correct bill is not held
// back by a naming difference.
const FIELD_ALIASES = {
  electricity: "electricity_consumed",
  electricity_consumed: "electricity_consumed",
  electricity_usage: "electricity_consumed",
  energy: "electricity_consumed",
  energy_consumed: "electricity_consumed",
  energy_consumption: "electricity_consumed",
  power: "electricity_consumed",
  power_consumed: "electricity_consumed",
  power_consumption: "electricity_consumed",
  units: "electricity_consumed",
  units_consumed: "electricity_consumed",
  total_units: "electricity_consumed",
  kwh: "electricity_consumed",
  production: "production",
  output: "production",
  production_output: "production",
  produced: "production",
  diesel: "diesel",
  furnace_oil: "furnace_oil",
  natural_gas: "natural_gas",
  coal: "coal",
  pet_coke: "pet_coke",
  lpg: "lpg",
  biomass_briquette: "biomass_briquette",
};

function normaliseField(raw) {
  const key = String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (FIELD_ALIASES[key]) return FIELD_ALIASES[key];
  const stripped = key.replace(
    /_(consumed|consumption|used|usage|quantity|qty|total|units)$/,
    ""
  );
  return FIELD_ALIASES[stripped] || stripped;
}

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
  // fails, the document is held for review instead of inventing values. Mock
  // data is used only when ALLOW_MOCK_UPLOADS=true (offline demo), never on a
  // real deployment — an unverified file must not reach the baseline.
  const company = await Company.findById(companyId);
  const analysis = await analyzeFromFile(filePath, fileType);

  let rawItems = [];
  let aiFailure = false;
  if (analysis) {
    rawItems = analysis.items;
  } else if (!GEMINI_API_KEY && ALLOW_MOCK_UPLOADS) {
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
      field: normaliseField(item.field),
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
        reason: GEMINI_API_KEY
          ? "The AI could not read this file. Retry or enter the value by hand."
          : "AI verification is not configured on this server, so this file was held back.",
        issues: [
          GEMINI_API_KEY
            ? "AI analysis failed: the document was not processed. No value was added to the baseline."
            : "AI verification is unavailable. No value was added to the baseline.",
        ],
        detectedType: fileType,
        engine: GEMINI_API_KEY ? "ai" : "config",
        confidence: 0,
      }
    : validateExtraction({
        items: extractedData,
        fileType,
        originalName,
        ai: analysis,
        company,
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
