import { qty as fmtQty, unitMoney, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_MONO } from "../../lib/theme";
import HoverBreakdown from "../ui/HoverBreakdown";

/** A muted line of two parts, which in a narrow column breaks only between them. */
export function MutedPair({
  first,
  second,
  className = "mt-0.5",
}: {
  first: string;
  second: string;
  className?: string;
}) {
  return (
    <span className={`block text-[11px] ${className}`} style={{ color: C.ink400 }}>
      <span className="whitespace-nowrap">{first} ·</span>{" "}
      <span className="whitespace-nowrap">{second}</span>
    </span>
  );
}

interface PricedBottlesProps {
  size: "Large" | "Small";
  /** which way the bottles went */
  direction: "issued" | "returned";
  quantity: number;
  /** "mixed" when the bottles were not all priced alike */
  unitPrice: number | "mixed" | null;
  /** the two kinds of return; both 0 on an issue */
  unsold: number;
  expired: number;
  byFlavor: { flavorName: string; quantity: number; unsold: number; expired: number }[];
  /** where the surrounding cards give way to a table: 44px to tap below it */
  tableFrom: "lg" | "xl";
}

/**
 * Bottles moved at one size, over their unit price, opening to the flavors
 * behind the figure on hover or tap. Unsold and expired bottles are kept apart
 * when a return holds both.
 */
export default function PricedBottles({
  size,
  direction,
  quantity,
  unitPrice,
  unsold,
  expired,
  byFlavor,
  tableFrom,
}: PricedBottlesProps) {
  if (quantity === 0) {
    return <span style={{ fontFamily: FONT_MONO, color: C.ink400 }}>{EMPTY_VALUE}</span>;
  }

  const noun = `bottles ${direction}`;
  return (
    <>
      {/* a click here is for the breakdown, not for a table row that opens */}
      <div className="inline-block" onClick={(event) => event.stopPropagation()}>
        <HoverBreakdown
          trigger={
            <span className="block whitespace-nowrap" style={{ fontFamily: FONT_MONO }}>
              <span className="block" style={{ color: C.ink900 }}>
                {fmtQty(quantity)}
              </span>
              {unitPrice !== null && (
                <span className="block text-[11px]" style={{ color: C.ink400 }}>
                  @ {unitPrice === "mixed" ? unitPrice : unitMoney(unitPrice)}
                </span>
              )}
            </span>
          }
          title={`${size} ${noun} by flavor`}
          rows={byFlavor.map((f) => ({
            label: f.flavorName,
            value: fmtQty(f.quantity),
            note:
              f.unsold > 0 && f.expired > 0
                ? `${fmtQty(f.unsold)} unsold · ${fmtQty(f.expired)} expired`
                : undefined,
          }))}
          total={fmtQty(quantity)}
          ariaLabel={`${fmtQty(quantity)} ${size.toLowerCase()} ${noun}. Show breakdown by flavor`}
          triggerClassName={`text-[13px] min-h-11 min-w-11 ${
            tableFrom === "lg"
              ? "lg:text-sm lg:min-h-0 lg:min-w-0"
              : "xl:text-sm xl:min-h-0 xl:min-w-0"
          }`}
        />
      </div>
      {/* clear of the underline above it */}
      {unsold > 0 && expired > 0 && (
        <MutedPair
          first={`${fmtQty(unsold)} unsold`}
          second={`${fmtQty(expired)} expired`}
          className="mt-1.5"
        />
      )}
    </>
  );
}
