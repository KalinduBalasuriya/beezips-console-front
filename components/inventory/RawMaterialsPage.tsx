"use client";

import { useState } from "react";
import { Boxes, Plus, Search } from "lucide-react";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import { filterInventory, INVENTORY_FILTERS, type InventoryFilter } from "../../lib/inventory";
import { C, FONT_BODY } from "../../lib/theme";
import { useGetInventoryQuery } from "../../store/api/inventoryApi";
import PageHeader from "../ui/PageHeader";
import CategoryFilter from "./CategoryFilter";
import DistributorHoldings from "./DistributorHoldings";
import InventoryTable from "./InventoryTable";
import { useModals } from "../layout/AppShell";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";

type Tab = InventoryFilter | "With distributors";

/** The full Inventory register — raw materials and finished goods,
 *  plus the bottles distributors are holding. */
export default function InventoryPage() {
  const { open } = useModals();
  const [tab, setTab] = useState<Tab>("All");
  /* kept apart: one searches item names, the other distributor names */
  const [itemQuery, setItemQuery] = useState("");
  const [distributorQuery, setDistributorQuery] = useState("");
  const { data, isError, error, isFetching, refetch } = useGetInventoryQuery();
  const inventory = isError ? undefined : data;

  const onDistributors = tab === "With distributors";
  const query = onDistributors ? distributorQuery : itemQuery;
  const setQuery = onDistributors ? setDistributorQuery : setItemQuery;

  const tabs: { value: Tab; label: string; count?: number }[] = [
    ...INVENTORY_FILTERS.map((f) => ({
      ...f,
      count: inventory && filterInventory(inventory.items, f.value).length,
    })),
    { value: "With distributors", label: "With distributors" },
  ];

  const items = () => {
    if (!inventory) {
      return isError && !isFetching ? (
        <ErrorState
          message={getApiLoadErrorMessage(error, "Inventory could not be loaded.")}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading inventory">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      );
    }
    const inTab = onDistributors ? [] : filterInventory(inventory.items, tab);
    if (inTab.length === 0) return <EmptyState message="No items in this category." />;
    const search = itemQuery.trim().toLowerCase();
    const rows = inTab.filter((i) => i.name.toLowerCase().includes(search));
    return rows.length === 0 ? (
      <EmptyState message="No inventory matches your search." />
    ) : (
      <InventoryTable items={rows} />
    );
  };

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Boxes}
        title="Inventory"
        subtitle={
          inventory &&
          `${inventory.itemCount} items tracked · ${inventory.belowReorderCount} below reorder level`
        }
        action={
          <button
            onClick={() => open("purchase")}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
          >
            <Plus size={15} aria-hidden /> Add purchase
          </button>
        }
      />

      <div className="flex flex-col gap-2.5 mb-3 sm:flex-row sm:items-center sm:gap-3 sm:mb-5">
        <div
          className="flex items-center gap-2 rounded-full px-3.5 py-1.5 min-h-11 w-full sm:w-auto shrink-0"
          style={{ background: C.card, border: `1px solid ${C.line}` }}
        >
          <Search size={15} color={C.ink400} className="shrink-0" aria-hidden />
          <input
            placeholder={onDistributors ? "Search distributors..." : "Search inventory..."}
            aria-label={onDistributors ? "Search distributors by name" : "Search inventory by name"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="text-base sm:text-sm outline-none bg-transparent w-full sm:w-47.5 min-w-0"
            style={{ fontFamily: FONT_BODY, color: C.ink900 }}
          />
        </div>
        <CategoryFilter
          options={tabs}
          value={tab}
          onChange={setTab}
          label="Filter inventory by category"
        />
      </div>

      {onDistributors ? <DistributorHoldings query={distributorQuery} /> : items()}
    </div>
  );
}
