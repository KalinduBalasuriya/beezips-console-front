"use client";

import { Wallet, Receipt, TrendingUp } from "lucide-react";
import { money } from "../../lib/format";
import { useGetMonthlyProfitAndLossQuery } from "../../store/api/profitAndLossApi";
import { useGetSpendingSummaryQuery } from "../../store/api/spendingApi";
import { monthLabel, periodLabel } from "../../lib/period";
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
 * The dashboard's headline figures (spec §6).
 *
 * Values cover the first of the current month through today, except profit /
 * loss, which is the calendar month's report and is labelled as such. Each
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

  /* cash collected and profit / loss both come from this month's profit and
     loss report, the one the Profit & Loss page shows */
  const plQuery = useGetMonthlyProfitAndLossQuery(
    range
      ? { year: Number(range.start.slice(0, 4)), month: Number(range.start.slice(5, 7)) }
      : { year: 0, month: 0 },
    { skip: !range },
  );
  /* the report carries the whole month's depreciation, so the profit / loss
     card names the month instead of saying "month to date" */
  const plMonth = range
    ? monthLabel({
        year: Number(range.start.slice(0, 4)),
        month: Number(range.start.slice(5, 7)) - 1,
      })
    : undefined;
  const plLoading = loading || plQuery.isLoading || plQuery.isFetching;
  /* no figure rather than a misleading 0 when the API can't be reached */
  const pl = range && !plQuery.isError ? plQuery.data : undefined;

  const net = pl ? pl.netProfit : null;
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
        /* money only, as on the Income page: empty bottles are left out */
        value={pl ? money(pl.cashCollected.payments) : null}
        loading={plLoading}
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
        loading={plLoading}
        /* the pill names the outcome, so the meaning is not carried by colour
           alone, and unlike `sub` it stays visible on a phone */
        trend={net === null ? undefined : profitable ? "Profit" : "Loss"}
        trendUp={profitable}
        sub={plMonth}
        viewAllHref={ROUTES.financeProfitLoss}
        viewAllLabel="View profit and loss"
      />
    </div>
  );
}
