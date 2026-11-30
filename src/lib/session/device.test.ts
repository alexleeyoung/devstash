import { describe, expect, it, vi } from "vitest";

import { DEVICE_COOKIE, formatDeviceName, getOrCreateDeviceId } from "@/lib/session/device";

const cookieStore = { get: vi.fn(), set: vi.fn() };

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
  headers: vi.fn(),
}));

describe("formatDeviceName", () => {
  it("names the browser and OS", () => {
    const chromeOnWindows =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
    expect(formatDeviceName(chromeOnWindows)).toBe("Chrome on Windows");
  });

  it("falls back when the user agent is missing", () => {
    expect(formatDeviceName(null)).toBe("Unknown browser");
  });
});

describe("getOrCreateDeviceId", () => {
  it("reuses the existing cookie", async () => {
    cookieStore.get.mockReturnValue({ value: "device-a" });
    expect(await getOrCreateDeviceId()).toBe("device-a");
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("creates an httpOnly cookie when there is none", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const deviceId = await getOrCreateDeviceId();
    expect(deviceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(cookieStore.set).toHaveBeenCalledWith(
      DEVICE_COOKIE,
      deviceId,
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
  });
});
