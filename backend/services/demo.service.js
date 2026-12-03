const Company = require("../models/Company.model");
const Upload = require("../models/Upload.model");
const Simulation = require("../models/Simulation.model");
const User = require("../models/User.model");
const { computeBaseline } = require("./emissions.service");
const { runSimulation } = require("./optimizer.service");
const { hashPassword, verifyPassword } = require("./auth.service");

const DEMO_EMAIL = "ramesh@gmail.com";
const DEMO_PASSWORD = "Ramesh@2026";
const DEMO_NAME = "Ramesh Kumar";
const DEMO_COMPANY_NAME = "Sharma Steel Pvt Ltd";

// Self-declared S and G inputs for the demo workspace, so the ESG snapshot on
// the Overview shows a full picture instead of two empty pillars. Clearly
// labelled as self-declared, not verified, wherever it surfaces.
const DEMO_ESG = {
  womenWorkforce: 22,
  safetyIncidents: 1,
  localSourcing: 55,
  esgPolicy: true,
  antiCorruption: true,
  grievance: true,
  boardClimate: false,
};

/**
 * Keeps the demo workspace on its documented seed: one upload per document
 * type, the earliest one (the seeded file). Test uploads made against the
 * shared demo account are dropped so every judge sees the same numbers.
 */
async function normaliseDemoUploads(companyId) {
  const uploads = await Upload.find({ companyId }).sort({ createdAt: 1 });
  if (uploads.length === 0) return [];

  const keep = new Map();
  for (const upload of uploads) {
    const current = keep.get(upload.fileType);
    if (!current) {
      keep.set(upload.fileType, upload);
      continue;
    }
    const currentAccepted = ["extracted", "reviewed"].includes(current.status);
    const nextAccepted = ["extracted", "reviewed"].includes(upload.status);
    // Prefer an accepted document, otherwise the oldest one.
    if (!currentAccepted && nextAccepted) keep.set(upload.fileType, upload);
  }

  const keepIds = new Set([...keep.values()].map((u) => String(u._id)));
  const dropIds = uploads
    .filter((u) => !keepIds.has(String(u._id)))
    .map((u) => u._id);

  if (dropIds.length > 0) {
    await Upload.deleteMany({ _id: { $in: dropIds } });
  }

  return uploads.filter((u) => keepIds.has(String(u._id)));
}

/**
 * Leaves exactly one demo plan — the documented Plan A — so the dashboard's
 * "latest plan" card cannot drift when someone runs a different simulation on
 * the shared demo account.
 */
async function normaliseDemoSimulations(company, baseline) {
  const sims = await Simulation.find({ companyId: company._id }).sort({
    createdAt: 1,
  });

  let keep = sims.find(
    (s) =>
      s.totalCapex === 21200000 &&
      s.totalAbatement === 935 &&
      s.totalSavings === 9900000
  );

  if (!keep) {
    const simRes = await runSimulation(
      {
        companyId: company._id,
        baselineId: baseline._id,
        baselineEmissions: baseline.totalEmissions,
        budget: 22000000,
        paybackCeiling: 5,
        tariff: 8,
        tariffEscalation: 5,
        sector: "steel",
        toggles: {},
      },
      true
    );
    keep = simRes.simulation;
  }

  const dropIds = sims
    .filter((s) => String(s._id) !== String(keep._id))
    .map((s) => s._id);
  if (dropIds.length > 0) {
    await Simulation.deleteMany({ _id: { $in: dropIds } });
  }

  const needsUpdate =
    !keep.pinned ||
    keep.label !== "Plan A" ||
    String(keep.baselineId) !== String(baseline._id);

  if (needsUpdate && keep._id) {
    keep = await Simulation.findByIdAndUpdate(
      keep._id,
      {
        pinned: true,
        label: "Plan A",
        baselineId: baseline._id,
      },
      { new: true }
    );
  }

  return keep;
}

/**
 * Creates (or returns) the seeded Sharma Steel workspace.
 * Shared by the public demo endpoint and the demo account login so both always
 * point at the same company, baseline and simulation.
 */
