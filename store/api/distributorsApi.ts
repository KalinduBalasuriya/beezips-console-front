import { baseApi } from "./baseApi";
import type {
  CreateDistributorRequest,
  CreateDistributorResponse,
  DistributorDto,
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
  useCreateDistributorMutation,
} = distributorsApi;
