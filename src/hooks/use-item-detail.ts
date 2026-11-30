"use client";

import { useEffect, useState } from "react";

import type { ItemDetail } from "@/lib/db/items";

// ItemDetail as it arrives over JSON: dates are ISO strings.
export type ItemDetailData = Omit<ItemDetail, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

// One drawer open. `requestId` changes on every open, so reopening the same item refetches.
export interface ItemRequest {
  itemId: string;
  requestId: number;
}

type ItemDetailResult =
  | { status: "success"; item: ItemDetailData }
  | { status: "error"; error: string };

type ItemDetailState = { status: "loading" } | ItemDetailResult;

interface ItemDetailResponse {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
}

const LOAD_ERROR = "Couldn't load this item. Please try again.";

async function fetchItemDetail(itemId: string, signal: AbortSignal): Promise<ItemDetailResult> {
  const response = await fetch(`/api/items/${encodeURIComponent(itemId)}`, { signal });
  const body = (await response.json()) as ItemDetailResponse;
  if (!response.ok || !body.success || !body.data) {
    return { status: "error", error: body.error ?? LOAD_ERROR };
  }
  return { status: "success", item: body.data };
}

// Fetches the full item from /api/items/[id] for each request; loading until its result arrives.
export function useItemDetail(request: ItemRequest | null): ItemDetailState {
  const [result, setResult] = useState<{ requestId: number; result: ItemDetailResult } | null>(
    null,
  );

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { itemId, requestId } = request;

    fetchItemDetail(itemId, controller.signal)
      .catch((error: unknown): ItemDetailResult => {
        if (!controller.signal.aborted) console.error("Loading the item failed", error);
        return { status: "error", error: LOAD_ERROR };
      })
      .then((outcome) => {
        if (!controller.signal.aborted) setResult({ requestId, result: outcome });
      });

    return () => controller.abort();
  }, [request]);

  return result && request && result.requestId === request.requestId
    ? result.result
    : { status: "loading" };
}
