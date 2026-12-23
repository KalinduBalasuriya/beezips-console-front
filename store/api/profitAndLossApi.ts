import { baseApi } from "./baseApi";
import type {
  GetMonthlyProfitAndLossArgs,
  MonthlyProfitAndLossDto,
} from "../../lib/api/types";

export const profitAndLossApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* refreshed whenever a stock issue, income, production, expense or fixed
       asset saves — the sources of sales, returns, cost of bottles, expenses
       and depreciation; each of those mutations invalidates "ProfitAndLoss" */
    getMonthlyProfitAndLoss: build.query<MonthlyProfitAndLossDto, GetMonthlyProfitAndLossArgs>({
      query: ({ year, month }) => ({
        url: "/profit-and-loss/monthly",
        params: { year, month },
      }),
      providesTags: ["ProfitAndLoss"],
    }),
  }),
});

export const { useGetMonthlyProfitAndLossQuery } = profitAndLossApi;
