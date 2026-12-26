"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { useGetBottleMovementsQuery } from "../../store/api/bottleMovementsApi";
import { useGetAllDistributorsQuery } from "../../store/api/distributorsApi";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { BottleMovementsDto, BottleMovementType } from "../../lib/api/types";
import { money, qty as fmtQty } from "../../lib/format";
import { monthToDateInColombo } from "../../lib/period";
import { ROUTES, bottleMovementsRoute, type BottleMovementFilters } from "../../lib/routes";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import type { DateRange } from "../../lib/types";
import DateRangeFilter from "../ui/DateRangeFilter";
import PageHeader from "../ui/PageHeader";
import Pagination from "../ui/Pagination";
import SegmentedToggle from "../ui/SegmentedToggle";
import Select from "../ui/Select";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import BottleMovementsTable from "./BottleMovementsTable";

const PAGE_SIZE = 20;
const TYPES: { value: BottleMovementType | "All"; label: string }[] = [
  { value: "All", label: "All" },
  { value: "Issued", label: "Issued" },
  { value: "Returned", label: "Returned" },
];

/** The filters a query string asks for, ignoring anything malformed. */
function readFilters(params: { get: (name: string) => string | null }): BottleMovementFilters & { page: number } {
  const matching = (name: string, pattern: RegExp) => {
    const value = params.get(name);
    return value && pattern.test(value) ? value : undefined;
  };
  const type = params.get("type");
  return {
    from: matching("from", /^\d{4}-\d{2}-\d{2}$/),
    to: matching("to", /^\d{4}-\d{2}-\d{2}$/),
    type: type === "Issued" || type === "Returned" ? type : undefined,
    distributorId: Number(matching("distributorId", /^[1-9]\d{0,8}$/)) || undefined,
    page: Number(matching("page", /^[1-9]\d{0,5}$/)) || 1,
  };
}

