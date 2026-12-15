"use client";

import { useMemo, useState } from "react";
import {
  selectFixedAssetsTotal,
  useGetFixedAssetPurchasesQuery,
} from "../../../store/api/fixedAssetsApi";
import { getApiErrorMessages } from "../../../lib/api/errors";
import { PAYMENT_METHOD_LABEL } from "../../../lib/expense";
import { periodLabel } from "../../../lib/period";
import { EMPTY_VALUE, money, shortDate } from "../../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../../lib/theme";
import Pagination from "../../ui/Pagination";
import { EmptyState, ErrorState, Skeleton } from "../../ui/States";
import WindowSummary from "./WindowSummary";
import type { DateRange } from "../../../lib/types";
import type { FixedAssetPurchaseDto } from "../../../lib/api/types";

const PAGE_SIZE = 8;

const COLUMNS = ["Date", "Asset", "Supplier", "Method", "Useful life", "Amount"];

/** Only a cheque's number is shown; a transfer reference is left off. */
const chequeNo = (a: FixedAssetPurchaseDto) =>
  a.paymentMethod === "Cheque" && a.paymentReference ? a.paymentReference : null;

/** "Cheque · CHQ-004512", or just the method. */
const methodText = (a: FixedAssetPurchaseDto) => {
  const no = chequeNo(a);
  return no ? `${PAYMENT_METHOD_LABEL[a.paymentMethod]} · ${no}` : PAYMENT_METHOD_LABEL[a.paymentMethod];
};

const lifeText = (months: number) => (months === 1 ? "1 month" : `${months} months`);

/** The cost written off each month of the asset's useful life. */
const perMonth = (a: FixedAssetPurchaseDto) =>
  `${money(a.usefulLifeMonths > 0 ? a.cost / a.usefulLifeMonths : a.cost)} / month`;

/** The Spendings page's Fixed assets view: machinery & equipment bought in
 *  `range`. Remounted (by key) when the range changes, so a new window starts
 *  on its first page. */
export default function FixedAssetsView({ range }: { range: DateRange }) {
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetFixedAssetPurchasesQuery({
    from: range.start,
    to: range.end,
  });
  const rows = useMemo(() => data ?? [], [data]);
  const total = selectFixedAssetsTotal(data);

  /* first load, or a new date range whose data hasn't arrived yet */
  const loading = isLoading || (isFetching && !isError);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;
  const pageRows = rows.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div>
      <WindowSummary
        loading={loading}
        failed={isError}
        total={total}
        count={rows.length}
        noun={["asset", "assets"]}
        period={periodLabel(range)}
      />

      {isError && !isFetching ? (
        <ErrorState
          message={getApiErrorMessages(error)[0] ?? "Fixed assets could not be loaded."}
          onRetry={refetch}
        />
      ) : loading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading fixed assets">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl md:h-12" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          message="No machinery or equipment bought in this date range."
          hint="Use Add asset to record a machinery & equipment purchase."
        />
      ) : (
        <>
          {/* mobile: one card per asset */}
          <div className="md:hidden space-y-2.5">
            {pageRows.map((a) => (
              <div
                key={a.id}
                className="rounded-xl p-3"
                style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight" style={{ color: C.ink900 }}>
                      {a.name}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                      {shortDate(a.purchaseDate)} · {methodText(a)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className="text-[13px] font-semibold"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(a.cost)}
                    </p>
                    <p className="text-[11px]" style={{ color: C.ink400 }}>
                      over {lifeText(a.usefulLifeMonths)}
                    </p>
                  </div>
                </div>
                {a.supplierName && (
                  <p className="text-[12px] mt-1.5" style={{ color: C.ink600 }}>
                    {a.supplierName}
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
                  {pageRows.map((a) => {
                    const no = chequeNo(a);
                    return (
                      <tr key={a.id} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td className="px-5 py-3 align-top whitespace-nowrap" style={{ color: C.ink600 }}>
                          {shortDate(a.purchaseDate)}
                        </td>
                        <td className="px-5 py-3 align-top font-medium" style={{ color: C.ink900 }}>
                          {a.name}
                        </td>
                        <td
                          className="px-5 py-3 align-top"
                          style={{ color: a.supplierName ? C.ink600 : C.ink400 }}
                        >
                          {a.supplierName || EMPTY_VALUE}
                        </td>
                        <td className="px-5 py-3 align-top whitespace-nowrap" style={{ color: C.ink600 }}>
                          <p>{PAYMENT_METHOD_LABEL[a.paymentMethod]}</p>
                          {no && (
                            <p className="text-xs mt-0.5" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                              {no}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3 align-top whitespace-nowrap" style={{ color: C.ink600 }}>
                          <p>{lifeText(a.usefulLifeMonths)}</p>
                          <p className="text-xs mt-0.5" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                            {perMonth(a)}
                          </p>
                        </td>
                        <td
                          className="px-5 py-3 align-top text-right font-medium whitespace-nowrap"
                          style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                        >
                          {money(a.cost)}
                        </td>
                      </tr>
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
            noun="assets"
          />
        </>
      )}
    </div>
  );
}
