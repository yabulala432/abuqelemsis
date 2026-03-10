export default {
  VERSION: process.env.VERSION || "v1",
  PORT: parseInt(process.env.PORT || "3000", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  JWT_SECRET: process.env.JWT_SECRET || "s-*ret*te",
  REFRESH_SECRET: process.env.REFRESH_SECRET || "-*ret*teQ",
  /**
   * CORS
   * - CORS_ORIGINS: comma-separated list, e.g. "http://localhost:5173,https://app.example.com"
   * - CORS_ALLOW_ALL: "true" to allow any origin (reflected) — defaults to true in non-production
   */
  CORS_ORIGINS: process.env.CORS_ORIGINS || "",
  CORS_ALLOW_ALL: process.env.CORS_ALLOW_ALL
    ? process.env.CORS_ALLOW_ALL === "true"
    : (process.env.NODE_ENV || "development") !== "production",
  REFRESH_EXPIRES_IN: parseInt(
    process.env.REFRESH_EXPIRES_IN || String(7 * 24 * 60 * 60 * 1000),
    10,
  ), // default: 7 days in ms
  ACCESS_EXPIRES_IN: parseInt(
    process.env.ACCESS_EXPIRES_IN || String(60 * 60 * 15),
    10,
  ), // default: 15 hours in seconds
  BCRYPT_SALT_ROUNDS: parseInt(process.env.BCRYPT_SALT_ROUNDS || "10", 10),
  URL: process.env.URL || "localhost:3000/api",
  DEFAULT_PASSWORD: process.env.DEFAULT_PASSWORD || "ChangeMe123!",
};
