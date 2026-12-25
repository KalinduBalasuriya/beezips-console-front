import {
  SALES,
  INCOME_PAYMENTS,
  INVENTORY,
} from "../data/mockData";
import { isWithin } from "./period";
import { returnTotals, saleTotals } from "./salesUtils";
import type {
  DateRange,
  SaleItem,
  InventoryCategory,
  InventoryItem,
} from "./types";

/**
 * Read model for the dashboard. Every month-to-date figure in the UI comes from
 * here so the period rule (spec §5) is defined once rather than re-derived in
 * each card.
 */

/** A per-flavor map as a list: biggest holding first, zero rows left out. */
function ranked(map: Map<string, FlavorBottles>): FlavorBottles[] {
  return [...map.values()]
    .filter((f) => f.large !== 0 || f.small !== 0)
    .sort((a, b) => b.large + b.small - (a.large + a.small));
}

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

/* ---------- bottles sold to distributors (spec §47) ---------- */

export interface BottlesSold {
  large: number;
  small: number;
  total: number;
}

/** Per-flavor split of the bottles issued in a period. */
export interface FlavorBottles {
  flavor: string;
  large: number;
  small: number;
}

/**
 * Bottles sold within the period, split by size.
 *
 * Net of returns: a distributor who took 500 small bottles and brought 50 back
 * inside the period sold 450 of them, so issues add and returns subtract. That
 * is the same arithmetic the Sales & Distribution table performs, which is why
 * the stat card and that table agree for any one period.
 *
 * Uses the same date rule as every other figure, so records outside the period
 * are excluded at both ends.
 */
export function bottlesSold(range: DateRange): BottlesSold {
  let large = 0;
  let small = 0;
  for (const m of allMovements()) {
    if (!isWithin(m.date, range)) continue;
    const sign = m.kind === "ISSUE" ? 1 : -1;
    large += sign * m.large;
    small += sign * m.small;
  }
  return { large, small, total: large + small };
}

/** The same figure split by flavor, biggest seller first. */
export function bottlesSoldByFlavor(range: DateRange): FlavorBottles[] {
  const totals = new Map<string, FlavorBottles>();
  for (const m of allMovements()) {
    if (!isWithin(m.date, range)) continue;
    const sign = m.kind === "ISSUE" ? 1 : -1;
    for (const item of m.items) {
      const entry = totals.get(item.flavor) ?? { flavor: item.flavor, large: 0, small: 0 };
      entry.large += sign * item.large;
      entry.small += sign * item.small;
      totals.set(item.flavor, entry);
    }
  }
  return ranked(totals);
}

/* ---------- finished juice in stock, by size and flavor ---------- */

export interface FinishedStock {
  large: number;
  small: number;
  total: number;
}

/** Per-flavor split of the finished bottles on hand. */
export interface FlavorStock {
  flavor: string;
  large: number;
  small: number;
}

/**
 * Finished bottles currently in stock, split by size.
 *
 * This is a stock level, not a period figure — it answers "what is on the
 * shelf right now", so unlike the produced and sold cards it takes no date
 * range. Read straight off the inventory rows, which hold one row per flavor
 * per size.
 */
export function finishedStock(): FinishedStock {
  let large = 0;
  let small = 0;
  for (const item of INVENTORY) {
    if (item.category !== "Finished Goods") continue;
    if (item.bottleSize === "LARGE") large += item.qty;
    else if (item.bottleSize === "SMALL") small += item.qty;
  }
  return { large, small, total: large + small };
}

/**
 * The same stock grouped by flavor, largest holding first. The juice name is
 * shown as-is, so "Mango juice" reads the way it does on the Inventory page.
 */
export function finishedStockByFlavor(): FlavorStock[] {
  const totals = new Map<string, FlavorStock>();
  for (const item of INVENTORY) {
    if (item.category !== "Finished Goods") continue;
    const entry = totals.get(item.name) ?? { flavor: item.name, large: 0, small: 0 };
    if (item.bottleSize === "LARGE") entry.large += item.qty;
    else if (item.bottleSize === "SMALL") entry.small += item.qty;
    totals.set(item.name, entry);
  }
  return [...totals.values()].sort((a, b) => b.large + b.small - (a.large + a.small));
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