async function ensureDemoWorkspace() {
  let company = await Company.findOne({ name: DEMO_COMPANY_NAME });
  if (!company) {
    company = await Company.create({
      name: DEMO_COMPANY_NAME,
      sector: "steel",
      state: "Chhattisgarh",
      annualProduction: 18000,
      productionUnit: "tonnes",
      employees: 400,
      revenue: 120,
      exportShare: 20,
      exportDestination: "Germany",
      powerTariff: 8,
      esg: DEMO_ESG,
    });
  } else if (!company.esg || company.esg.esgPolicy === undefined) {
    // Backfill workspaces seeded before ESG inputs existed.
    company = await Company.findByIdAndUpdate(
      company._id,
      { esg: DEMO_ESG },
      { new: true }
    );
  }

  let uploads = await normaliseDemoUploads(company._id);
  if (!uploads || uploads.length === 0) {
    const now = new Date();
    const thisPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevPeriod = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;

    uploads = await Upload.create([
      {
        companyId: company._id,
        fileType: "electricity",
        originalName: "electricity-bill.pdf",
        filePath: "electricity-bill.pdf",
        extractedData: [
          { field: "electricity_consumed", value: 785675, unit: "kWh", period: thisPeriod, sourceDoc: "electricity-bill.pdf", confidence: 0.9, manualOverride: false },
          { field: "electricity_consumed", value: 785675, unit: "kWh", period: prevPeriod, sourceDoc: "electricity-bill.pdf", confidence: 0.9, manualOverride: false },
        ],
        status: "extracted",
      },
      {
        companyId: company._id,
        fileType: "fuel",
        originalName: "fuel-bill.pdf",
        filePath: "fuel-bill.pdf",
        extractedData: [
          { field: "coal", value: 108333, unit: "kg", period: thisPeriod, sourceDoc: "fuel-bill.pdf", confidence: 0.9, manualOverride: false },
          { field: "coal", value: 108333, unit: "kg", period: prevPeriod, sourceDoc: "fuel-bill.pdf", confidence: 0.9, manualOverride: false },
          { field: "diesel", value: 8000, unit: "litre", period: thisPeriod, sourceDoc: "fuel-bill.pdf", confidence: 0.9, manualOverride: false },
          { field: "diesel", value: 8000, unit: "litre", period: prevPeriod, sourceDoc: "fuel-bill.pdf", confidence: 0.9, manualOverride: false },
        ],
        status: "extracted",
      },
      {
        companyId: company._id,
        fileType: "production",
        originalName: "production-bill.pdf",
        filePath: "production-bill.pdf",
        extractedData: [
          { field: "production", value: 1500, unit: "tonnes", period: thisPeriod, sourceDoc: "production-bill.pdf", confidence: 0.9, manualOverride: false },
          { field: "production", value: 1500, unit: "tonnes", period: prevPeriod, sourceDoc: "production-bill.pdf", confidence: 0.9, manualOverride: false },
        ],
        status: "extracted",
      },
    ]);
  }

  // Always recompute so a stale baseline cannot survive a deploy or a test run.
  const baseline = await computeBaseline(company._id);

  const simulation = await normaliseDemoSimulations(company, baseline);

  return { company, baseline, uploads, simulation };
}

/**
 * Ensures the documented demo account exists and owns the demo workspace.
 * Called on demo login, so the account works even on a fresh database.
 */
async function ensureDemoUser() {
  const { company } = await ensureDemoWorkspace();

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    return User.create({
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      passwordHash: hashPassword(DEMO_PASSWORD),
      companyId: String(company._id),
      provider: "email",
      lastLoginAt: new Date(),
    });
  }

  let changed = false;
  if (String(user.companyId || "") !== String(company._id)) {
    user.companyId = String(company._id);
    changed = true;
  }
  if (user.provider !== "google") {
    if (!verifyPassword(DEMO_PASSWORD, user.passwordHash)) {
      user.passwordHash = hashPassword(DEMO_PASSWORD);
      changed = true;
    }
  }
  if (user.name !== DEMO_NAME) {
    user.name = DEMO_NAME;
    changed = true;
  }
  if (changed && typeof user.save === "function") await user.save();
  return user;
}

module.exports = {
  ensureDemoWorkspace,
  ensureDemoUser,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  DEMO_COMPANY_NAME,
};
