"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Receipt } from "lucide-react";
import { accountBalanceLabel, statementCounts } from "../../lib/distributor";
import { ROUTES, distributorIdRoute, distributorSalesRoute } from "../../lib/routes";
import {
  useGetDistributorAccountQuery,
  useGetDistributorByIdQuery,
  useGetDistributorsQuery,
  useGetDistributorStatementQuery,
} from "../../store/api/distributorsApi";
import type { DistributorAccountDto, DistributorDto } from "../../lib/api/types";
import { getApiLoadErrorMessage, isNotFound } from "../../lib/api/errors";
import { todayInColombo } from "../../lib/period";
import { money, fullDate, EMPTY_VALUE } from "../../lib/format";
import { C, FONT_BODY, FONT_HEAD, FONT_MONO } from "../../lib/theme";
import PageHeader from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import AccountBadge from "./AccountBadge";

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
 * One distributor's account: who they are, what they owe, and what that
 * balance is made of.
 *
 * The sales history is a page of its own behind "View sales" rather than the
 * landing view — this page answers "who is this account and where does it
 * stand", which a transaction table buries.
 */
export default function DistributorProfilePage({ segment }: DistributorProfilePageProps) {
  return /^\d+$/.test(segment) ? (
    <ProfileById id={Number(segment)} />
  ) : (
    <ResolveByName name={segment} toRoute={distributorIdRoute} />
  );
}

/**
 * A name link from a ledger page (sales, income, bottle movements): find the
 * distributor in the API's list and move to its id route, since the API reads
 * an account only by id.
 */
