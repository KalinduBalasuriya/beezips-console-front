"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import { TrendingUp } from "lucide-react";
import { useGetMonthlyCostReportQuery } from "../../store/api/costReportsApi";
import { useGetMonthlyProfitAndLossQuery } from "../../store/api/profitAndLossApi";
import { getApiErrorMessages } from "../../lib/api/errors";
import type {
  CostGroupDto,
  MonthlyProfitAndLossDto,
  ProductSalesLineDto,
} from "../../lib/api/types";
import { monthToDate, periodLabel } from "../../lib/period";
import { money, qty } from "../../lib/format";
import { C, FONT_HEAD, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import CostBreakdown from "./CostBreakdown";

/** A margin as the API gives it (34.93 → `34.9%`). */
const pct = (n: number) =>
  `${n.toLocaleString("en-LK", { maximumFractionDigits: 1 })}%`;

/** Green for a gain, red for a loss, plain for nothing either way. */
const signColor = (n: number) => (n > 0 ? C.success : n < 0 ? C.danger : C.ink900);

/** A deduction, shown in brackets as statements do: `(4,705Rs)`. */
const deduction = (n: number) => (n === 0 ? money(0) : `(${money(Math.abs(n))})`);

/** A flavor at a size, e.g. `Soursop · Large`. */
const productName = (line: ProductSalesLineDto) => `${line.flavorName} · ${line.bottleSize}`;

const card = { background: C.card, border: `1px solid ${C.line}` };

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="text-[13px] font-semibold mb-2.5 sm:text-sm sm:mb-4"
      style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
    >
      {children}
    </h2>
  );
}

/**
 * The month's income statement, from GET /profit-and-loss/monthly:
 * sales less returns, less what the bottles cost, less overheads.
 */
function Statement({ pl }: { pl: MonthlyProfitAndLossDto }) {
  const amountCell = "py-2.5 text-right align-top whitespace-nowrap text-[13px]";
  const labelCell = "text-left py-2.5 pr-3 font-medium align-top";

  const deductionRow = (label: string, value: number, note?: string) => (
    <tr style={{ borderTop: `1px solid ${C.line}` }}>
      <th scope="row" className={labelCell}>
        <span className="text-[13px]" style={{ color: C.ink900 }}>
          {label}
        </span>
        {note && (
          <span className="block text-[11px] font-normal mt-0.5" style={{ color: C.ink400 }}>
            {note}
          </span>
        )}
      </th>
      <td className={amountCell} style={{ fontFamily: FONT_MONO, color: value ? C.danger : C.ink900 }}>
        {deduction(value)}
      </td>
    </tr>
  );

  const subtotalRow = (label: string, value: number, note?: string, last = false) => (
    <tr style={{ borderTop: `2px solid ${C.line}` }}>
      <th scope="row" className={`${labelCell} font-semibold`}>
        <span className="text-[13px]" style={{ color: C.ink900 }}>
          {label}
        </span>
        {note && (
          <span className="block text-[11px] font-normal mt-0.5" style={{ color: C.ink400 }}>
            {note}
          </span>
        )}
      </th>
      <td
        className={`${amountCell} font-semibold ${last ? "text-sm" : ""}`}
        style={{ fontFamily: FONT_MONO, color: signColor(value) }}
      >
        {money(value)}
      </td>
    </tr>
  );

  /* an overhead group with its lines indented beneath it */
  const overheadRows = (group: CostGroupDto) => (
    <>
      {deductionRow(group.name, group.amount)}
      {group.lines.map((line) => (
        <tr key={line.name}>
          <th scope="row" className="text-left pb-1.5 pl-3 pr-3 font-normal align-top">
            <span className="text-[11px]" style={{ color: C.ink600 }}>
              {line.name}
            </span>
          </th>
          <td
            className="pb-1.5 text-right align-top whitespace-nowrap text-[11px]"
            style={{ fontFamily: FONT_MONO, color: C.ink600 }}
          >
            {money(line.amount)}
          </td>
        </tr>
      ))}
    </>
  );

  return (
    <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
      <tbody>
        <tr>
          <th scope="row" className={labelCell}>
            <span className="text-[13px]" style={{ color: C.ink900 }}>
              Gross sales
            </span>
            <span className="block text-[11px] font-normal mt-0.5" style={{ color: C.ink400 }}>
              Bottles issued to distributors
            </span>
          </th>
          <td className={amountCell} style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            {money(pl.grossSales)}
          </td>
        </tr>
        {deductionRow("Returns", pl.returns, "Unsold bottles brought back")}
        {subtotalRow("Net sales", pl.netSales)}
        {deductionRow("Cost of bottles sold", pl.costOfBottlesSold)}
        {subtotalRow("Gross profit", pl.grossProfit, `${pct(pl.grossMarginPercent)} gross margin`)}
        {overheadRows(pl.expenses)}
        {overheadRows(pl.depreciation)}
        {deductionRow("Total overheads", pl.totalOverheads)}
        {subtotalRow(
          `Net ${pl.netProfit >= 0 ? "profit" : "loss"}`,
          pl.netProfit,
          `${pct(pl.netMarginPercent)} net margin`,
          true,
        )}
      </tbody>
    </table>
  );
}

