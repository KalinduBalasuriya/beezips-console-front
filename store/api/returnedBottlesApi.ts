import { baseApi } from "./baseApi";
import type { GetReturnedBottlesArgs, ReturnedBottlesReportDto } from "../../lib/api/types";

export const returnedBottlesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* returns are recorded on an income, so a saved income refreshes this */
    getReturnedBottles: build.query<ReturnedBottlesReportDto, GetReturnedBottlesArgs>({
      query: ({ from, to, condition, distributorId }) => ({
        url: "/returned-bottles",
        params: { from, to, condition, distributorId },
      }),
      providesTags: ["Income"],
    }),
  }),
});

export const { useGetReturnedBottlesQuery } = returnedBottlesApi;
