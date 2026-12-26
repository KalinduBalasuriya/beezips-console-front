import { createSelector } from "@reduxjs/toolkit";
import { baseApi } from "./baseApi";
import type {
  CreatePurchaseRequest,
  GetPurchasesArgs,
  PurchaseDto,
} from "../../lib/api/types";

export const purchasesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPurchases: build.query<PurchaseDto[], GetPurchasesArgs>({
      query: ({ from, to }) => ({ url: "/purchases", params: { from, to } }),
      /* newest first — by business date, then by when it was entered —
         whatever order the API returns them in */
      transformResponse: (response: PurchaseDto[]) =>
        [...response].sort(
          (a, b) =>
            b.purchaseDate.localeCompare(a.purchaseDate) ||
            b.createdAt.localeCompare(a.createdAt),
        ),
      providesTags: [{ type: "Purchase", id: "LIST" }],
    }),

    createPurchase: build.mutation<unknown, CreatePurchaseRequest>({
      query: (body) => ({ url: "/purchases", method: "POST", body }),
      /* the purchase list, spending totals and stock are stale once one saves.
         The selectable raw-material lists hold no stock levels, so they are
         left alone. */
      invalidatesTags: [{ type: "Purchase", id: "LIST" }, "Spending", "Inventory"],
    }),
  }),
});

export const { useGetPurchasesQuery, useCreatePurchaseMutation } = purchasesApi;

/* ---------- figures across a whole window of purchases ---------- */

export interface PurchaseWindowTotals {
  /** money spent across the window */
  spent: number;
  purchases: number;
  /** distinct named suppliers; purchases with no supplier aren't counted */
  suppliers: number;
}

/** Totals for the purchases a getPurchases query returned. Memoised on the
 *  array, which RTK Query keeps stable until the data actually changes. */
export const selectPurchaseWindowTotals = createSelector(
  [(purchases: PurchaseDto[] | undefined) => purchases],
  (purchases): PurchaseWindowTotals => {
    const list = purchases ?? [];
    const suppliers = new Set(
      list
        .map((p) => p.supplierName?.trim().toLowerCase())
        .filter((name): name is string => !!name),
    );
    return {
      spent: list.reduce((sum, p) => sum + p.totalAmount, 0),
      purchases: list.length,
      suppliers: suppliers.size,
    };
  },
);
