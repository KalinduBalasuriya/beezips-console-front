import {
  SALES,
  INCOME_PAYMENTS,
  INVENTORY,
} from "../data/mockData";
import { returnTotals, saleTotals } from "./salesUtils";
import type {
  SaleItem,
  InventoryCategory,
  InventoryItem,
} from "./types";

/**
 * Read model for the dashboard's bottle movements and stock snapshot, and for
 * the Inventory page. The stat cards read the API instead.
 */

/**
 * One movement of bottles between Beezips and a distributor.
 *
 * Stock going out is a sale; stock coming back rides on a payment. They are
 * separate records with separate shapes, but a distributor's history reads as
 * one sequence of "what moved, which way, and what it was worth", so both are
 * flattened into this.
 */
export interface DistributorMovement {
  /** unique across both sources, e.g. `issue-3` or `return-7` */
  id: string;
  kind: "ISSUE" | "RETURN";
  /** ISO business date, yyyy-mm-dd */
  date: string;
  /** whose movement it is — the dashboard lists every distributor's together */
  distributor: string;
  /** the flavors that moved, so the quantities can be opened up */
  items: SaleItem[];
  largePrice: number;
  smallPrice: number;
  large: number;
  small: number;
  /** what the movement was worth: charged on an issue, credited on a return */
  amount: number;
}

/** Every issue and return, newest first, whichever distributor they belong to. */
function allMovements(): DistributorMovement[] {
  const issues: DistributorMovement[] = SALES.map((sale) => {
    const t = saleTotals(sale);
    return {
      id: `issue-${sale.id}`,
      kind: "ISSUE" as const,
      date: sale.date,
      distributor: sale.distributor,
      items: sale.items,
      largePrice: sale.largePrice,
      smallPrice: sale.smallPrice,
      large: t.large,
      small: t.small,
      amount: t.totalAmt,
    };
  });

  const returns: DistributorMovement[] = INCOME_PAYMENTS.map((payment) => {
    const t = returnTotals(payment);
    return {
      id: `return-${payment.id}`,
      kind: "RETURN" as const,
      date: payment.date,
      distributor: payment.distributor,
      items: payment.returns,
      largePrice: payment.largePrice,
      smallPrice: payment.smallPrice,
      large: t.large,
      small: t.small,
      amount: t.totalAmt,
    };
    /* a payment that brought nothing back moved money, not bottles */
  }).filter((m) => m.large + m.small > 0);

  return [...issues, ...returns].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  );
}

/**
 * The latest bottle movements across every distributor — what the dashboard
 * shows. Issues and returns interleave, so six records may be four issues and
 * two returns rather than six sales.
 */
export function recentMovements(limit: number): DistributorMovement[] {
  return allMovements().slice(0, limit);
}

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
