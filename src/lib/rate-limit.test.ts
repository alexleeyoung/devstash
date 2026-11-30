import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getClientIp,
  getRateLimitMessage,
  getRetryAfterSeconds,
  rateLimit,
} from "@/lib/rate-limit";

const NOW = new Date("2026-01-01T00:00:00Z").getTime();

describe("getClientIp", () => {
  it("uses the first x-forwarded-for address", () => {
    const headers = new Headers({ "x-forwarded-for": " 1.1.1.1 , 2.2.2.2", "x-real-ip": "3.3.3.3" });
    expect(getClientIp(headers)).toBe("1.1.1.1");
  });

  it("falls back to x-real-ip", () => {
    expect(getClientIp(new Headers({ "x-real-ip": " 3.3.3.3 " }))).toBe("3.3.3.3");
  });

  it("returns 'unknown' without either header", () => {
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("retry helpers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("rounds the retry delay up to whole seconds", () => {
    expect(getRetryAfterSeconds(NOW + 1500)).toBe(2);
  });

  it("never returns less than 1 second", () => {
    expect(getRetryAfterSeconds(NOW - 10_000)).toBe(1);
  });

  it("uses the singular for one minute", () => {
    expect(getRateLimitMessage(NOW + 30_000)).toBe(
      "Too many attempts. Please try again in 1 minute.",
    );
  });

  it("rounds up to whole minutes", () => {
    expect(getRateLimitMessage(NOW + 14 * 60_000 + 1)).toBe(
      "Too many attempts. Please try again in 15 minutes.",
    );
  });
});

describe("rateLimit", () => {
  it("fails open when Upstash is not configured", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(rateLimit("login", "1.1.1.1", "a@b.co")).resolves.toEqual({
      success: true,
      remaining: 5,
      reset: 0,
    });
  });
});
