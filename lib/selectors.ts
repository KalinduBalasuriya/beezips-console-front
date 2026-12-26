import { INVENTORY } from "../data/mockData";
import type { InventoryCategory, InventoryItem } from "./types";

/**
 * Read model for the dashboard's stock snapshot and the Inventory page, which
 * are still on mock data.
 */

/** Inventory filtered by category; `"All"` returns everything. */
export function inventoryByCategory(
  category: InventoryCategory | "All",
): InventoryItem[] {
  return category === "All"
    ? INVENTORY
    : INVENTORY.filter((i) => i.category === category);
}

/** An item is low when it has fallen to or below its reorder threshold. */
export function isLowStock(item: InventoryItem): boolean {
  return item.qty <= item.reorder;
}

/** Snapshot slice for the dashboard card: the most at-risk items first, so the
 *  compact view surfaces what needs attention rather than an arbitrary head. */
export function stockSnapshot(
  category: InventoryCategory | "All",
  limit: number,
): InventoryItem[] {
  return [...inventoryByCategory(category)]
    .sort((a, b) => a.qty / a.cap - b.qty / b.cap)
    .slice(0, limit);
}

/** Stable identity for an inventory row: the same juice exists at two sizes,
 *  so name and category alone are not unique. */
export function inventoryKey(item: InventoryItem): string {
  return `${item.category}-${item.name}-${item.bottleSize ?? "NA"}`;
}

/** Display name including the bottle size where one applies. */
export function inventoryLabel(item: InventoryItem): string {
  if (!item.bottleSize) return item.name;
  return `${item.name} (${item.bottleSize === "LARGE" ? "Large" : "Small"})`;
}
