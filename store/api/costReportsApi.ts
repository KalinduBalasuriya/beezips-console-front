import { baseApi } from "./baseApi";
import type {
  GetMonthlyCostReportArgs,
  MonthlyCostReportDto,
} from "../../lib/api/types";

export const costReportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshed whenever a production, expense or fixed asset saves — the
       three sources of materials used, expenses and depreciation; each of
       those mutations invalidates "CostReport" */
    getMonthlyCostReport: build.query<MonthlyCostReportDto, GetMonthlyCostReportArgs>({
      query: ({ year, month }) => ({
        url: "/cost-reports/monthly",
        params: { year, month },
      }),
      providesTags: ["CostReport"],
    }),
  }),
});

export const { useGetMonthlyCostReportQuery } = costReportsApi;
