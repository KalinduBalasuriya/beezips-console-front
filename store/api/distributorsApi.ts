import { baseApi } from "./baseApi";
import type {
  CreateDistributorRequest,
  CreateDistributorResponse,
  DistributorAccountDto,
  DistributorDto,
  DistributorStatementDto,
  GetDistributorAccountArgs,
  GetDistributorStatementArgs,
} from "../../lib/api/types";

export const distributorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* each entry carries its current balance, so the list also refreshes when
       an income or stock issue moves one of the accounts */
    getDistributors: build.query<DistributorDto[], void>({
      query: () => "/distributors",
      providesTags: (result) => [
        { type: "Distributor", id: "LIST" },
        ...(result ?? []).flatMap(({ id }) => [
          { type: "Distributor" as const, id },
          { type: "DistributorAccount" as const, id },
        ]),
      ],
    }),

    /* inactive ones too, for filtering past records */
    getAllDistributors: build.query<DistributorDto[], void>({
      query: () => ({ url: "/distributors", params: { includeInactive: true } }),
      providesTags: [{ type: "Distributor", id: "LIST" }],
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

    /* every issue and income with a running balance; shares the account's tag
       because the same saves move both */
    getDistributorStatement: build.query<DistributorStatementDto, GetDistributorStatementArgs>({
      query: ({ distributorId, from, to }) => ({
        url: `/distributors/${distributorId}/statement`,
        params: { from, to },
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
  useGetAllDistributorsQuery,
  useGetDistributorByIdQuery,
  useGetDistributorAccountQuery,
  useGetDistributorStatementQuery,
  useCreateDistributorMutation,
} = distributorsApi;
