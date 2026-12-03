/**
 * Wrong-document detection.
 *
 * Combines a strict AI verdict (from Gemini) with rule-based and cross-check
 * tests. The output drives the "needs review" state on an upload, and only an
 * "ok" result is allowed into the baseline. When no AI key is configured the
 * detector fails closed — an unverified file is held for review, never accepted
 * on a guess.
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

// Units an accepted line item may carry, after normalisation.
const EXPECTED_UNITS = {
  electricity_consumed: ["kWh"],
  production: ["tonnes"],
  diesel: ["litre", "kg"],
  furnace_oil: ["litre"],
  natural_gas: ["m3"],
  coal: ["kg", "tonnes"],
  pet_coke: ["kg", "tonnes"],
  lpg: ["kg", "litre"],
  biomass_briquette: ["kg", "tonnes"],
};

// AI document kinds that are allowed to fill each slot.
const EXPECTED_KINDS = {
  electricity: ["electricity_bill"],
  fuel: ["fuel_invoice"],
  production: ["production_register"],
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

// Below this, the AI is telling us it is not sure — hold the file.
const MIN_CONFIDENCE = 0.7;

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

const NAME_STOPWORDS = new Set([
  "pvt",
  "ltd",
  "limited",
  "private",
  "the",
  "and",
  "industries",
  "industry",
  "works",
  "plant",
  "unit",
  "company",
  "corporation",
  "corp",
  "steel",
  "cement",
]);

const clean = (s) => String(s || "").toLowerCase();

function hintsMatch(name, list) {
  return list.some((h) => name.includes(h));
}

function tokens(s) {
  return clean(s)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !NAME_STOPWORDS.has(w));
}

function sharesToken(a, b) {
  const setB = new Set(tokens(b));
  return tokens(a).some((w) => setB.has(w));
}

function validPeriod(period) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(period || "").trim());
}

function periodIsFuture(period) {
  if (!validPeriod(period)) return false;
  const now = new Date();
  const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return String(period) > nowKey;
}

/**
 * @param {object} args
 * @param {Array}  args.items        Normalised extracted items.
 * @param {string} args.fileType     Slot the file was uploaded into.
 * @param {string} args.originalName Original filename.
 * @param {object|null} args.ai      Gemini verdict, when available.
 * @param {object|null} args.company Plant profile, for cross-checks.
 * @returns {{status, code, reason, issues, detectedType, engine, confidence}}
 */