export function ResolveByName({
  name,
  toRoute,
}: {
  name: string;
  toRoute: (id: number) => string;
}) {
  const router = useRouter();
  const { data, isLoading, isError, isFetching, error, refetch } = useGetDistributorsQuery();
  const match = data?.find((d) => d.name === name);

  useEffect(() => {
    if (match) router.replace(toRoute(match.id));
  }, [match, router, toRoute]);

  return (
    <ProfileFrame title={name}>
      {isLoading || match ? (
        <ProfileLoading />
      ) : isError && !isFetching ? (
        <ErrorState
          message={getApiLoadErrorMessage(error, "Could not load this distributor.")}
          onRetry={() => refetch()}
        />
      ) : (
        <EmptyState message="Distributor not found" />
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
    return (
      <ProfileFrame title="Distributor">
        {isNotFound(error) ? (
          <EmptyState message="Distributor not found" />
        ) : (
          <ErrorState
            message={getApiLoadErrorMessage(error, "Could not load this distributor.")}
            onRetry={() => refetch()}
          />
        )}
      </ProfileFrame>
    );
  }
  if (!dist) {
    return (
      <ProfileFrame title="Distributor">
        <EmptyState message="Distributor not found" />
      </ProfileFrame>
    );
  }

  return <DistributorProfile dist={dist} />;
}

/**
 * What the balance is made of: the opening balance, plus stock issued, less
 * everything credited against it.
 */
function AccountBreakdown({ account }: { account: DistributorAccountDto }) {
  const rows = [
    { label: "Stock issued", sign: "+", amount: account.totalIssued },
    {
      label: "Unsold bottles returned",
      helper: "back in stock",
      sign: "−",
      amount: account.totalUnsoldReturns,
    },
    {
      label: "Expired bottles returned",
      helper: "written off",
      sign: "−",
      amount: account.totalExpiredReturns,
    },
    { label: "Payments", sign: "−", amount: account.totalPaid },
    { label: "Empty bottles", sign: "−", amount: account.totalEmpties },
  ];

  if (account.openingBalance === 0 && rows.every((r) => r.amount === 0)) {
    return (
      <p className="text-[13px]" style={{ color: C.ink400 }}>
        No sales recorded for this distributor yet.
      </p>
    );
  }

  const line = (label: string, value: string, helper?: string) => (
    <div key={label} className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-[13px] min-w-0" style={{ color: C.ink600 }}>
        {label}
        {helper && (
          <span className="text-[11px] ml-1.5" style={{ color: C.ink400 }}>
            {helper}
          </span>
        )}
      </dt>
      <dd
        className="text-[13px] font-medium whitespace-nowrap shrink-0 sm:text-sm"
        style={{ fontFamily: FONT_MONO, color: value === EMPTY_VALUE ? C.ink400 : C.ink900 }}
      >
        {value}
      </dd>
    </div>
  );

  return (
    <dl className="sm:max-w-lg">
      {line(
        "Opening balance",
        account.openingBalance === 0 ? EMPTY_VALUE : accountBalanceLabel(account.openingBalance),
      )}
      {rows.map(({ label, helper, sign, amount }) =>
        line(label, amount === 0 ? EMPTY_VALUE : `${sign} ${money(amount)}`, helper),
      )}
      <div
        className="flex items-center justify-between gap-4 mt-1.5 pt-3"
        style={{ borderTop: `1px solid ${C.line}` }}
      >
        <dt className="text-[13px] font-semibold sm:text-sm" style={{ color: C.ink900 }}>
          Balance
        </dt>
        <dd>
          <AccountBadge balance={account.balance} />
        </dd>
      </div>
    </dl>
  );
}

function DistributorProfile({ dist }: { dist: DistributorDto }) {
  const accountQuery = useGetDistributorAccountQuery({
    distributorId: dist.id,
    asOf: todayInColombo(),
  });
  const statementQuery = useGetDistributorStatementQuery({ distributorId: dist.id });
  /* currentData, not data: never another distributor's figures */
  const account = accountQuery.currentData;
  const statement = statementQuery.currentData;
  /* oldest first, so the last entry is the latest activity */
  const lastEntry = statement?.entries[statement.entries.length - 1];

  const failed = [accountQuery, statementQuery].filter((q) => q.isError && !q.isFetching);

  /** a value from a query: a placeholder while it loads, a dash if it failed */
  const pending = (isFetching: boolean) =>
    isFetching ? <Skeleton className="h-4 w-20 mt-1" /> : EMPTY_VALUE;

  /* identity first, then the money — the order staff read them in */
  const details: { label: string; value: ReactNode }[] = [
    { label: "Distributor ID", value: `#${dist.id}` },
    { label: "Name", value: dist.name },
    { label: "Phone", value: dist.phone || EMPTY_VALUE },
    { label: "Address", value: dist.address || EMPTY_VALUE },
    { label: "Status", value: dist.isActive ? "Active" : "Inactive" },
    {
      label: "Opening balance",
      value: account
        ? accountBalanceLabel(account.openingBalance)
        : pending(accountQuery.isFetching),
    },
    {
      label: "Last activity",
      value: statement
        ? lastEntry
          ? fullDate(lastEntry.date)
          : EMPTY_VALUE
        : pending(statementQuery.isFetching),
    },
  ];

  return (
    <div className={PAGE}>
      <PageHeader
        icon={Users}
        title={dist.name}
        subtitle={statement && statementCounts(statement)}
        backHref={ROUTES.distributors}
        backLabel="Back to distributors"
        backHome={true}
        action={
          <Link
            href={distributorSalesRoute(dist.id)}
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

      {failed.length > 0 && (
        <div className="mb-3 sm:mb-4">
          <ErrorState
            message={getApiLoadErrorMessage(
              failed[0].error,
              "Could not load this distributor's account.",
            )}
            onRetry={() => failed.forEach((q) => q.refetch())}
          />
        </div>
      )}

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
            {!account
              ? EMPTY_VALUE
              : account.status === "Due"
                ? "This distributor owes us."
                : account.status === "Excess"
                  ? "We owe this distributor bottles (advance)."
                  : "Nothing is owed either way."}
          </p>
        </div>
        {account ? (
          <AccountBadge balance={account.balance} />
        ) : (
          accountQuery.isFetching && <Skeleton className="h-7 w-24 rounded-full" />
        )}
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

      {/* ---------- what the balance is made of ---------- */}
      <section
        className="rounded-xl p-3 sm:rounded-2xl sm:p-5"
        style={{
          background: C.card,
          border: `1px solid ${C.line}`,
          fontFamily: FONT_BODY,
        }}
        aria-labelledby="distributor-account-heading"
      >
        <h2
          id="distributor-account-heading"
          className="text-[13px] font-semibold mb-2 sm:text-sm sm:mb-3"
          style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
        >
          Account breakdown
        </h2>

        {account ? (
          <AccountBreakdown account={account} />
        ) : accountQuery.isFetching ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading account">
            <Skeleton className="h-5 w-full sm:max-w-lg" />
            <Skeleton className="h-5 w-full sm:max-w-lg" />
            <Skeleton className="h-5 w-full sm:max-w-lg" />
          </div>
        ) : (
          <p className="text-[13px]" style={{ color: C.ink400 }}>
            {EMPTY_VALUE}
          </p>
        )}
      </section>
    </div>
  );
}
