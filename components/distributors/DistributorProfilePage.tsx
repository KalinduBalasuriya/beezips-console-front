"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Receipt } from "lucide-react";
import { distributorTrade } from "../../lib/selectors";
import { accountBalance } from "../../lib/distributor";
import { ROUTES, distributorIdRoute, distributorSalesRoute } from "../../lib/routes";
import {
  useGetDistributorByIdQuery,
  useGetDistributorsQuery,
} from "../../store/api/distributorsApi";
import type { DistributorDto } from "../../lib/api/types";
import { money, qty as fmtQty, fullDate, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_HEAD, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import BalancePill from "../ui/BalancePill";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import HoverBreakdown, { type BreakdownRow } from "../ui/HoverBreakdown";
import type { FlavorBottles } from "../../lib/selectors";

interface DistributorProfilePageProps {
  /** the route segment: a database id, or a distributor's name from a page
   *  still built on the sales ledger */
  segment: string;
}

const PAGE = "px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7";

/** The page frame shown before a distributor's account is known. */
function ProfileFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={PAGE}>
      <PageHeader
        icon={Users}
        title={title}
        backHref={ROUTES.distributors}
        backLabel="Back to distributors"
      />
      {children}
    </div>
  );
}

function ProfileLoading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading distributor">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

/**
 * One distributor's account: who they are, what they owe, and what they have
 * bought in total.
 *
 * The sales history is a page of its own behind "View sales" rather than the
 * landing view — this page answers "who is this account and where does it
 * stand", which a transaction table buries.
 */
export default function DistributorProfilePage({ segment }: DistributorProfilePageProps) {
  return /^\d+$/.test(segment) ? (
    <ProfileById id={Number(segment)} />
  ) : (
    <ResolveByName name={segment} />
  );
}

/**
 * A name link from a ledger page (sales, income, bottle movements): find the
 * distributor in the API's list and move to its id route, so every profile
 * is read from GET /distributors/{id}.
 */
function ResolveByName({ name }: { name: string }) {
  const router = useRouter();
  const { data, isLoading, isError, isFetching, refetch } = useGetDistributorsQuery();
  const match = data?.find((d) => d.name === name);

  useEffect(() => {
    if (match) router.replace(distributorIdRoute(match.id));
  }, [match, router]);

  return (
    <ProfileFrame title={name}>
      {isLoading || match ? (
        <ProfileLoading />
      ) : isError && !isFetching ? (
        <ErrorState message="Could not load this distributor." onRetry={() => refetch()} />
      ) : (
        <EmptyState message="No such distributor." />
      )}
    </ProfileFrame>
  );
}

function ProfileById({ id }: { id: number }) {
  const { data: dist, isLoading, isError, isFetching, error, refetch } =
    useGetDistributorByIdQuery(id);

  if (isLoading) {
    return (
      <ProfileFrame title="Distributor">
        <ProfileLoading />
      </ProfileFrame>
    );
  }
  if (isError && !isFetching) {
    const notFound = typeof error === "object" && "status" in error && error.status === 404;
    return (
      <ProfileFrame title="Distributor">
        {notFound ? (
          <EmptyState message="No such distributor." />
        ) : (
          <ErrorState message="Could not load this distributor." onRetry={() => refetch()} />
        )}
      </ProfileFrame>
    );
  }
  if (!dist) {
    return (
      <ProfileFrame title="Distributor">
        <EmptyState message="No such distributor." />
      </ProfileFrame>
    );
  }

  return <DistributorProfile dist={dist} />;
}

