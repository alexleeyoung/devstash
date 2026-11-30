import { describe, expect, it, vi } from "vitest";

import { generateToken, getAppUrl, hashToken } from "@/lib/tokens";

describe("generateToken", () => {
  it("returns a 43-character base64url string", () => {
    expect(generateToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("returns a different token each time", () => {
    expect(generateToken()).not.toBe(generateToken());
  });
});

describe("hashToken", () => {
  it("returns the SHA-256 hex digest", () => {
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("getAppUrl", () => {
  it("defaults to localhost:3000", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(getAppUrl()).toBe("http://localhost:3000");
  });

  it("falls back to the Vercel production domain over https", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "devstash.vercel.app");
    expect(getAppUrl()).toBe("https://devstash.vercel.app");
  });

  it("prefers APP_URL over the Vercel domain", () => {
    vi.stubEnv("APP_URL", "https://devstash.io");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "devstash.vercel.app");
    expect(getAppUrl()).toBe("https://devstash.io");
  });

  it("strips trailing slashes", () => {
    vi.stubEnv("APP_URL", "https://devstash.io//");
    expect(getAppUrl()).toBe("https://devstash.io");
  });
});
