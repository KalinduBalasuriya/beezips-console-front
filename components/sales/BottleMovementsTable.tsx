import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { BottleMovementDto } from "../../lib/api/types";
import { money, EMPTY_VALUE } from "../../lib/format";
import { dateText } from "../../lib/period";
import { distributorIdRoute } from "../../lib/routes";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import NotesIcon from "../ui/NotesIcon";
import PricedBottles, { MutedPair } from "./PricedBottles";

/** Green going out, red coming back — and never colour alone: each row also
 *  says which way it went, for anyone who cannot tell the two hues apart. */
const TONE = {
  Issued: { fg: C.success, Icon: ArrowUpRight },
  Returned: { fg: C.danger, Icon: ArrowDownLeft },
} as const;

const HEADERS = [
  "Date",
  "Distributor",
  "Large",
  "Small",
  "Stock value",
  "Returned bottle value",
];

/** an issue and an income can share an id, so the type is part of the key */
const rowKey = (m: BottleMovementDto) => `${m.type}-${m.referenceId}`;

function KindLabel({ type }: { type: BottleMovementDto["type"] }) {
  const { fg, Icon } = TONE[type];
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
      style={{ color: fg }}
    >
      <Icon size={11} aria-hidden /> {type}
    </span>
  );
}

function NameCell({ movement: m }: { movement: BottleMovementDto }) {
  return (
    <span className="flex items-center gap-1 min-w-0">
      <Link
        href={distributorIdRoute(m.distributorId)}
        className="font-medium min-w-0 break-words py-1.5 -my-1.5 hover:underline"
        style={{ color: C.brandInk }}
      >
        {m.distributorName}
      </Link>
      <NotesIcon notes={m.notes} subject={`${m.distributorName}, ${dateText(m.date)}`} />
    </span>
  );
}

function BottlesCell({ movement: m, size }: { movement: BottleMovementDto; size: "Large" | "Small" }) {
  const bottles = size === "Large" ? m.large : m.small;
  return (
    <PricedBottles
      {...bottles}
      size={size}
      direction={m.type === "Issued" ? "issued" : "returned"}
      tableFrom="lg"
    />
  );
}

/** What the movement was worth, with a return's two kinds under it. */
function ValueCell({ movement: m }: { movement: BottleMovementDto }) {
  const issued = m.type === "Issued";
  return (
    <>
      <span
        className="font-semibold whitespace-nowrap"
        style={{ fontFamily: FONT_MONO, color: TONE[m.type].fg }}
      >
        {money(issued ? m.stockValue : m.returnedValue)}
      </span>
      {!issued && m.unsoldValue > 0 && m.expiredValue > 0 && (
        <MutedPair
          first={`Unsold ${money(m.unsoldValue)}`}
          second={`Expired ${money(m.expiredValue)}`}
        />
      )}
    </>
  );
}

/**
 * The bottle ledger: every issue and every return, in the order given.
 *
 * Stock leaves the factory unpaid and unsold bottles come back days later with
 * a payment, so both directions are records of the same kind and belong in one
 * sequence. An issue carries a stock value, a return carries a returned bottle
 * value, and the two sit in columns of their own rather than being added into a
 * figure that hides which way the bottles went.
 *
 * Shared by the dashboard, for the latest few, and the Bottle movements page.
 */
export default function BottleMovementsTable({ movements }: { movements: BottleMovementDto[] }) {
  const dash = <span style={{ fontFamily: FONT_MONO, color: C.ink400 }}>{EMPTY_VALUE}</span>;
  const pad = "px-3 first:pl-5 last:pr-5 xl:px-5";

  return (
    <>
      {/* mobile / tablet: one card per movement */}
      <div className="lg:hidden space-y-2.5">
        {movements.map((m) => (
          <div
            key={rowKey(m)}
            className="rounded-xl p-3"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-semibold" style={{ color: TONE[m.type].fg }}>
                {dateText(m.date)}
              </span>
              <KindLabel type={m.type} />
            </div>
            <div className="text-[13px] mt-0.5 leading-tight">
              <NameCell movement={m} />
            </div>

            <div
              className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              {(["Large", "Small"] as const).map((size) => (
                <div key={size}>
                  <p className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                    {size}
                  </p>
                  <div className="mt-0.5">
                    <BottlesCell movement={m} size={size} />
                  </div>
                </div>
              ))}
            </div>

            <div
              className="mt-2 flex items-start justify-between gap-2 pt-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <span
                className="text-[10px] uppercase tracking-wide mt-0.5"
                style={{ color: C.ink400 }}
              >
                {m.type === "Issued" ? "Stock value" : "Returned bottle value"}
              </span>
              <div className="text-[13px] text-right">
                <ValueCell movement={m} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* desktop: full table */}
      <div
        className="hidden lg:block rounded-2xl"
        style={{ background: C.card, border: `1px solid ${C.line}` }}
      >
        {/* the scroller stays: the breakdown panel is positioned against the
            viewport, so it is not clipped by an ancestor that scrolls */}
        <div className="overflow-x-auto scroll-touch">
          <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
            <thead>
              <tr style={{ color: C.ink400 }}>
                {HEADERS.map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className={`text-left font-medium ${pad} py-2.5 text-xs uppercase tracking-wide xl:whitespace-nowrap`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={rowKey(m)} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td
                    className={`${pad} py-3 whitespace-nowrap align-top font-medium`}
                    style={{ color: TONE[m.type].fg }}
                  >
                    {dateText(m.date)}
                    <span className="block mt-1">
                      <KindLabel type={m.type} />
                    </span>
                  </td>
                  <td className={`${pad} py-3 align-top`}>
                    <NameCell movement={m} />
                  </td>
                  <td className={`${pad} py-3 align-top`}>
                    <BottlesCell movement={m} size="Large" />
                  </td>
                  <td className={`${pad} py-3 align-top`}>
                    <BottlesCell movement={m} size="Small" />
                  </td>
                  <td className={`${pad} py-3 align-top`}>
                    {m.type === "Issued" ? <ValueCell movement={m} /> : dash}
                  </td>
                  <td className={`${pad} py-3 align-top`}>
                    {m.type === "Returned" ? <ValueCell movement={m} /> : dash}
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
