"use client";

import { Wallet, Receipt, TrendingUp } from "lucide-react";
import { money } from "../../lib/format";
import { cashCollected, profitAndLoss } from "../../lib/selectors";
import { selectExpensesTotal, useGetExpensesQuery } from "../../store/api/expensesApi";
import { useGetSpendingSummaryQuery } from "../../store/api/spendingApi";
import { periodLabel } from "../../lib/period";
import { ROUTES } from "../../lib/routes";
import StatCard from "../ui/StatCard";
import BottlesProducedStatCard from "./BottlesProducedStatCard";
import BottlesSoldStatCard from "./BottlesSoldStatCard";
import FinishedStockStatCard from "./FinishedStockStatCard";
import type { DateRange, LoadState } from "../../lib/types";

interface StatCardsRowProps {
  range: DateRange | null;
  state: LoadState;
}

/**
 * The three month-to-date headline figures (spec §6).
 *
 * Every value covers the first of the current month through today, and each
 * "View all" links to the same route its sidebar entry does — no dashboard-only
 * pages (spec §10, §36).
 */
export default function StatCardsRow({ range, state }: StatCardsRowProps) {
  const loading = state !== "ready" || !range;
  const sub = range ? `${periodLabel(range)}, month to date` : undefined;

  /* spending — purchases, expenses and fixed assets together — is the
     Spendings page's summary total, for this month to date */
  const spendingQuery = useGetSpendingSummaryQuery(
    range ? { from: range.start, to: range.end } : { from: "", to: "" },
    { skip: !range },
  );
  const spendingLoading = loading || spendingQuery.isLoading || spendingQuery.isFetching;
  /* no figure rather than a misleading 0 when the API can't be reached */
  const spendingReady = !!range && !!spendingQuery.data && !spendingQuery.isError;

  /* profit / loss still nets cash collected against operating expenses only:
     the same getExpenses query, for the same month-to-date window, that the
     Spendings page's Expenses view opens on */
  const expensesQuery = useGetExpensesQuery(
    range ? { from: range.start, to: range.end } : { from: "", to: "" },
    { skip: !range },
  );
  const expenses = selectExpensesTotal(expensesQuery.data);
  const expensesLoading = loading || expensesQuery.isLoading || expensesQuery.isFetching;
  /* no figure rather than a misleading 0 when the API can't be reached */
  const expensesReady = !!range && !!expensesQuery.data && !expensesQuery.isError;

  const net = range && expensesReady ? profitAndLoss(range, expenses).net : null;
  const profitable = (net ?? 0) >= 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-2.5 sm:gap-4 mb-5 sm:mb-8">
      {/* The two cards that carry a Large/Small pair sit together: each needs a
          second line in a narrow column, so pairing them keeps either from
          stretching a single-figure card beside it. */}
      <BottlesProducedStatCard range={range} sub={sub} />
      <BottlesSoldStatCard range={range} state={state} sub={sub} />
      <FinishedStockStatCard state={state} sub={sub} />
      <StatCard
        icon={Wallet}
        label="Cash collected"
        value={range ? money(cashCollected(range)) : null}
        loading={loading}
        sub={sub}
        viewAllHref={ROUTES.financeIncome}
        viewAllLabel="View all income"
      />
      <StatCard
        icon={Receipt}
        label="Spendings"
        value={spendingReady ? money(spendingQuery.data!.total) : null}
        loading={spendingLoading}
        sub={sub}
        viewAllHref={ROUTES.financeSpendings}
        viewAllLabel="View all spendings"
      />

      {/* No card carries a span, so every one occupies a single column and they
          all render at the same width. */}
      <StatCard
        icon={TrendingUp}
        label="Profit / loss"
        value={net !== null ? money(net) : null}
        loading={expensesLoading}
        /* the pill names the outcome, so the meaning is not carried by colour
           alone, and unlike `sub` it stays visible on a phone */
        trend={net === null ? undefined : profitable ? "Profit" : "Loss"}
        trendUp={profitable}
        sub={sub}
        viewAllHref={ROUTES.financeProfitLoss}
        viewAllLabel="View profit and loss"
      />
    </div>
  );
}
