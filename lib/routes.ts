/**
 * Every route in the app, in one place.
 *
 * Components link to `ROUTES.*` rather than to literal strings so a path is
 * defined once and the compiler catches a rename everywhere it is used.
 */
export const ROUTES = {
  dashboard: "/dashboard",
  purchasing: "/purchasing",
  production: "/production",
  sales: "/sales-and-distribution",
  inventory: "/inventory",
  distributors: "/distributors",
  financeSpendings: "/finance/spendings",
  financeIncome: "/finance/income",
  financeProfitLoss: "/finance/profit-loss",
  reports: "/reports",
  reportsReturnedBottles: "/reports/returned-bottles",
} as const;

/** Profile route for one distributor: who they are, what they owe, what they
 *  have bought in total. */
export function distributorRoute(name: string): string {
  return `${ROUTES.distributors}/${encodeURIComponent(name)}`;
}

/** Profile route for a distributor the API knows, by its database id. The
 *  name-based route above is kept for pages still built on the sales ledger,
 *  which knows distributors only by name; the profile resolves those names. */
export function distributorIdRoute(id: number): string {
  return `${ROUTES.distributors}/${id}`;
}

/** That distributor's statement — reached from "View sales" on the profile,
 *  rather than directly from a distributor's name. */
export function distributorSalesRoute(id: number): string {
  return `${distributorIdRoute(id)}/sales`;
}

/** The lists the Spendings page switches between. */
export const SPENDING_VIEWS = ["purchases", "expenses", "fixedAssets"] as const;
export type SpendingView = (typeof SPENDING_VIEWS)[number];

/** The Spendings page opened on one of its views, e.g. its expenses. */
export function spendingsRoute(view: SpendingView): string {
  return `${ROUTES.financeSpendings}?view=${view}`;
}

/** True when `pathname` is `href` or one of its nested routes. */
export function isRouteActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
