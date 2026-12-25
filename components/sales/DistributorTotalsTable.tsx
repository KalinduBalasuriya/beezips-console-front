import Link from "next/link";
import { distributorIdRoute } from "../../lib/routes";
import { money, qty as fmtQty, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { EmptyState } from "../ui/States";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import AccountBadge from "../distributors/AccountBadge";
import type { SalesDistributionRowDto } from "../../lib/api/types";

interface DistributorTotalsTableProps {
  rows: SalesDistributionRowDto[];
  emptyMessage: string;
}

/**
 * What each distributor bought in the window: bottles they took, less the
 * bottles they brought back, with the flavor split and what it came to.
 *
 * One row per distributor, not per visit. A distributor who took stock three
 * times and returned bottles twice is a single line here — the question this
 * page answers is "how much has each of them actually bought", and repeating a
 * name across five rows of individual issues buries it. Their own page keeps
 * the visit-by-visit history.
 */
export default function DistributorTotalsTable({
  rows,
  emptyMessage,
}: DistributorTotalsTableProps) {
  if (rows.length === 0) return <EmptyState message={emptyMessage} />;

  /**
   * Net quantity for one size, with the flavors behind it and the deduction
   * that produced it. `dense` is the card rendering: smaller type, but a full
   * 44px tap target, since on a phone the breakdown is only reachable by touch.
   */
  const sizeCell = (row: SalesDistributionRowDto, key: "large" | "small", dense = false) => {
    const label = key === "large" ? "Large" : "Small";
    const { issued, returned, net, byFlavor } = row[key];

    if (issued === 0 && returned === 0) {
      return (
        <span
          style={{ fontFamily: FONT_MONO, color: C.ink400 }}
          aria-label={`No ${label.toLowerCase()} bottles issued or returned`}
        >
          {EMPTY_VALUE}
        </span>
      );
    }

    /* every flavor is listed, even at or below zero, so the rows add up to
       the net */
    const breakdown: BreakdownRow[] = byFlavor.map((f) => ({
      label: f.flavorName,
      value: fmtQty(f.net),
      note: f.returned > 0 ? `${fmtQty(f.issued)} − ${fmtQty(f.returned)}` : undefined,
    }));

    return (
      <HoverBreakdown
        trigger={
          <span className="block">
            <span className="block" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
              {fmtQty(net)}
            </span>
            {/* the arithmetic behind the figure, so a netted number is never
                mistaken for the quantity that left the store */}
            <span
              className="block text-[11px]"
              style={{ fontFamily: FONT_MONO, color: C.ink400 }}
            >
              {fmtQty(issued)} − {fmtQty(returned)}
            </span>
          </span>
        }
        title={`${label} bottles by flavor, net of returns`}
        rows={breakdown}
        total={fmtQty(net)}
        totalLabel="Net"
        ariaLabel={`${fmtQty(net)} ${label.toLowerCase()} bottles sold after returns. Show breakdown by flavor`}
        triggerClassName={dense ? "text-[13px] min-h-11" : ""}
      />
    );
  };

  const nameCell = (row: SalesDistributionRowDto) => (
    <Link
      href={distributorIdRoute(row.distributorId)}
      className="font-medium hover:underline"
      style={{ color: C.brandInk }}
    >
      {row.name}
    </Link>
  );

  const visits = (row: SalesDistributionRowDto) =>
    `${row.issueCount} ${row.issueCount === 1 ? "issue" : "issues"} · ${row.returnCount} ${row.returnCount === 1 ? "return" : "returns"}`;

  const headers = ["Distributor", "Large", "Small", "Total amount", "Status"];

  return (
    <>
      {/* mobile / tablet: one card per distributor */}
      <div className="md:hidden space-y-2.5">
        {rows.map((t) => (
          <div
            key={t.distributorId}
            className="rounded-xl p-3"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[13px] font-semibold leading-tight">{nameCell(t)}</span>
              <AccountBadge balance={t.balance} dense />
            </div>

            <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
              {visits(t)}
            </p>

            <div
              className="mt-2 pt-2 grid grid-cols-2 gap-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <div>
                <p className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                  Large
                </p>
                <div className="mt-0.5">{sizeCell(t, "large", true)}</div>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                  Small
                </p>
                <div className="mt-0.5">{sizeCell(t, "small", true)}</div>
              </div>
            </div>

            <div
              className="mt-2 flex items-center justify-between gap-2 pt-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <span className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                Total amount
              </span>
              <span
                className="text-[13px] font-semibold"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {money(t.valueAfterReturns)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* desktop: the full table */}
      <div
        className="hidden md:block rounded-2xl"
        style={{ background: C.card, border: `1px solid ${C.line}` }}
      >
        {/* the scroller stays: the breakdown panel is positioned against the
            viewport, so it is not clipped by an ancestor that scrolls */}
        <div className="overflow-x-auto scroll-touch">
          <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
            <thead>
              <tr style={{ color: C.ink400 }}>
                {headers.map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="text-left font-medium px-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.distributorId} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td className="px-5 py-3 align-top">
                    {nameCell(t)}
                    <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                      {visits(t)}
                    </p>
                  </td>
                  <td className="px-5 py-3 align-top">{sizeCell(t, "large")}</td>
                  <td className="px-5 py-3 align-top">{sizeCell(t, "small")}</td>
                  <td
                    className="px-5 py-3 font-medium whitespace-nowrap align-top"
                    style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                  >
                    {money(t.valueAfterReturns)}
                  </td>
                  <td className="px-5 py-3 align-top">
                    <AccountBadge balance={t.balance} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