/**
 * Sales by flavor and size: a card per product on a phone, a table from md.
 * Totals are the API's own month figures, so they match the statement.
 */
function SalesByProduct({ pl }: { pl: MonthlyProfitAndLossDto }) {
  const lines = pl.salesByProduct;
  const head = "py-2 px-2 text-[11px] font-medium whitespace-nowrap";
  const num = "py-2.5 px-2 text-right whitespace-nowrap text-[13px]";
  const totalIssued = lines.reduce((s, l) => s + l.bottlesIssued, 0);
  const totalReturned = lines.reduce((s, l) => s + l.bottlesReturned, 0);

  const detail = (label: string, value: ReactNode, color: string = C.ink900) => (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
        {label}
      </span>
      <span className="text-[12px]" style={{ fontFamily: FONT_MONO, color }}>
        {value}
      </span>
    </div>
  );

  return (
    <>
      {/* phone: one card per product */}
      <ul className="space-y-2 md:hidden">
        {lines.map((l) => (
          <li
            key={`${l.flavorId}-${l.bottleSize}`}
            className="rounded-lg p-3"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[13px] font-semibold" style={{ fontFamily: FONT_BODY, color: C.ink900 }}>
                {productName(l)}
              </span>
              <span
                className="text-[13px] font-semibold shrink-0"
                style={{ fontFamily: FONT_MONO, color: signColor(l.grossProfit) }}
              >
                {money(l.grossProfit)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {detail("Issued", qty(l.bottlesIssued))}
              {detail("Gross sales", money(l.grossSales))}
              {detail("Returned", qty(l.bottlesReturned))}
              {detail("Returns", deduction(l.returns), l.returns ? C.danger : C.ink900)}
              {detail("Net sales", money(l.netSales), signColor(l.netSales))}
              {detail("Cost", deduction(l.costOfBottlesSold), l.costOfBottlesSold ? C.danger : C.ink900)}
            </div>
          </li>
        ))}
      </ul>

      {/* md and up: the table */}
      <div className="hidden md:block overflow-x-auto scroll-touch">
        <table className="w-full min-w-[720px]" style={{ fontFamily: FONT_BODY }}>
          <thead>
            <tr style={{ color: C.ink600 }}>
              <th scope="col" className={`${head} text-left pl-0`}>Product</th>
              <th scope="col" className={`${head} text-right`}>Issued</th>
              <th scope="col" className={`${head} text-right`}>Gross sales</th>
              <th scope="col" className={`${head} text-right`}>Returned</th>
              <th scope="col" className={`${head} text-right`}>Returns</th>
              <th scope="col" className={`${head} text-right`}>Net sales</th>
              <th scope="col" className={`${head} text-right`}>Cost of bottles</th>
              <th scope="col" className={`${head} text-right pr-0`}>Gross profit</th>
            </tr>
          </thead>
          <tbody style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            {lines.map((l) => (
              <tr key={`${l.flavorId}-${l.bottleSize}`} style={{ borderTop: `1px solid ${C.line}` }}>
                <th
                  scope="row"
                  className="py-2.5 pr-2 text-left text-[13px] font-medium whitespace-nowrap"
                  style={{ fontFamily: FONT_BODY }}
                >
                  {productName(l)}
                </th>
                <td className={num}>{qty(l.bottlesIssued)}</td>
                <td className={num}>{money(l.grossSales)}</td>
                <td className={num}>{qty(l.bottlesReturned)}</td>
                <td className={num} style={{ color: l.returns ? C.danger : undefined }}>
                  {deduction(l.returns)}
                </td>
                <td className={num} style={{ color: signColor(l.netSales) }}>
                  {money(l.netSales)}
                </td>
                <td className={num} style={{ color: l.costOfBottlesSold ? C.danger : undefined }}>
                  {deduction(l.costOfBottlesSold)}
                </td>
                <td className={`${num} pr-0 font-semibold`} style={{ color: signColor(l.grossProfit) }}>
                  {money(l.grossProfit)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
            <tr className="font-semibold" style={{ borderTop: `2px solid ${C.line}` }}>
              <th scope="row" className="py-2.5 pr-2 text-left text-[13px]" style={{ fontFamily: FONT_BODY }}>
                Total
              </th>
              <td className={num}>{qty(totalIssued)}</td>
              <td className={num}>{money(pl.grossSales)}</td>
              <td className={num}>{qty(totalReturned)}</td>
              <td className={num} style={{ color: pl.returns ? C.danger : undefined }}>
                {deduction(pl.returns)}
              </td>
              <td className={num} style={{ color: signColor(pl.netSales) }}>
                {money(pl.netSales)}
              </td>
              <td className={num} style={{ color: pl.costOfBottlesSold ? C.danger : undefined }}>
                {deduction(pl.costOfBottlesSold)}
              </td>
              <td className={`${num} pr-0`} style={{ color: signColor(pl.grossProfit) }}>
                {money(pl.grossProfit)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

export default function ProfitLossPage() {
  const range = useMemo(() => monthToDate(), []);
  /* the API reports whole months: ask for the month this period is in */
  const [year, month] = range.start.split("-").map(Number);
  const plQuery = useGetMonthlyProfitAndLossQuery({ year, month });
  /* where the money went: the API's cost report for the same month */
  const costQuery = useGetMonthlyCostReportQuery({ year, month });

  const pl = plQuery.data;
  const profitable = (pl?.netProfit ?? 0) >= 0;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={TrendingUp}
        title="Profit & Loss"
        subtitle={`Month to date · ${periodLabel(range)}`}
      />

      {plQuery.isLoading ? (
        <div className="space-y-3 mb-3 sm:mb-5" aria-busy="true" aria-label="Loading profit and loss">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </div>
      ) : plQuery.isError && !plQuery.isFetching ? (
        <div className="mb-3 sm:mb-5">
          <ErrorState
            message={
              getApiErrorMessages(plQuery.error)[0] ?? "Profit and loss could not be loaded."
            }
            onRetry={plQuery.refetch}
          />
        </div>
      ) : pl ? (
        <>
          {/* headline position */}
          <div className="rounded-xl p-4 mb-3 sm:rounded-2xl sm:p-5 sm:mb-5" style={card}>
            <p
              className="text-[10px] font-medium uppercase tracking-wide sm:text-xs"
              style={{ fontFamily: FONT_BODY, color: C.ink600 }}
            >
              Net {profitable ? "profit" : "loss"}
            </p>
            <p
              className="text-2xl font-semibold mt-1 sm:text-3xl"
              style={{ fontFamily: FONT_MONO, color: profitable ? C.success : C.danger }}
            >
              {money(pl.netProfit)}
            </p>
            <p className="text-xs mt-1" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
              {/* the word carries the meaning, not just the colour (spec §31) */}
              {profitable ? "Profit" : "Loss"} · {pct(pl.netMarginPercent)} of net sales, after
              cost of bottles and overheads
            </p>
          </div>

          {/* key figures: one column on a phone */}
          <div className="grid grid-cols-1 gap-3 mb-3 sm:grid-cols-3 sm:gap-5 sm:mb-5">
            {[
              { label: "Net sales", value: pl.netSales, note: `${money(pl.grossSales)} issued, less returns` },
              { label: "Gross profit", value: pl.grossProfit, note: `${pct(pl.grossMarginPercent)} gross margin` },
              { label: "Overheads", value: -pl.totalOverheads, note: "Expenses and depreciation" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl p-3 sm:rounded-2xl sm:p-4" style={card}>
                <p className="text-[11px] font-medium sm:text-xs" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                  {s.label}
                </p>
                <p
                  className="text-lg font-semibold mt-0.5 sm:text-xl"
                  style={{ fontFamily: FONT_MONO, color: s.value < 0 ? C.danger : C.ink900 }}
                >
                  {s.value < 0 ? deduction(s.value) : money(s.value)}
                </p>
                <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                  {s.note}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
        {/* statement */}
        {pl && (
          <section
            aria-labelledby="pl-statement-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
            style={card}
          >
            <SectionHeading id="pl-statement-heading">Statement</SectionHeading>
            <Statement pl={pl} />
          </section>
        )}

        {/* expense breakdown */}
        <section
          aria-labelledby="pl-breakdown-heading"
          className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
          style={card}
        >
          <SectionHeading id="pl-breakdown-heading">Where the money went</SectionHeading>

          {costQuery.isLoading ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row" aria-busy="true" aria-label="Loading cost breakdown">
              <Skeleton className="h-48 w-48 rounded-full shrink-0" />
              <div className="w-full space-y-2">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            </div>
          ) : costQuery.isError && !costQuery.isFetching ? (
            <ErrorState
              message="The cost breakdown could not be loaded."
              onRetry={costQuery.refetch}
            />
          ) : !costQuery.data || costQuery.data.totalCost <= 0 ? (
            <EmptyState message="No costs recorded for this month." />
          ) : (
            <CostBreakdown report={costQuery.data} />
          )}
        </section>

        {/* sales by flavor and size */}
        {pl && (
          <section
            aria-labelledby="pl-products-heading"
            className="rounded-xl p-3 sm:rounded-2xl sm:p-5 lg:col-span-2"
            style={card}
          >
            <SectionHeading id="pl-products-heading">Sales by product</SectionHeading>
            {pl.salesByProduct.length === 0 ? (
              <EmptyState message="No bottles issued or returned this month." />
            ) : (
              <SalesByProduct pl={pl} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
