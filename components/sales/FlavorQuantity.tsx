import type { StatementLineDto } from "../../lib/api/types";
import { bottleSizeLabel } from "../../lib/distributor";
import { qty as fmtQty } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import HoverBreakdown from "../ui/HoverBreakdown";

interface FlavorQuantityProps {
  /** the statement lines behind the figure; only those of `size` are counted */
  lines: StatementLineDto[];
  size: "Large" | "Small";
  /** the figure itself, as the API totals it */
  count: number;
  /** how the figure reads out, e.g. "bottles issued" */
  noun: string;
  /** keep unsold and expired bottles of a flavor apart */
  splitKinds?: boolean;
  /** take returned bottles off the issued ones instead of adding every line */
  netOfReturns?: boolean;
  /** muted text after the figure, e.g. "small" */
  unit?: string;
}

/** A quantity of bottles at one size, opening to its flavors on hover or tap. */
export default function FlavorQuantity({
  lines,
  size,
  count,
  noun,
  splitKinds = false,
  netOfReturns = false,
  unit,
}: FlavorQuantityProps) {
  /* summed, so a flavor on several lines is still one row */
  const byFlavor = new Map<string, number>();
  for (const l of lines) {
    if (!l.quantity || bottleSizeLabel(l.bottleSize) !== size) continue;
    const flavor = l.flavorName ?? "Unknown flavor";
    const label = splitKinds ? `${flavor} (${l.kind.toLowerCase()})` : flavor;
    const quantity = netOfReturns && l.kind !== "Issued" ? -l.quantity : l.quantity;
    byFlavor.set(label, (byFlavor.get(label) ?? 0) + quantity);
  }

  return (
    <HoverBreakdown
      trigger={
        <span className="whitespace-nowrap" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
          {fmtQty(count)}
          {unit && (
            <span
              className="ml-1 text-[11px] font-normal"
              style={{ fontFamily: FONT_BODY, color: C.ink400 }}
            >
              {unit}
            </span>
          )}
        </span>
      }
      title={`${size} ${noun} by flavor`}
      rows={[...byFlavor].map(([label, n]) => ({ label, value: fmtQty(n) }))}
      total={fmtQty(count)}
      ariaLabel={`${fmtQty(count)} ${size.toLowerCase()} ${noun}. Show breakdown by flavor`}
      triggerClassName="inline-flex items-center min-h-11 min-w-11 xl:min-h-0 xl:min-w-0 xl:py-0 xl:my-0"
    />
  );
}
