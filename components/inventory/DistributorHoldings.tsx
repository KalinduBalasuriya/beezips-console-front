"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import type { DistributorHoldingDto } from "../../lib/api/types";
import { qty as fmtQty } from "../../lib/format";
import { distributorIdRoute } from "../../lib/routes";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useGetDistributorHoldingsQuery } from "../../store/api/inventoryApi";
import HoverBreakdown from "../ui/HoverBreakdown";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";

/** Bottles held at one size, opening to its flavors on hover or tap. */
function HeldBottles({ holding, size }: { holding: DistributorHoldingDto; size: "small" | "large" }) {
  const count = holding[size];
  const flavors = holding.byFlavor.filter((f) => f[size] !== 0);
  const figureStyle = { fontFamily: FONT_MONO, color: C.ink900 };
  if (flavors.length === 0) return <span style={figureStyle}>{fmtQty(count)}</span>;

  return (
    /* a click here is for the breakdown, not for opening the table row */
    <div className="inline-block" onClick={(e) => e.stopPropagation()}>
      <HoverBreakdown
        /* the underline sits on the figure, not at the foot of the tall tap target */
        trigger={
          <span
            className="border-b border-dotted"
            style={{ ...figureStyle, borderColor: C.ink400 }}
          >
            {fmtQty(count)}
          </span>
        }
        title={`${size} bottles held by flavor`}
        rows={flavors.map((f) => ({ label: f.flavorName, value: fmtQty(f[size]) }))}
        total={fmtQty(count)}
        ariaLabel={`${fmtQty(count)} ${size} bottles held by ${holding.name}. Show breakdown by flavor`}
        triggerClassName="border-b-0! inline-flex items-center min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 lg:py-0 lg:my-0"
      />
    </div>
  );
}

