"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGetSpendingSummaryQuery } from "../../../store/api/spendingApi";
import { getApiErrorMessages } from "../../../lib/api/errors";
import {
  compareMonths,
  currentMonth,
  monthLabel,
  monthRange,
  shiftMonth,
} from "../../../lib/period";
import { money } from "../../../lib/format";
import { C, FONT_BODY, FONT_HEAD, FONT_MONO } from "../../../lib/theme";
import { ErrorState, Skeleton } from "../../ui/States";
import type { SpendingSummaryDto } from "../../../lib/api/types";

const CARDS: { key: keyof Omit<SpendingSummaryDto, "total">; label: string }[] =
  [
    { key: "purchases", label: "Purchases" },
    { key: "expenses", label: "Expenses" },
    { key: "fixedAssets", label: "Fixed assets" },
  ];

/* 32px on a phone, matching the app's buttons and toggles there */
const NAV_BUTTON =
  "flex items-center justify-center rounded-md w-8 h-8 sm:w-9 sm:h-9 transition-colors disabled:opacity-35 disabled:cursor-not-allowed";

/**
 * Money out for one calendar month — purchases, expenses and fixed assets,
 * and their total — with arrows to step between months. Months after the
 * current one can't be reached, since nothing can have been spent there yet.
 */
export default function SpendingSummary() {
  const thisMonth = useMemo(() => currentMonth(), []);
  const [month, setMonth] = useState(thisMonth);
  const isThisMonth = compareMonths(month, thisMonth) === 0;

  const range = monthRange(month);
  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetSpendingSummaryQuery({
      from: range.start,
      to: range.end,
    });
  /* first load, or a new month whose figures haven't arrived yet */
  const loading = isLoading || (isFetching && !isError);
  const label = monthLabel(month);
  const shortLabel = monthLabel(month, true);

  return (
    <section
      aria-label="Monthly spending"
      className="rounded-xl p-2.5 mb-4 sm:rounded-2xl sm:p-5 sm:mb-5"
      style={{
        background: C.brandSoft,
        border: `1px solid ${C.brandLine}`,
        fontFamily: FONT_BODY,
      }}
    >
      {/* ---------- heading and month picker ---------- */}
      <div className="flex items-center justify-between gap-2 mb-2 sm:mb-4">
        <h2
          className="text-[14px] font-semibold sm:text-base"
          style={{ fontFamily: FONT_HEAD, color: C.brandInk }}
        >
          Spending
        </h2>
        <div
          className="flex items-center rounded-lg sm:gap-1 sm:p-0.5"
          style={{ background: C.card, border: `1px solid ${C.brandLine}` }}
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
            <span className="sm:hidden">{shortLabel}</span>
            <span className="hidden sm:inline">{label}</span>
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
      </div>

      {isError && !isFetching ? (
        <ErrorState
          message={
            getApiErrorMessages(error)[0] ??
            "The spending summary could not be loaded."
          }
          onRetry={refetch}
        />
      ) : (
        <>
          {/* ---------- one card per kind of spending ----------
              A phone stacks them as slim full-width rows, label beside value;
              from sm up they sit three abreast with the value below. */}
          <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-3">
            {CARDS.map(({ key, label: cardLabel }) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 sm:block sm:rounded-xl sm:px-4 sm:py-3"
                style={{
                  background: C.card,
                  border: `1px solid ${C.brandLine}`,
                }}
              >
                <dt
                  className="text-[11px] font-medium sm:text-[10px] sm:font-normal sm:uppercase sm:tracking-wide"
                  style={{ color: C.ink600 }}
                >
                  {cardLabel}
                </dt>
                <dd
                  className="text-[13px] font-semibold sm:text-lg sm:mt-0.5"
                  style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                >
                  {loading || !data ? (
                    <Skeleton className="h-5 w-20 sm:h-6 sm:w-24 sm:mt-1" />
                  ) : (
                    money(data[key])
                  )}
                </dd>
              </div>
            ))}
          </dl>

          {/* ---------- the month total ----------
              a white bar with a golden border, label left and amount right,
              centred under the cards and capped short of the full width on
              wider screens */}
          <div
            className="mt-2 mx-auto w-full max-w-md flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-3 py-2 text-[12px] sm:mt-3 sm:gap-x-6 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-sm"
            style={{
              background: C.brand,
              color: C.brandInk,
              border: `1px solid ${C.brandLine}`,
            }}
          >
            <span className="font-medium">
              {isThisMonth
                ? "Total spent this month"
                : `Total spent in ${label}`}
            </span>
            {loading || !data ? (
              <Skeleton className="h-5 w-24" />
            ) : (
              <span
                className="text-[14px] font-bold sm:text-base"
                style={{ fontFamily: FONT_MONO, color: C.brandInk }}
              >
                {money(data.total)}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
