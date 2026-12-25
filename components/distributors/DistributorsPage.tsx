"use client";

import Link from "next/link";
import { Users, ChevronRight } from "lucide-react";
import { distributorIdRoute } from "../../lib/routes";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useGetDistributorsQuery } from "../../store/api/distributorsApi";
import PageHeader from "../ui/PageHeader";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import AccountBadge from "./AccountBadge";
import AddDistributorButton from "./AddDistributorButton";

/** Small grey tag for an account the API reports as no longer active. */
function InactiveTag() {
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide align-middle"
      style={{ background: C.surface, color: C.ink400, border: `1px solid ${C.line}` }}
    >
      Inactive
    </span>
  );
}

export default function DistributorsPage() {
  const { data, isLoading, isError, isFetching, refetch } = useGetDistributorsQuery();

  const rows = data ?? [];
  const owing = rows.filter((d) => d.status === "Due").length;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7">
      <PageHeader
        icon={Users}
        title="Distributors"
        subtitle={
          isLoading || isError
            ? undefined
            : `${rows.length} distributors · ${owing} with an outstanding balance`
        }
        action={<AddDistributorButton />}
      />

      {isLoading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading distributors">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError && !isFetching ? (
        <ErrorState message="Could not load distributors." onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState message="No distributors yet." />
      ) : (
        <>
          {/* mobile / tablet: one card per distributor */}
          <div className="md:hidden space-y-2.5">
            {rows.map((d) => {
              return (
                <Link
                  key={d.id}
                  href={distributorIdRoute(d.id)}
                  className="block rounded-xl p-3"
                  style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT_BODY }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[13px] font-semibold leading-tight" style={{ color: C.brandInk }}>
                        {d.name}
                      </span>{" "}
                      {!d.isActive && <InactiveTag />}
                      {d.phone && (
                        <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_MONO, color: C.ink400 }}>
                          {d.phone}
                        </p>
                      )}
                    </div>
                    <AccountBadge balance={d.balance} dense />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* desktop: table */}
          <div className="hidden md:block rounded-2xl" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <div className="overflow-x-auto scroll-touch">
              <table className="w-full text-sm" style={{ fontFamily: FONT_BODY }}>
                <thead>
                  <tr style={{ color: C.ink400 }}>
                    {["Distributor", "Phone", "Balance", ""].map((h, i) => (
                      <th
                        key={h || i}
                        scope="col"
                        className="text-left font-medium px-5 py-2.5 text-xs uppercase tracking-wide whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => {
                    return (
                      <tr key={d.id} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td className="px-5 py-3">
                          <Link
                            href={distributorIdRoute(d.id)}
                            className="font-medium hover:underline"
                            style={{ color: C.brandInk }}
                          >
                            {d.name}
                          </Link>{" "}
                          {!d.isActive && <InactiveTag />}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap" style={{ fontFamily: FONT_MONO, color: C.ink600 }}>
                          {d.phone || "—"}
                        </td>
                        <td className="px-5 py-3">
                          <AccountBadge balance={d.balance} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            href={distributorIdRoute(d.id)}
                            aria-label={`View ${d.name}`}
                            className="inline-flex items-center justify-center rounded-lg h-8 w-8"
                            style={{ border: `1px solid ${C.line}` }}
                          >
                            <ChevronRight size={15} color={C.ink600} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
