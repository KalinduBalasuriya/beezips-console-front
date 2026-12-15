"use client";

import { useMemo, useState } from "react";
import { Receipt, Plus } from "lucide-react";
import { selectExpensesTotal, useGetExpensesQuery } from "../../store/api/expensesApi";
import { getApiErrorMessages } from "../../lib/api/errors";
import { PAYMENT_METHOD_LABEL } from "../../lib/expense";
import { monthToDate, periodLabel } from "../../lib/period";
import { EMPTY_VALUE, money, shortDate } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import Pagination from "../ui/Pagination";
import DateRangeFilter from "../ui/DateRangeFilter";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import { useModals } from "../layout/AppShell";
import type { DateRange } from "../../lib/types";
import type { ExpenseDto } from "../../lib/api/types";

const PAGE_SIZE = 8;

const COLUMNS = ["Date", "Category", "Description", "Method", "Spread", "Amount"];

/** "Cheque · CHQ-004512", or just the method when there's no reference. */
const methodText = (e: ExpenseDto) =>
  e.paymentReference
    ? `${PAYMENT_METHOD_LABEL[e.paymentMethod]} · ${e.paymentReference}`
    : PAYMENT_METHOD_LABEL[e.paymentMethod];

const spreadText = (months: number) => (months === 1 ? "1 month" : `${months} months`);

export default function ExpensesPage() {
  const { open } = useModals();
  /* opens on month-to-date; Reset returns here */
  const monthRange = useMemo(() => monthToDate(), []);
  const [range, setRange] = useState<DateRange>(monthRange);
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetExpensesQuery({
    from: range.start,
    to: range.end,
  });
  const rows = useMemo(() => data ?? [], [data]);
  const total = selectExpensesTotal(data);

  /* first load, or a new date range whose data hasn't arrived yet */
  const loading = isLoading || (isFetching && !isError);

  /* a new window starts on its first page */
  const changeRange = (next: DateRange) => {
    setRange(next);
    setPage(1);
  };

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;
  const pageRows = rows.slice(startIndex, startIndex + PAGE_SIZE);

  const subtitle = loading
    ? "Loading expenses…"
    : isError
      ? "Expenses could not be loaded"
      : `${money(total)} across ${rows.length} ${rows.length === 1 ? "record" : "records"} · ${periodLabel(range)}`;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Receipt}
        title="Expenses"
        subtitle={subtitle}
        action={
          <button
            onClick={() => open("expense")}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-2 min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
          >
            <Plus size={15} aria-hidden /> Add expense
          </button>
        }
      />

      <DateRangeFilter
        range={range}
        onChange={changeRange}
        onReset={() => changeRange(monthRange)}
      />

      {isError && !isFetching ? (
        <ErrorState
          message={getApiErrorMessages(error)[0] ?? "Expenses could not be loaded."}
          onRetry={refetch}
        />
      ) : loading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading expenses">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl md:h-12" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          message="No expenses recorded in this date range."
          hint="Use Add expense to log an operating cost."
        />
      ) : (
        <>
          {/* mobile: one card per expense */}
          <div className="md:hidden space-y-2.5">
            {pageRows.map((e) => (
              <div
                key={e.id}
                className="rounded-xl p-3"
                style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight" style={{ color: C.ink900 }}>
                      {e.categoryName}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                      {shortDate(e.expenseDate)} · {methodText(e)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className="text-[13px] font-semibold"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(e.amount)}
                    </p>
                    {e.spreadOverMonths > 1 && (
                      <p className="text-[11px]" style={{ color: C.ink400 }}>
                        over {spreadText(e.spreadOverMonths)}
                      </p>
                    )}
                  </div>
                </div>
                {(e.description || e.supplierName) && (
                  <p className="text-[12px] mt-1.5" style={{ color: C.ink600 }}>
                    {e.description}
                    {e.description && e.supplierName && " · "}
                    {e.supplierName && <span style={{ color: C.ink400 }}>{e.supplierName}</span>}
                  </p>
                )}
              </div>
            ))}

            {/* the window's total, which the table carries in its footer */}
            <div
              className="rounded-xl px-3 py-2.5 flex items-center justify-between"
              style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
            >
              <span className="text-[13px] font-semibold" style={{ color: C.ink900 }}>
                Total
              </span>
              <span
                className="text-[13px] font-semibold"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {money(total)}
              </span>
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
                  {pageRows.map((e) => (
                    <tr key={e.id} style={{ borderTop: `1px solid ${C.line}` }}>
                      <td className="px-5 py-3 align-top whitespace-nowrap" style={{ color: C.ink600 }}>
                        {shortDate(e.expenseDate)}
                      </td>
                      <td className="px-5 py-3 align-top font-medium" style={{ color: C.ink900 }}>
                        {e.categoryName}
                      </td>
                      <td className="px-5 py-3 align-top" style={{ color: C.ink600 }}>
                        <p style={{ color: e.description ? C.ink600 : C.ink400 }}>
                          {e.description || EMPTY_VALUE}
                        </p>
                        {e.supplierName && (
                          <p className="text-xs mt-0.5" style={{ color: C.ink400 }}>
                            {e.supplierName}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3 align-top whitespace-nowrap" style={{ color: C.ink600 }}>
                        <p>{PAYMENT_METHOD_LABEL[e.paymentMethod]}</p>
                        {e.paymentReference && (
                          <p className="text-xs mt-0.5" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                            {e.paymentReference}
                          </p>
                        )}
                      </td>
                      <td
                        className="px-5 py-3 align-top whitespace-nowrap"
                        style={{ color: e.spreadOverMonths > 1 ? C.ink600 : C.ink400 }}
                      >
                        {spreadText(e.spreadOverMonths)}
                      </td>
                      <td
                        className="px-5 py-3 align-top text-right font-medium whitespace-nowrap"
                        style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                      >
                        {money(e.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: `1px solid ${C.line}` }}>
                    <td
                      colSpan={COLUMNS.length - 1}
                      className="px-5 py-3 font-semibold"
                      style={{ color: C.ink900 }}
                    >
                      Total
                    </td>
                    <td
                      className="px-5 py-3 text-right font-semibold whitespace-nowrap"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(total)}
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
            noun="expenses"
          />
        </>
      )}
    </div>
  );
}
