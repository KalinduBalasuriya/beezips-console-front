import { baseApi } from "./baseApi";
import type { DashboardSummaryDto } from "../../lib/api/types";

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* the six stat cards, for the current month to date. Every save that moves
       one of them (stock issue, income, production, purchase, expense, fixed
       asset) already invalidates "ProfitAndLoss", "Spending" or both */
    getDashboardSummary: build.query<DashboardSummaryDto, void>({
      query: () => "/dashboard/summary",
      providesTags: ["ProfitAndLoss", "Spending"],
    }),
  }),
});

export const { useGetDashboardSummaryQuery } = dashboardApi;
