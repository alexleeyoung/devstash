import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteItem } from "@/actions/items";
import { auth } from "@/auth";
import { deleteItem as deleteItemInDb } from "@/lib/db/items";

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db/items", () => ({
  deleteItem: vi.fn(),
  updateItem: vi.fn(),
}));

const SESSION = { user: { id: "user-1" }, expires: "" };

beforeEach(() => {
  vi.mocked(auth).mockResolvedValue(SESSION as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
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
