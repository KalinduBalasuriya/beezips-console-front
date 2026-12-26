"use client";

import { ChevronDown } from "lucide-react";
import { getApiErrorMessages } from "../../lib/api/errors";
import type { InventoryItemDto, RawMaterialCategory } from "../../lib/api/types";
import { RAW_MATERIAL_CATEGORIES } from "../../lib/inventory";
import { C, FONT_BODY } from "../../lib/theme";
import { useSetInventoryCategoryMutation } from "../../store/api/inventoryApi";

/** An item's category: a dropdown that saves on change for a raw material,
 *  plain text for finished goods. */
export default function CategorySelect({ item }: { item: InventoryItemDto }) {
  const [setCategory, { isLoading, error }] = useSetInventoryCategoryMutation();
  const { rawMaterialId } = item;

  if (rawMaterialId === null) return <>{item.category}</>;

  return (
    <>
      <span className="relative inline-block">
        <select
          value={item.category}
          disabled={isLoading}
          onChange={(e) =>
            setCategory({
              rawMaterialId,
              inventoryCategory: e.target.value as RawMaterialCategory,
            })
          }
          aria-label={`Category of ${item.name}`}
          className="appearance-none rounded-lg pl-2.5 pr-7 min-h-11 text-[13px] cursor-pointer disabled:opacity-50 sm:text-sm lg:min-h-8"
          style={{
            fontFamily: FONT_BODY,
            color: C.ink600,
            background: C.surface,
            border: `1px solid ${C.line}`,
          }}
        >
          {RAW_MATERIAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <ChevronDown
          size={13}
          color={C.ink400}
          className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden
        />
      </span>
      {error && !isLoading && (
        <p role="alert" className="mt-1 text-xs max-w-56" style={{ color: C.danger }}>
          {getApiErrorMessages(error).join(" ")}
        </p>
      )}
    </>
  );
}
