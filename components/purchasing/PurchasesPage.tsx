"use client";

import { useMemo, useState } from "react";
import { Plus, ShoppingCart } from "lucide-react";
import {
  selectPurchaseWindowTotals,
  useGetPurchasesQuery,
} from "../../store/api/purchasesApi";
import { getApiErrorMessages } from "../../lib/api/errors";
import { monthToDate } from "../../lib/period";
import { EMPTY_VALUE, money, qty as fmtQty, shortDate } from "../../lib/format";
import { UNIT_LABEL } from "../../lib/rawMaterials";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import DateRangeFilter from "../ui/DateRangeFilter";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import { ErrorState, Skeleton } from "../ui/States";
import { useModals } from "../layout/AppShell";
import type { PurchaseDto, PurchaseItemDto } from "../../lib/api/types";

const COLUMNS = ["Date", "Supplier", "Invoice", "Materials", "Total"];

/** A bought quantity: kg and litres are often fractional, so unlike bottle
 *  counts they keep up to three decimals (`12.5 kg`, not `13 kg`). */
const amount = (item: PurchaseItemDto) =>
  `${item.quantity.toLocaleString("en-LK", { maximumFractionDigits: 3 })} ${
    UNIT_LABEL[item.unit] ?? item.unit
  }`;

/** One line of a purchase, e.g. "50 kg × 160Rs". */
const lineDetail = (item: PurchaseItemDto) => `${amount(item)} × ${money(item.unitPrice)}`;

