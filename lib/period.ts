import type { DateRange } from "./types";

/**
 * Date helpers for the dashboard's month-to-date statistics.
 *
 * Business dates are plain ISO `yyyy-mm-dd` strings with no time component, so
 * every comparison here is a lexicographic string compare. That keeps the rules
 * timezone-proof: `"2026-08-01" <= "2026-08-17" <= "2026-08-24"` holds no matter
 * where the browser is, which a `Date`-based comparison cannot promise once
 * UTC offsets get involved.
 */

/** Formats a local Date as `yyyy-mm-dd` (local calendar day, not UTC). */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Today's business date in Sri Lanka, whatever timezone the browser is in. */
export function todayInColombo(): string {
  /* en-CA formats a date as yyyy-mm-dd */
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date());
}

/**
 * The dashboard reporting period: the first day of the current month through
 * today, inclusive.
 *
 * Deliberately NOT "the last 30 days" and NOT the whole calendar month
 * including future dates — on 15 Aug 2026 this returns 2026-08-01 → 2026-08-15.
 */
export function monthToDate(today: Date = new Date()): DateRange {
  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  return { start: toISODate(start), end: toISODate(today) };
}

/** True when an ISO business date falls inside the range, both ends inclusive. */
export function isWithin(date: string, range: DateRange): boolean {
  return date >= range.start && date <= range.end;
}

/** Sums `amount` over the records whose `date` falls in the range. */
export function sumInPeriod<T extends { date: string }>(
  records: readonly T[],
  range: DateRange,
  amount: (record: T) => number,
): number {
  return records.reduce((total, r) => (isWithin(r.date, range) ? total + amount(r) : total), 0);
}

/** Human label for a range, e.g. "1 – 24 Aug". Used as stat-card subtext. */
export function periodLabel(range: DateRange): string {
  const start = new Date(`${range.start}T00:00:00`);
  const end = new Date(`${range.end}T00:00:00`);
  const month = end.toLocaleDateString("en-GB", { month: "short" });
  return `${start.getDate()} – ${end.getDate()} ${month}`;
}

/** A calendar month, `month` 0-based as in `Date` (0 = January). */
export interface CalendarMonth {
  year: number;
  month: number;
}

/** The month `today` falls in. */
export function currentMonth(today: Date = new Date()): CalendarMonth {
  return { year: today.getFullYear(), month: today.getMonth() };
}

/** The month `delta` months away, rolling over year ends. */
export function shiftMonth({ year, month }: CalendarMonth, delta: number): CalendarMonth {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** Negative, zero or positive as `a` is before, the same as, or after `b`. */
export function compareMonths(a: CalendarMonth, b: CalendarMonth): number {
  return a.year - b.year || a.month - b.month;
}

/** The whole month, first day to last, e.g. 2026-12-01 → 2026-12-31. */
export function monthRange({ year, month }: CalendarMonth): DateRange {
  return {
    start: toISODate(new Date(year, month, 1)),
    end: toISODate(new Date(year, month + 1, 0)),
  };
}

/** e.g. "December 2026", or "Dec 2026" when `short`. */
export function monthLabel({ year, month }: CalendarMonth, short = false): string {
  return new Date(year, month, 1).toLocaleDateString("en-GB", {
    month: short ? "short" : "long",
    year: "numeric",
  });
}
