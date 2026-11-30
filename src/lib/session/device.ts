import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { userAgentFromString } from "next/server";

export const DEVICE_COOKIE = "device_id";

const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// Read-only, so it also works where cookies can't be set (server components).
export async function getDeviceId() {
  return (await cookies()).get(DEVICE_COOKIE)?.value ?? null;
}

// Only call where cookies can be set: server actions, route handlers and the
// Auth.js callbacks they run.
export async function getOrCreateDeviceId() {
  const existing = await getDeviceId();
  if (existing) return existing;

  const deviceId = randomUUID();
  (await cookies()).set(DEVICE_COOKIE, deviceId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE,
  });
  return deviceId;
}

// "Chrome on Windows", from Next's built-in user agent parser.
export function formatDeviceName(userAgentHeader: string | null) {
  const { browser, os } = userAgentFromString(userAgentHeader ?? undefined);
  const browserName = browser.name ?? "Unknown browser";
  return os.name ? `${browserName} on ${os.name}` : browserName;
}

export async function getDeviceName() {
  return formatDeviceName((await headers()).get("user-agent"));
}
