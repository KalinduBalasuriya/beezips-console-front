"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { StickyNote, Undo2 } from "lucide-react";
import { useGetAllDistributorsQuery } from "../../store/api/distributorsApi";
import { useGetReturnedBottlesQuery } from "../../store/api/returnedBottlesApi";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type {
  ReturnedBottleRowDto,
  ReturnedBottlesByFlavorDto,
  ReturnedBottlesReportDto,
} from "../../lib/api/types";
import { bottleSizeLabel, returnConditionLabel } from "../../lib/distributor";
import { money, qty as fmtQty, shortDate } from "../../lib/format";
import { monthToDateInColombo, todayInColombo } from "../../lib/period";
import { ROUTES, distributorIdRoute } from "../../lib/routes";
import { C, FONT_BODY, FONT_HEAD, FONT_MONO } from "../../lib/theme";
import type { DateRange } from "../../lib/types";
import DateRangeFilter from "../ui/DateRangeFilter";
import HoverBreakdown from "../ui/HoverBreakdown";
import PageHeader from "../ui/PageHeader";
import Pagination from "../ui/Pagination";
import SegmentedToggle from "../ui/SegmentedToggle";
import Select from "../ui/Select";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";

const PAGE_SIZE = 10;
const ALL_TIME: DateRange = { start: "", end: "" };

type ConditionFilter = "Expired" | "Unsold" | "All";
const CONDITIONS: { value: ConditionFilter; label: string }[] = [
  { value: "Expired", label: "Expired" },
  { value: "Unsold", label: "Unsold" },
  { value: "All", label: "All" },
];

/** What crediting the distributor meant for us, under the value card. */
const VALUE_NOTE: Record<ConditionFilter, string | undefined> = {
  Expired: "Credited to distributors. The cost loss is shown on the Profit & Loss page.",
  Unsold: "Credited to distributors. These bottles went back into stock.",
  All: undefined,
};

const card = { background: C.card, border: `1px solid ${C.line}` };
const mono = { fontFamily: FONT_MONO, color: C.ink900 };

/** e.g. "24 Dec", or "24 Dec 2025" outside the current year */
function dateText(iso: string): string {
  const year = iso.slice(0, 4);
  return year === todayInColombo().slice(0, 4) ? shortDate(iso) : `${shortDate(iso)} ${year}`;
}

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="text-[13px] font-semibold mb-2 sm:text-sm sm:mb-3"
      style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
    >
      {children}
    </h2>
  );
}

function ConditionBadge({ condition }: { condition: string }) {
  const label = returnConditionLabel(condition);
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={
        label === "Expired"
          ? { background: C.dangerBg, color: C.danger }
          : { background: C.infoBg, color: C.info }
      }
    >
      {label}
    </span>
  );
}

/** The income's notes, behind a small icon. */
function NotesIcon({ row }: { row: ReturnedBottleRowDto }) {
  if (!row.notes?.trim()) return null;
  return (
    <HoverBreakdown
      trigger={<StickyNote size={14} color={C.ink600} aria-hidden />}
      title="Notes"
      content={
        <p
          className="text-xs max-w-64 whitespace-pre-wrap break-words"
          style={{ fontFamily: FONT_BODY, color: C.ink700 }}
        >
          {row.notes.trim()}
        </p>
      }
      ariaLabel={`Show notes for ${row.distributorName}, ${dateText(row.date)}`}
      /* 44px to tap on a phone, without making the line any taller */
      triggerClassName="border-b-0! flex items-center justify-center w-11 h-11 -my-3.5! md:w-6 md:h-6 md:-my-1! md:p-0!"
    />
  );
}

