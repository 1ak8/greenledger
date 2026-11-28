const { GEMINI_API_KEY } = require("../config/env");
const fs = require("fs");
const path = require("path");

/**
 * Gemini access via the REST API.
 *
 * We talk to generativelanguage.googleapis.com directly (Node 22 has global
 * fetch) instead of the legacy SDK, because AI Studio now issues auth keys and
 * rolls model names forward regularly. A small fallback list keeps the demo
 * working even if one model is busy or retired.
 */
const MODEL_FALLBACKS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
];

const ANALYSIS_PROMPT = `You are a strict document reviewer for an Indian industrial carbon accounting tool.
You receive ONE uploaded document and the slot it was uploaded into, and you must decide whether the document truly belongs in that slot, whether it is readable, and extract its values.

Valid slots:
- "electricity": an electricity bill / power consumption statement -> field "electricity_consumed", unit kWh
- "fuel": a fuel invoice or receipt -> fields: diesel, furnace_oil, natural_gas, coal, pet_coke, lpg, biomass_briquette
- "production": a production / output register -> field "production", unit tonnes

Return ONLY this JSON object, no markdown, no explanation:
{
  "document_type": "electricity" | "fuel" | "production" | "other",
  "readable": true | false,
  "confidence": <number between 0 and 1>,
  "issues": ["short plain-English problem, if any"],
  "items": [ { "field": "...", "value": <number>, "unit": "...", "period": "YYYY-MM" } ]
}

Rules:
- If the document is clearly NOT one of the three slots (a salary slip, an unrelated purchase invoice, a blank page, a photo of something else), set document_type "other", readable false, items [] and explain in issues.
- If it is readable but its real type differs from the expected slot, set document_type to the real type, keep the items you found, and add an issue saying it is the wrong document for this slot.
- If a value is missing, negative or physically implausible for the field, add an issue.
- If the text cannot be read at all, set readable false and items [].
- Convert quantities to standard units (kWh, litres, kg, m3, tonnes). If a period is unclear, use the document date.`;

function mimeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

/**
 * Calls Gemini once, walking the model fallback list. Returns the text of the
 * first successful response, or throws if every model fails.
 */
async function callGemini(parts, { timeoutMs = 45000 } = {}) {
  if (!GEMINI_API_KEY) return null;
  let lastErr = null;

  for (const model of MODEL_FALLBACKS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
          signal: controller.signal,
        },
      );
      clearTimeout(timer);

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        lastErr = new Error(
          (data && data.error && data.error.message) || `HTTP ${res.status}`,
        );
        continue;
      }

      const text = (
        (data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts) ||
        []
      )
        .map((p) => p.text || "")
        .join("");

      if (text) return text;
      lastErr = new Error("Empty response from Gemini");
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }

  throw lastErr || new Error("Gemini call failed");
}

async function extractFromFile(filePath, fileType) {
  const analysis = await analyzeFromFile(filePath, fileType);
  if (analysis) return analysis.items;
  return generateMockData(fileType);
}

/**
 * Reads a file with Gemini and returns both the extracted items and an explicit
 * verdict on whether the document is readable and belongs in the given slot.
 * Returns null when no API key is configured or the call fails, so callers can
 * fall back to the rule-based detector.
 */
async function analyzeFromFile(filePath, fileType) {
  if (!GEMINI_API_KEY) return null;

  try {
    const base64 = fs.readFileSync(filePath).toString("base64");
    const text = await callGemini([
      { text: ANALYSIS_PROMPT + `\n\nUpload slot hint: ${fileType}` },
      { inlineData: { data: base64, mimeType: mimeFor(filePath) } },
    ]);
    if (!text) return null;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      detectedType: parsed.document_type || "other",
      readable: parsed.readable !== false,
      issues: Array.isArray(parsed.issues) ? parsed.issues.filter(Boolean) : [],
      confidence:
        typeof parsed.confidence === "number" ? parsed.confidence : 0.8,
    };
  } catch (err) {
    console.error("Gemini analysis error:", err.message);
    return null;
  }
}

function generateMockData(fileType) {
  const now = new Date();
  const thisPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevPeriod = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;

  switch (fileType) {
    case "electricity":
      return [
        { field: "electricity_consumed", value: 785675, unit: "kWh", period: thisPeriod },
        { field: "electricity_consumed", value: 785675, unit: "kWh", period: prevPeriod },
      ];
    case "fuel":
      return [
        { field: "coal", value: 108333, unit: "kg", period: thisPeriod },
        { field: "coal", value: 108333, unit: "kg", period: prevPeriod },
        { field: "diesel", value: 8000, unit: "litre", period: thisPeriod },
        { field: "diesel", value: 8000, unit: "litre", period: prevPeriod },
      ];
    case "production":
      return [
        { field: "production", value: 1500, unit: "tonnes", period: thisPeriod },
        { field: "production", value: 1500, unit: "tonnes", period: prevPeriod },
      ];
    default:
      return [];
  }
}

module.exports = { extractFromFile, analyzeFromFile, generateMockData, callGemini };
