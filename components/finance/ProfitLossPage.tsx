"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import type { SerializedError } from "@reduxjs/toolkit";
import { ChevronDown, ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { useGetMonthlyCostReportQuery } from "../../store/api/costReportsApi";
import { useGetMonthlyProfitAndLossQuery } from "../../store/api/profitAndLossApi";
import { getApiErrorMessages } from "../../lib/api/errors";
import type {
  ApiBottleSize,
  CostGroupDto,
  MonthlyProfitAndLossDto,
  ProblemDetails,
} from "../../lib/api/types";
import {
  compareMonths,
  currentMonth,
  monthLabel,
  shiftMonth,
} from "../../lib/period";
import { qty } from "../../lib/format";
import { C, FONT_HEAD, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import CostBreakdown from "./CostBreakdown";

/* ---------- formatting ---------- */

const twoDp = (n: number) =>
  n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** `LKR 12,500.00`; a negative figure in brackets, `(LKR 1,200.00)`. */
const lkr = (n: number) => (n < 0 ? `(LKR ${twoDp(-n)})` : `LKR ${twoDp(n)}`);

/** A table figure without the currency, which the heading states. */
const figure = (n: number) => (n < 0 ? `(${twoDp(-n)})` : twoDp(n));

/** A deduction, always in brackets as statements show them. */
const less = (n: number) => (n === 0 ? lkr(0) : `(LKR ${twoDp(Math.abs(n))})`);

/** A margin, `34.93%`. */
const pct = (n: number) => `${twoDp(n)}%`;

/** Red for a loss, green for a gain, plain for nothing either way. */
const signColor = (n: number) => (n > 0 ? C.success : n < 0 ? C.danger : C.ink900);

/** `Small` / `Large`, whichever casing the API sent. */
const sizeLabel = (s: ApiBottleSize) => (s.toUpperCase() === "SMALL" ? "Small" : "Large");

/** The backend's own words for a failed load: ProblemDetails `detail` or
 *  `title` on a 4xx, otherwise the shared plain-language message. */
function loadErrorMessage(error: FetchBaseQueryError | SerializedError | undefined): string {
  if (error && "status" in error && typeof error.status === "number" && error.status < 500) {
    const data = error.data as ProblemDetails | undefined;
    if (data?.detail) return data.detail;
    if (data?.title) return data.title;
  }
  return getApiErrorMessages(error)[0] ?? "Profit and loss could not be loaded.";
}

const card = { background: C.card, border: `1px solid ${C.line}` };
const NAV_BUTTON =
  "flex items-center justify-center rounded-md w-11 h-11 transition-colors hover:bg-black/5 disabled:opacity-35 disabled:cursor-not-allowed sm:w-9 sm:h-9";

function SectionHeading({ id, children, note }: { id: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-2.5 sm:mb-4">
      <h2
        id={id}
        className="text-[13px] font-semibold sm:text-sm"
        style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
      >
        {children}
      </h2>
      {note && (
        <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
          {note}
        </p>
      )}
    </div>
  );
}

/* ---------- 2. the statement ---------- */

function Statement({ pl }: { pl: MonthlyProfitAndLossDto }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (name: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const label = "text-left py-2.5 pr-3 align-top text-[13px]";
  const amount = "py-2.5 text-right align-top whitespace-nowrap text-[13px]";

  const line = (text: string, value: ReactNode, color: string = C.ink900) => (
    <tr style={{ borderTop: `1px solid ${C.line}` }}>
      <th scope="row" className={`${label} font-medium`} style={{ color: C.ink900 }}>
        {text}
      </th>
      <td className={amount} style={{ fontFamily: FONT_MONO, color }}>
        {value}
      </td>
    </tr>
  );

  const subtotal = (text: string, value: number, margin: number) => (
    <tr style={{ borderTop: `2px solid ${C.line}` }}>
      <th scope="row" className={`${label} font-semibold`} style={{ color: C.ink900 }}>
        {text}
        <span className="block text-[11px] font-normal mt-0.5" style={{ color: C.ink400 }}>
          {pct(margin)} of sales
        </span>
      </th>
      <td className={`${amount} font-semibold`} style={{ fontFamily: FONT_MONO, color: signColor(value) }}>
        {lkr(value)}
      </td>
    </tr>
  );

  /* an overhead group that opens to show its lines */
  const group = (g: CostGroupDto) => {
    const expanded = open.has(g.name);
    const panelId = `pl-group-${g.name.replace(/\W+/g, "-").toLowerCase()}`;
    return (
      <>
        <tr style={{ borderTop: `1px solid ${C.line}` }}>
          <th scope="row" className="text-left pr-3 align-top font-medium">
            <button
              type="button"
              onClick={() => toggle(g.name)}
              disabled={g.lines.length === 0}
              aria-expanded={expanded}
              aria-controls={panelId}
              className="flex items-center gap-1.5 min-h-11 text-left text-[13px] disabled:cursor-default sm:min-h-10"
              style={{ fontFamily: FONT_BODY, color: C.ink900 }}
            >
              Less: {g.name}
              {g.lines.length > 0 && (
                <ChevronDown
                  size={14}
                  color={C.ink400}
                  aria-hidden
                  className="shrink-0 transition-transform"
                  style={{ transform: expanded ? "rotate(180deg)" : undefined }}
                />
              )}
            </button>
          </th>
          <td
            className="text-right align-middle whitespace-nowrap text-[13px]"
            style={{ fontFamily: FONT_MONO, color: g.amount ? C.danger : C.ink900 }}
          >
            {less(g.amount)}
          </td>
        </tr>
        {expanded &&
          g.lines.map((l, i) => (
            <tr key={l.name} id={i === 0 ? panelId : undefined}>
              <th scope="row" className="text-left pb-1.5 pl-4 pr-3 font-normal align-top text-[11px]" style={{ color: C.ink600 }}>
                {l.name}
                <span className="ml-1.5" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                  {pct(l.percentage)}
                </span>
              </th>
              <td
                className="pb-1.5 text-right align-top whitespace-nowrap text-[11px]"
                style={{ fontFamily: FONT_MONO, color: C.ink600 }}
              >
                {lkr(l.amount)}
              </td>
            </tr>
          ))}
      </>
    );
  };

  return (
    <table className="w-full" style={{ fontFamily: FONT_BODY }}>
      <tbody>
        <tr>
          <th scope="row" className={`${label} font-medium`} style={{ color: C.ink900 }}>
            Sales
            <span className="block text-[11px] font-normal mt-0.5" style={{ color: C.ink400 }}>
              Paid-for bottles
            </span>
          </th>
          <td className={amount} style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            {lkr(pl.sales)}
          </td>
        </tr>
        {line("Less: Cost of bottles sold", less(pl.costOfBottlesSold), pl.costOfBottlesSold ? C.danger : C.ink900)}
        {line("Less: Expired bottles loss", less(pl.expiredLoss), pl.expiredLoss ? C.danger : C.ink900)}
        {subtotal("Gross profit", pl.grossProfit, pl.grossMarginPercent)}
        {group(pl.expenses)}
        {group(pl.depreciation)}
        {subtotal(`Net ${pl.netProfit < 0 ? "loss" : "profit"}`, pl.netProfit, pl.netMarginPercent)}
      </tbody>
    </table>
  );
}

/* ---------- 3. cash collected ---------- */

function CashCollected({ pl }: { pl: MonthlyProfitAndLossDto }) {
  const c = pl.cashCollected;
  const row = (text: string, value: number, strong = false) => (
    <div
      className="flex items-center justify-between gap-3 py-1.5"
      style={strong ? { borderTop: `1px solid ${C.line}`, marginTop: 4, paddingTop: 8 } : undefined}
    >
      <span className={`text-[12px] ${strong ? "font-semibold" : ""}`} style={{ color: strong ? C.ink900 : C.ink600 }}>
        {text}
      </span>
      <span
        className={`text-[13px] ${strong ? "font-semibold" : ""}`}
        style={{ fontFamily: FONT_MONO, color: C.ink900 }}
      >
        {lkr(value)}
      </span>
    </div>
  );
  const caption = (text: string) => (
    <p className="text-[10px] font-medium uppercase tracking-wide mb-1" style={{ color: C.ink400 }}>
      {text}
    </p>
  );

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6" style={{ fontFamily: FONT_BODY }}>
      <div>
        {caption("How it came in")}
        {row("Payments", c.payments)}
        {row("Empty bottles", c.emptiesValue)}
        {row("Total", c.total, true)}
      </div>
      <div>
        {caption("What it paid for")}
        {row("For bottles", c.forBottles)}
        {row("From old balances", c.fromOldBalances)}
        {row("Advances received", c.advancesReceived)}
      </div>
    </div>
  );
}

/* ---------- 5 & 6. the breakdown tables ---------- */

interface Column<T> {
  label: string;
  /** a text column (name, size): left-aligned, not totalled */
  text?: (row: T) => ReactNode;
  /** a money column: its figure, which the totals row sums */
  amount?: (row: T) => number;
  /** bottles behind the figure, shown muted beneath it and totalled;
   *  hidden when 0 */
  count?: (row: T) => number;
  /** how the figure reads; plain money by default */
  format?: (n: number) => ReactNode;
  /** its colour; red when negative by default */
  color?: (n: number) => string;
}

const defaultColor = (n: number) => (n < 0 ? C.danger : C.ink900);

/**
 * A breakdown as a table from md up and as one card per row on a phone, with
 * a totals row summed from the rows (the same formatting applied to the sum).
 */
function Breakdown<T>({
  rows,
  columns,
  rowKey,
  title,
  minWidth,
  cardList = false,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** the card heading on a phone */
  title: (row: T) => ReactNode;
  minWidth: number;
  /** phone cards as one figure per line, for wide figures that two
   *  columns would wrap at 375px; otherwise two figures per line */
  cardList?: boolean;
}) {
  const sum = (f: (row: T) => number) => rows.reduce((s, r) => s + f(r), 0);
  const totals = columns.map((c) =>
    c.amount ? { amount: sum(c.amount), count: c.count ? sum(c.count) : 0 } : null,
  );

  /* a money figure, with its bottle count beneath when there is one */
  const figureCell = (c: Column<T>, amount: number, count: number) => (
    <>
      {/* nowrap: a sign or "Due" never parts from its number */}
      <span className="whitespace-nowrap" style={{ color: (c.color ?? defaultColor)(amount) }}>
        {(c.format ?? figure)(amount)}
      </span>
      {count > 0 && (
        <span className="block text-[10px] font-normal" style={{ color: C.ink400 }}>
          {qty(count)} btl
        </span>
      )}
    </>
  );
  const rowCount = (c: Column<T>, row: T) => (c.count ? c.count(row) : 0);

  const head = "py-2 px-2 text-[11px] font-medium whitespace-nowrap";
  const num = "py-2.5 px-2 text-right align-top whitespace-nowrap text-[13px]";
  const edge = (i: number) =>
    `${i === 0 ? "pl-0" : ""} ${i === columns.length - 1 ? "pr-0" : ""}`;
  const moneyColumns = columns.filter((c) => c.amount);

  const cardFigures = (figures: { c: Column<T>; amount: number; count: number }[], strong = false) => (
    <dl className={`grid gap-x-4 gap-y-1.5 ${cardList ? "grid-cols-1" : "grid-cols-2"}`}>
      {figures.map(({ c, amount, count }) => (
        <div key={c.label} className="flex items-start justify-between gap-2">
          <dt className="text-[11px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
            {c.label}
          </dt>
          <dd className={`text-[12px] text-right ${strong ? "font-semibold" : ""}`} style={{ fontFamily: FONT_MONO }}>
            {figureCell(c, amount, count)}
          </dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
      {/* phone: one card per row */}
      <ul className="space-y-2 md:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="rounded-lg p-3"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            <p className="text-[13px] font-semibold mb-2" style={{ fontFamily: FONT_BODY, color: C.ink900 }}>
              {title(row)}
            </p>
            {cardFigures(moneyColumns.map((c) => ({ c, amount: c.amount!(row), count: rowCount(c, row) })))}
          </li>
        ))}
        <li className="rounded-lg p-3" style={{ border: `2px solid ${C.line}` }}>
          <p className="text-[13px] font-semibold mb-2" style={{ fontFamily: FONT_BODY, color: C.ink900 }}>
            Total
          </p>
          {cardFigures(
            columns.flatMap((c, i) => (totals[i] ? [{ c, ...totals[i]! }] : [])),
            true,
          )}
        </li>
      </ul>

      {/* md and up: the table */}
      <div className="hidden md:block overflow-x-auto scroll-touch">
        <table className="w-full" style={{ fontFamily: FONT_BODY, minWidth }}>
          <thead>
            <tr style={{ color: C.ink600 }}>
              {columns.map((c, i) => (
                <th
                  key={c.label}
                  scope="col"
                  className={`${head} ${c.amount ? "text-right" : "text-left"} ${edge(i)}`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            {rows.map((row) => (
              <tr key={rowKey(row)} style={{ borderTop: `1px solid ${C.line}` }}>
                {columns.map((c, i) =>
                  c.amount ? (
                    <td key={c.label} className={`${num} ${edge(i)}`}>
                      {figureCell(c, c.amount(row), rowCount(c, row))}
                    </td>
                  ) : (
                    <td
                      key={c.label}
                      className={`py-2.5 px-2 text-left align-top text-[13px] font-medium whitespace-nowrap ${edge(i)}`}
                      style={{ fontFamily: FONT_BODY }}
                    >
                      {c.text?.(row)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
          <tfoot style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            <tr className="font-semibold" style={{ borderTop: `2px solid ${C.line}` }}>
              {columns.map((c, i) => {
                const t = totals[i];
                return t ? (
                  <td key={c.label} className={`${num} ${edge(i)}`}>
                    {figureCell(c, t.amount, t.count)}
                  </td>
                ) : (
                  <td
                    key={c.label}
                    className={`py-2.5 px-2 text-left align-top text-[13px] ${edge(i)}`}
                    style={{ fontFamily: FONT_BODY }}
                  >
                    {i === 0 ? "Total" : ""}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

/* ---------- 5. by distributor: balances or profit ---------- */

/** Dark amber for what a distributor owes; readable on white. */
const AMBER = "#9A6700";

/** Positive = they owe us, negative = we owe them. */
const balanceText = (n: number) =>
  n > 0 ? `Due ${twoDp(n)}` : n < 0 ? `Excess ${twoDp(-n)}` : "Settled";
const balanceColor = (n: number) => (n > 0 ? AMBER : n < 0 ? C.info : C.ink600);
/** Added to the balance: `+ 54,700.00`, or `—` for nothing. */
const plus = (n: number) => (n === 0 ? "—" : `+ ${twoDp(n)}`);
/** Taken off the balance: `− 1,200.00`, or `—` for nothing. */
const minus = (n: number) => (n === 0 ? "—" : `− ${twoDp(n)}`);
const plainColor = () => C.ink900;

type DistributorView = "balances" | "profit";

const DISTRIBUTOR_VIEWS: { value: DistributorView; label: string }[] = [
  { value: "balances", label: "Balances" },
  { value: "profit", label: "Profit" },
];

function ByDistributor({
  pl,
  view,
  onViewChange,
}: {
  pl: MonthlyProfitAndLossDto;
  view: DistributorView;
  onViewChange: (view: DistributorView) => void;
}) {
  const help = (text: string) => (
    <p className="text-[11px] mt-2.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
      {text}
    </p>
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5 sm:mb-4">
        <div>
          <h2
            id="pl-distributors-heading"
            className="text-[13px] font-semibold sm:text-sm"
            style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
          >
            {view === "balances"
              ? "How each distributor's balance changed"
              : "Profit from each distributor"}
          </h2>
          <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
            By distributor · amounts in LKR
          </p>
        </div>
        {/* the same segmented control as the purchase form's Raw material /
            Machinery & Equipment switch: full width on a phone, inline from sm */}
        <div
          role="group"
          aria-label="Distributor view"
          className="grid w-full grid-cols-2 gap-1 p-1 rounded-lg sm:inline-grid sm:w-auto"
          style={{ background: C.surface, border: `1px solid ${C.line}` }}
        >
          {DISTRIBUTOR_VIEWS.map((o) => {
            const active = view === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => onViewChange(o.value)}
                aria-pressed={active}
                /* 44px tall on a phone (touch target), 36px from sm as in the
                   purchase form */
                className="rounded-md px-2 py-1 min-h-11 text-[12px] font-semibold leading-tight whitespace-nowrap transition-colors sm:min-h-9 sm:px-3.5 sm:text-xs"
                style={{
                  fontFamily: FONT_BODY,
                  background: active ? C.brand : "transparent",
                  color: active ? C.ink900 : C.ink600,
                }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>

      {view === "balances" ? (
        pl.distributorBalances.length === 0 ? (
          <EmptyState message="No distributor activity this month." />
        ) : (
          <>
            <Breakdown
              rows={pl.distributorBalances}
              rowKey={(d) => String(d.distributorId)}
              title={(d) => d.name}
              minWidth={960}
              cardList
              columns={[
                { label: "Name", text: (d) => d.name },
                { label: "Balance at start", amount: (d) => d.balanceAtStart, format: balanceText, color: balanceColor },
                { label: "Issued", amount: (d) => d.issued, count: (d) => d.issuedBottles, format: plus, color: plainColor },
                { label: "Unsold returned", amount: (d) => d.unsoldReturned, count: (d) => d.unsoldBottles, format: minus, color: plainColor },
                { label: "Expired returned", amount: (d) => d.expiredReturned, count: (d) => d.expiredBottles, format: minus, color: plainColor },
                { label: "Paid", amount: (d) => d.paid, format: minus, color: plainColor },
                { label: "Empties", amount: (d) => d.empties, format: minus, color: plainColor },
                { label: "Balance at end", amount: (d) => d.balanceAtEnd, format: balanceText, color: balanceColor },
              ]}
            />
            {help(
              "Balance at start + Issued − Unsold − Expired − Paid − Empties = Balance at end. Unsold bottles go back to stock; expired bottles are written off.",
            )}
          </>
        )
      ) : pl.profitByDistributor.length === 0 ? (
        <EmptyState message="No paid-for sales this month." />
      ) : (
        <>
          <Breakdown
            rows={pl.profitByDistributor}
            rowKey={(d) => String(d.distributorId)}
            title={(d) => d.name}
            minWidth={620}
            columns={[
              { label: "Name", text: (d) => d.name },
              { label: "Paid-for sales", amount: (d) => d.sales },
              { label: "Cost of bottles", amount: (d) => d.costOfBottlesSold },
              { label: "Expired loss", amount: (d) => d.expiredLoss },
              { label: "Gross profit", amount: (d) => d.grossProfit, color: signColor },
            ]}
          />
          {help(
            "Paid-for sales: bottles paid for this month. Cost of bottles: what those bottles cost to make. Expired loss: what the expired bottles cost to make. Unsold returns don't affect profit.",
          )}
        </>
      )}
    </>
  );
}

/** Whether the month has nothing at all to report. */
function isEmptyMonth(pl: MonthlyProfitAndLossDto): boolean {
  return (
    pl.distributorBalances.length === 0 &&
    pl.profitByDistributor.length === 0 &&
    pl.byProduct.length === 0 &&
    [
      pl.sales,
      pl.costOfBottlesSold,
      pl.expiredLoss,
      pl.expenses.amount,
      pl.depreciation.amount,
      pl.cashCollected.total,
      pl.valueIssued,
      pl.advancesHeld,
      pl.totalOwedByDistributors,
    ].every((n) => n === 0)
  );
}

/* ---------- the page ---------- */

export default function ProfitLossPage() {
  const thisMonth = useMemo(() => currentMonth(), []);
  const [month, setMonth] = useState(thisMonth);
  const isThisMonth = compareMonths(month, thisMonth) === 0;
  /* the By distributor view; kept here so changing month doesn't reset it */
  const [distributorView, setDistributorView] = useState<DistributorView>("balances");
  /* CalendarMonth is 0-based like Date; the API's month is 1–12 */
  const args = { year: month.year, month: month.month + 1 };

  const plQuery = useGetMonthlyProfitAndLossQuery(args);
  /* where the money went: the API's cost report for the same month */
  const costQuery = useGetMonthlyCostReportQuery(args);

  /* currentData: never show the previous month's figures under a new label */
  const pl = plQuery.currentData;
  const loading = plQuery.isFetching && !pl;
  const failed = plQuery.isError && !plQuery.isFetching;

  const monthPicker = (
    <div
      className="flex items-center rounded-lg sm:gap-1 sm:p-0.5"
      style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
    >
      <button
        type="button"
        onClick={() => setMonth((m) => shiftMonth(m, -1))}
        className={NAV_BUTTON}
        style={{ color: C.brandInk }}
        aria-label="Previous month"
      >
        <ChevronLeft size={16} aria-hidden />
      </button>
      <span
        className="text-center text-[12px] font-semibold whitespace-nowrap sm:min-w-30 sm:text-sm"
        style={{ color: C.ink900 }}
        aria-live="polite"
      >
        {/* "Dec 2026" on a phone, "December 2026" from sm up */}
        <span className="sm:hidden">{monthLabel(month, true)}</span>
        <span className="hidden sm:inline">{monthLabel(month)}</span>
      </span>
      <button
        type="button"
        onClick={() => setMonth((m) => shiftMonth(m, 1))}
        disabled={isThisMonth}
        className={NAV_BUTTON}
        style={{ color: C.brandInk }}
        aria-label="Next month"
      >
        <ChevronRight size={16} aria-hidden />
      </button>
    </div>
  );

  const costSection = (
    <section
      aria-labelledby="pl-breakdown-heading"
      className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
      style={card}
    >
      <SectionHeading id="pl-breakdown-heading">Where the money went</SectionHeading>
      {costQuery.isFetching && !costQuery.currentData ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row" aria-busy="true" aria-label="Loading cost breakdown">
          <Skeleton className="h-48 w-48 rounded-full shrink-0" />
          <div className="w-full space-y-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      ) : costQuery.isError && !costQuery.isFetching ? (
        <ErrorState message="The cost breakdown could not be loaded." onRetry={costQuery.refetch} />
      ) : !costQuery.currentData || costQuery.currentData.totalCost <= 0 ? (
        <EmptyState message="No costs recorded for this month." />
      ) : (
        <CostBreakdown report={costQuery.currentData} />
      )}
    </section>
  );

  let body: ReactNode;
  if (loading) {
    body = (
      <div className="space-y-3" aria-busy="true" aria-label="Loading profit and loss">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  } else if (failed) {
    body = <ErrorState message={loadErrorMessage(plQuery.error)} onRetry={plQuery.refetch} />;
  } else if (!pl) {
    body = null;
  } else if (isEmptyMonth(pl)) {
    body = (
      <div className="space-y-3 sm:space-y-5">
        <EmptyState message="No activity this month" />
        {costSection}
      </div>
    );
  } else {
    const netNegative = pl.netProfit < 0;
    const summary = [
      { label: "Sales", value: lkr(pl.sales), note: "Paid-for bottles", color: C.ink900 },
      {
        label: "Gross profit",
        value: lkr(pl.grossProfit),
        note: `${pct(pl.grossMarginPercent)} gross margin`,
        color: signColor(pl.grossProfit),
      },
      {
        label: `Net ${netNegative ? "loss" : "profit"}`,
        value: lkr(pl.netProfit),
        note: `${pct(pl.netMarginPercent)} net margin`,
        color: netNegative ? C.danger : C.success,
      },
      {
        label: "Cash collected",
        value: lkr(pl.cashCollected.total),
        note: "Payments and empty bottles",
        color: C.ink900,
      },
    ];

    body = (
      <>
        {/* ---------- 1. summary cards: one column on a phone ---------- */}
        <div className="grid grid-cols-1 gap-3 mb-3 sm:grid-cols-2 sm:gap-5 sm:mb-5 lg:grid-cols-4">
          {summary.map((s) => (
            <div key={s.label} className="rounded-xl p-3 sm:rounded-2xl sm:p-4" style={card}>
              <p className="text-[11px] font-medium sm:text-xs" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                {s.label}
              </p>
              <p
                className="text-lg font-semibold mt-0.5 sm:text-xl"
                style={{ fontFamily: FONT_MONO, color: s.color }}
              >
                {s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                {s.note}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {/* ---------- 2. statement ---------- */}
          <section
            aria-labelledby="pl-statement-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
            style={card}
          >
            <SectionHeading
              id="pl-statement-heading"
              note="A sale counts once bottles are both issued and paid for."
            >
              Profit and loss statement
            </SectionHeading>
            <Statement pl={pl} />
          </section>

          {costSection}

          {/* ---------- 3. cash collected ---------- */}
          <section
            aria-labelledby="pl-cash-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5 lg:col-span-2"
            style={card}
          >
            <SectionHeading id="pl-cash-heading" note="Old balances and advances are cash, but not profit.">
              Cash collected
            </SectionHeading>
            <CashCollected pl={pl} />
          </section>

          {/* ---------- 4. information ---------- */}
          <section
            aria-labelledby="pl-info-heading"
            className="rounded-xl px-3 py-2.5 sm:rounded-2xl sm:px-5 sm:py-4 lg:col-span-2"
            style={{ background: C.surface, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <h2 id="pl-info-heading" className="text-[11px] font-medium uppercase tracking-wide" style={{ color: C.ink400 }}>
              Information
            </h2>
            <dl className="grid grid-cols-1 gap-y-1.5 mt-1.5 sm:grid-cols-3 sm:gap-x-6">
              {[
                { label: "Value issued this month", value: pl.valueIssued },
                { label: "Advances held (month end)", value: pl.advancesHeld },
                { label: "Total owed by distributors (month end)", value: pl.totalOwedByDistributors },
              ].map((i) => (
                <div key={i.label} className="flex items-center justify-between gap-3 sm:block">
                  <dt className="text-[11px]" style={{ color: C.ink600 }}>
                    {i.label}
                  </dt>
                  <dd className="text-[12px] sm:text-[13px] sm:mt-0.5" style={{ fontFamily: FONT_MONO, color: C.ink700 }}>
                    {lkr(i.value)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] mt-2" style={{ color: C.ink400 }}>
              Issued stock becomes a sale when it is paid for.
            </p>
          </section>

          {/* ---------- 5. by distributor ---------- */}
          <section
            aria-labelledby="pl-distributors-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5 lg:col-span-2"
            style={card}
          >
            <ByDistributor pl={pl} view={distributorView} onViewChange={setDistributorView} />
          </section>

          {/* ---------- 6. by product (estimated) ---------- */}
          <section
            aria-labelledby="pl-products-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5 lg:col-span-2"
            style={card}
          >
            <SectionHeading
              id="pl-products-heading"
              note="Estimated: payments aren't for a specific product, so they are split by each distributor's recent issue mix. Amounts in LKR."
            >
              By product{" "}
              <span
                className="ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide align-middle"
                style={{ background: C.brandSoft, color: C.brandInk, border: `1px solid ${C.brandLine}` }}
              >
                Estimated
              </span>
            </SectionHeading>
            {pl.byProduct.length === 0 ? (
              <EmptyState message="No product sales this month." />
            ) : (
              <Breakdown
                rows={pl.byProduct}
                rowKey={(p) => `${p.flavorId}-${sizeLabel(p.bottleSize)}`}
                title={(p) => `${p.flavorName} · ${sizeLabel(p.bottleSize)}`}
                minWidth={620}
                columns={[
                  { label: "Flavor", text: (p) => p.flavorName },
                  { label: "Size", text: (p) => sizeLabel(p.bottleSize) },
                  { label: "Sales", amount: (p) => p.sales },
                  { label: "Cost", amount: (p) => p.costOfBottlesSold },
                  { label: "Expired loss", amount: (p) => p.expiredLoss },
                  { label: "Gross profit", amount: (p) => p.grossProfit, color: signColor },
                ]}
              />
            )}
          </section>
        </div>
      </>
    );
  }

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={TrendingUp}
        title="Profit & Loss"
        subtitle={`Paid-for sales · ${monthLabel(month)}`}
        action={monthPicker}
      />
      {body}
    </div>
  );
}
