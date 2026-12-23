import { createSelector } from "@reduxjs/toolkit";
import { baseApi } from "./baseApi";
import type {
  CreateFixedAssetRequest,
  CreateFixedAssetResponse,
  FixedAssetPurchaseDto,
  GetFixedAssetPurchasesArgs,
} from "../../lib/api/types";

export const fixedAssetsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getFixedAssetPurchases: build.query<FixedAssetPurchaseDto[], GetFixedAssetPurchasesArgs>({
      query: ({ from, to }) => ({ url: "/fixed-assets/purchases", params: { from, to } }),
      /* newest first, whatever order the API returns them in; the later
         entry wins a same-day tie */
      transformResponse: (response: FixedAssetPurchaseDto[]) =>
        [...response].sort(
          (a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.id - a.id,
        ),
      providesTags: [{ type: "FixedAsset", id: "LIST" }],
    }),

    createFixedAsset: build.mutation<CreateFixedAssetResponse, CreateFixedAssetRequest>({
      query: (body) => ({ url: "/fixed-assets", method: "POST", body }),
      /* the asset list and the spending totals are stale once one saves */
      invalidatesTags: [{ type: "FixedAsset", id: "LIST" }, "Spending", "CostReport", "ProfitAndLoss"],
    }),
  }),
});

export const { useGetFixedAssetPurchasesQuery, useCreateFixedAssetMutation } = fixedAssetsApi;

/** Money spent across the assets a getFixedAssetPurchases query returned.
 *  Memoised on the array, which RTK Query keeps stable until it changes. */
export const selectFixedAssetsTotal = createSelector(
  [(assets: FixedAssetPurchaseDto[] | undefined) => assets],
  (assets) => (assets ?? []).reduce((sum, a) => sum + a.cost, 0),
);
