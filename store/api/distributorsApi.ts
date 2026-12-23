import { baseApi } from "./baseApi";
import type {
  CreateDistributorRequest,
  CreateDistributorResponse,
  DistributorAccountDto,
  DistributorDto,
  GetDistributorAccountArgs,
} from "../../lib/api/types";

export const distributorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDistributors: build.query<DistributorDto[], void>({
      query: () => "/distributors",
      providesTags: (result) => [
        { type: "Distributor", id: "LIST" },
        ...(result ?? []).map(({ id }) => ({ type: "Distributor" as const, id })),
      ],
    }),

    getDistributorById: build.query<DistributorDto, number>({
      query: (id) => `/distributors/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Distributor", id }],
    }),

    /* balance and last issued unit prices as of a date; refreshed by incomes
       and stock issues, which both move the account */
    getDistributorAccount: build.query<DistributorAccountDto, GetDistributorAccountArgs>({
      query: ({ distributorId, asOf }) => ({
        url: `/distributors/${distributorId}/account`,
        params: { asOf },
      }),
      providesTags: (_result, _error, { distributorId }) => [
        { type: "DistributorAccount", id: distributorId },
      ],
    }),

    /* refreshes the distributors list, so a new distributor shows at once */
    createDistributor: build.mutation<CreateDistributorResponse, CreateDistributorRequest>({
      query: (body) => ({ url: "/distributors", method: "POST", body }),
      invalidatesTags: [{ type: "Distributor", id: "LIST" }],
    }),
  }),
});

export const {
  useGetDistributorsQuery,
  useGetDistributorByIdQuery,
  useGetDistributorAccountQuery,
  useCreateDistributorMutation,
} = distributorsApi;
