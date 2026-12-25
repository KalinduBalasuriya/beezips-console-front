import { baseApi } from "./baseApi";
import type {
  CreateStockIssueRequest,
  StockIssueResultDto,
} from "../../lib/api/types";

export const stockIssuesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshes the distributor's account (balance, last unit prices).
       Finished stock is still read from local data; when a query serves it,
       tag it too. */
    createStockIssue: build.mutation<StockIssueResultDto, CreateStockIssueRequest>({
      query: (body) => ({ url: "/stock-issues", method: "POST", body }),
      invalidatesTags: (_result, _error, { distributorId }) => [
        { type: "DistributorAccount", id: distributorId },
        "ProfitAndLoss",
        "SalesDistribution",
      ],
    }),
  }),
});

export const { useCreateStockIssueMutation } = stockIssuesApi;
