"use server";

import { auth } from "@/auth";
import type { ItemDetailData } from "@/hooks/use-item-detail";
import { deleteItem as deleteItemInDb, updateItem as updateItemInDb } from "@/lib/db/items";
import { getFieldErrors, type FieldErrors } from "@/lib/validations/auth";
import { itemIdSchema, updateItemSchema, type UpdateItemInput } from "@/lib/validations/items";

export interface UpdateItemResult {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
  fieldErrors?: FieldErrors;
}

export interface DeleteItemResult {
  success: boolean;
  data?: { id: string };
  error?: string;
}

const NOT_FOUND = "Item not found.";
const SIGNED_OUT = "You need to be signed in.";
const UNEXPECTED = "Something went wrong. Please try again.";

// Requires a session, but edits the demo user's items like the dashboard, /items pages
// and the drawer API read them. Returns the updated item in the drawer's JSON shape.
export async function updateItem(itemId: string, data: UpdateItemInput): Promise<UpdateItemResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: SIGNED_OUT };
  }

  const id = itemIdSchema.safeParse(itemId);
  if (!id.success) return { success: false, error: NOT_FOUND };

  const parsed = updateItemSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  try {
    const item = await updateItemInDb(id.data, parsed.data);
    if (!item) return { success: false, error: NOT_FOUND };
    return {
      success: true,
      data: {
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Updating the item failed", error);
    return { success: false, error: UNEXPECTED };
  }
}

// Requires a session, but deletes from the demo user's items like updateItem.
export async function deleteItem(itemId: string): Promise<DeleteItemResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: SIGNED_OUT };
  }

  const id = itemIdSchema.safeParse(itemId);
  if (!id.success) return { success: false, error: NOT_FOUND };

  try {
    const deleted = await deleteItemInDb(id.data);
    if (!deleted) return { success: false, error: NOT_FOUND };
    return { success: true, data: { id: id.data } };
  } catch (error) {
    console.error("Deleting the item failed", error);
    return { success: false, error: UNEXPECTED };
  }
}