export default function PurchasesPage() {
  const { open } = useModals();
  /* opens on month-to-date, like the production log */
  const monthRange = useMemo(() => monthToDate(), []);
  const [range, setRange] = useState(monthRange);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetPurchasesQuery({
    from: range.start,
    to: range.end,
  });
  const purchases = useMemo(() => data ?? [], [data]);
  const totals = selectPurchaseWindowTotals(data);

  /* first load, or a new date range whose data hasn't arrived yet */
  const loading = isLoading || (isFetching && !isError);

  /** The materials on one purchase, opening their lines on hover or tap. */
  const materialsCell = (p: PurchaseDto) => {
    const rows: BreakdownRow[] = p.items.map((item) => ({
      label: `${item.rawMaterialName} · ${lineDetail(item)}`,
      value: money(item.lineTotal),
    }));
    const count = `${p.items.length} ${p.items.length === 1 ? "material" : "materials"}`;
    return (
      <HoverBreakdown
        trigger={
          <span>
            <span style={{ color: C.ink900 }}>
              {p.items.map((i) => i.rawMaterialName).join(", ")}
            </span>{" "}
            <span className="font-semibold whitespace-nowrap" style={{ color: C.brandInk }}>
              ({count})
            </span>
          </span>
        }
        title="Materials purchased"
        rows={rows}
        total={money(p.totalAmount)}
        ariaLabel={`Show the ${count} on this purchase`}
        align="right"
        triggerClassName="text-left"
      />
    );
  };

  const subtitle = loading
    ? "Loading purchases…"
    : isError
      ? "Purchases could not be loaded"
      : `${purchases.length} ${purchases.length === 1 ? "purchase" : "purchases"} in this window`;

  const emptyMessage = "No purchases in this date range.";

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={ShoppingCart}
        title="Purchasing"
        subtitle={subtitle}
        action={
          <button
            onClick={() => open("purchase")}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-2 min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
          >
            <Plus size={15} aria-hidden /> Add purchase
          </button>
        }
      />

      <DateRangeFilter
        range={range}
        onChange={setRange}
        onReset={() => setRange(monthRange)}
      />

      {isError && !isFetching ? (
        <ErrorState
          message={getApiErrorMessages(error)[0] ?? "Purchases could not be loaded."}
          onRetry={refetch}
        />
      ) : (
        <>
          {/* ---------- the window at a glance ---------- */}
          <dl
            className="rounded-xl px-3 py-3 mb-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:rounded-2xl sm:px-5 sm:py-4 sm:mb-4 sm:grid-cols-3"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            {[
              { label: "Total spent", value: money(totals.spent), wide: true },
              { label: "Purchases", value: fmtQty(totals.purchases) },
              { label: "Suppliers", value: fmtQty(totals.suppliers) },
            ].map(({ label, value, wide }) => (
              /* the spend figure takes the full first row on a phone */
              <div key={label} className={`min-w-0 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
                <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                  {label}
                </dt>
                <dd
                  className="text-[15px] font-semibold mt-0.5 sm:text-lg"
                  style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                >
                  {loading ? <Skeleton className="h-6 w-20 mt-1" /> : value}
                </dd>
              </div>
            ))}
          </dl>

          {/* ---------- mobile / tablet: one card per purchase ----------
              Every line is listed in full rather than behind a tap, since a
              purchase rarely has more than a handful of materials. */}
          <div className="lg:hidden space-y-2.5">
            {loading &&
              [0, 1, 2].map((i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}
            {!loading && purchases.length === 0 && (
              <p
                className="rounded-xl px-4 py-6 text-center text-[13px]"
                style={{ background: C.card, border: `1px solid ${C.line}`, color: C.ink400 }}
              >
                {emptyMessage}
              </p>
            )}
            {!loading &&
              purchases.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl p-3"
                  style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: C.ink900 }}>
                        {p.supplierName || "No supplier"}
                      </p>
                      <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                        {shortDate(p.purchaseDate)}
                        {p.invoiceNo && ` · ${p.invoiceNo}`}
                      </p>
                    </div>
                    <p
                      className="text-[13px] font-semibold shrink-0"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(p.totalAmount)}
                    </p>
                  </div>

                  <ul className="mt-2 pt-2 space-y-1.5" style={{ borderTop: `1px solid ${C.line}` }}>
                    {p.items.map((item, i) => (
                      <li key={`${item.rawMaterialId}-${i}`} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[12px] truncate" style={{ color: C.ink900 }}>
                            {item.rawMaterialName}
                          </p>
                          <p className="text-[11px]" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                            {lineDetail(item)}
                          </p>
                        </div>
                        <p
                          className="text-[12px] shrink-0"
                          style={{ fontFamily: FONT_MONO, color: C.ink600 }}
                        >
                          {money(item.lineTotal)}
                        </p>
                      </li>
                    ))}
                  </ul>

                  {p.notes && (
                    <p
                      className="mt-2 pt-2 text-[11px]"
                      style={{ borderTop: `1px solid ${C.line}`, color: C.ink600 }}
                    >
                      {p.notes}
                    </p>
                  )}
                </div>
              ))}
          </div>

          {/* ---------- desktop: full table ---------- */}
          <div
            className="hidden lg:block rounded-2xl"
            style={{ background: C.card, border: `1px solid ${C.line}` }}
          >
            {/* `overflow-visible` keeps the breakdown panels from being clipped */}
            <div className="overflow-visible">
              <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
                <thead>
                  <tr style={{ color: C.ink400 }}>
                    {COLUMNS.map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className={`font-medium px-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap ${
                          h === "Total" ? "text-right" : "text-left"
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading &&
                    [0, 1, 2].map((i) => (
                      <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td colSpan={COLUMNS.length} className="px-5 py-3">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    ))}
                  {!loading && purchases.length === 0 && (
                    <tr>
                      <td
                        colSpan={COLUMNS.length}
                        className="px-5 py-8 text-center text-sm"
                        style={{ color: C.ink400 }}
                      >
                        {emptyMessage}
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    purchases.map((p) => (
                      <tr key={p.id} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td
                          className="px-5 py-3 align-top font-medium whitespace-nowrap"
                          style={{ color: C.ink900 }}
                        >
                          {shortDate(p.purchaseDate)}
                        </td>
                        <td className="px-5 py-3 align-top max-w-56">
                          <p style={{ color: p.supplierName ? C.ink900 : C.ink400 }}>
                            {p.supplierName || EMPTY_VALUE}
                          </p>
                          {p.notes && (
                            <p className="text-xs mt-0.5 truncate" style={{ color: C.ink400 }} title={p.notes}>
                              {p.notes}
                            </p>
                          )}
                        </td>
                        <td
                          className="px-5 py-3 align-top whitespace-nowrap"
                          style={{ fontFamily: FONT_MONO, color: p.invoiceNo ? C.ink600 : C.ink400 }}
                        >
                          {p.invoiceNo || EMPTY_VALUE}
                        </td>
                        <td className="px-5 py-3 align-top">{materialsCell(p)}</td>
                        <td
                          className="px-5 py-3 align-top text-right font-medium whitespace-nowrap"
                          style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                        >
                          {money(p.totalAmount)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
