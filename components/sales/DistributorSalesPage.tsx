"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { useGetDistributorStatementQuery } from "../../store/api/distributorsApi";
import { getApiLoadErrorMessage, isNotFound } from "../../lib/api/errors";
import type { DistributorStatementDto } from "../../lib/api/types";
import { accountBalanceLabel, sizeCounts, statementCounts } from "../../lib/distributor";
import { ROUTES, distributorIdRoute, distributorSalesRoute } from "../../lib/routes";
import { money, EMPTY_VALUE } from "../../lib/format";
import { monthToDate } from "../../lib/period";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import type { DateRange } from "../../lib/types";
import AccountBadge from "../distributors/AccountBadge";
import { ResolveByName } from "../distributors/DistributorProfilePage";
import DateRangeFilter from "../ui/DateRangeFilter";
import PageHeader from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import FlavorQuantity from "./FlavorQuantity";
import { BottlesStatementTable, FullStatementTable, PaymentsStatementTable } from "./StatementTables";

interface DistributorSalesPageProps {
  /** the route segment: a database id, or a distributor's name from an older link */
  segment: string;
}

interface Figure {
  label: string;
  value: ReactNode;
  tone?: string;
  strong?: boolean;
  /** muted lines under the value */
  notes?: string[];
}

/** dates cleared: the full history */
const ALL_TIME: DateRange = { start: "", end: "" };

/**
 * One distributor's statement, whole or as either of its two registers.
 *
 * Stock leaves the factory unpaid: an issue puts bottles worth so much in the
 * distributor's hands, he sells them over the following days, and only then
 * comes back with money and whatever did not sell. So the two sides are kept
 * apart in their own registers.
 *
 * **Bottles** is the stock ledger — every issue and every return. **Payments**
 * is what he has handed over: money, and empty bottles bought back. One income
 * can appear in both. Neither carries a balance: each shows only part of what
 * moves it. **Statement** shows every part, so it is the one that does.
 */
export default function DistributorSalesPage({ segment }: DistributorSalesPageProps) {
  return /^\d+$/.test(segment) ? (
    <DistributorStatement key={segment} id={Number(segment)} />
  ) : (
    <ResolveByName name={segment} toRoute={distributorSalesRoute} />
  );
}

/** A figures panel above a register: labelled amounts, and where the account
 *  stands once they are all counted. */
