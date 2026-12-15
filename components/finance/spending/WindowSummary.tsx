import { money } from "../../../lib/format";
import { C, FONT_BODY } from "../../../lib/theme";

interface WindowSummaryProps {
  loading: boolean;
  failed: boolean;
  total: number;
  count: number;
  /** singular and plural, e.g. ["expense", "expenses"] */
  noun: [string, string];
  /** e.g. "1 – 15 Dec" */
  period: string;
}

/** One line above a Spendings view: what the date range adds up to. */
export default function WindowSummary({
  loading,
  failed,
  total,
  count,
  noun,
  period,
}: WindowSummaryProps) {
  const text = loading
    ? `Loading ${noun[1]}…`
    : failed
      ? `${noun[1][0].toUpperCase()}${noun[1].slice(1)} could not be loaded`
      : `${money(total)} across ${count} ${count === 1 ? noun[0] : noun[1]} · ${period}`;

  return (
    <p
      className="text-[12px] mb-2.5 sm:text-[13px] sm:mb-3"
      style={{ fontFamily: FONT_BODY, color: C.ink400 }}
      aria-live="polite"
    >
      {text}
    </p>
  );
}