/** The summary as a single card, so a phone isn't filled by it. */
function MobileSummary({ report, note }: { report: ReturnedBottlesReportDto; note?: string }) {
  const label = "text-[10px] font-medium uppercase tracking-wide";
  const size = (count: number, unit: string) => (
    <span className="whitespace-nowrap">
      {fmtQty(count)}
      <span className="ml-1 text-[11px] font-normal" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
        {unit}
      </span>
    </span>
  );

  return (
    <div className="rounded-xl p-3 mb-4 sm:hidden" style={{ ...card, fontFamily: FONT_BODY }}>
      <dl className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <dt className={label} style={{ color: C.ink600 }}>
            Bottles returned
          </dt>
          <dd className="flex flex-wrap gap-x-3 text-lg font-semibold mt-0.5" style={mono}>
            {size(report.smallBottles, "small")}
            {size(report.largeBottles, "large")}
          </dd>
          <dd className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
            {fmtQty(report.totalBottles)} total
          </dd>
        </div>
        <div className="shrink-0 text-right">
          <dt className={label} style={{ color: C.ink600 }}>
            Value credited
          </dt>
          <dd className="text-lg font-semibold mt-0.5" style={mono}>
            {money(report.totalValue)}
          </dd>
        </div>
      </dl>
      {note && (
        <p className="text-[11px] mt-2 pt-2" style={{ color: C.ink400, borderTop: `1px solid ${C.line}` }}>
          {note}
        </p>
      )}
    </div>
  );
}

/** The bottle counts in one card and their value in another, from sm up. */
function DesktopSummary({ report, note }: { report: ReturnedBottlesReportDto; note?: string }) {
  const figure = (label: string, value: string, extra?: string) => (
    <div className="min-w-0">
      <dt
        className="text-xs font-medium uppercase tracking-wide"
        style={{ fontFamily: FONT_BODY, color: C.ink600 }}
      >
        {label}
      </dt>
      <dd className="text-xl font-semibold mt-0.5" style={mono}>
        {value}
      </dd>
      {extra && (
        <dd className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
          {extra}
        </dd>
      )}
    </div>
  );

  return (
    <div className="hidden text-center sm:grid sm:grid-cols-2 sm:gap-4 sm:mb-6">
      <dl className="grid grid-cols-3 items-center gap-4 rounded-2xl p-4" style={card}>
        {figure("Large", fmtQty(report.largeBottles), "bottles")}
        {figure("Small", fmtQty(report.smallBottles), "bottles")}
        {figure("Total", fmtQty(report.totalBottles), "bottles")}
      </dl>
      <dl className="grid items-center rounded-2xl p-4" style={card}>
        {figure("Value credited", money(report.totalValue), note)}
      </dl>
    </div>
  );
}