function FlavorTable({ holding }: { holding: DistributorHoldingDto }) {
  return (
    <table className="w-full max-w-xl text-xs sm:text-sm" style={{ fontFamily: FONT_BODY }}>
      <thead>
        <tr style={{ color: C.ink400 }}>
          {["Flavor", "Small", "Large", "Total"].map((h, i) => (
            <th
              key={h}
              scope="col"
              className={`font-medium py-1.5 text-[11px] uppercase tracking-wide ${i ? "text-right pl-3" : "text-left"}`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {holding.byFlavor.map((f) => (
          <tr key={f.flavorId} style={{ borderTop: `1px solid ${C.line}` }}>
            <td className="py-1.5 font-medium" style={{ color: C.ink900 }}>
              {f.flavorName}
            </td>
            {[f.small, f.large, f.total].map((n, i) => (
              <td
                key={i}
                className="py-1.5 pl-3 text-right"
                style={{ fontFamily: FONT_MONO, color: i === 2 ? C.ink900 : C.ink600 }}
              >
                {fmtQty(n)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const chevron = (open: boolean) => (
  <ChevronDown
    size={15}
    color={C.ink400}
    className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
    aria-hidden
  />
);

/** Bottles each distributor is holding. Mounted only while its tab is open,
 *  which is what keeps the request from being sent before then. */
export default function DistributorHoldings({ query }: { query: string }) {
  const { data, isError, error, isFetching, refetch } = useGetDistributorHoldingsQuery();
  const [openIds, setOpenIds] = useState<number[]>([]);
  const toggle = (id: number) =>
    setOpenIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

  if (isError && !isFetching) {
    return (
      <ErrorState
        message={getApiLoadErrorMessage(error, "Bottles with distributors could not be loaded.")}
        onRetry={() => refetch()}
      />
    );
  }
  if (isError || !data) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Loading bottles with distributors">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (data.distributors.length === 0) {
    return <EmptyState message="No bottles are with distributors right now." />;
  }

  const search = query.trim().toLowerCase();
  const rows = data.distributors.filter((d) => d.name.toLowerCase().includes(search));

  return (
    <div style={{ fontFamily: FONT_BODY }}>
      <p className="text-[13px] font-semibold sm:text-sm" style={{ color: C.ink900 }}>
        {fmtQty(data.total)} bottles with distributors · {fmtQty(data.smallTotal)} small ·{" "}
        {fmtQty(data.largeTotal)} large
      </p>
      <p className="text-xs mt-0.5 mb-3" style={{ color: C.ink600 }}>
        Bottles issued to each distributor minus bottles they returned (unsold and expired).
      </p>

      {rows.length === 0 ? (
        <EmptyState message="No distributors match your search." />
      ) : (
        <>
          <div className="md:hidden space-y-2.5">
            {rows.map((d) => {
              const open = openIds.includes(d.distributorId);
              return (
                <div
                  key={d.distributorId}
                  className="rounded-xl px-3 pt-1"
                  style={{ background: C.card, border: `1px solid ${C.line}` }}
                >
                  <Link
                    href={distributorIdRoute(d.distributorId)}
                    className="flex items-center min-h-11 text-[13px] font-semibold"
                    style={{ color: C.brandInk }}
                  >
                    {d.name}
                  </Link>
                  <dl
                    className="grid grid-cols-3 gap-2 pt-2 text-[13px]"
                    style={{ borderTop: `1px solid ${C.line}` }}
                  >
                    {(["small", "large", "total"] as const).map((k) => (
                      <div key={k}>
                        <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                          {k}
                        </dt>
                        <dd className="min-h-11 flex items-center">
                          {k === "total" ? (
                            <span className="font-semibold" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
                              {fmtQty(d.total)}
                            </span>
                          ) : (
                            <HeldBottles holding={d} size={k} />
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <button
                    type="button"
                    onClick={() => toggle(d.distributorId)}
                    aria-expanded={open}
                    className="w-full mt-1 min-h-11 flex items-center justify-between gap-2 text-xs font-semibold"
                    style={{ color: C.brandInk, borderTop: `1px solid ${C.line}` }}
                  >
                    {open ? "Hide flavors" : "Show flavors"}
                    {chevron(open)}
                  </button>
                  {open && (
                    <div className="pb-3">
                      <FlavorTable holding={d} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div
            className="hidden md:block rounded-2xl"
            style={{ background: C.card, border: `1px solid ${C.line}` }}
          >
            <div className="overflow-x-auto scroll-touch">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ color: C.ink400 }}>
                    {["Distributor", "Small", "Large", "Total"].map((h) => (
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
                {rows.map((d) => {
                  const open = openIds.includes(d.distributorId);
                  return (
                    <tbody key={d.distributorId}>
                      <tr
                        onClick={() => toggle(d.distributorId)}
                        className="cursor-pointer transition-colors hover:bg-black/[0.02]"
                        style={{ borderTop: `1px solid ${C.line}` }}
                      >
                        <td className="px-5 py-1.5">
                          <span className="flex items-center gap-1">
                            {/* the row is the click target; the button is how
                                the keyboard and screen readers reach it */}
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-label={`${open ? "Hide" : "Show"} flavors held by ${d.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggle(d.distributorId);
                              }}
                              className="inline-flex items-center justify-center h-11 w-11 -ml-3 lg:h-8 lg:w-8 lg:-ml-2"
                            >
                              {chevron(open)}
                            </button>
                            <Link
                              href={distributorIdRoute(d.distributorId)}
                              onClick={(e) => e.stopPropagation()}
                              className="font-medium hover:underline"
                              style={{ color: C.brandInk }}
                            >
                              {d.name}
                            </Link>
                          </span>
                        </td>
                        <td className="px-5 py-1.5">
                          <HeldBottles holding={d} size="small" />
                        </td>
                        <td className="px-5 py-1.5">
                          <HeldBottles holding={d} size="large" />
                        </td>
                        <td
                          className="px-5 py-1.5 font-semibold"
                          style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                        >
                          {fmtQty(d.total)}
                        </td>
                      </tr>
                      {open && (
                        <tr style={{ background: C.surface }}>
                          <td colSpan={4} className="pl-12 pr-5 py-3">
                            <FlavorTable holding={d} />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  );
                })}
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
