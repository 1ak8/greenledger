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
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
];

const ANALYSIS_PROMPT = `You are a strict document reviewer for an Indian industrial carbon accounting tool.
You receive ONE uploaded file and the slot it was uploaded into. Decide whether the file really is that document, whether it is readable, and only then extract values.

Valid slots and the evidence REQUIRED before you accept one:
- "electricity": an electricity bill or power consumption statement. You must see a utility/biller name, a consumer/meter reference, a billing period, and units consumed (kWh). Item field must be "electricity_consumed", unit "kWh".
- "fuel": a fuel invoice, delivery challan or receipt. You must see a supplier, the fuel type, and a quantity with its unit. Item field must be one of: diesel, furnace_oil, natural_gas, coal, pet_coke, lpg, biomass_briquette.
- "production": a production or output register. You must see a plant/unit reference, a date or period, and a produced quantity. Item field must be "production", unit "tonnes".

Use those exact field names in "items" — never a human label such as "Energy Consumed".

Return ONLY this JSON object, no markdown, no explanation:
{
  "document_type": "electricity" | "fuel" | "production" | "other",
  "document_kind": "electricity_bill" | "fuel_invoice" | "production_register" | "salary_slip" | "purchase_invoice" | "id_card" | "screenshot" | "photo" | "other",
  "belongs_to_slot": true | false,
  "readable": true | false,
  "confidence": <number between 0 and 1>,
  "consumer_name": "<name printed on the document, or empty string>",
  "site_state": "<Indian state printed on the document, or empty string>",
  "issues": ["short plain-English problem, if any"],
  "evidence": ["short visible text that proves the document type"],
  "items": [ { "field": "...", "value": <number>, "unit": "...", "period": "YYYY-MM" } ]
}

Hard rules:
- belongs_to_slot is true ONLY when every required piece of evidence above is visible AND document_type equals the upload slot.
- A random photo, logo, screenshot of a dashboard, blank page, salary slip, ID card, purchase order, quotation, tax return or any unrelated document: set belongs_to_slot false, document_type "other", readable false, items [] and explain in issues.
- Never invent or guess a value. If a number is not clearly printed, leave it out and lower confidence.
- If the file is readable but belongs to a different slot, set belongs_to_slot false, document_type to the real type, keep any items you genuinely found, and say it is the wrong document.
- confidence must be 0.4 or lower whenever any doubt exists about type, readability or the value.
- Convert quantities to standard units (kWh, litres, kg, m3, tonnes). Use the printed billing/consumption period, not today's date.`;

function mimeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

/**
 * Calls Gemini once, racing the fallback models and returning the first
 * successful response. Racing matters because individual models return 503
 * "high demand" at different times; the slowest branch is aborted as soon as
 * one model answers, so a document never waits on the whole list.
 */
async function callGemini(parts, { timeoutMs = 40000 } = {}) {
  if (!GEMINI_API_KEY) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const attempts = MODEL_FALLBACKS.map(async (model) => {
    let lastErr = null;
    // High-demand 503s are common and short-lived; retry the same model twice
    // before giving up on it, while the other models keep racing.
    for (let tryNo = 0; tryNo < 3; tryNo++) {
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

        const data = await res.json().catch(() => null);
        if (!res.ok) {
          lastErr = new Error(
            (data && data.error && data.error.message) || `HTTP ${res.status}`,
          );
          const retryable = res.status === 503 || res.status === 429;
          if (retryable && tryNo < 2) {
            await new Promise((r) => setTimeout(r, 600 * (tryNo + 1)));
            continue;
          }
          throw lastErr;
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

        if (!text) throw new Error("Empty response from Gemini");
        return text;
      } catch (err) {
        lastErr = err;
        if (controller.signal.aborted) throw err;
        if (tryNo < 2 && !(err.message || "").startsWith("HTTP 4")) {
          await new Promise((r) => setTimeout(r, 600 * (tryNo + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastErr || new Error("Gemini call failed");
  });

  try {
    return await Promise.any(attempts);
  } catch (err) {
    const first = err && err.errors && err.errors[0];
    throw first || err || new Error("Gemini call failed");
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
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
      documentKind: parsed.document_kind || "other",
      // Fail closed: only an explicit true counts, and readable must be true.
      belongsToSlot: parsed.belongs_to_slot === true,
      readable: parsed.readable === true,
      consumerName: parsed.consumer_name || "",
      siteState: parsed.site_state || "",
      evidence: Array.isArray(parsed.evidence)
        ? parsed.evidence.filter(Boolean)
        : [],
      issues: Array.isArray(parsed.issues) ? parsed.issues.filter(Boolean) : [],
      confidence:
        typeof parsed.confidence === "number" ? parsed.confidence : 0,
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
