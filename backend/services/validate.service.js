/**
 * Wrong-document detection.
 *
 * Combines an optional AI verdict (from Gemini) with a rule-based check so the
 * detector still works when no API key is configured. The output drives the
 * "needs review" state on an upload and the manual-entry form in the UI.
 */

const EXPECTED_FIELDS = {
  electricity: ["electricity_consumed"],
  fuel: [
    "diesel",
    "furnace_oil",
    "natural_gas",
    "coal",
    "pet_coke",
    "lpg",
    "biomass_briquette",
  ],
  production: ["production"],
};

// Loose upper bounds per field, per line item. Values above these are almost
// always a mis-read or a wrong document.
const MAX_VALUE = {
  electricity_consumed: 5000000, // kWh
  production: 5000000, // tonnes
  diesel: 5000000,
  furnace_oil: 5000000,
  natural_gas: 50000000,
  coal: 50000000,
  pet_coke: 50000000,
  lpg: 5000000,
  biomass_briquette: 50000000,
};

// Filename keywords used to sanity-check the slot a file was uploaded into.
const SLOT_HINTS = {
  electricity: ["electric", "power", "kwh", "energy", "bill", "meter"],
  fuel: [
    "fuel",
    "diesel",
    "coal",
    "gas",
    "pet",
    "coke",
    "lpg",
    "furnace",
    "invoice",
  ],
  production: ["production", "output", "register", "batch", "produce"],
};

// Filenames that are almost never a utility document.
const OFF_TOPIC_HINTS = [
  "salary",
  "payslip",
  "pay slip",
  "pan card",
  "aadhaar",
  "aadhar",
  "resume",
  "gst return",
  "gstr",
  "rent",
  "leave",
  "attendance",
  "photo",
  "selfie",
  "quotation",
  "purchase order",
];

const clean = (s) => String(s || "").toLowerCase();

function hintsMatch(name, list) {
  return list.some((h) => name.includes(h));
}

/**
 * @param {object} args
 * @param {Array}  args.items        Normalised extracted items.
 * @param {string} args.fileType     Slot the file was uploaded into.
 * @param {string} args.originalName Original filename.
 * @param {object|null} args.ai      Gemini verdict, when available.
 * @returns {{status, code, reason, issues, detectedType, engine, confidence}}
 */
function validateExtraction({ items, fileType, originalName, ai }) {
  const expected = EXPECTED_FIELDS[fileType] || [];
  const name = clean(originalName);
  const issues = [];

  let code = null;
  let reason = "";
  let detectedType = ai?.detectedType || fileType;
  let engine = ai ? "ai" : "rules";
  let confidence = ai?.confidence ?? 0.9;

  const matching = items.filter((i) => expected.includes(i.field));

  // ---- AI verdict first: it can actually see the document --------------
  if (ai) {
    if (!ai.readable) {
      code = "unreadable";
      reason = "The AI could not read any usable value from this document.";
    } else if (
      ai.detectedType &&
      ai.detectedType !== "other" &&
      ai.detectedType !== fileType
    ) {
      code = "mismatch";
      reason = `This looks like a ${ai.detectedType} document, not ${fileType}.`;
    } else if (ai.detectedType === "other") {
      code = "mismatch";
      reason = "This does not look like a utility or production document.";
    }
    issues.push(...(ai.issues || []));
  }

  // ---- Rule-based checks run regardless (belt and braces) --------------
  if (!code) {
    if (items.length === 0) {
      code = "unreadable";
      reason = "No value could be read from this document.";
    } else if (matching.length === 0) {
      code = "mismatch";
      reason = `None of the figures match a ${fileType} document.`;
    }
  }
  if (!code && matching.length === 0) {
    code = "missing_field";
    reason = `The expected ${expected[0] || "value"} field is missing.`;
  }

  // Out-of-range values.
  if (!code) {
    for (const item of matching) {
      const max = MAX_VALUE[item.field];
      if (!(item.value > 0)) {
        code = "out_of_range";
        reason = `${item.field} reads ${item.value}, which cannot be right.`;
        break;
      }
      if (max && item.value > max) {
        code = "out_of_range";
        reason = `${item.field} of ${item.value} is implausibly large.`;
        break;
      }
    }
  }

  // Filename cross-check, only when the content check passed.
  if (!code) {
    if (hintsMatch(name, OFF_TOPIC_HINTS)) {
      code = "mismatch";
      reason = "The filename suggests this is not a utility document.";
    } else {
      const otherSlots = Object.keys(SLOT_HINTS).filter((s) => s !== fileType);
      const looksLikeOther = otherSlots.find((s) =>
        hintsMatch(name, SLOT_HINTS[s]),
      );
      if (looksLikeOther && !hintsMatch(name, SLOT_HINTS[fileType])) {
        code = "mismatch";
        detectedType = looksLikeOther;
        reason = `The filename suggests this is a ${looksLikeOther} document.`;
        engine = ai ? engine : "rules";
      }
    }
  }

  if (code) {
    const label =
      code === "unreadable"
        ? "Value could not be read"
        : code === "mismatch"
          ? "Wrong document"
          : code === "out_of_range"
            ? "Value out of range"
            : "Expected field missing";
    issues.unshift(`${label}: ${reason}`);
    confidence = Math.min(confidence, 0.4);
    return {
      status: "needs_review",
      code,
      reason,
      issues: [...new Set(issues)],
      detectedType,
      engine,
      confidence,
    };
  }

  return {
    status: "ok",
    code: null,
    reason: "",
    issues: [...new Set(issues)],
    detectedType: fileType,
    engine,
    confidence,
  };
}

module.exports = {
  validateExtraction,
  EXPECTED_FIELDS,
  MAX_VALUE,
};
