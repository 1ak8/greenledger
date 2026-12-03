const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

module.exports = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || "mongodb://localhost:27017/carbontwin",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  // Mock extraction is an explicit offline-demo mode. Off by default so a
  // deployment without a Gemini key never accepts an unverified document.
  ALLOW_MOCK_UPLOADS:
    String(process.env.ALLOW_MOCK_UPLOADS || "").toLowerCase() === "true",
  JWT_SECRET: process.env.JWT_SECRET || "carbontwin_secret",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  CORS_ORIGINS:
    process.env.CORS_ORIGINS ||
    "http://localhost:3000,http://localhost:5173,https://greenledger-one.vercel.app",
  UPLOAD_DIR: process.env.UPLOAD_DIR || "./uploads",
  MAX_UPLOAD_MB: parseInt(process.env.MAX_UPLOAD_MB || "10", 10),
  APP_URL: process.env.APP_URL || "http://localhost:3000",
  SMTP_HOST: process.env.SMTP_HOST || "smtp.gmail.com",
  SMTP_PORT: parseInt(process.env.SMTP_PORT || "587", 10),
  SMTP_SECURE: String(process.env.SMTP_SECURE || "").toLowerCase() === "true",
  SMTP_USER: process.env.SMTP_USER || "",
  SMTP_PASS: process.env.SMTP_PASS || "",
  MAIL_FROM: process.env.MAIL_FROM || "",
  EMAIL_DEV_FALLBACK:
    process.env.EMAIL_DEV_FALLBACK !== undefined
      ? String(process.env.EMAIL_DEV_FALLBACK).toLowerCase() === "true"
      : process.env.NODE_ENV !== "production",
};
