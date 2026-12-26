import { baseApi } from "./baseApi";
import type {
  CreatePulpExtractionRequest,
  PulpExtractionResultDto,
} from "../../lib/api/types";

export const pulpExtractionsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* turns fruit stock into pulp stock */
    createPulpExtraction: build.mutation<PulpExtractionResultDto, CreatePulpExtractionRequest>({
      query: (body) => ({ url: "/pulp-extractions", method: "POST", body }),
      invalidatesTags: ["Inventory"],
    }),
  }),
});

export const { useCreatePulpExtractionMutation } = pulpExtractionsApi;
