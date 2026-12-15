import { baseApi } from "./baseApi";
import type { GetSpendingSummaryArgs, SpendingSummaryDto } from "../../lib/api/types";

export const spendingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshed whenever a purchase, expense or fixed asset saves — each of
       those mutations invalidates "Spending" */
    getSpendingSummary: build.query<SpendingSummaryDto, GetSpendingSummaryArgs>({
      query: ({ from, to }) => ({ url: "/spending/summary", params: { from, to } }),
      providesTags: ["Spending"],
    }),
  }),
});

export const { useGetSpendingSummaryQuery } = spendingApi;