/** Totals for every matching movement: one card on a phone, one each from sm. */
function Summary({ totals: t, type }: { totals: BottleMovementsDto["totals"]; type?: BottleMovementType }) {
  const counts = (large: number, small: number) => `${fmtQty(large)} large · ${fmtQty(small)} small`;
  const figures = [
    type !== "Returned" && {
      label: "Issued",
      value: money(t.issuedValue),
      note: counts(t.issuedLarge, t.issuedSmall),
      color: C.ink900,
    },
    type !== "Issued" && {
      label: "Returned",
      value: money(t.returnedValue),
      note: counts(t.returnedLarge, t.returnedSmall),
      color: C.danger,
    },
    /* needs both sides: with one filtered out it would be a wrong figure */
    !type && {
      label: "Value after returns",
      value: money(t.issuedValue - t.returnedValue),
      note: undefined,
      color: C.ink900,
    },
  ].filter((f) => f !== false);

  return (
    <dl
      className="rounded-xl px-3 mb-3 border sm:grid sm:gap-4 sm:p-0 sm:mb-5 sm:border-0 sm:rounded-none sm:bg-transparent! sm:grid-cols-3"
      style={{ background: C.card, borderColor: C.line, fontFamily: FONT_BODY }}
    >
      {figures.map((f) => (
        <div
          key={f.label}
          className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-2.5 border-b last:border-b-0 sm:flex sm:flex-col sm:justify-center sm:rounded-2xl sm:p-4 sm:border sm:last:border-b sm:text-center"
          style={{ background: C.card, borderColor: C.line }}
        >
          <dt
            className="text-[10px] font-medium uppercase tracking-wide sm:text-xs"
            style={{ color: C.ink600 }}
          >
            {f.label}
          </dt>
          <dd
            className="text-[15px] font-semibold text-right sm:text-center sm:text-xl sm:mt-0.5"
            style={{ fontFamily: FONT_MONO, color: f.color }}
          >
            {f.value}
          </dd>
          {f.note && (
            <dd className="col-span-2 text-[11px] sm:mt-0.5" style={{ color: C.ink400 }}>
              {f.note}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/**
 * Every issue and return, filtered and paged by the API.
 *
 * The query string is the state: a view can be bookmarked or linked to, and
 * the browser's back button steps through the filters.
 */
export default function BottleMovementsPage() {
  const params = useSearchParams();
  const filters = readFilters(params);
  const { type, distributorId, page } = filters;
  const urlRange: DateRange = { start: filters.from ?? "", end: filters.to ?? "" };

  /* the inputs keep what is being typed; the URL only gets finished dates */
  const [range, setRange] = useState(urlRange);
  const urlKey = `${urlRange.start}|${urlRange.end}`;
  const [syncedKey, setSyncedKey] = useState(urlKey);
  if (syncedKey !== urlKey) {
    setSyncedKey(urlKey);
    setRange(urlRange);
  }

  const [month] = useState(monthToDateInColombo);
  const inverted = range.start !== "" && range.end !== "" && range.start > range.end;

  /* pushState rather than router.push: useSearchParams follows it, and there
     is nothing on the server to fetch again */
  const go = (change: Partial<BottleMovementFilters>) =>
    window.history.pushState(null, "", bottleMovementsRoute({ ...filters, page: 1, ...change }));

  const pickRange = (next: DateRange) => {
    setRange(next);
    /* a year being typed passes through 0002, 0020…: wait for the whole of it */
    const finished = [next.start, next.end].every((d) => d === "" || d >= "1900");
    const crossed = next.start !== "" && next.end !== "" && next.start > next.end;
    if (finished && !crossed) go({ from: next.start || undefined, to: next.end || undefined });
  };

  const { data, currentData, isFetching, isError, error, refetch } = useGetBottleMovementsQuery(
    { from: filters.from, to: filters.to, type, distributorId, page, pageSize: PAGE_SIZE },
    { skip: inverted },
  );
  const movements = inverted || isError ? undefined : currentData;
  /* the totals cover every page, so they stay up while another page loads */
  const samePick =
    data &&
    data.from === (filters.from ?? null) &&
    data.to === (filters.to ?? null) &&
    data.type === (type ?? null) &&
    data.distributorId === (distributorId ?? null);
  const summary = inverted || isError ? undefined : (currentData ?? (samePick ? data : undefined));

  const totalCount = summary?.totalCount ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  /* an old link can point past the last page: show the last one instead */
  const pastEnd = !!movements && movements.totalCount > 0 && page > pageCount;
  const lastPageHref = bottleMovementsRoute({ ...filters, page: pageCount });
  useEffect(() => {
    if (pastEnd) window.history.replaceState(null, "", lastPageHref);
  }, [pastEnd, lastPageHref]);

  const distributors = useGetAllDistributorsQuery();
  const distributorName = distributorId
    ? (distributors.data?.find((d) => d.id === distributorId)?.name ??
      movements?.items[0]?.distributorName ??
      "one distributor")
    : "all distributors";

  const period =
    range.start === month.start && range.end === month.end
      ? "month"
      : !range.start && !range.end
        ? "all"
        : null;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={ArrowLeftRight}
        title="Bottle movements"
        subtitle={
          summary &&
          `${fmtQty(totalCount)} ${totalCount === 1 ? "movement" : "movements"} · ${distributorName}`
        }
        backHref={ROUTES.sales}
        backLabel="Back to sales & distribution"
      />

      {/* each control keeps its own bottom margin, so wrapped rows stay spaced */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
        <DateRangeFilter range={range} onChange={pickRange} />
        <SegmentedToggle
          ariaLabel="Quick dates"
          className="mb-3 sm:mb-5"
          options={[
            { value: "month", label: "This month" },
            { value: "all", label: "All time" },
          ]}
          value={period}
          onChange={(v) => pickRange(v === "month" ? month : { start: "", end: "" })}
        />
        <SegmentedToggle
          ariaLabel="Filter by type"
          className="mb-3 sm:mb-5"
          options={TYPES}
          value={type ?? "All"}
          onChange={(v) => go({ type: v === "All" ? undefined : v })}
        />
        <div className="mb-3 sm:mb-5 sm:w-56">
          <Select
            aria-label="Filter by distributor"
            value={distributorId ?? ""}
            onChange={(e) => go({ distributorId: Number(e.target.value) || undefined })}
          >
            <option value="">All distributors</option>
            {distributors.isError && <option disabled>Distributors could not be loaded</option>}
            {distributors.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {inverted ? (
        <EmptyState message="The From date must be on or before the To date." />
      ) : isError && !isFetching ? (
        <ErrorState
          message={getApiLoadErrorMessage(error, "Bottle movements could not be loaded.")}
          onRetry={() => refetch()}
        />
      ) : summary && totalCount === 0 ? (
        <EmptyState message="No bottle movements for these filters." />
      ) : (
        <>
          {summary ? (
            <Summary totals={summary.totals} type={type} />
          ) : (
            <Skeleton className="h-24 w-full mb-3 sm:mb-5" />
          )}

          {movements && !pastEnd ? (
            <BottleMovementsTable movements={movements.items} />
          ) : (
            <div className="space-y-2.5" aria-busy="true" aria-label="Loading bottle movements">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          )}

          {summary && (
            <Pagination
              page={Math.min(page, pageCount)}
              pageCount={pageCount}
              onPageChange={(next) => go({ page: next })}
              from={(Math.min(page, pageCount) - 1) * PAGE_SIZE + 1}
              to={Math.min(page * PAGE_SIZE, totalCount)}
              total={totalCount}
              noun="movements"
            />
          )}
        </>
      )}
    </div>
  );
}
