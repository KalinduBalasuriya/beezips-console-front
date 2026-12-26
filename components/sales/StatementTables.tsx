"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import type {
  DistributorStatementDto,
  StatementEntryDto,
  StatementLineDto,
} from "../../lib/api/types";
import { bottleSizeLabel, paymentMethodLabel, sizeCounts } from "../../lib/distributor";
import { money, qty as fmtQty, shortDate, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import AccountBadge from "../distributors/AccountBadge";
import HoverBreakdown from "../ui/HoverBreakdown";
import FlavorQuantity from "./FlavorQuantity";

interface Column {
  header: string;
  cell: (entry: StatementEntryDto) => ReactNode;
  /** true when the entry has nothing here, so a card can leave it out */
  isEmpty?: (entry: StatementEntryDto) => boolean;
  /** the column's figure in the totals row */
  total?: ReactNode;
}

interface StatementTableProps {
  entries: StatementEntryDto[];
  emptyMessage: string;
  columns: Column[];
  /** the kinds of line a row opens up to show, in this order */
  lineKinds: StatementLineDto["kind"][];
  /** the account's balance around the entries: adds a balance column, an
   *  opening row and a totals row. Only for a table whose columns account for
   *  every change to the balance; anywhere else it would seem to jump */
  balance?: { start: number; end: number };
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

/** A muted line of two parts, which in a narrow column breaks only between them. */
const mutedPair = (first: string, second: string, className = "mt-0.5") => (
  <span className={`block text-[11px] ${className}`} style={{ color: C.ink400 }}>
    <span className="whitespace-nowrap">{first} ·</span>{" "}
    <span className="whitespace-nowrap">{second}</span>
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
 * entry on small screens, a table from `xl` up.
 */
function StatementTable({
  entries,
  emptyMessage,
  columns,
  lineKinds,
  balance,
}: StatementTableProps) {
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const toggle = (key: string) =>
    setOpenKeys((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));

  if (entries.length === 0 && !balance) {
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
  /* the statement has more columns, so they sit closer until there is room */
  const pad = balance ? "px-3 first:pl-5 last:pr-5 2xl:px-5" : "px-5";
  const headers = ["Date", ...columns.map((c) => c.header), ...(balance ? ["Balance"] : [])];

  return (
    <>
      {/* mobile / tablet: one card per entry */}
      <div className="xl:hidden space-y-2.5">
        {balance && (
          <div
            className="rounded-xl p-3 flex items-center justify-between gap-3 text-[13px] font-semibold"
            style={{
              background: C.surface,
              border: `1px solid ${C.line}`,
              color: C.ink600,
              fontFamily: FONT_BODY,
            }}
          >
            <span>Balance at start</span>
            <AccountBadge balance={balance.start} />
          </div>
        )}
        {entries.length === 0 && (
          <p
            className="px-4 py-4 text-center text-[13px]"
            style={{ color: C.ink400, fontFamily: FONT_BODY }}
          >
            {emptyMessage}
          </p>
        )}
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
                {balance && <AccountBadge balance={e.balanceAfter} />}
              </div>
              <dl
                className="mt-2 pt-2 grid grid-cols-2 gap-x-4 gap-y-2"
                style={{ borderTop: `1px solid ${C.line}` }}
              >
                {columns.filter((c) => !c.isEmpty?.(e)).map((c) => (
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
        {balance && (
          <div
            className="rounded-xl p-3"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
          >
            <div
              className="flex items-center justify-between gap-3 text-[13px] font-semibold"
              style={{ color: C.ink900 }}
            >
              <span>Total</span>
              <AccountBadge balance={balance.end} />
            </div>
            <dl
              className="mt-2 pt-2 grid grid-cols-2 gap-x-4 gap-y-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              {columns
                .filter((c) => c.total !== undefined)
                .map((c) => (
                  <div key={c.header} className="min-w-0">
                    <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
                      {c.header}
                    </dt>
                    <dd className="text-[13px] mt-0.5">{c.total}</dd>
                  </div>
                ))}
            </dl>
          </div>
        )}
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
                    className={`text-left font-medium ${pad} py-2.5 text-xs uppercase tracking-wide whitespace-nowrap`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            {balance && (
              <tbody>
                <tr style={{ borderTop: `1px solid ${C.line}`, background: C.surface }}>
                  <td className={`${pad} py-3 align-middle`}>{dash}</td>
                  <td
                    colSpan={columns.length}
                    className={`${pad} py-3 align-middle text-xs font-semibold`}
                    style={{ color: C.ink600 }}
                  >
                    Balance at start
                  </td>
                  <td className={`${pad} py-2.5`}>
                    <AccountBadge balance={balance.start} />
                  </td>
                </tr>
                {entries.length === 0 && (
                  <tr style={{ borderTop: `1px solid ${C.line}` }}>
                    <td
                      colSpan={headers.length}
                      className="px-5 py-6 text-center"
                      style={{ color: C.ink400 }}
                    >
                      {emptyMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            )}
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
                    <td className={`${pad} py-3 whitespace-nowrap align-top`}>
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
                        className={`${pad} py-3 align-top`}
                        style={{ color: C.ink600 }}
                      >
                        {c.cell(e)}
                      </td>
                    ))}
                    {balance && (
                      <td className={`${pad} py-2.5 align-top`}>
                        <AccountBadge balance={e.balanceAfter} />
                      </td>
                    )}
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
            {balance && (
              <tfoot>
                <tr style={{ borderTop: `1px solid ${C.line}` }}>
                  <th
                    scope="row"
                    className={`${pad} py-3 text-left font-semibold`}
                    style={{ color: C.ink900 }}
                  >
                    Total
                  </th>
                  {columns.map((c) => (
                    <td key={c.header} className={`${pad} py-3`}>
                      {c.total}
                    </td>
                  ))}
                  <td className={`${pad} py-2.5`}>
                    <AccountBadge balance={balance.end} />
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </>
  );
}

const bottlesOf = (entry: StatementEntryDto, size: "Large" | "Small") =>
  size === "Large"
    ? { issued: entry.issuedLarge, unsold: entry.unsoldLarge, expired: entry.expiredLarge }
    : { issued: entry.issuedSmall, unsold: entry.unsoldSmall, expired: entry.expiredSmall };

/** Bottles moved at one size, opening to the flavors behind the figure on
 *  hover or tap. A return holding both kinds keeps them apart. */
function BottleCount({ entry, size }: { entry: StatementEntryDto; size: "Large" | "Small" }) {
  const { issued, unsold, expired } = bottlesOf(entry, size);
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

/** An amount with the direction it moves the balance, e.g. "− 12,000Rs". */
const signed = (sign: "+" | "−", amount: number, color?: string) =>
  amount === 0 ? dash : figure(`${sign} ${money(amount)}`, color);

/**
 * Bottles moved at one size, over their unit price, opening to the flavors
 * behind the figure on hover or tap. Reads like SaleSizeCell, but also keeps
 * unsold and expired bottles apart.
 */
function PricedBottles({ entry, size }: { entry: StatementEntryDto; size: "Large" | "Small" }) {
  const { issued, unsold, expired } = bottlesOf(entry, size);
  const issue = entry.type === "Issue";
  const count = issue ? issued : unsold + expired;
  if (count === 0) return dash;

  const lines = entry.lines.filter(
    (l) =>
      (issue ? l.kind === "Issued" : l.kind === "Unsold" || l.kind === "Expired") &&
      bottleSizeLabel(l.bottleSize) === size,
  );
  const prices = [...new Set(lines.map((l) => l.unitPrice).filter((price) => price != null))];

  /* summed, so a flavor on several lines is still one row */
  const byFlavor = new Map<string, { total: number; unsold: number; expired: number }>();
  for (const l of lines) {
    const flavor = l.flavorName ?? "Unknown flavor";
    const sum = byFlavor.get(flavor) ?? { total: 0, unsold: 0, expired: 0 };
    const quantity = l.quantity ?? 0;
    sum.total += quantity;
    if (l.kind === "Unsold") sum.unsold += quantity;
    if (l.kind === "Expired") sum.expired += quantity;
    byFlavor.set(flavor, sum);
  }

  const noun = issue ? "bottles issued" : "bottles returned";

  return (
    <>
      {/* a click here is for the breakdown, not for opening the table row */}
      <div className="inline-block" onClick={(event) => event.stopPropagation()}>
        <HoverBreakdown
          trigger={
            <span className="block whitespace-nowrap" style={{ fontFamily: FONT_MONO }}>
              <span className="block" style={{ color: C.ink900 }}>
                {fmtQty(count)}
              </span>
              {prices.length > 0 && (
                <span className="block text-[11px]" style={{ color: C.ink400 }}>
                  @ {prices.length === 1 ? unitMoney(prices[0]) : "mixed"}
                </span>
              )}
            </span>
          }
          title={`${size} ${noun} by flavor`}
          rows={[...byFlavor].map(([label, f]) => ({
            label,
            value: fmtQty(f.total),
            note:
              f.unsold > 0 && f.expired > 0
                ? `${fmtQty(f.unsold)} unsold · ${fmtQty(f.expired)} expired`
                : undefined,
          }))}
          total={fmtQty(count)}
          ariaLabel={`${fmtQty(count)} ${size.toLowerCase()} ${noun}. Show breakdown by flavor`}
          triggerClassName="text-[13px] min-h-11 min-w-11 xl:text-sm xl:min-h-0 xl:min-w-0"
        />
      </div>
      {/* clear of the underline above it */}
      {!issue &&
        unsold > 0 &&
        expired > 0 &&
        mutedPair(`${fmtQty(unsold)} unsold`, `${fmtQty(expired)} expired`, "mt-1.5")}
    </>
  );
}

const bottleColumn = (
  size: "Large" | "Small",
  { issued, returned }: { issued: number; returned: number },
): Column => ({
  header: size,
  cell: (e) => <PricedBottles entry={e} size={size} />,
  isEmpty: (e) => {
    const b = bottlesOf(e, size);
    return b.issued + b.unsold + b.expired === 0;
  },
  total:
    issued + returned === 0 ? (
      dash
    ) : (
      <>
        <span className="block">{figure(`+ ${fmtQty(issued)}`)}</span>
        <span className="block">{figure(`− ${fmtQty(returned)}`, C.danger)}</span>
      </>
    ),
});

const returnedValue = (e: { unsoldReturned: number; expiredReturned: number }) =>
  e.unsoldReturned + e.expiredReturned;

const statementColumns = (t: DistributorStatementDto["totals"]): Column[] => [
  {
    header: "Type",
    cell: (e) => {
      const issue = e.type === "Issue";
      const Icon = issue ? ArrowUpRight : ArrowDownLeft;
      return (
        <span
          className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
          style={{ color: issue ? C.success : C.info }}
        >
          <Icon size={12} aria-hidden /> {issue ? "Issued" : "Received"}
        </span>
      );
    },
  },
  bottleColumn("Large", {
    issued: t.issuedLarge,
    returned: t.unsoldLarge + t.expiredLarge,
  }),
  bottleColumn("Small", {
    issued: t.issuedSmall,
    returned: t.unsoldSmall + t.expiredSmall,
  }),
  {
    header: "Issued",
    cell: (e) => signed("+", e.issued),
    isEmpty: (e) => e.issued === 0,
    total: signed("+", t.issued),
  },
  {
    header: "Returned",
    cell: (e) => (
      <>
        {signed("−", returnedValue(e), C.danger)}
        {e.unsoldReturned > 0 &&
          e.expiredReturned > 0 &&
          mutedPair(`Unsold ${money(e.unsoldReturned)}`, `Expired ${money(e.expiredReturned)}`)}
      </>
    ),
    isEmpty: (e) => returnedValue(e) === 0,
    total: signed("−", returnedValue(t), C.danger),
  },
  {
    header: "Paid",
    cell: (e) => signed("−", e.paid, C.success),
    isEmpty: (e) => e.paid === 0,
    total: signed("−", t.paid, C.success),
  },
  {
    header: "Empties",
    cell: (e) => signed("−", e.empties),
    isEmpty: (e) => e.empties === 0,
    total: signed("−", t.empties),
  },
];

interface RegisterProps {
  entries: StatementEntryDto[];
  /** a date range is set, so an empty table only speaks for those dates */
  filtered: boolean;
}

/** Everything that moved the account, oldest first, so each balance follows
 *  from the row above it. */
export function FullStatementTable({
  statement,
  filtered,
}: {
  statement: DistributorStatementDto;
  filtered: boolean;
}) {
  return (
    <>
      <StatementTable
        entries={statement.entries}
        columns={statementColumns(statement.totals)}
        lineKinds={[...BOTTLE_KINDS, "Empty", "Payment"]}
        balance={{ start: statement.balanceAtStart, end: statement.balanceAtEnd }}
        emptyMessage={
          filtered
            ? "Nothing recorded for this distributor in these dates."
            : "Nothing recorded for this distributor yet."
        }
      />
      <p className="text-[11px] mt-2.5 sm:text-xs" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
        Each balance = previous balance + issued − returned − paid − empties.
      </p>
    </>
  );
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
