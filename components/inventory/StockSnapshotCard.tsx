"use client";

import { useState } from "react";
import Link from "next/link";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { InventoryItemDto } from "../../lib/api/types";
import {
  filterInventory,
  INVENTORY_FILTERS,
  needsRestock,
  stockRatio,
  stockSnapshot,
  stockText,
  type InventoryFilter,
} from "../../lib/inventory";
import { C, FONT_HEAD, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { ROUTES } from "../../lib/routes";
import { useGetInventoryQuery } from "../../store/api/inventoryApi";
import CategoryFilter from "./CategoryFilter";
import { EmptyState, Skeleton } from "../ui/States";

/** how many lines the compact snapshot shows per filter */
const SNAPSHOT_LIMIT = 6;

const STATUS_SHORT: Record<InventoryItemDto["status"], string> = {
  "In stock": "OK",
  "Low stock": "Low",
  "Out of stock": "Out",
};

export default function StockSnapshotCard() {
  const [category, setCategory] = useState<InventoryFilter>("All");
  const { data, isError, error, isFetching, refetch } = useGetInventoryQuery();
  const inCategory = isError || !data ? undefined : filterInventory(data.items, category);
  const items = inCategory && stockSnapshot(inCategory, SNAPSHOT_LIMIT);

  return (
    <section
      aria-labelledby="stock-snapshot-heading"
      className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
      style={{ background: C.card, border: `1px solid ${C.line}` }}
    >
      <div className="flex items-center justify-between gap-3 mb-2.5 sm:mb-3">
        <h3
          id="stock-snapshot-heading"
          className="text-[13px] font-semibold sm:text-sm"
          style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
        >
          Stock snapshot
        </h3>
        <Link
          href={ROUTES.inventory}
          aria-label="View all inventory"
          className="text-[11px] font-semibold shrink-0 -mr-2 -my-2 px-2 py-2 sm:text-xs sm:-my-1"
          style={{ color: C.brandInk, fontFamily: FONT_BODY }}
        >
          View all
        </Link>
      </div>

      <CategoryFilter
        options={INVENTORY_FILTERS}
        value={category}
        onChange={setCategory}
        className="mb-3"
        label="Filter stock snapshot by category"
      />

      {isError && !isFetching ? (
        <p role="alert" className="text-xs" style={{ color: C.danger, fontFamily: FONT_BODY }}>
          {getApiLoadErrorMessage(error, "Stock could not be loaded.")}{" "}
          <button
            type="button"
            onClick={() => refetch()}
            className="px-2 py-2 min-h-11 font-semibold underline sm:min-h-0"
            style={{ color: C.brandInk }}
          >
            Retry
          </button>
        </p>
      ) : !items ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading stock">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </div>
      ) : inCategory?.length === 0 ? (
        <EmptyState message="No items in this category." />
      ) : items.length === 0 ? (
        <EmptyState
          message="Nothing is low in this category."
          hint="Items appear here once they have a reorder level, set on the Inventory page."
        />
      ) : (
        /* two columns once the card has the full content width to work with */
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 sm:gap-y-3">
          {items.map((item) => {
            const low = needsRestock(item);
            /* empty when out of stock; full when there is no reorder level to
               measure against */
            const pct =
              item.status === "Out of stock"
                ? 0
                : Math.max(0, Math.min(1, stockRatio(item) ?? 1)) * 100;
            return (
              <li key={item.key}>
                <div className="flex items-center justify-between gap-3 text-xs mb-1">
                  <span className="truncate" style={{ color: C.ink700, fontWeight: 500 }}>
                    {item.name}
                  </span>
                  <span
                    className="shrink-0"
                    style={{ fontFamily: FONT_MONO, color: low ? C.danger : C.ink600 }}
                  >
                    {stockText(item.currentStock, item.unit)}
                    {/* colour alone must not carry the meaning (spec §31) */}
                    <span className={`ml-1 ${low ? "font-semibold" : ""}`}>· {STATUS_SHORT[item.status]}</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full" style={{ background: C.line }}>
                  <div
                    className="h-1.5 rounded-full"
                    style={{ width: `${pct}%`, background: low ? C.danger : C.success }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
