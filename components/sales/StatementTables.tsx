"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import type { StatementEntryDto, StatementLineDto } from "../../lib/api/types";
import { bottleSizeLabel, paymentMethodLabel, sizeCounts } from "../../lib/distributor";
import { money, qty as fmtQty, shortDate, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import AccountBadge from "../distributors/AccountBadge";
import FlavorQuantity from "./FlavorQuantity";

interface Column {
  header: string;
  cell: (entry: StatementEntryDto) => ReactNode;
}

interface StatementTableProps {
  entries: StatementEntryDto[];
  emptyMessage: string;
  columns: Column[];
  /** the kinds of line a row opens up to show, in this order */
  lineKinds: StatementLineDto["kind"][];
}

const BOTTLE_KINDS: StatementLineDto["kind"][] = ["Issued", "Unsold", "Expired"];

const entryKey = (e: StatementEntryDto) => `${e.type}-${e.referenceId}`;

const dash = <span style={{ fontFamily: FONT_MONO, color: C.ink400 }}>{EMPTY_VALUE}</span>;

const figure = (text: string, color: string = C.ink900) => (
  <span className="font-semibold whitespace-nowrap" style={{ fontFamily: FONT_MONO, color }}>
    {text}
  </span>
);

const muted = (text: string) => (
  <span className="block text-[11px] mt-0.5" style={{ color: C.ink400 }}>
    {text}
  </span>
);

/** A unit price keeps its cents, so quantity × price visibly equals the amount. */
const unitMoney = (n: number) => `${n.toLocaleString("en-LK", { maximumFractionDigits: 2 })}Rs`;

/** One line behind an entry, e.g. "Soursop · Small   10 × 120Rs = 1,200Rs". */
function LineItem({ line }: { line: StatementLineDto }) {
  const returned = line.kind === "Unsold" || line.kind === "Expired";
  const label =
    line.kind === "Payment"
      ? [paymentMethodLabel(line.paymentMethod), line.reference]
      : [
          line.kind === "Empty" ? "Empty bottles" : line.flavorName,
          bottleSizeLabel(line.bottleSize),
        ];

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-1.5">
      <span className="text-[13px] break-words min-w-0" style={{ color: C.ink700 }}>
        {label.filter(Boolean).join(" · ")}
        {returned && (
          <span
            className="inline-block ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={
              line.kind === "Expired"
                ? { background: C.dangerBg, color: C.danger }
                : { background: C.card, color: C.ink600, border: `1px solid ${C.line}` }
            }
          >
            {line.kind}
          </span>
        )}
      </span>
      <span className="text-xs ml-auto" style={{ fontFamily: FONT_MONO, color: C.ink600 }}>
        {line.quantity != null &&
          line.unitPrice != null &&
          `${fmtQty(line.quantity)} × ${unitMoney(line.unitPrice)} = `}
        <span className="font-semibold" style={{ color: C.ink900 }}>
          {money(line.amount)}
        </span>
      </span>
    </li>
  );
}

function EntryDetails({
  entry,
  lineKinds,
}: {
  entry: StatementEntryDto;
  lineKinds: StatementLineDto["kind"][];
}) {
  return (
    <div className="lg:max-w-2xl" style={{ fontFamily: FONT_BODY }}>
      <ul>
        {lineKinds
          .flatMap((kind) => entry.lines.filter((l) => l.kind === kind))
          .map((line, i) => (
            <LineItem key={i} line={line} />
          ))}
      </ul>
      {entry.notes && (
        <p className="text-xs mt-1.5 break-words" style={{ color: C.ink600 }}>
          <span className="font-semibold">Notes:</span> {entry.notes}
        </p>
      )}
    </div>
  );
}

/**
 * Statement entries whose rows open to show the lines behind them: a card per
 * entry on small screens, a table from `xl` up. Every table starts with the
 * date and ends with the running balance.
 */
