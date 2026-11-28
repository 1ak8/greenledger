const mongoose = require("mongoose");
const { collection } = require("../memory/store");

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, default: null },
    googleId: { type: String, default: null },
    avatarUrl: { type: String, default: "" },
    companyId: { type: String, required: true },
    provider: { type: String, default: "email" },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const MongoModel = mongoose.models.User || mongoose.model("User", schema);

module.exports =
  global.__CARBONTWIN_STORE__ === true ? collection("users") : MongoModel;