function DistributorProfile({ dist }: { dist: DistributorDto }) {
  const trade = distributorTrade(dist.name);
  const balance = accountBalance(trade.balance, dist.openingBalance);

  /* identity first, then the money — the order staff read them in */
  const details = [
    { label: "Distributor ID", value: `#${dist.id}` },
    { label: "Name", value: dist.name },
    { label: "Phone", value: dist.phone || EMPTY_VALUE },
    { label: "Address", value: dist.address || EMPTY_VALUE },
    { label: "Status", value: dist.isActive ? "Active" : "Inactive" },
    /* in the API's sign: positive was owed to us, negative was owed to them */
    {
      label: "Opening balance",
      value:
        dist.openingBalance > 0
          ? `Due ${money(dist.openingBalance)}`
          : dist.openingBalance < 0
            ? `Exceed ${money(-dist.openingBalance)}`
            : EMPTY_VALUE,
    },
    {
      label: "Last activity",
      value: trade.lastActivity ? fullDate(trade.lastActivity) : EMPTY_VALUE,
    },
  ];

  /**
   * A bottle count at one size, opened up by flavor on hover or tap.
   *
   * No size is ever added to the other: large and small are different goods at
   * different prices, so a combined bottle count would answer nothing.
   */
  const bottleFigure = (
    quantity: number,
    size: "large" | "small",
    flavors: FlavorBottles[],
    heading: string,
    ariaSubject: string,
  ) => {
    if (quantity === 0) {
      return (
        <span style={{ fontFamily: FONT_MONO, color: C.ink400 }}>{EMPTY_VALUE}</span>
      );
    }
    const rows: BreakdownRow[] = flavors
      .filter((f) => f[size] > 0)
      .map((f) => ({ label: f.flavor, value: fmtQty(f[size]) }));
    return (
      <HoverBreakdown
        trigger={<span style={{ fontFamily: FONT_MONO }}>{fmtQty(quantity)}</span>}
        title={heading}
        rows={rows}
        total={fmtQty(quantity)}
        ariaLabel={`${fmtQty(quantity)} ${ariaSubject}. Show breakdown by flavor`}
        triggerClassName="min-h-11 inline-flex items-center"
      />
    );
  };

  const sizeLabel = (size: "large" | "small") => (size === "large" ? "Large" : "Small");

  /* what they actually bought: the two sizes, each net of what came back */
  const trading = (["large", "small"] as const).map((size) => ({
    label: `${sizeLabel(size)} bottles sold`,
    node: bottleFigure(
      trade.net[size],
      size,
      trade.netByFlavor,
      `${sizeLabel(size)} bottles sold by flavor`,
      `${size} bottles sold`,
    ),
  }));

  /* the two sides that net figure is made of, each size on its own */
  const movement = [
    ...(["large", "small"] as const).map((size) => ({
      label: `${sizeLabel(size)} issued`,
      node: bottleFigure(
        trade.issued[size],
        size,
        trade.issuedByFlavor,
        `${sizeLabel(size)} bottles issued by flavor`,
        `${size} bottles issued`,
      ),
    })),
    ...(["large", "small"] as const).map((size) => ({
      label: `${sizeLabel(size)} returned`,
      node: bottleFigure(
        trade.returned[size],
        size,
        trade.returnedByFlavor,
        `${sizeLabel(size)} bottles returned by flavor`,
        `${size} bottles returned`,
      ),
    })),
    { label: "Stock value", node: money(trade.issuedAmount) },
    { label: "Returns credited", node: money(trade.returnedAmount) },
    { label: "Payments received", node: money(trade.received) },
  ];

  return (
    <div className={PAGE}>
      <PageHeader
        icon={Users}
        title={dist.name}
        subtitle={`${trade.issues} ${trade.issues === 1 ? "issue" : "issues"}${trade.returnVisits > 0 ? ` · ${trade.returnVisits} ${trade.returnVisits === 1 ? "return" : "returns"}` : ""}`}
        backHref={ROUTES.distributors}
        backLabel="Back to distributors"
        backHome={true}
        action={
          <Link
            href={distributorSalesRoute(dist.name)}
            className="flex items-center justify-center gap-2 rounded-lg px-4 py-1 min-h-8 sm:py-2 sm:min-h-11 text-[13px] sm:text-sm font-semibold self-start sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
            style={{
              fontFamily: FONT_BODY,
              color: C.ink900,
              background: C.brand,
            }}
          >
            <Receipt size={15} aria-hidden /> View sales
          </Link>
        }
      />

      {/* ---------- current standing ---------- */}
      <div
        className="rounded-xl px-3 py-3 mb-3 flex items-center justify-between gap-3 sm:rounded-2xl sm:px-5 sm:py-4 sm:mb-4"
        style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          fontFamily: FONT_BODY,
        }}
      >
        <div className="min-w-0">
          <p
            className="text-[10px] uppercase tracking-wide"
            style={{ color: C.ink400 }}
          >
            Account status
          </p>
          <p
            className="text-[11px] mt-0.5 sm:text-xs"
            style={{ color: C.ink600 }}
          >
            {balance < 0
              ? "This distributor owes us."
              : balance > 0
                ? "This distributor has paid ahead."
                : "Nothing outstanding either way."}
          </p>
        </div>
        <BalancePill balance={balance} className="px-3 py-1.5 text-xs" />
      </div>

      {/* ---------- identity ---------- */}
      <section
        className="rounded-xl p-3 mb-3 sm:rounded-2xl sm:p-5 sm:mb-4"
        style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          fontFamily: FONT_BODY,
        }}
        aria-labelledby="distributor-details-heading"
      >
        <h2
          id="distributor-details-heading"
          className="text-[13px] font-semibold mb-2 sm:text-sm sm:mb-3"
          style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
        >
          Details
        </h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
          {details.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt
                className="text-[10px] uppercase tracking-wide"
                style={{ color: C.ink400 }}
              >
                {label}
              </dt>
              <dd
                className="text-[13px] font-medium mt-0.5 break-words sm:text-sm"
                style={{ color: C.ink900 }}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- lifetime trading ---------- */}
      <section
        className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
        style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          fontFamily: FONT_BODY,
        }}
        aria-labelledby="distributor-sales-heading"
      >
        <h2
          id="distributor-sales-heading"
          className="text-[13px] font-semibold mb-2 sm:text-sm sm:mb-3"
          style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
        >
          Total sales so far, net of returns
        </h2>

        {trade.issues === 0 ? (
          <p className="text-[13px]" style={{ color: C.ink400 }}>
            No sales recorded for this distributor yet.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
            <div className="min-w-0">
              <dt
                className="text-[10px] uppercase tracking-wide"
                style={{ color: C.ink400 }}
              >
                Net sales value
              </dt>
              <dd
                className="mt-0.5 font-semibold text-[15px] sm:text-lg"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {money(trade.netAmount)}
              </dd>
            </div>
            {trading.map(({ label, node }) => (
              <div key={label} className="min-w-0">
                <dt
                  className="text-[10px] uppercase tracking-wide"
                  style={{ color: C.ink400 }}
                >
                  {label}
                </dt>
                <dd
                  className="mt-0.5 font-semibold text-[13px] sm:text-base"
                  style={{ color: C.ink900 }}
                >
                  {node}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {trade.issues > 0 && (
          <dl
            className="grid grid-cols-2 gap-x-4 gap-y-3 mt-3 pt-3 lg:grid-cols-4"
            style={{ borderTop: `1px solid ${C.line}` }}
          >
            {movement.map(({ label, node }) => (
              <div key={label} className="min-w-0">
                <dt
                  className="text-[10px] uppercase tracking-wide"
                  style={{ color: C.ink400 }}
                >
                  {label}
                </dt>
                <dd
                  className="text-[13px] font-medium mt-0.5"
                  style={{ fontFamily: FONT_MONO, color: C.ink600 }}
                >
                  {node}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
