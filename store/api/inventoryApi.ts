import { baseApi } from "./baseApi";
import { bottleSizeLabel } from "../../lib/distributor";
import type {
  DistributorHoldingsDto,
  InventoryDto,
  InventoryItemDto,
  RawMaterialCategory,
} from "../../lib/api/types";

interface SetReorderLevelArgs {
  item: InventoryItemDto;
  /** null removes the level */
  reorderLevel: number | null;
}

interface SetCategoryArgs {
  rawMaterialId: number;
  inventoryCategory: RawMaterialCategory;
}

export const inventoryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /* shared by the Inventory page and the dashboard's stock snapshot */
    getInventory: build.query<InventoryDto, void>({
      query: () => "/inventory",
      providesTags: ["Inventory"],
    }),

    /* issues less returns, so the same saves refresh it as the sales figures */
    getDistributorHoldings: build.query<DistributorHoldingsDto, void>({
      query: () => "/inventory/with-distributors",
      providesTags: ["SalesDistribution"],
    }),

    setReorderLevel: build.mutation<void, SetReorderLevelArgs>({
      query: ({ item, reorderLevel }) => ({
        url:
          item.itemType === "FinishedGoods"
            ? `/inventory/finished-goods/${item.flavorId}/${bottleSizeLabel(item.bottleSize)}/reorder-level`
            : `/inventory/raw-materials/${item.rawMaterialId}/reorder-level`,
        method: "PUT",
        body: { reorderLevel },
      }),
      /* show the saved level straight away; the reload brings the new status */
      async onQueryStarted({ item, reorderLevel }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return; // the cell shows the error
        }
        dispatch(
          inventoryApi.util.updateQueryData("getInventory", undefined, (draft) => {
            const saved = draft.items.find((i) => i.key === item.key);
            if (saved) saved.reorderLevel = reorderLevel;
          }),
        );
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Inventory"]),
    }),

    setInventoryCategory: build.mutation<void, SetCategoryArgs>({
      query: ({ rawMaterialId, inventoryCategory }) => ({
        url: `/inventory/raw-materials/${rawMaterialId}/category`,
        method: "PUT",
        body: { inventoryCategory },
      }),
      async onQueryStarted({ rawMaterialId, inventoryCategory }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return; // the dropdown shows the error
        }
        dispatch(
          inventoryApi.util.updateQueryData("getInventory", undefined, (draft) => {
            const saved = draft.items.find((i) => i.rawMaterialId === rawMaterialId);
            if (saved) saved.category = inventoryCategory;
          }),
        );
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Inventory"]),
    }),
  }),
});

export const {
  useGetInventoryQuery,
  useGetDistributorHoldingsQuery,
  useSetReorderLevelMutation,
  useSetInventoryCategoryMutation,
} = inventoryApi;
