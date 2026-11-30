import { createHash, randomBytes } from "node:crypto";

// Prefix for password reset rows in the shared VerificationToken table, so they
// never mix with email verification rows (identifier = plain email).
export const PASSWORD_RESET_PREFIX = "reset:";

// Prefix for "continue on this device" rows (identifier = takeover:<userId>).
export const TAKEOVER_PREFIX = "takeover:";

export function generateToken() {
  return randomBytes(32).toString("base64url");
}

// Only the hash is stored, so a leaked database row can't be used as a link.
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// APP_URL wins; on Vercel, VERCEL_PROJECT_PRODUCTION_URL (a bare hostname set
// by Vercel) keeps email links off localhost when APP_URL is missing.
export function getAppUrl() {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url =
    process.env.APP_URL ||
    (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}
