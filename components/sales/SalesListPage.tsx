"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Receipt, Search, Truck } from "lucide-react";
import { useGetSalesDistributionQuery } from "../../store/api/salesDistributionApi";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { BottleSummaryDto } from "../../lib/api/types";
import { monthToDateInColombo } from "../../lib/period";
import { money, qty as fmtQty, EMPTY_VALUE } from "../../lib/format";
import { bottleMovementsRoute } from "../../lib/routes";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import Pagination from "../ui/Pagination";
import DateRangeFilter from "../ui/DateRangeFilter";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import { ErrorState, Skeleton } from "../ui/States";
import DistributorTotalsTable from "./DistributorTotalsTable";

/** distributors per page: each row carries two hoverable figures and a status,
 *  so a shorter page reads better than a long scroll */
const PAGE_SIZE = 4;

/**
 * Sales & Distribution: what each distributor bought in a chosen window.
 *
 * Stock goes out on one visit and unsold bottles come back with a payment on
 * another, so a single issue record never states what a distributor bought.
 * This page nets the two off and shows one line per distributor — 500 small
 * taken less 50 returned reads as 450.
 *
 * The window opens on month-to-date. The figures above the table cover every
 * distributor in it; the search only narrows the table.
 */
export default function SalesListPage() {
  const [range, setRange] = useState(monthToDateInColombo);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  /* a year being typed passes through 0002, 0020…: wait for the whole of it */
  const typing = range.start < "1900" || range.end < "1900";
  const { currentData, isFetching, isError, error, refetch } = useGetSalesDistributionQuery(
    { from: range.start, to: range.end },
    { skip: typing },
  );
  /* currentData, not data: never another window's figures under these dates */
  const sales = typing || isError ? undefined : currentData;

  const rows = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    return (sales?.distributors ?? []).filter((d) => d.name.toLowerCase().includes(wanted));
  }, [sales, query]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  /* a filter change can leave the user past the last page — clamp on read so
     the list never renders blank */
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;
  const pageRows = rows.slice(startIndex, startIndex + PAGE_SIZE);

  const search = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const pickRange = (next: typeof range) => {
    setRange(next);
    setPage(1);
  };

  /** A size's net figure, opening the flavors behind it on hover or tap. */
  const sizeFigure = (label: "Large" | "Small", bottles: BottleSummaryDto) => {
    const value = bottles.net;

    if (bottles.issued === 0 && bottles.returned === 0) {
      return <span style={{ fontFamily: FONT_MONO, color: C.ink400 }}>{EMPTY_VALUE}</span>;
    }

    const breakdown: BreakdownRow[] = bottles.byFlavor.map((f) => ({
      label: f.flavorName,
      value: fmtQty(f.net),
    }));

    return (
      <HoverBreakdown
        trigger={<span style={{ fontFamily: FONT_MONO }}>{fmtQty(value)}</span>}
        title={`${label} bottles sold by flavor`}
        rows={breakdown}
        total={fmtQty(value)}
        ariaLabel={`${fmtQty(value)} ${label.toLowerCase()} bottles sold. Show breakdown by flavor`}
        triggerClassName="min-h-11 inline-flex items-center text-[15px] font-semibold sm:text-lg"
      />
    );
  };

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Truck}
        title="Sales & distribution"
        subtitle={
          sales &&
          `${sales.distributorCount} ${sales.distributorCount === 1 ? "distributor" : "distributors"} in this window`
        }
        action={
          <div className="flex items-center gap-2 w-full sm:w-auto sm:gap-3 shrink-0">
            <div
              className="flex items-center gap-2 rounded-full px-3.5 py-1.5 min-h-11 flex-1 min-w-0 sm:flex-none"
              style={{ background: C.card, border: `1px solid ${C.line}` }}
            >
              <Search size={15} color={C.ink400} className="shrink-0" aria-hidden />
              <input
                placeholder="Search distributors..."
                aria-label="Search by distributor"
                value={query}
                onChange={(e) => search(e.target.value)}
                className="text-base sm:text-sm outline-none bg-transparent w-full sm:w-47.5 min-w-0"
                style={{ fontFamily: FONT_BODY, color: C.ink900 }}
              />
            </div>
            {/* the issues and returns behind these figures, for the same dates */}
            <Link
              href={bottleMovementsRoute(typing ? {} : { from: range.start, to: range.end })}
              className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold shrink-0 transition-transform active:scale-[0.98]"
              style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
            >
              <Receipt size={15} aria-hidden /> View sales
            </Link>
          </div>
        }
      />

      <DateRangeFilter
        range={range}
        onChange={pickRange}
        onReset={() => pickRange(monthToDateInColombo())}
      />

      {!sales ? (
        isError && !isFetching ? (
          <ErrorState
            message={getApiLoadErrorMessage(error, "Sales could not be loaded.")}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="space-y-3" aria-busy="true" aria-label="Loading sales">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )
      ) : (
        <>
          {/* issues less the bottles that came back inside the window */}
          <dl
            className="rounded-xl px-3 py-3 mb-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:rounded-2xl sm:px-5 sm:py-4 sm:mb-4 lg:grid-cols-4"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                Large bottles sold
              </dt>
              <dd className="mt-0.5" style={{ color: C.ink900 }}>
                {sizeFigure("Large", sales.large)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                Small bottles sold
              </dt>
              <dd className="mt-0.5" style={{ color: C.ink900 }}>
                {sizeFigure("Small", sales.small)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                Bottles in total
              </dt>
              <dd
                className="text-[15px] font-semibold mt-0.5 sm:text-lg"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {fmtQty(sales.totalBottles)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                Value after returns
              </dt>
              <dd
                className="text-[15px] font-semibold mt-0.5 sm:text-lg"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {money(sales.valueAfterReturns)}
              </dd>
            </div>
          </dl>

          <DistributorTotalsTable
            rows={pageRows}
            emptyMessage={
              query.trim() && sales.distributors.length > 0
                ? "No distributors match your search."
                : "No issues or returns in this date range."
            }
          />

          <Pagination
            page={current}
            pageCount={pageCount}
            onPageChange={setPage}
            from={rows.length === 0 ? 0 : startIndex + 1}
            to={Math.min(startIndex + PAGE_SIZE, rows.length)}
            total={rows.length}
            noun="distributors"
          />
        </>
      )}
    </div>
  );
}
