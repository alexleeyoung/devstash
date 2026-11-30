import { describe, expect, it } from "vitest";

import {
  ITEM_TYPE_NAMES,
  getItemTypeFromSlug,
  getItemTypeLabel,
  getItemTypeSlug,
  isItemTypeName,
} from "@/lib/constants/item-types";

describe("isItemTypeName", () => {
  it("accepts every system type", () => {
    expect(ITEM_TYPE_NAMES.every(isItemTypeName)).toBe(true);
  });

  it.each(["snippets", "Snippet", "", "video"])("rejects %j", (name) => {
    expect(isItemTypeName(name)).toBe(false);
  });
});

describe("getItemTypeLabel", () => {
  it("capitalizes and pluralizes", () => {
    expect(getItemTypeLabel("snippet")).toBe("Snippets");
  });
});

describe("item type slugs", () => {
  it("round-trips every system type", () => {
    for (const name of ITEM_TYPE_NAMES) {
      expect(getItemTypeFromSlug(getItemTypeSlug(name))).toBe(name);
    }
  });

  it("uses the plural slug", () => {
    expect(getItemTypeSlug("note")).toBe("notes");
  });

  it.each(["snippet", "Snippets", "bogus", ""])("returns null for %j", (slug) => {
    expect(getItemTypeFromSlug(slug)).toBeNull();
  });
});