function StatementTable({ entries, emptyMessage, columns, lineKinds }: StatementTableProps) {
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const toggle = (key: string) =>
    setOpenKeys((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));

  if (entries.length === 0) {
    return (
      <p
        className="rounded-xl px-4 py-6 text-center text-[13px] sm:rounded-2xl sm:py-8 sm:text-sm"
        style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          color: C.ink400,
          fontFamily: FONT_BODY,
        }}
      >
        {emptyMessage}
      </p>
    );
  }

  const chevron = (open: boolean) => (
    <ChevronDown
      size={15}
      color={C.ink400}
      aria-hidden
      className="shrink-0 transition-transform"
      style={{ transform: open ? "rotate(180deg)" : undefined }}
    />
  );
  const headers = ["Date", ...columns.map((c) => c.header), "Balance"];

  return (
    <>
      {/* mobile / tablet: one card per entry */}
      <div className="xl:hidden space-y-2.5">
        {entries.map((e) => {
          const key = entryKey(e);
          const open = openKeys.includes(key);
          return (
            <div
              key={key}
              className="rounded-xl px-3 pt-3"
              style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold" style={{ color: C.ink900 }}>
                  {shortDate(e.date)}
                </span>
                <AccountBadge balance={e.balanceAfter} />
              </div>
              <dl
                className="mt-2 pt-2 grid grid-cols-2 gap-x-4 gap-y-2"
                style={{ borderTop: `1px solid ${C.line}` }}
              >
                {columns.map((c) => (
                  <div key={c.header} className="min-w-0">
                    <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                      {c.header}
                    </dt>
                    <dd className="text-[13px] mt-0.5 break-words" style={{ color: C.ink600 }}>
                      {c.cell(e)}
                    </dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={open}
                className="w-full mt-2 min-h-11 flex items-center justify-between gap-2 text-xs font-semibold"
                style={{ color: C.brandInk, borderTop: `1px solid ${C.line}` }}
              >
                {open ? "Hide details" : "Show details"}
                {chevron(open)}
              </button>
              {open && (
                <div className="pb-3">
                  <EntryDetails entry={e} lineKinds={lineKinds} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* desktop: full table */}
      <div
        className="hidden xl:block rounded-2xl overflow-hidden"
        style={{ background: C.card, border: `1px solid ${C.line}` }}
      >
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
            {entries.map((e) => {
              const key = entryKey(e);
              const open = openKeys.includes(key);
              return (
                <tbody key={key}>
                  <tr
                    onClick={() => toggle(key)}
                    className="cursor-pointer transition-colors hover:bg-black/[0.02]"
                    style={{ borderTop: `1px solid ${C.line}` }}
                  >
                    <td className="px-5 py-3 whitespace-nowrap align-top">
                      {/* the row is the click target; the button is how the
                          keyboard and screen readers reach it */}
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-label={`${shortDate(e.date)}, ${open ? "hide" : "show"} details`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggle(key);
                        }}
                        className="inline-flex items-center gap-2 font-medium"
                        style={{ color: C.ink900 }}
                      >
                        {chevron(open)}
                        {shortDate(e.date)}
                      </button>
                    </td>
                    {columns.map((c) => (
                      <td
                        key={c.header}
                        className="px-5 py-3 align-top"
                        style={{ color: C.ink600 }}
                      >
                        {c.cell(e)}
                      </td>
                    ))}
                    <td className="px-5 py-2.5 align-top">
                      <AccountBadge balance={e.balanceAfter} />
                    </td>
                  </tr>
                  {open && (
                    <tr style={{ background: C.surface }}>
                      <td colSpan={headers.length} className="pl-12 pr-5 py-3">
                        <EntryDetails entry={e} lineKinds={lineKinds} />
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
  );
}

/** Bottles moved at one size, opening to the flavors behind the figure on
 *  hover or tap. A return holding both kinds keeps them apart. */
function BottleCount({ entry, size }: { entry: StatementEntryDto; size: "Large" | "Small" }) {
  const [issued, unsold, expired] =
    size === "Large"
      ? [entry.issuedLarge, entry.unsoldLarge, entry.expiredLarge]
      : [entry.issuedSmall, entry.unsoldSmall, entry.expiredSmall];
  const count = issued + unsold + expired;
  if (count === 0) return dash;

  const mixed = unsold > 0 && expired > 0;
  return (
    <>
      {/* a click here is for the breakdown, not for opening the table row */}
      <div className="inline-block" onClick={(event) => event.stopPropagation()}>
        <FlavorQuantity
          lines={entry.lines.filter((l) => BOTTLE_KINDS.includes(l.kind))}
          size={size}
          count={count}
          noun={entry.type === "Issue" ? "bottles issued" : "bottles returned"}
          splitKinds={mixed}
        />
      </div>
      {mixed && muted(`${fmtQty(unsold)} unsold · ${fmtQty(expired)} expired`)}
    </>
  );
}

const BOTTLE_COLUMNS: Column[] = [
  {
    header: "Type",
    /* said in words and an arrow as well as in colour */
    cell: (e) => {
      const issue = e.type === "Issue";
      const Icon = issue ? ArrowUpRight : ArrowDownLeft;
      return (
        <span
          className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
          style={{ color: issue ? C.success : C.danger }}
        >
          <Icon size={12} aria-hidden /> {issue ? "Issued" : "Returned"}
        </span>
      );
    },
  },
  { header: "Large", cell: (e) => <BottleCount entry={e} size="Large" /> },
  { header: "Small", cell: (e) => <BottleCount entry={e} size="Small" /> },
  { header: "Stock value", cell: (e) => (e.type === "Issue" ? figure(money(e.issued)) : dash) },
  {
    header: "Returned bottle value",
    cell: (e) =>
      e.type === "Issue" ? (
        dash
      ) : (
        <>
          {figure(money(e.unsoldReturned + e.expiredReturned), C.danger)}
          {muted(`Unsold ${money(e.unsoldReturned)} · Expired ${money(e.expiredReturned)}`)}
        </>
      ),
  },
];

const PAYMENT_COLUMNS: Column[] = [
  {
    header: "Method",
    cell: (e) => {
      const methods = e.lines
        .filter((l) => l.kind === "Payment")
        .map((l) => paymentMethodLabel(l.paymentMethod))
        .filter(Boolean);
      return methods.length > 0 ? [...new Set(methods)].join(" + ") : dash;
    },
  },
  {
    header: "Reference",
    cell: (e) => {
      const references = e.lines
        .filter((l) => l.kind === "Payment" && l.reference)
        .map((l) => l.reference);
      return references.length > 0 ? (
        <span style={{ fontFamily: FONT_MONO }}>{references.join(", ")}</span>
      ) : (
        dash
      );
    },
  },
  { header: "Paid", cell: (e) => (e.paid > 0 ? figure(money(e.paid), C.success) : dash) },
  {
    header: "Empty bottles",
    cell: (e) =>
      e.empties > 0 ? (
        <>
          {figure(money(e.empties))}
          {muted(sizeCounts(e.emptySmall, e.emptyLarge))}
        </>
      ) : (
        dash
      ),
  },
];

interface RegisterProps {
  entries: StatementEntryDto[];
  /** a date range is set, so an empty table only speaks for those dates */
  filtered: boolean;
}

/** Stock out and bottles back, each opening to its flavors. */
export function BottlesStatementTable({ entries, filtered }: RegisterProps) {
  return (
    <StatementTable
      entries={entries}
      columns={BOTTLE_COLUMNS}
      lineKinds={BOTTLE_KINDS}
      emptyMessage={
        filtered
          ? "Nothing moved for this distributor in these dates."
          : "Nothing has moved for this distributor yet."
      }
    />
  );
}

/** Money and empty bottles received, each opening to its payments. */
export function PaymentsStatementTable({ entries, filtered }: RegisterProps) {
  return (
    <StatementTable
      entries={entries}
      columns={PAYMENT_COLUMNS}
      lineKinds={["Payment", "Empty"]}
      emptyMessage={
        filtered
          ? "No payments recorded for this distributor in these dates."
          : "No payments recorded for this distributor yet."
      }
    />
  );
}
