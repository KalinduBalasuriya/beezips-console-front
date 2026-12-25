import { baseApi } from "./baseApi";
import type { GetSalesDistributionArgs, SalesDistributionDto } from "../../lib/api/types";

export const salesDistributionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshed whenever a stock issue or income saves — the two sources of
       bottles issued and returned; both invalidate "SalesDistribution" */
    getSalesDistribution: build.query<SalesDistributionDto, GetSalesDistributionArgs>({
      query: ({ from, to }) => ({ url: "/sales-distribution", params: { from, to } }),
      providesTags: ["SalesDistribution"],
    }),
  }),
});

export const { useGetSalesDistributionQuery } = salesDistributionApi;