function Summary({ figures, balance }: { figures: Figure[]; balance: number }) {
  return (
    <div
      className="rounded-xl px-3 py-3 mb-3 flex flex-col-reverse items-start gap-3 sm:flex-row sm:justify-between sm:rounded-2xl sm:px-5 sm:py-4 sm:mb-4"
      style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
    >
      <dl
        className={`grid grid-cols-2 gap-x-4 gap-y-3 min-w-0 lg:gap-x-8 ${
          figures.length > 3 ? "lg:grid-cols-3 xl:grid-cols-6" : "lg:grid-cols-3"
        }`}
      >
        {figures.map(({ label, value, tone, strong, notes }) => (
          <div key={label} className="min-w-0">
            <dt className="text-[10px] uppercase tracking-wide" style={{ color: C.ink400 }}>
              {label}
            </dt>
            <dd
              className={`mt-0.5 font-semibold ${strong ? "text-[15px] sm:text-lg" : "text-[13px] sm:text-base"}`}
              style={{ fontFamily: FONT_MONO, color: tone ?? C.ink900 }}
            >
              {value}
            </dd>
            {notes?.map((note) => (
              <dd key={note} className="text-[11px] mt-0.5" style={{ color: C.ink400 }}>
                {note}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      <AccountBadge balance={balance} />
    </div>
  );
}

function bottleFigures({ totals: t, entries }: DistributorStatementDto): Figure[] {
  /* empties and payments are on the statement too, but are not stock */
  const stockLines = entries.flatMap((e) =>
    e.lines.filter((l) => l.kind === "Issued" || l.kind === "Unsold" || l.kind === "Expired"),
  );
  const issuedLines = stockLines.filter((l) => l.kind === "Issued");
  const small = { issued: t.issuedSmall, returned: t.unsoldSmall + t.expiredSmall };
  const large = { issued: t.issuedLarge, returned: t.unsoldLarge + t.expiredLarge };

  /* the sizes are never added together: they are different goods */
  const bySize = (figure: (size: "Small" | "Large", s: typeof small) => ReactNode) => (
    <div className="flex flex-wrap gap-x-4 pb-1.5 xl:pb-0">
      {figure("Small", small)}
      {figure("Large", large)}
    </div>
  );

  return [
    { label: "Stock value issued", value: money(t.issued) },
    {
      label: "Total bottles issued",
      value:
        small.issued + large.issued === 0
          ? EMPTY_VALUE
          : bySize(
              (size, { issued }) =>
                issued > 0 && (
                  <FlavorQuantity
                    lines={issuedLines}
                    size={size}
                    count={issued}
                    noun="bottles issued"
                    unit={size.toLowerCase()}
                  />
                ),
            ),
      notes: small.issued + large.issued > 0 ? ["before returns"] : undefined,
    },
    {
      label: "Unsold returned",
      value: money(t.unsoldReturned),
      notes: ["back in stock", sizeCounts(t.unsoldSmall, t.unsoldLarge)],
    },
    {
      label: "Expired returned",
      value: money(t.expiredReturned),
      tone: C.danger,
      notes: ["written off", sizeCounts(t.expiredSmall, t.expiredLarge)],
    },
    {
      label: "Stock value after returns",
      value: money(t.issued - t.unsoldReturned - t.expiredReturned),
      strong: true,
    },
    {
      /* can go below zero when bottles issued before the dates on show came
         back within them */
      label: "Bottles after returns",
      value:
        small.issued + small.returned + large.issued + large.returned === 0
          ? EMPTY_VALUE
          : bySize(
              (size, { issued, returned }) =>
                issued + returned > 0 && (
                  <FlavorQuantity
                    lines={stockLines}
                    size={size}
                    count={issued - returned}
                    noun="bottles after returns"
                    netOfReturns
                    unit={size.toLowerCase()}
                  />
                ),
            ),
      strong: true,
    },
  ];
}

function paymentFigures({ totals: t }: DistributorStatementDto): Figure[] {
  return [
    { label: "Paid", value: money(t.paid), tone: C.success },
    {
      label: "Empty bottles",
      value: money(t.empties),
      notes: [sizeCounts(t.emptySmall, t.emptyLarge)],
    },
    { label: "Total received", value: money(t.paid + t.empties), tone: C.success, strong: true },
  ];
}

function DistributorStatement({ id }: { id: number }) {
  const [view, setView] = useState<"statement" | "bottles" | "payments">("statement");
  /* opens on month-to-date, as the other date-filtered pages do */
  const monthRange = useMemo(() => monthToDate(), []);
  const [range, setRange] = useState(monthRange);
  const filtered = range.start !== "" || range.end !== "";
  /* the inputs bound each other, but a typed date can still cross over */
  const inverted = range.start !== "" && range.end !== "" && range.start > range.end;

  const { data, currentData, isFetching, isError, error, refetch } =
    useGetDistributorStatementQuery(
      { distributorId: id, from: range.start || undefined, to: range.end || undefined },
      { skip: inverted },
    );
  /* figures only ever for the dates on show; the name holds across a change */
  const statement = inverted || isError ? undefined : currentData;

  /* newest first, as every other list in the app; the API sends oldest first */
  const { bottles, payments } = useMemo(() => {
    const entries = [...(statement?.entries ?? [])].reverse();
    return {
      bottles: entries.filter(
        (e) => e.type === "Issue" || e.unsoldReturned > 0 || e.expiredReturned > 0,
      ),
      payments: entries.filter((e) => e.type === "Income" && (e.paid > 0 || e.empties > 0)),
    };
  }, [statement]);

  const count = (n: number) => (statement ? ` (${n})` : "");
  const views: { value: typeof view; label: string }[] = [
    { value: "statement", label: `Statement${count(statement?.entries.length ?? 0)}` },
    { value: "bottles", label: `Bottles${count(bottles.length)}` },
    { value: "payments", label: `Payments${count(payments.length)}` },
  ];

  const notFound = isError && isNotFound(error);

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Users}
        title={data?.name ?? "Distributor"}
        subtitle={
          statement && (
            <>
              {statementCounts(statement)}
              {filtered && (
                <span className="block mt-0.5">
                  Balance at start: {accountBalanceLabel(statement.balanceAtStart)}
                </span>
              )}
            </>
          )
        }
        backHref={notFound ? ROUTES.distributors : distributorIdRoute(id)}
        backLabel={notFound ? "Back to distributors" : "Back to distributor"}
        action={
          statement && <AccountBadge balance={statement.balanceAtEnd} className="self-start" />
        }
      />

      {notFound ? (
        <EmptyState message="Distributor not found" />
      ) : (
        <>
          <DateRangeFilter
            range={range}
            onChange={setRange}
            /* clearing opens the full history; from there, back to the month */
            onReset={() => setRange(filtered ? ALL_TIME : monthRange)}
            resetLabel={filtered ? "Clear" : "This month"}
          />

          {/* which register is on show — the same segmented switch the
              purchase form uses for its purchase type */}
          <div
            role="group"
            aria-label="Choose a register"
            className="grid grid-cols-3 gap-1 p-1 mb-3 rounded-lg sm:inline-grid sm:mb-5"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            {views.map((o) => {
              const active = view === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setView(o.value)}
                  aria-pressed={active}
                  className="rounded-md px-1 py-1 min-h-8 text-[12px] font-semibold leading-tight transition-colors sm:min-h-9 sm:px-3.5 sm:text-xs"
                  style={{
                    fontFamily: FONT_BODY,
                    background: active ? C.brand : "transparent",
                    color: active ? C.ink900 : C.ink600,
                  }}
                >
                  {o.label}
                </button>
              );
            })}
          </div>

          {inverted ? (
            <EmptyState message="The From date must be on or before the To date." />
          ) : statement && view === "statement" ? (
            <FullStatementTable statement={statement} filtered={filtered} />
          ) : statement ? (
            <>
              <Summary
                figures={view === "bottles" ? bottleFigures(statement) : paymentFigures(statement)}
                balance={statement.balanceAtEnd}
              />
              {view === "bottles" ? (
                <BottlesStatementTable entries={bottles} filtered={filtered} />
              ) : (
                <PaymentsStatementTable entries={payments} filtered={filtered} />
              )}
            </>
          ) : isError && !isFetching ? (
            <ErrorState
              message={getApiLoadErrorMessage(error, "Could not load this distributor's sales.")}
              onRetry={() => refetch()}
            />
          ) : (
            <div className="space-y-3" aria-busy="true" aria-label="Loading sales">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
