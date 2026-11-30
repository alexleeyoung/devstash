"use server";

import { auth } from "@/auth";
import type { ItemDetailData } from "@/hooks/use-item-detail";
import { updateItem as updateItemInDb } from "@/lib/db/items";
import { getFieldErrors, type FieldErrors } from "@/lib/validations/auth";
import { itemIdSchema, updateItemSchema, type UpdateItemInput } from "@/lib/validations/items";

export interface UpdateItemResult {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
  fieldErrors?: FieldErrors;
}

const NOT_FOUND = "Item not found.";

// Requires a session, but edits the demo user's items like the dashboard, /items pages
// and the drawer API read them. Returns the updated item in the drawer's JSON shape.
export async function updateItem(itemId: string, data: UpdateItemInput): Promise<UpdateItemResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "You need to be signed in." };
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
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
