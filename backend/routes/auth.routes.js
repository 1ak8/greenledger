const express = require("express");
const router = express.Router();

const User = require("../models/User.model");
const Company = require("../models/Company.model");
const { GOOGLE_CLIENT_ID } = require("../config/env");
const {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  isValidEmail,
  publicUser,
} = require("../services/auth.service");
const {
  ensureDemoUser,
  DEMO_EMAIL,
} = require("../services/demo.service");
const { optionalAuth } = require("../middleware/auth");

const SECTORS = [
  "steel",
  "cement",
  "textile",
  "chemical",
  "auto-component",
  "foundry",
  "paper",
  "other",
];

const STATES = [
  "Chhattisgarh",
  "Jharkhand",
  "Odisha",
  "Maharashtra",
  "Gujarat",
  "Tamil Nadu",
  "Karnataka",
  "Andhra Pradesh",
  "Telangana",
  "Uttar Pradesh",
  "Madhya Pradesh",
  "Rajasthan",
  "West Bengal",
  "Punjab",
  "Haryana",
  "Kerala",
  "Goa",
  "Delhi",
  "Bihar",
  "Assam",
  "Uttarakhand",
  "Himachal Pradesh",
];

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function validateCompany(raw) {
  const c = raw || {};
  const name = String(c.name || "").trim();
  if (name.length < 2) return { error: "Factory name is required." };

  const sector = String(c.sector || "").toLowerCase();
  if (!SECTORS.includes(sector)) return { error: "Select a valid factory type." };

  const state = String(c.state || "").trim();
  if (!STATES.includes(state)) return { error: "Select a valid plant state." };

  const annualProduction = Number(c.annualProduction);
  if (!Number.isFinite(annualProduction) || annualProduction <= 0) {
    return { error: "Annual production must be greater than zero." };
  }

  const powerTariff = Number(c.powerTariff);
  const clean = {
    name,
    sector,
    state,
    annualProduction,
    productionUnit: String(c.productionUnit || "tonnes"),
    employees: Number.isFinite(Number(c.employees)) ? Number(c.employees) : undefined,
    revenue: Number.isFinite(Number(c.revenue)) ? Number(c.revenue) : undefined,
    exportShare: Number.isFinite(Number(c.exportShare))
      ? Math.max(0, Math.min(100, Number(c.exportShare)))
      : 0,
    exportDestination: String(c.exportDestination || "").trim(),
    powerTariff: Number.isFinite(powerTariff) && powerTariff > 0 ? powerTariff : 8,
  };
  return { company: clean };
}

async function loadCompany(companyId) {
  if (!companyId) return null;
  try {
    return await Company.findById(String(companyId));
  } catch {
    return null;
  }
}

async function authPayload(user) {
  const company = await loadCompany(user.companyId);
  return {
    token: signToken(user._id),
    user: publicUser(user),
    company: company || null,
  };
}

/* ------------------------------- Register ------------------------------- */

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, company } = req.body || {};

    const cleanName = String(name || "").trim();
    if (cleanName.length < 2) return badRequest(res, "Please enter your full name.");
    if (!isValidEmail(email)) return badRequest(res, "Enter a valid email address.");
    if (!String(password || "")) {
      return badRequest(res, "Please enter a password.");
    }

    const check = validateCompany(company);
    if (check.error) return badRequest(res, check.error);

    const normalisedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalisedEmail });
    if (existing) {
      return res.status(409).json({
        error: "An account with this email already exists. Try signing in.",
        code: "EMAIL_TAKEN",
      });
    }

    const createdCompany = await Company.create(check.company);
    const user = await User.create({
      name: cleanName,
      email: normalisedEmail,
      passwordHash: hashPassword(password),
      companyId: String(createdCompany._id),
      provider: "email",
      lastLoginAt: new Date(),
    });

    res.status(201).json(await authPayload(user));
  } catch (err) {
    next(err);
  }
});

/* -------------------------------- Login --------------------------------- */

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!isValidEmail(email)) return badRequest(res, "Enter a valid email address.");

    const normalisedEmail = String(email).trim().toLowerCase();

    // The documented demo login always resolves to the seeded Sharma Steel
    // workspace, even on a fresh database.
    if (normalisedEmail === DEMO_EMAIL) {
      await ensureDemoUser();
    }

    const user = await User.findOne({ email: normalisedEmail });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    user.lastLoginAt = new Date();
    if (typeof user.save === "function") await user.save();

    res.json(await authPayload(user));
  } catch (err) {
    next(err);
  }
});

/* -------------------------------- Google -------------------------------- */

async function verifyGoogleCredential(credential) {
  if (!credential) throw new Error("Missing Google credential.");

  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  );
  if (!response.ok) throw new Error("Google sign-in could not be verified.");

  const info = await response.json();
  if (GOOGLE_CLIENT_ID && info.aud !== GOOGLE_CLIENT_ID) {
    throw new Error("Google token audience mismatch.");
  }
  if (String(info.email_verified) !== "true") {
    throw new Error("Google email is not verified.");
  }
  if (!info.email) throw new Error("Google account has no email.");

  return {
    email: String(info.email).toLowerCase(),
    name: info.name || String(info.email).split("@")[0],
    picture: info.picture || "",
    googleId: String(info.sub || ""),
  };
}

router.post("/google", async (req, res, next) => {
  try {
    const { credential, company } = req.body || {};
    const profile = await verifyGoogleCredential(credential);

    let user = await User.findOne({ email: profile.email });
    if (!user && profile.googleId) {
      user = await User.findOne({ googleId: profile.googleId });
    }

    // Existing account — link Google identity if needed, then sign in.
    if (user) {
      if (!user.googleId) {
        user.googleId = profile.googleId;
        if (!user.avatarUrl) user.avatarUrl = profile.picture;
        if (typeof user.save === "function") await user.save();
      }
      user.lastLoginAt = new Date();
      if (typeof user.save === "function") await user.save();
      return res.json(await authPayload(user));
    }

    // New account — the factory profile is required before we create anything.
    if (!company) {
      return res.status(409).json({
        error: "Factory profile required.",
        code: "PROFILE_REQUIRED",
        profile,
      });
    }

    const check = validateCompany(company);
    if (check.error) return badRequest(res, check.error);

    const createdCompany = await Company.create(check.company);
    user = await User.create({
      name: profile.name,
      email: profile.email,
      passwordHash: null,
      googleId: profile.googleId,
      avatarUrl: profile.picture,
      companyId: String(createdCompany._id),
      provider: "google",
      lastLoginAt: new Date(),
    });

    res.status(201).json(await authPayload(user));
  } catch (err) {
    if (err && /Google/.test(err.message || "")) {
      return res.status(401).json({ error: err.message });
    }
    next(err);
  }
});

/* --------------------------------- Me ----------------------------------- */

router.get("/me", optionalAuth, async (req, res, next) => {
  try {
    if (!req.userId) return res.status(401).json({ error: "Not signed in." });
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: "Session expired." });

    const company = await loadCompany(user.companyId);
    res.json({ user: publicUser(user), company: company || null });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------- Config --------------------------------- */

router.get("/config", (req, res) => {
  res.json({
    googleClientId: GOOGLE_CLIENT_ID || "",
    sectors: SECTORS,
    states: STATES,
  });
});

module.exports = router;
