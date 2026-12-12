import { baseApi } from "./baseApi";
import type {
  CreatePulpExtractionRequest,
  PulpExtractionResultDto,
} from "../../lib/api/types";

export const pulpExtractionsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* no tags to invalidate yet: nothing lists extractions or fruit stock.
       When such a query exists, give it a tag and invalidate it here. */
    createPulpExtraction: build.mutation<PulpExtractionResultDto, CreatePulpExtractionRequest>({
      query: (body) => ({ url: "/pulp-extractions", method: "POST", body }),
    }),
  }),
});

export const { useCreatePulpExtractionMutation } = pulpExtractionsApi;
