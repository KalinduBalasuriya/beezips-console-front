import { C, FONT_BODY } from "../../lib/theme";

interface SegmentedToggleProps<T extends string> {
  options: { value: T; label: string }[];
  /** null when none of the options describes the current state */
  value: T | null;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/** The segmented switch the purchase form uses for its purchase type. */
export default function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`grid grid-flow-col auto-cols-fr gap-1 p-1 rounded-lg sm:inline-grid ${className}`}
      style={{ background: C.surface, border: `1px solid ${C.line}` }}
    >
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className="rounded-md px-2 py-1 min-h-8 text-[12px] font-semibold leading-tight whitespace-nowrap transition-colors sm:min-h-9 sm:px-3.5 sm:text-xs"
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
