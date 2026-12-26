import type { InventoryItemDto, RawMaterialCategory } from "./api/types";

/** The categories a raw material can be filed under. */
export const RAW_MATERIAL_CATEGORIES: readonly RawMaterialCategory[] = [
  "Packaging",
  "Ingredients",
  "Fruits",
  "Utilities",
];

export type InventoryFilter = "All" | InventoryItemDto["category"];

/** The category tabs, shared by the Inventory page and the dashboard. */
export const INVENTORY_FILTERS: readonly { value: InventoryFilter; label: string }[] = [
  { value: "All", label: "All" },
  ...RAW_MATERIAL_CATEGORIES.map((c) => ({ value: c, label: c })),
  { value: "Finished goods", label: "Finished Goods" },
];

export function filterInventory(
  items: InventoryItemDto[],
  filter: InventoryFilter,
): InventoryItemDto[] {
  return filter === "All" ? items : items.filter((i) => i.category === filter);
}

/** e.g. "1,800 pcs" or "2.5 kg"; raw materials are weighed to 3 decimals. */
export function stockText(quantity: number, unit: string): string {
  return `${quantity.toLocaleString("en-LK", { maximumFractionDigits: 3 })} ${unit}`;
}

/** True for Low stock and Out of stock. */
export function needsRestock(item: InventoryItemDto): boolean {
  return item.status !== "In stock";
}

/** Stock as a share of the reorder level; null when no level is set. */
export function stockRatio({ currentStock, reorderLevel }: InventoryItemDto): number | null {
  if (reorderLevel === null) return null;
  if (reorderLevel === 0) return currentStock > 0 ? Infinity : 0;
  return currentStock / reorderLevel;
}

const byRatio = (a: InventoryItemDto, b: InventoryItemDto) => {
  const ra = stockRatio(a);
  const rb = stockRatio(b);
  if (ra === rb) return 0;
  if (ra === null) return 1;
  if (rb === null) return -1;
  return ra - rb;
};

/** What the dashboard lists: out of stock, then low, each furthest below its
 *  reorder level first, topped up with the in-stock items nearest to theirs. */
export function stockSnapshot(items: InventoryItemDto[], limit: number): InventoryItemDto[] {
  const withStatus = (status: InventoryItemDto["status"]) =>
    items.filter((i) => i.status === status).sort(byRatio);
  return [
    ...withStatus("Out of stock"),
    ...withStatus("Low stock"),
    ...withStatus("In stock").filter((i) => i.reorderLevel !== null),
  ].slice(0, limit);
}
