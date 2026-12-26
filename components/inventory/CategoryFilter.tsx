import { C, FONT_BODY } from "../../lib/theme";

interface CategoryFilterProps<T extends string> {
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** accessible name for the group, e.g. "Filter inventory by category" */
  label: string;
}

/**
 * Inventory filter chips. Shared by the dashboard snapshot and the full
 * Inventory page so both offer the same categories with the same treatment.
 */
export default function CategoryFilter<T extends string>({
  options,
  value,
  onChange,
  className = "",
  label,
}: CategoryFilterProps<T>) {
  return (
    /* scrolls sideways on a phone rather than wrapping into cramped rows */
    <div
      role="group"
      aria-label={label}
      className={`flex items-center gap-1.5 overflow-x-auto scroll-touch -mx-3 px-3 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible ${className}`}
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className="rounded-full px-3 py-1.5 min-h-8 text-[11px] font-semibold shrink-0 whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 sm:text-xs"
            style={{
              fontFamily: FONT_BODY,
              background: active ? C.brand : C.card,
              color: active ? C.ink900 : C.ink600,
              border: `1px solid ${active ? C.brand : C.line}`,
            }}
          >
            {option.label}
            {option.count !== undefined && ` (${option.count})`}
          </button>
        );
      })}
    </div>
  );
}
