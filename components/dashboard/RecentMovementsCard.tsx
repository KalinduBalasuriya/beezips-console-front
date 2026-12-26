"use client";

import Link from "next/link";
import { useGetBottleMovementsQuery } from "../../store/api/bottleMovementsApi";
import { getApiLoadErrorMessage } from "../../lib/api/errors";
import { ROUTES } from "../../lib/routes";
import { C, FONT_HEAD, FONT_BODY } from "../../lib/theme";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import BottleMovementsTable from "../sales/BottleMovementsTable";

/** how many movements the dashboard shows */
const RECENT_LIMIT = 5;

/**
 * The latest bottles to move, in either direction, across every distributor.
 *
 * Five records might be three issues and two returns rather than five sales,
 * because stock going out and unsold bottles coming back are movements of the
 * same kind.
 */
export default function RecentMovementsCard() {
  const { data, isFetching, isError, error, refetch } = useGetBottleMovementsQuery({
    page: 1,
    pageSize: RECENT_LIMIT,
  });
  const movements = isError ? undefined : data?.items;

  return (
    <section aria-labelledby="recent-movements-heading">
      <div className="flex items-center justify-between gap-3 mb-2 lg:mb-3">
        <h3
          id="recent-movements-heading"
          className="text-[13px] font-semibold sm:text-sm"
          style={{ fontFamily: FONT_HEAD, color: C.ink900 }}
        >
          Recent bottle movements
        </h3>
        <Link
          href={ROUTES.salesMovements}
          aria-label="View all bottle movements"
          className="text-[11px] font-semibold shrink-0 -mr-2 -my-2 px-2 py-2 sm:text-xs sm:-my-1"
          style={{ color: C.brandInk, fontFamily: FONT_BODY }}
        >
          View all
        </Link>
      </div>

      {movements ? (
        movements.length === 0 ? (
          <EmptyState message="No bottle movements yet." />
        ) : (
          <BottleMovementsTable movements={movements} />
        )
      ) : isError && !isFetching ? (
        <ErrorState
          message={getApiLoadErrorMessage(error, "Bottle movements could not be loaded.")}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading bottle movements">
          {Array.from({ length: RECENT_LIMIT }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      )}
    </section>
  );
}
