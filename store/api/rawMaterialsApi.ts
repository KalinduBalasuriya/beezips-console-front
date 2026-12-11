import { baseApi } from "./baseApi";
import type { RawMaterialDto, RawMaterialPurpose } from "../../lib/api/types";

export const rawMaterialsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** The materials a form may offer. The API filters by purpose: production
     *  leaves out fruit and the packaging it derives from the bottle counts,
     *  purchase lists what can be bought in. Each purpose is its own cache
     *  entry. The lists carry no stock levels, so stock-changing saves don't
     *  invalidate them. */
    getSelectableRawMaterials: build.query<RawMaterialDto[], RawMaterialPurpose>({
      query: (purpose) => ({
        url: "/raw-materials/selectable",
        params: { purpose },
      }),
      providesTags: (result) => [
        { type: "RawMaterial", id: "SELECTABLE" },
        ...(result ?? []).map(({ id }) => ({
          type: "RawMaterial" as const,
          id,
        })),
      ],
    }),
  }),
});

export const { useGetSelectableRawMaterialsQuery } = rawMaterialsApi;
