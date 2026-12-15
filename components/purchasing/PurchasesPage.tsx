"use client";

import { useMemo, useState } from "react";
import { Plus, ShoppingCart } from "lucide-react";
import {
  selectPurchaseWindowTotals,
  useGetPurchasesQuery,
} from "../../store/api/purchasesApi";
import { getApiErrorMessages } from "../../lib/api/errors";
import { monthToDate } from "../../lib/period";
import { money, qty as fmtQty } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import DateRangeFilter from "../ui/DateRangeFilter";
import PurchasesList from "./PurchasesList";
import { ErrorState, Skeleton } from "../ui/States";
import { useModals } from "../layout/AppShell";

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
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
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

          <PurchasesList purchases={purchases} loading={loading} emptyMessage={emptyMessage} />
        </>
      )}
    </div>
  );
}
