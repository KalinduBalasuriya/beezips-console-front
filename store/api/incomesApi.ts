import { baseApi } from "./baseApi";
import type { CreateIncomeRequest, IncomeResultDto } from "../../lib/api/types";

export const incomesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshes the distributor's account (balance). The income list is
       still read from local data; when a query serves it, tag it too. */
    createIncome: build.mutation<IncomeResultDto, CreateIncomeRequest>({
      query: (body) => ({ url: "/incomes", method: "POST", body }),
      invalidatesTags: (_result, _error, { distributorId }) => [
        { type: "DistributorAccount", id: distributorId },
        "ProfitAndLoss",
      ],
    }),
  }),
});

export const { useCreateIncomeMutation } = incomesApi;