function validateExtraction({ items, fileType, originalName, ai, company }) {
  const expected = EXPECTED_FIELDS[fileType] || [];
  const name = clean(originalName);
  const issues = [];

  let code = null;
  let reason = "";
  let detectedType = ai?.detectedType || fileType;
  const engine = ai ? "ai" : "rules";
  let confidence = ai?.confidence ?? 0;

  const matching = items.filter((i) => expected.includes(i.field));

  // ---- AI verdict first: it can actually see the document --------------
  if (ai) {
    const kinds = EXPECTED_KINDS[fileType] || [];
    const kind = ai.documentKind && ai.documentKind !== "other"
      ? ai.documentKind
      : "";

    if (!ai.readable) {
      code = "unreadable";
      reason = "The AI could not read any usable value from this document.";
    } else if (ai.belongsToSlot !== true) {
      code = "mismatch";
      reason =
        (ai.issues && ai.issues.find(Boolean)) ||
        (kind
          ? `This looks like ${kind.replace(/_/g, " ")}, not a ${fileType} document.`
          : `This does not look like a ${fileType} document.`);
    } else if (ai.detectedType === "other") {
      code = "mismatch";
      reason = "This does not look like a utility or production document.";
    } else if (ai.detectedType && ai.detectedType !== fileType) {
      code = "mismatch";
      reason = `This looks like a ${ai.detectedType} document, not ${fileType}.`;
    } else if (kind && !kinds.includes(kind)) {
      code = "mismatch";
      reason = `This looks like ${kind.replace(/_/g, " ")}, not a ${fileType} document.`;
    } else if (!ai.evidence || ai.evidence.length === 0) {
      code = "low_confidence";
      reason =
        "The AI accepted this file but could not quote any text that proves its type.";
    } else if (typeof ai.confidence !== "number" || ai.confidence < MIN_CONFIDENCE) {
      code = "low_confidence";
      reason = `The AI is only ${Math.round(
        (ai.confidence || 0) * 100,
      )}% sure this is a ${fileType} document.`;
    }
    issues.push(...(ai.issues || []));
  } else {
    // No AI verdict (no key, or the call failed). Never accept on faith.
    code = "ai_unavailable";
    reason =
      "This file could not be verified by AI. It is held for manual review and is not counted.";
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

  // Units must match the field.
  if (!code) {
    for (const item of matching) {
      const allowed = EXPECTED_UNITS[item.field] || [];
      if (allowed.length > 0 && !allowed.includes(item.unit)) {
        code = "wrong_unit";
        reason = `${item.field} came in ${item.unit}, but this must be in ${allowed.join(" or ")}.`;
        break;
      }
    }
  }

  // Every accepted line must carry a real billing period.
  if (!code) {
    for (const item of matching) {
      if (!validPeriod(item.period)) {
        code = "missing_period";
        reason = `${item.field} has no clear billing period (YYYY-MM).`;
        break;
      }
      if (periodIsFuture(item.period)) {
        code = "out_of_range";
        reason = `${item.field} is dated ${item.period}, which is in the future.`;
        break;
      }
    }
  }

  // Repeated periods for the same field usually mean a duplicated or mangled read.
  if (!code) {
    const seen = new Set();
    for (const item of matching) {
      const key = `${item.field}|${item.period}`;
      if (seen.has(key)) {
        code = "duplicate_period";
        reason = `${item.field} appears twice for ${item.period}.`;
        break;
      }
      seen.add(key);
    }
  }

  // Out-of-range values, and a sanity check against the plant's own output.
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
      if (
        item.field === "production" &&
        company &&
        company.annualProduction > 0 &&
        item.value > company.annualProduction * 2
      ) {
        code = "out_of_range";
        reason = `Production of ${item.value} t is larger than this plant's yearly output of ${company.annualProduction} t.`;
        break;
      }
    }
  }

  // Cross-check the document identity against the plant profile. Only applies
  // where the printed name/state should be the plant itself.
  if (!code && ai && company && (fileType === "electricity" || fileType === "production")) {
    if (ai.consumerName && company.name && !sharesToken(ai.consumerName, company.name)) {
      code = "name_mismatch";
      reason = `The document is addressed to "${ai.consumerName}", not ${company.name}.`;
    } else if (
      ai.siteState &&
      company.state &&
      clean(ai.siteState).replace(/[^a-z]/g, "") !==
        clean(company.state).replace(/[^a-z]/g, "")
    ) {
      code = "state_mismatch";
      reason = `The document's state (${ai.siteState}) does not match your plant state (${company.state}).`;
    }
  }

  // Filename cross-check, only when the content checks passed.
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
      }
    }
  }

  if (code) {
    const label =
      code === "unreadable"
        ? "Value could not be read"
        : code === "mismatch"
          ? "Wrong document"
          : code === "low_confidence"
            ? "Not confident enough"
            : code === "wrong_unit"
              ? "Wrong unit"
              : code === "missing_period"
                ? "Billing period missing"
                : code === "duplicate_period"
                  ? "Duplicate period"
                  : code === "name_mismatch"
                    ? "Name does not match"
                    : code === "state_mismatch"
                      ? "State does not match"
                      : code === "ai_unavailable"
                        ? "AI check unavailable"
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
      detectedType:
        detectedType === fileType && code === "mismatch" ? "other" : detectedType,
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
  EXPECTED_UNITS,
  MAX_VALUE,
  MIN_CONFIDENCE,
};
