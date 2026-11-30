import { describe, expect, it } from "vitest";

import { createItemSchema, getEditableItemFields, parseTags } from "@/lib/validations/items";

const base = {
  title: "Docs",
  description: null,
  content: null,
  language: null,
  url: null,
  tags: [],
};

describe("createItemSchema", () => {
  it("accepts a link with an http(s) URL", () => {
    const result = createItemSchema.safeParse({
      ...base,
      type: "link",
      url: "https://nextjs.org/docs",
    });

    expect(result.success).toBe(true);
  });

  it("requires a URL for links", () => {
    const result = createItemSchema.safeParse({ ...base, type: "link", url: "  " });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["url"],
      message: "URL is required",
    });
  });

  it("rejects non-http URLs", () => {
    const result = createItemSchema.safeParse({
      ...base,
      type: "link",
      url: "javascript:alert(1)",
    });

    expect(result.success).toBe(false);
  });

  it("doesn't require a URL for other types", () => {
    const result = createItemSchema.safeParse({ ...base, type: "note" });

    expect(result.success).toBe(true);
  });

  it.each(["file", "image", "bogus"])("rejects the %s type", (type) => {
    const result = createItemSchema.safeParse({ ...base, type });

    expect(result.success).toBe(false);
  });
});

describe("getEditableItemFields", () => {
  it.each([
    ["snippet", { content: true, language: true, url: false }],
    ["command", { content: true, language: true, url: false }],
    ["prompt", { content: true, language: false, url: false }],
    ["note", { content: true, language: false, url: false }],
    ["link", { content: false, language: false, url: true }],
  ] as const)("returns the fields for %s", (type, fields) => {
    expect(getEditableItemFields(type)).toEqual(fields);
  });
});

describe("parseTags", () => {
  it("trims, drops empty and de-duplicates tags", () => {
    expect(parseTags(" react, hooks,, react ,")).toEqual(["react", "hooks"]);
  });
});
