"use client";

import {
  AlertTriangle,
  Boxes,
  Factory,
  Milk,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { SizeCountDto } from "../../lib/api/types";
import { EMPTY_VALUE, money, qty as fmtQty } from "../../lib/format";
import { periodLabel } from "../../lib/period";
import { ROUTES } from "../../lib/routes";
import { C, FONT_BODY } from "../../lib/theme";
import { useGetDashboardSummaryQuery } from "../../store/api/dashboardApi";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import StatCard from "../ui/StatCard";

/**
 * "3,300 LARGE  4,550 SMALL", wrapping onto two lines on a narrow card. Either
 * number opens the flavors behind it on hover or tap.
 */
function SizeFigures({ count, what }: { count: SizeCountDto; what: string }) {
  const figure = (key: "large" | "small", label: "Large" | "Small") => {
    const value = fmtQty(count[key]);
    /* a negative flavor stays, so the rows add up to the total */
    const rows: BreakdownRow[] = count.byFlavor
      .filter((f) => f[key] !== 0)
      .map((f) => ({ label: f.flavorName, value: fmtQty(f[key]) }));

    return (
      <div className="inline-flex items-baseline gap-1">
        {rows.length === 0 ? (
          value
        ) : (
          <HoverBreakdown
            trigger={<span style={{ color: C.ink900 }}>{value}</span>}
            title={`${label} bottles ${what} by flavor`}
            rows={rows}
            total={value}
            ariaLabel={`${value} ${label.toLowerCase()} bottles ${what}. Show breakdown by flavor`}
            /* no padding, so the card keeps its height; on a phone an invisible
               overlay makes the tap area 44px, growing up from Large and down
               from Small so the two stacked numbers never overlap */
            triggerClassName={`relative block py-0! my-0! -mb-px! after:absolute after:inset-x-0 after:content-[''] sm:after:hidden ${
              key === "large" ? "after:-top-4 after:bottom-0" : "after:top-0 after:-bottom-4"
            }`}
          />
        )}
        <span
          className="text-[10px] font-normal uppercase tracking-wide"
          style={{ fontFamily: FONT_BODY, color: C.ink400 }}
        >
          {label}
        </span>
      </div>
    );
  };

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      {figure("large", "Large")}
      {figure("small", "Small")}
    </div>
  );
}

/**
 * The dashboard's six headline figures (spec §6), all from one request.
 *
 * The API decides the period and the arithmetic; the cards only format. Each
 * "View all" links to the same route its sidebar entry does — no dashboard-only
 * pages (spec §10, §36).
 */
export default function StatCardsRow() {
  const { data, error, isError, isFetching, refetch } = useGetDashboardSummaryQuery();

  const failed = isError && !isFetching;
  /* nothing from an earlier load once a request has failed: the banner says the
     figures are missing, so the cards must not show old ones */
  const summary = isError || isFetching ? undefined : data;
  const loading = !summary && !failed;

  const range = summary
    ? `${periodLabel({ start: summary.from, end: summary.to })}, month to date`
    : undefined;

  /* null reads as loading in StatCard; a failed load shows a dash, never a 0 */
  const missing = failed ? EMPTY_VALUE : null;
  const amount = (value: number | undefined) =>
    value === undefined ? missing : money(value);
  const bottles = (count: SizeCountDto | undefined, what: string) =>
    count ? <SizeFigures count={count} what={what} /> : missing;
  const bottlesSub = (count: SizeCountDto | undefined, when: string | undefined) =>
    count ? `${fmtQty(count.total)} total · ${when}` : undefined;

  const profitable = (summary?.profitOrLoss ?? 0) >= 0;

  return (
    <>
      {failed && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 mb-2.5 sm:px-4 sm:mb-4"
          style={{ background: C.dangerBg, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
        >
          <AlertTriangle size={16} color={C.danger} className="shrink-0" aria-hidden />
          <p className="flex-1 min-w-0 text-[13px] font-medium break-words" style={{ color: C.danger }}>
            {getApiLoadErrorMessage(error, "Could not load the dashboard figures.")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="shrink-0 rounded-lg px-3 py-1 min-h-8 text-xs font-semibold"
            style={{ background: C.card, color: C.ink900, border: `1px solid ${C.line}` }}
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-2.5 sm:gap-4 mb-5 sm:mb-8">
        <StatCard
          icon={Factory}
          label="Bottles produced"
          value={bottles(summary?.bottlesProduced, "produced")}
          loading={loading}
          sub={bottlesSub(summary?.bottlesProduced, range)}
          viewAllHref={ROUTES.production}
          viewAllLabel="View all bottles produced"
        />
        {/* issued minus returned, so it can go below zero in a month where more
            came back than went out */}
        <StatCard
          icon={Milk}
          label="Total bottles sold"
          value={bottles(summary?.bottlesSold, "sold")}
          loading={loading}
          sub={bottlesSub(summary?.bottlesSold, range)}
          viewAllHref={ROUTES.sales}
          viewAllLabel="View all sales and distribution records"
        />
        <StatCard
          icon={Boxes}
          label="Finished bottles in stock"
          value={bottles(summary?.finishedBottlesInStock, "in stock")}
          loading={loading}
          sub={bottlesSub(summary?.finishedBottlesInStock, "available now")}
          viewAllHref={ROUTES.inventory}
          viewAllLabel="View all finished stock"
        />
        <StatCard
          icon={Wallet}
          label="Cash collected"
          value={amount(summary?.cashCollected)}
          loading={loading}
          sub={range}
          viewAllHref={ROUTES.financeIncome}
          viewAllLabel="View all income"
        />
        <StatCard
          icon={Receipt}
          label="Spendings"
          value={amount(summary?.spendings)}
          loading={loading}
          sub={range}
          viewAllHref={ROUTES.financeSpendings}
          viewAllLabel="View all spendings"
        />
        <StatCard
          icon={TrendingUp}
          label="Profit / loss"
          value={amount(summary?.profitOrLoss)}
          loading={loading}
          /* the pill names the outcome, so the meaning is not carried by colour
             alone, and unlike `sub` it stays visible on a phone */
          trend={summary ? (profitable ? "Profit" : "Loss") : undefined}
          trendUp={profitable}
          sub={range}
          viewAllHref={ROUTES.financeProfitLoss}
          viewAllLabel="View profit and loss"
        />
      </div>
    </>
  );
}
