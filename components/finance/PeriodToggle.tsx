import type { ReactNode } from "react";
import { periodLabel } from "../../lib/period";
import { C, FONT_BODY } from "../../lib/theme";
import type { DateRange } from "../../lib/types";

interface PeriodToggleProps {
  monthOnly: boolean;
  onChange: (monthOnly: boolean) => void;
  range: DateRange;
}

/** Switches a finance page between the dashboard's month-to-date window and
 *  the full history, so a card's figure can be traced to its records. The same
 *  segmented switch the purchase form uses for its purchase type. */
export default function PeriodToggle({ monthOnly, onChange, range }: PeriodToggleProps) {
  const period = periodLabel(range);
  /* "Dec" on a phone, so the label stays on one line; "1 – 25 Dec" from sm up */
  const month = period.split(" ").pop();
  const options: { label: ReactNode; value: boolean }[] = [
    {
      label: (
        <>
          This month (<span className="sm:hidden">{month}</span>
          <span className="hidden sm:inline">{period}</span>)
        </>
      ),
      value: true,
    },
    { label: "All time", value: false },
  ];

  return (
    <div
      role="group"
      aria-label="Filter by period"
      className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-lg sm:inline-grid sm:mb-5"
      style={{ background: C.surface, border: `1px solid ${C.line}` }}
    >
      {options.map((o) => {
        const active = monthOnly === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className="rounded-md px-2 py-1 min-h-8 text-[12px] font-semibold leading-tight transition-colors sm:min-h-9 sm:px-3.5 sm:text-xs"
            style={{
              fontFamily: FONT_BODY,
              background: active ? C.brand : "transparent",
              color: active ? C.ink900 : C.ink600,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
