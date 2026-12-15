import { baseApi } from "./baseApi";
import type {
  CreateFixedAssetRequest,
  CreateFixedAssetResponse,
} from "../../lib/api/types";

export const fixedAssetsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* no tags to invalidate yet: nothing lists fixed assets. When a query
       does, give it a tag and invalidate it here. */
    createFixedAsset: build.mutation<CreateFixedAssetResponse, CreateFixedAssetRequest>({
      query: (body) => ({ url: "/fixed-assets", method: "POST", body }),
    }),
  }),
});

export const { useCreateFixedAssetMutation } = fixedAssetsApi;
