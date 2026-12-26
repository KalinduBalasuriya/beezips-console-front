import { baseApi } from "./baseApi";
import type {
  CreateStockIssueRequest,
  StockIssueResultDto,
} from "../../lib/api/types";

export const stockIssuesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshes the distributor's account (balance, last unit prices)
       and the finished stock it was issued from */
    createStockIssue: build.mutation<StockIssueResultDto, CreateStockIssueRequest>({
      query: (body) => ({ url: "/stock-issues", method: "POST", body }),
      invalidatesTags: (_result, _error, { distributorId }) => [
        { type: "DistributorAccount", id: distributorId },
        "ProfitAndLoss",
        "SalesDistribution",
        "Inventory",
      ],
    }),
  }),
});

export const { useCreateStockIssueMutation } = stockIssuesApi;
