const mongoose = require("mongoose");
const Company = require("../models/Company.model");

async function resolveCompanyId(id) {
  if (id && mongoose.Types.ObjectId.isValid(id)) {
    return id;
  }
  try {
    const demo = await Company.findOne({ name: "Sharma Steel Pvt Ltd" });
    if (demo) return demo._id;
  } catch {
    // fallback
  }
  return id;
}

module.exports = { resolveCompanyId };
