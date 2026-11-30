import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { getItemDetail, type ItemDetail } from "@/lib/db/items";

interface ItemDetailResponse {
  success: boolean;
  data?: ItemDetail;
  error?: string;
}

// Item ids are cuids (25 characters); anything far off is rejected before the query.
const itemIdSchema = z.string().min(1).max(64);

function respond(body: ItemDetailResponse, status: number) {
  return NextResponse.json(body, { status });
}

// Full item for the detail drawer. Not covered by the proxy, so it checks the session itself.
// Items are looked up for the demo user, like the dashboard and /items pages.
export async function GET(_request: Request, ctx: RouteContext<"/api/items/[id]">) {
  const session = await auth();
  if (!session?.user?.id) {
    return respond({ success: false, error: "Unauthorized" }, 401);
  }

  const parsed = itemIdSchema.safeParse((await ctx.params).id);
  if (!parsed.success) {
    return respond({ success: false, error: "Item not found" }, 404);
  }

  try {
    const item = await getItemDetail(parsed.data);
    if (!item) {
      return respond({ success: false, error: "Item not found" }, 404);
    }
    return respond({ success: true, data: item }, 200);
  } catch (error) {
    console.error("Loading the item failed", error);
    return respond({ success: false, error: "Something went wrong. Please try again." }, 500);
  }
}
