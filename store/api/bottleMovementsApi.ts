import { baseApi } from "./baseApi";
import type { BottleMovementsDto, GetBottleMovementsArgs } from "../../lib/api/types";

export const bottleMovementsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* the issues and returns behind the sales & distribution figures, so the
       same saves (a stock issue, an income) refresh both */
    getBottleMovements: build.query<BottleMovementsDto, GetBottleMovementsArgs>({
      query: ({ from, to, type, distributorId, page, pageSize }) => ({
        url: "/bottle-movements",
        params: { from, to, type, distributorId, page, pageSize },
      }),
      providesTags: ["SalesDistribution"],
    }),
  }),
});

export const { useGetBottleMovementsQuery } = bottleMovementsApi;
