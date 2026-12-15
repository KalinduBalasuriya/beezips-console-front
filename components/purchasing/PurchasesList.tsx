"use client";

import { EMPTY_VALUE, money, shortDate } from "../../lib/format";
import { UNIT_LABEL } from "../../lib/rawMaterials";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import { Skeleton } from "../ui/States";
import type { PurchaseDto, PurchaseItemDto } from "../../lib/api/types";

const COLUMNS = ["Date", "Supplier", "Invoice", "Materials", "Total"];

/** A bought quantity: kg and litres are often fractional, so unlike bottle
 *  counts they keep up to three decimals (`12.5 kg`, not `13 kg`). */
const amount = (item: PurchaseItemDto) =>
  `${item.quantity.toLocaleString("en-LK", { maximumFractionDigits: 3 })} ${
    UNIT_LABEL[item.unit] ?? item.unit
  }`;

/** One line of a purchase, e.g. "50 kg × 160Rs". */
const lineDetail = (item: PurchaseItemDto) => `${amount(item)} × ${money(item.unitPrice)}`;

/** The materials on one purchase, opening their lines on hover or tap. */
function MaterialsCell({ purchase: p }: { purchase: PurchaseDto }) {
  const rows: BreakdownRow[] = p.items.map((item) => ({
    label: `${item.rawMaterialName} · ${lineDetail(item)}`,
    value: money(item.lineTotal),
  }));
  const count = `${p.items.length} ${p.items.length === 1 ? "material" : "materials"}`;
  return (
    <HoverBreakdown
      trigger={
        <span>
          <span style={{ color: C.ink900 }}>
            {p.items.map((i) => i.rawMaterialName).join(", ")}
          </span>{" "}
          <span className="font-semibold whitespace-nowrap" style={{ color: C.brandInk }}>
            ({count})
          </span>
        </span>
      }
      title="Materials purchased"
      rows={rows}
      total={money(p.totalAmount)}
      ariaLabel={`Show the ${count} on this purchase`}
      align="right"
      triggerClassName="text-left"
    />
  );
}

interface PurchasesListProps {
  purchases: PurchaseDto[];
  loading: boolean;
  emptyMessage: string;
  /** show each purchase's notes under the supplier; default true */
  showNotes?: boolean;
}

/**
 * Raw-material purchases: one card per purchase below `lg`, a table above it
 * whose Materials cell opens the line breakdown on hover or tap.
 * Shared by the Purchasing page and the Spendings page's Purchases view.
 */
export default function PurchasesList({
  purchases,
  loading,
  emptyMessage,
  showNotes = true,
}: PurchasesListProps) {
  return (
    <>
      {/* ---------- mobile / tablet: one card per purchase ----------
          Every line is listed in full rather than behind a tap, since a
          purchase rarely has more than a handful of materials. */}
      <div className="lg:hidden space-y-2.5">
        {loading &&
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}
        {!loading && purchases.length === 0 && (
          <p
            className="rounded-xl px-4 py-6 text-center text-[13px]"
            style={{ background: C.card, border: `1px solid ${C.line}`, color: C.ink400 }}
          >
            {emptyMessage}
          </p>
        )}
        {!loading &&
          purchases.map((p) => (
            <div
              key={p.id}
              className="rounded-xl p-3"
              style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: C.ink900 }}>
                    {p.supplierName || "No supplier"}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                    {shortDate(p.purchaseDate)}
                    {p.invoiceNo && ` · ${p.invoiceNo}`}
                  </p>
                </div>
                <p
                  className="text-[13px] font-semibold shrink-0"
                  style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                >
                  {money(p.totalAmount)}
                </p>
              </div>

              <ul className="mt-2 pt-2 space-y-1.5" style={{ borderTop: `1px solid ${C.line}` }}>
                {p.items.map((item, i) => (
                  <li key={`${item.rawMaterialId}-${i}`} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] truncate" style={{ color: C.ink900 }}>
                        {item.rawMaterialName}
                      </p>
                      <p className="text-[11px]" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                        {lineDetail(item)}
                      </p>
                    </div>
                    <p
                      className="text-[12px] shrink-0"
                      style={{ fontFamily: FONT_MONO, color: C.ink600 }}
                    >
                      {money(item.lineTotal)}
                    </p>
                  </li>
                ))}
              </ul>

              {showNotes && p.notes && (
                <p
                  className="mt-2 pt-2 text-[11px]"
                  style={{ borderTop: `1px solid ${C.line}`, color: C.ink600 }}
                >
                  {p.notes}
                </p>
              )}
            </div>
          ))}
      </div>

      {/* ---------- desktop: full table ---------- */}
      <div
        className="hidden lg:block rounded-2xl"
        style={{ background: C.card, border: `1px solid ${C.line}` }}
      >
        {/* `overflow-visible` keeps the breakdown panels from being clipped */}
        <div className="overflow-visible">
          <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
            <thead>
              <tr style={{ color: C.ink400 }}>
                {COLUMNS.map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className={`font-medium px-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap ${
                      h === "Total" ? "text-right" : "text-left"
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading &&
                [0, 1, 2].map((i) => (
                  <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                    <td colSpan={COLUMNS.length} className="px-5 py-3">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}
              {!loading && purchases.length === 0 && (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className="px-5 py-8 text-center text-sm"
                    style={{ color: C.ink400 }}
                  >
                    {emptyMessage}
                  </td>
                </tr>
              )}
              {!loading &&
                purchases.map((p) => (
                  <tr key={p.id} style={{ borderTop: `1px solid ${C.line}` }}>
                    <td
                      className="px-5 py-3 align-top font-medium whitespace-nowrap"
                      style={{ color: C.ink900 }}
                    >
                      {shortDate(p.purchaseDate)}
                    </td>
                    <td className="px-5 py-3 align-top max-w-56">
                      <p style={{ color: p.supplierName ? C.ink900 : C.ink400 }}>
                        {p.supplierName || EMPTY_VALUE}
                      </p>
                      {showNotes && p.notes && (
                        <p className="text-xs mt-0.5 truncate" style={{ color: C.ink400 }} title={p.notes}>
                          {p.notes}
                        </p>
                      )}
                    </td>
                    <td
                      className="px-5 py-3 align-top whitespace-nowrap"
                      style={{ fontFamily: FONT_MONO, color: p.invoiceNo ? C.ink600 : C.ink400 }}
                    >
                      {p.invoiceNo || EMPTY_VALUE}
                    </td>
                    <td className="px-5 py-3 align-top">
                      <MaterialsCell purchase={p} />
                    </td>
                    <td
                      className="px-5 py-3 align-top text-right font-medium whitespace-nowrap"
                      style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                    >
                      {money(p.totalAmount)}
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
