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

export function getAppUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}
