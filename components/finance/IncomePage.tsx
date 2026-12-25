"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ChevronDown, HandCoins, Plus } from "lucide-react";
import { useGetIncomesQuery } from "../../store/api/incomesApi";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { IncomeListItemDto } from "../../lib/api/types";
import { paymentMethodLabel } from "../../lib/distributor";
import { monthToDateInColombo } from "../../lib/period";
import { money, shortDate, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import Pagination from "../ui/Pagination";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import PeriodToggle from "./PeriodToggle";
import { useModals } from "../layout/AppShell";
import { distributorIdRoute } from "../../lib/routes";

const PAGE_SIZE = 8;
const COLUMNS = ["Date", "Distributor", "Method", "Reference", "Amount"];

/** A row only opens when it has more to say than its own columns do. */
const hasDetails = (income: IncomeListItemDto) => income.payments.length > 1 || !!income.notes;

const methodsText = (income: IncomeListItemDto) =>
  income.methods.map(paymentMethodLabel).join(" + ") || EMPTY_VALUE;

/** Each payment behind an income, and its notes. */
function IncomeDetails({ income }: { income: IncomeListItemDto }) {
  return (
    <div className="lg:max-w-2xl" style={{ fontFamily: FONT_BODY }}>
      <ul>
        {income.payments.map((p, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4 py-1.5">
            <span className="text-[13px] min-w-0 break-words" style={{ color: C.ink700 }}>
              {[paymentMethodLabel(p.paymentMethod), p.reference].filter(Boolean).join(" · ")}
            </span>
            <span
              className="text-xs font-semibold whitespace-nowrap shrink-0"
              style={{ fontFamily: FONT_MONO, color: C.ink900 }}
            >
              {money(p.amount)}
            </span>
          </li>
        ))}
      </ul>
      {income.notes && (
        <p className="text-xs mt-1.5 break-words" style={{ color: C.ink600 }}>
          <span className="font-semibold">Notes:</span> {income.notes}
        </p>
      )}
    </div>
  );
}

/** Money actually received from distributors, one row per income. */
export default function IncomePage() {
  const { open } = useModals();
  const [monthOnly, setMonthOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [openIds, setOpenIds] = useState<number[]>([]);
  const [range] = useState(monthToDateInColombo);

  const { currentData, isFetching, isError, error, refetch } = useGetIncomesQuery(
    monthOnly ? { from: range.start, to: range.end } : {},
  );
  /* currentData, not data: never the other period's figures under this one */
  const incomes = isError ? undefined : currentData;
  const rows = incomes?.items ?? [];

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;
  const pageRows = rows.slice(startIndex, startIndex + PAGE_SIZE);

  const toggle = (id: number) =>
    setOpenIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

  /** e.g. "24 Dec", or "24 Dec 2025" outside the current year */
  const dateText = (iso: string) => {
    const year = iso.slice(0, 4);
    return year === range.end.slice(0, 4) ? shortDate(iso) : `${shortDate(iso)} ${year}`;
  };

  const chevron = (expanded: boolean) => (
    <ChevronDown
      size={15}
      color={C.ink400}
      aria-hidden
      className="shrink-0 transition-transform"
      style={{ transform: expanded ? "rotate(180deg)" : undefined }}
    />
  );

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={HandCoins}
        title="Income"
        subtitle={
          incomes &&
          `${money(incomes.totalCollected)} collected across ${incomes.count} ${incomes.count === 1 ? "payment" : "payments"} · ${monthOnly ? "this month" : "all time"}`
        }
        action={
          <button
            onClick={() => open("income")}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
          >
            <Plus size={15} aria-hidden /> Record payment
          </button>
        }
      />

      <PeriodToggle
        monthOnly={monthOnly}
        onChange={(v) => {
          setMonthOnly(v);
          setPage(1);
        }}
        range={range}
      />

      {!incomes ? (
        isError && !isFetching ? (
          <ErrorState
            message={getApiLoadErrorMessage(error, "Payments could not be loaded.")}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="space-y-2.5" aria-busy="true" aria-label="Loading payments">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )
      ) : rows.length === 0 ? (
        <EmptyState
          message="No payments in this period."
          hint="Use Record payment to log cash received."
        />
      ) : (
        <>
          {/* mobile: one card per payment */}
          <div className="md:hidden space-y-2.5">
            {pageRows.map((p) => {
              const expanded = openIds.includes(p.incomeId);
              return (
                <div
                  key={p.incomeId}
                  className={`rounded-xl px-3 pt-3 ${hasDetails(p) ? "" : "pb-3"}`}
                  style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={distributorIdRoute(p.distributorId)}
                      className="text-[13px] font-semibold text-left leading-tight py-1.5 -my-1.5"
                      style={{ color: C.brandInk }}
                    >
                      {p.distributorName}
                    </Link>
                    <span
                      className="text-[13px] font-semibold shrink-0"
                      style={{ fontFamily: FONT_MONO, color: C.success }}
                    >
                      {money(p.amount)}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 break-words" style={{ color: C.ink400 }}>
                    {[dateText(p.incomeDate), methodsText(p), p.references.join(", ")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {hasDetails(p) && (
                    <button
                      type="button"
                      onClick={() => toggle(p.incomeId)}
                      aria-expanded={expanded}
                      className="w-full mt-2 min-h-11 flex items-center justify-between gap-2 text-xs font-semibold"
                      style={{ color: C.brandInk, borderTop: `1px solid ${C.line}` }}
                    >
                      {expanded ? "Hide details" : "Show details"}
                      {chevron(expanded)}
                    </button>
                  )}
                  {hasDetails(p) && expanded && (
                    <div className="pb-3">
                      <IncomeDetails income={p} />
                    </div>
                  )}
                </div>
              );
            })}
            <div
              className="rounded-xl p-3 flex items-center justify-between gap-2 text-[13px] font-semibold"
              style={{
                background: C.card,
                border: `1px solid ${C.line}`,
                fontFamily: FONT_BODY,
                color: C.ink900,
              }}
            >
              Total collected
              <span style={{ fontFamily: FONT_MONO }}>{money(incomes.totalCollected)}</span>
            </div>
          </div>

          {/* desktop: table */}
          <div
            className="hidden md:block rounded-2xl"
            style={{ background: C.card, border: `1px solid ${C.line}` }}
          >
            <div className="overflow-x-auto scroll-touch">
              <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
                <thead>
                  <tr style={{ color: C.ink400 }}>
                    {COLUMNS.map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className={`font-medium px-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap ${
                          h === "Amount" ? "text-right" : "text-left"
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((p) => {
                    const details = hasDetails(p);
                    const expanded = details && openIds.includes(p.incomeId);
                    return (
                      <Fragment key={p.incomeId}>
                        <tr
                          onClick={details ? () => toggle(p.incomeId) : undefined}
                          className={
                            details ? "cursor-pointer transition-colors hover:bg-black/[0.02]" : ""
                          }
                          style={{ borderTop: `1px solid ${C.line}` }}
                        >
                          <td className="px-5 py-3 whitespace-nowrap" style={{ color: C.ink600 }}>
                            {details ? (
                              /* the row is the click target; the button is how
                                 the keyboard and screen readers reach it */
                              <button
                                type="button"
                                aria-expanded={expanded}
                                aria-label={`${dateText(p.incomeDate)}, ${p.distributorName}, ${expanded ? "hide" : "show"} details`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  toggle(p.incomeId);
                                }}
                                className="inline-flex items-center gap-2"
                              >
                                {dateText(p.incomeDate)}
                                {chevron(expanded)}
                              </button>
                            ) : (
                              dateText(p.incomeDate)
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <Link
                              href={distributorIdRoute(p.distributorId)}
                              onClick={(event) => event.stopPropagation()}
                              className="font-medium hover:underline"
                              style={{ color: C.brandInk }}
                            >
                              {p.distributorName}
                            </Link>
                          </td>
                          <td className="px-5 py-3" style={{ color: C.ink600 }}>
                            {methodsText(p)}
                          </td>
                          <td className="px-5 py-3" style={{ fontFamily: FONT_MONO, color: C.ink600 }}>
                            {p.references.join(", ") || EMPTY_VALUE}
                          </td>
                          <td
                            className="px-5 py-3 text-right font-medium whitespace-nowrap"
                            style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                          >
                            {money(p.amount)}
                          </td>
                        </tr>
                        {expanded && (
                          <tr style={{ background: C.surface }}>
                            <td colSpan={COLUMNS.length} className="px-5 py-3">
                              <IncomeDetails income={p} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: `1px solid ${C.line}` }}>
                    <td
                      colSpan={COLUMNS.length - 1}
                      className="px-5 py-3 font-semibold"
                      style={{ color: C.ink900 }}
                    >
                      Total collected
                    </td>
                    <td
                      className="px-5 py-3 text-right font-semibold whitespace-nowrap"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(incomes.totalCollected)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <Pagination
            page={current}
            pageCount={pageCount}
            onPageChange={setPage}
            from={startIndex + 1}
            to={Math.min(startIndex + PAGE_SIZE, rows.length)}
            total={rows.length}
            noun="payments"
          />
        </>
      )}
    </div>
  );
}