function FlavorTable({ report }: { report: ReturnedBottlesReportDto }) {
  const cells = (f: Pick<ReturnedBottlesByFlavorDto, "smallBottles" | "largeBottles" | "totalBottles" | "value">) => [
    fmtQty(f.smallBottles),
    fmtQty(f.largeBottles),
    fmtQty(f.totalBottles),
    money(f.value),
  ];
  /* small and large already say it, so a phone leaves the total out */
  const TOTAL = 2;
  const pad = "px-2.5 first:pl-3 last:pr-3 sm:px-5 sm:first:pl-5 sm:last:pr-5";

  return (
    <section aria-labelledby="returns-flavor-heading" className="mb-4 sm:mb-6">
      <SectionHeading id="returns-flavor-heading">By flavor</SectionHeading>
      <div className="rounded-xl overflow-x-auto scroll-touch sm:rounded-2xl" style={card}>
        <table className="w-full text-[13px] sm:text-sm" style={{ fontFamily: FONT_BODY }}>
          <thead>
            <tr style={{ color: C.ink400 }}>
              {["Flavor", "Small", "Large", "Total", "Value"].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`${pad} py-2.5 font-medium text-[10px] uppercase tracking-wide whitespace-nowrap sm:text-xs ${
                    i === 0 ? "text-left" : "text-right"
                  } ${i === TOTAL + 1 ? "hidden sm:table-cell" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.byFlavor.map((f) => (
              <tr key={f.flavorId} style={{ borderTop: `1px solid ${C.line}` }}>
                <th scope="row" className={`${pad} py-2.5 text-left font-medium sm:py-3`} style={{ color: C.ink900 }}>
                  {f.flavorName}
                </th>
                {cells(f).map((text, i) => (
                  <td key={i} className={`${pad} py-2.5 text-right whitespace-nowrap sm:py-3 ${i === TOTAL ? "hidden sm:table-cell" : ""}`} style={mono}>
                    {text}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: `1px solid ${C.line}` }}>
              <th scope="row" className={`${pad} py-2.5 text-left font-semibold sm:py-3`} style={{ color: C.ink900 }}>
                Total
              </th>
              {cells({ ...report, value: report.totalValue }).map((text, i) => (
                <td key={i} className={`${pad} py-2.5 text-right font-semibold whitespace-nowrap sm:py-3 ${i === TOTAL ? "hidden sm:table-cell" : ""}`} style={mono}>
                  {text}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function ReturnsTable({ report, rows }: { report: ReturnedBottlesReportDto; rows: ReturnedBottleRowDto[] }) {
  const columns = ["Date", "Distributor", "Flavor", "Size", "Condition", "Qty", "Unit price", "Value"];
  const pad = "px-3 first:pl-5 last:pr-5 xl:px-5";
  /* one income can return the same flavor twice, so its fields alone are not
     a unique key */
  const key = (r: ReturnedBottleRowDto, i: number) => `${r.incomeId}-${i}`;

  const name = (r: ReturnedBottleRowDto, className: string) => (
    <Link href={distributorIdRoute(r.distributorId)} className={className} style={{ color: C.brandInk }}>
      {r.distributorName}
    </Link>
  );

  return (
    <>
      {/* mobile: one card per return */}
      <div className="md:hidden space-y-2.5" style={{ fontFamily: FONT_BODY }}>
        {rows.map((r, i) => (
          <div key={key(r, i)} className="rounded-xl p-3" style={card}>
            <div className="flex items-start justify-between gap-2">
              <span className="flex items-center min-w-0">
                {name(r, "text-[13px] font-semibold leading-tight py-1.5 -my-1.5 min-w-0 break-words")}
                <NotesIcon row={r} />
              </span>
              <ConditionBadge condition={r.condition} />
            </div>
            <p className="text-[11px] mt-1" style={{ color: C.ink400 }}>
              {[dateText(r.date), r.flavorName, bottleSizeLabel(r.bottleSize)].join(" · ")}
            </p>
            <div className="flex items-baseline justify-between gap-2 mt-2 text-[13px]" style={mono}>
              <span className="text-xs" style={{ color: C.ink600 }}>
                {fmtQty(r.quantity)} × {money(r.unitPrice)}
              </span>
              <span className="font-semibold">{money(r.value)}</span>
            </div>
          </div>
        ))}
        <div
          className="rounded-xl p-3 flex items-center justify-between gap-2 text-[13px] font-semibold"
          style={{ ...card, color: C.ink900 }}
        >
          Total
          <span style={{ fontFamily: FONT_MONO }}>
            {fmtQty(report.totalBottles)} bottles · {money(report.totalValue)}
          </span>
        </div>
      </div>

      {/* desktop: table */}
      <div className="hidden md:block rounded-2xl overflow-x-auto scroll-touch" style={card}>
        <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
          <thead>
            <tr style={{ color: C.ink400 }}>
              {columns.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`${pad} py-2.5 font-medium text-xs uppercase tracking-wide whitespace-nowrap ${
                    i >= 5 ? "text-right" : "text-left"
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={key(r, i)} style={{ borderTop: `1px solid ${C.line}` }}>
                <td className={`${pad} py-3 whitespace-nowrap`} style={{ color: C.ink600 }}>
                  {dateText(r.date)}
                </td>
                <td className={`${pad} py-3`}>
                  <span className="flex items-center gap-1">
                    {name(r, "font-medium hover:underline")}
                    <NotesIcon row={r} />
                  </span>
                </td>
                <td className={`${pad} py-3`} style={{ color: C.ink900 }}>
                  {r.flavorName}
                </td>
                <td className={`${pad} py-3`} style={{ color: C.ink600 }}>
                  {bottleSizeLabel(r.bottleSize)}
                </td>
                <td className={`${pad} py-3`}>
                  <ConditionBadge condition={r.condition} />
                </td>
                <td className={`${pad} py-3 text-right whitespace-nowrap`} style={mono}>
                  {fmtQty(r.quantity)}
                </td>
                <td className={`${pad} py-3 text-right whitespace-nowrap`} style={{ ...mono, color: C.ink600 }}>
                  {money(r.unitPrice)}
                </td>
                <td className={`${pad} py-3 text-right font-medium whitespace-nowrap`} style={mono}>
                  {money(r.value)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {/* every return the filters match, not only this page */}
            <tr style={{ borderTop: `1px solid ${C.line}` }}>
              <th scope="row" colSpan={5} className={`${pad} py-3 text-left font-semibold`} style={{ color: C.ink900 }}>
                Total
              </th>
              <td className={`${pad} py-3 text-right font-semibold whitespace-nowrap`} style={mono}>
                {fmtQty(report.totalBottles)}
              </td>
              <td />
              <td className={`${pad} py-3 text-right font-semibold whitespace-nowrap`} style={mono}>
                {money(report.totalValue)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

/** Bottles distributors brought back, expired or unsold, and what they were
 *  credited for them. */
export default function ReturnedBottlesPage() {
  const [month] = useState(monthToDateInColombo);
  const [range, setRange] = useState(month);
  const [condition, setCondition] = useState<ConditionFilter>("Expired");
  const [distributorId, setDistributorId] = useState("");
  const [page, setPage] = useState(1);

  /* the inputs bound each other, but a typed date can still cross over */
  const inverted = range.start !== "" && range.end !== "" && range.start > range.end;

  const { currentData, isFetching, isError, error, refetch } = useGetReturnedBottlesQuery(
    {
      from: range.start || undefined,
      to: range.end || undefined,
      condition: condition === "All" ? undefined : condition,
      distributorId: distributorId ? Number(distributorId) : undefined,
    },
    { skip: inverted },
  );
  /* currentData, not data: never figures from the previous filters */
  const report = inverted || isError ? undefined : currentData;

  const distributors = useGetAllDistributorsQuery();

  /** Any filter change starts again from the first page. */
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };
  const pickRange = filter(setRange);

  const period =
    range.start === month.start && range.end === month.end
      ? "month"
      : !range.start && !range.end
        ? "all"
        : null;

  const rows = report?.rows ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Undo2}
        title="Returned bottles"
        subtitle={
          report &&
          `${fmtQty(report.totalBottles)} ${report.totalBottles === 1 ? "bottle" : "bottles"} returned · ${money(report.totalValue)} credited`
        }
        backHref={ROUTES.reports}
        backLabel="Back to reports"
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
          onChange={(v) => pickRange(v === "month" ? month : ALL_TIME)}
        />
        <SegmentedToggle
          ariaLabel="Filter by condition"
          className="mb-3 sm:mb-5"
          options={CONDITIONS}
          value={condition}
          onChange={filter(setCondition)}
        />
        <div className="mb-3 sm:mb-5 sm:w-56">
          <Select
            aria-label="Filter by distributor"
            value={distributorId}
            onChange={(e) => filter(setDistributorId)(e.target.value)}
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
      ) : !report ? (
        isError && !isFetching ? (
          <ErrorState
            message={getApiLoadErrorMessage(error, "Returned bottles could not be loaded.")}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="space-y-3" aria-busy="true" aria-label="Loading returned bottles">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )
      ) : rows.length === 0 ? (
        <EmptyState message="No returned bottles for these filters." />
      ) : (
        <>
          <MobileSummary report={report} note={VALUE_NOTE[condition]} />
          <DesktopSummary report={report} note={VALUE_NOTE[condition]} />

          {report.byFlavor.length > 0 && <FlavorTable report={report} />}

          <section aria-labelledby="returns-rows-heading">
            <SectionHeading id="returns-rows-heading">All returns</SectionHeading>
            <ReturnsTable report={report} rows={rows.slice(startIndex, startIndex + PAGE_SIZE)} />
            <Pagination
              page={current}
              pageCount={pageCount}
              onPageChange={setPage}
              from={startIndex + 1}
              to={Math.min(startIndex + PAGE_SIZE, rows.length)}
              total={rows.length}
              noun="returns"
            />
          </section>
        </>
      )}
    </div>
  );
}
