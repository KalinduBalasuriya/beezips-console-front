import { baseApi } from "./baseApi";
import type {
  CreateIncomeRequest,
  GetIncomesArgs,
  IncomeListDto,
  IncomeResultDto,
} from "../../lib/api/types";

export const incomesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getIncomes: build.query<IncomeListDto, GetIncomesArgs>({
      query: ({ from, to }) => ({ url: "/incomes", params: { from, to } }),
      providesTags: ["Income"],
    }),

    /* refreshes the income list and everything a payment or return moves */
    createIncome: build.mutation<IncomeResultDto, CreateIncomeRequest>({
      query: (body) => ({ url: "/incomes", method: "POST", body }),
      invalidatesTags: (_result, _error, { distributorId }) => [
        { type: "DistributorAccount", id: distributorId },
        "ProfitAndLoss",
        "SalesDistribution",
        "Income",
        "Inventory",
      ],
    }),
  }),
});

export const { useGetIncomesQuery, useCreateIncomeMutation } = incomesApi;
