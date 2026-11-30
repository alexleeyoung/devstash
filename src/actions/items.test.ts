import { beforeEach, describe, expect, it, vi } from "vitest";

import { createItem, deleteItem } from "@/actions/items";
import { auth } from "@/auth";
import {
  createItem as createItemInDb,
  deleteItem as deleteItemInDb,
  type ItemDetail,
} from "@/lib/db/items";

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db/items", () => ({
  createItem: vi.fn(),
  deleteItem: vi.fn(),
  updateItem: vi.fn(),
}));

const SESSION = { user: { id: "user-1" }, expires: "" };

beforeEach(() => {
  vi.mocked(auth).mockResolvedValue(SESSION as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createItem", () => {
  const input = {
    type: "snippet" as const,
    title: "  useDebounce  ",
    description: "",
    content: "export function useDebounce() {}",
    language: "typescript",
    url: null,
    tags: ["react", "hooks", "react"],
  };

  const created: ItemDetail = {
    id: "item-1",
    title: "useDebounce",
    description: null,
    isPinned: false,
    isFavorite: false,
    typeName: "snippet",
    tags: ["hooks", "react"],
    updatedAt: new Date("2026-11-30T10:00:00Z"),
    content: input.content,
    url: null,
    fileName: null,
    fileSize: null,
    language: "typescript",
    createdAt: new Date("2026-11-30T10:00:00Z"),
    collections: [],
  };

  it("creates the item from the parsed data and returns it with ISO dates", async () => {
    vi.mocked(createItemInDb).mockResolvedValue(created);

    const result = await createItem(input);

    expect(createItemInDb).toHaveBeenCalledWith({
      ...input,
      title: "useDebounce",
      description: null,
      tags: ["react", "hooks"],
    });
    expect(result).toEqual({
      success: true,
      data: {
        ...created,
        createdAt: "2026-11-30T10:00:00.000Z",
        updatedAt: "2026-11-30T10:00:00.000Z",
      },
    });
  });

  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const result = await createItem(input);

    expect(result).toEqual({ success: false, error: "You need to be signed in." });
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("returns field errors for a blank title", async () => {
    const result = await createItem({ ...input, title: "   " });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { title: "Title is required" },
    });
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("requires a URL for links", async () => {
    const result = await createItem({ ...input, type: "link", url: "" });

    expect(result.fieldErrors).toEqual({ url: "URL is required" });
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("rejects types that can't be created here", async () => {
    const result = await createItem({ ...input, type: "file" as never });

    expect(result.fieldErrors).toEqual({ type: "Choose an item type" });
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("returns a generic error when the user or type is missing", async () => {
    vi.mocked(createItemInDb).mockResolvedValue(null);

    const result = await createItem(input);

    expect(result).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.mocked(createItemInDb).mockRejectedValue(new Error("connection lost"));

    const result = await createItem(input);

    expect(result).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("deleteItem", () => {
  it("deletes the item and returns its id", async () => {
    vi.mocked(deleteItemInDb).mockResolvedValue(true);

    const result = await deleteItem("item-1");

    expect(result).toEqual({ success: true, data: { id: "item-1" } });
    expect(deleteItemInDb).toHaveBeenCalledWith("item-1");
  });

  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const result = await deleteItem("item-1");

    expect(result).toEqual({ success: false, error: "You need to be signed in." });
    expect(deleteItemInDb).not.toHaveBeenCalled();
  });

  it.each(["", "x".repeat(65)])("rejects an invalid id (%#)", async (id) => {
    const result = await deleteItem(id);

    expect(result).toEqual({ success: false, error: "Item not found." });
    expect(deleteItemInDb).not.toHaveBeenCalled();
  });

  it("returns not found when the item isn't the user's or doesn't exist", async () => {
    vi.mocked(deleteItemInDb).mockResolvedValue(false);

    const result = await deleteItem("someone-elses-item");

    expect(result).toEqual({ success: false, error: "Item not found." });
  });

  it("returns a generic error when the database fails", async () => {
    vi.mocked(deleteItemInDb).mockRejectedValue(new Error("connection lost"));

    const result = await deleteItem("item-1");

    expect(result).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});
