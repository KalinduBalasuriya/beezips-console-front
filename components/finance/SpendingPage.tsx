"use client";

import { useMemo, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { monthToDate } from "../../lib/period";
import { SPENDING_VIEWS, type SpendingView } from "../../lib/routes";
import { C, FONT_BODY } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import DateRangeFilter from "../ui/DateRangeFilter";
import { useModals } from "../layout/AppShell";
import SpendingSummary from "./spending/SpendingSummary";
import PurchasesView from "./spending/PurchasesView";
import ExpensesView from "./spending/ExpensesView";
import FixedAssetsView from "./spending/FixedAssetsView";
import type { DateRange, ModalType } from "../../lib/types";

/** Each view's toggle label, and the form its Add button opens. */
const VIEW: Record<
  SpendingView,
  { label: string; addLabel: string; modal: Exclude<ModalType, null> }
> = {
  purchases: { label: "Purchases", addLabel: "Add purchase", modal: "purchase" },
  expenses: { label: "Expenses", addLabel: "Add expense", modal: "expense" },
  fixedAssets: { label: "Fixed assets", addLabel: "Add asset", modal: "fixedAsset" },
};

/**
 * Everything the business spends: a monthly summary across purchases,
 * expenses and fixed assets, then one of the three as a list, chosen with
 * the toggle, for a date range.
 */
export default function SpendingPage({ initialView = "purchases" }: { initialView?: SpendingView }) {
  const { open } = useModals();
  const [view, setView] = useState<SpendingView>(initialView);
  /* opens on month-to-date; Reset returns here. One range for all three
     views, so switching compares like with like. */
  const monthRange = useMemo(() => monthToDate(), []);
  const [range, setRange] = useState<DateRange>(monthRange);
  const current = VIEW[view];

  /* keyed on the view and range, so a new window starts on its first page */
  const listKey = `${view}:${range.start}:${range.end}`;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Wallet}
        title="Spendings"
        subtitle="Purchases, expenses and fixed assets"
        action={
          <button
            onClick={() => open(current.modal)}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
          >
            <Plus size={15} aria-hidden /> {current.addLabel}
          </button>
        }
      />

      <SpendingSummary />

      {/* ---------- which kind of spending to list ---------- */}
      <div
        role="group"
        aria-label="Spending type"
        className="grid grid-cols-3 gap-1 p-1 mb-3 rounded-lg sm:inline-grid sm:mb-4"
        style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
      >
        {SPENDING_VIEWS.map((v) => {
          const active = view === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              onClick={() => setView(v)}
              className="rounded-md px-2 min-h-8 text-[12px] font-semibold transition-colors sm:px-4 sm:min-h-9 sm:text-[13px]"
              style={{
                background: active ? C.brand : "transparent",
                color: active ? C.ink900 : C.ink600,
              }}
            >
              {VIEW[v].label}
            </button>
          );
        })}
      </div>

      <DateRangeFilter range={range} onChange={setRange} onReset={() => setRange(monthRange)} />

      {view === "purchases" && <PurchasesView key={listKey} range={range} />}
      {view === "expenses" && <ExpensesView key={listKey} range={range} />}
      {view === "fixedAssets" && <FixedAssetsView key={listKey} range={range} />}
    </div>
  );
}
