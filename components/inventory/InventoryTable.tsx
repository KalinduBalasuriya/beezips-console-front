import { PackageSearch } from "lucide-react";
import type { InventoryItemDto } from "../../lib/api/types";
import { EMPTY_VALUE, unitMoney } from "../../lib/format";
import { needsRestock, stockText } from "../../lib/inventory";
import { dateText } from "../../lib/period";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import CategorySelect from "./CategorySelect";
import ReorderLevelCell from "./ReorderLevelCell";

const STATUS_TONE: Record<InventoryItemDto["status"], { background: string; color: string }> = {
  "In stock": { background: C.successBg, color: C.success },
  "Low stock": { background: C.dangerBg, color: C.danger },
  "Out of stock": { background: C.danger, color: "#fff" },
};

function StatusBadge({ status, dense = false }: { status: InventoryItemDto["status"]; dense?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full font-semibold shrink-0 whitespace-nowrap ${
        dense ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
      style={STATUS_TONE[status]}
    >
      {status}
    </span>
  );
}

const stockColor = (item: InventoryItemDto) => (needsRestock(item) ? C.danger : C.ink900);
const updatedText = (item: InventoryItemDto) => (item.updated ? dateText(item.updated) : EMPTY_VALUE);

function UnitPrice({ item }: { item: InventoryItemDto }) {
  if (item.lastUnitPrice === null) return <span style={{ color: C.ink400 }}>{EMPTY_VALUE}</span>;
  return (
    <>
      <span className="font-medium" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
        {unitMoney(item.lastUnitPrice)}
      </span>
      {item.itemType === "FinishedGoods" && (
        <span className="block text-[11px]" style={{ color: C.ink400 }}>
          production cost
        </span>
      )}
    </>
  );
}

const labelClass = "text-[10px] uppercase tracking-wide";

/** Every stock line: a card per item on a phone, a table from `md` up. */
export default function InventoryTable({ items }: { items: InventoryItemDto[] }) {
  return (
    <>
      <div className="md:hidden space-y-2.5">
        {items.map((item) => (
          <div
            key={item.key}
            className="rounded-xl p-3"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <PackageSearch size={15} color={C.ink400} className="shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: C.ink900 }}>
                    {item.name}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                    {item.updated ? `updated ${updatedText(item)}` : "never updated"}
                  </p>
                </div>
              </div>
              <StatusBadge status={item.status} dense />
            </div>

            <div
              className="mt-2 pt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <div>
                <p className={labelClass} style={{ color: C.ink400 }}>
                  Current stock
                </p>
                <p style={{ fontFamily: FONT_MONO, color: stockColor(item) }}>
                  {stockText(item.currentStock, item.unit)}
                </p>
              </div>
              <div>
                <p className={labelClass} style={{ color: C.ink400 }}>
                  Last unit price
                </p>
                <UnitPrice item={item} />
              </div>
              <div>
                <p className={labelClass} style={{ color: C.ink400 }}>
                  Category
                </p>
                <div className="min-h-11 flex flex-col items-start justify-center" style={{ color: C.ink600 }}>
                  <CategorySelect item={item} />
                </div>
              </div>
              {/* the editor needs the full width of the card */}
              <div className="has-[form]:col-span-2">
                <p className={labelClass} style={{ color: C.ink400 }}>
                  Reorder level
                </p>
                <ReorderLevelCell item={item} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div
        className="hidden md:block rounded-2xl"
        style={{ background: C.card, border: `1px solid ${C.line}` }}
      >
        <div className="overflow-x-auto scroll-touch">
          <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
            <thead>
              <tr style={{ color: C.ink400 }}>
                {["Item", "Category", "Current stock", "Reorder level", "Last unit price", "Updated", "Status"].map(
                  (h) => (
                    <th
                      key={h}
                      scope="col"
                      className="text-left font-medium px-3 first:pl-5 last:pr-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.key} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td className="px-3 first:pl-5 last:pr-5 py-2 font-medium whitespace-nowrap" style={{ color: C.ink900 }}>
                    <span className="flex items-center gap-2.5">
                      <PackageSearch size={14} color={C.ink400} className="shrink-0" aria-hidden />
                      {item.name}
                    </span>
                  </td>
                  <td className="px-3 first:pl-5 last:pr-5 py-2" style={{ color: C.ink600 }}>
                    <CategorySelect item={item} />
                  </td>
                  <td
                    className="px-3 first:pl-5 last:pr-5 py-2 whitespace-nowrap"
                    style={{ fontFamily: FONT_MONO, color: stockColor(item) }}
                  >
                    {stockText(item.currentStock, item.unit)}
                  </td>
                  <td className="px-3 first:pl-5 last:pr-5 py-2">
                    <ReorderLevelCell item={item} />
                  </td>
                  <td className="px-3 first:pl-5 last:pr-5 py-2 whitespace-nowrap">
                    <UnitPrice item={item} />
                  </td>
                  <td className="px-3 first:pl-5 last:pr-5 py-2 whitespace-nowrap" style={{ color: C.ink600 }}>
                    {updatedText(item)}
                  </td>
                  <td className="px-3 first:pl-5 last:pr-5 py-2">
                    <StatusBadge status={item.status} />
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
