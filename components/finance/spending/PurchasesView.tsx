"use client";

import { useMemo, useState } from "react";
import {
  selectPurchaseWindowTotals,
  useGetPurchasesQuery,
} from "../../../store/api/purchasesApi";
import { getApiErrorMessages } from "../../../lib/api/errors";
import { periodLabel } from "../../../lib/period";
import PurchasesList from "../../purchasing/PurchasesList";
import Pagination from "../../ui/Pagination";
import { ErrorState } from "../../ui/States";
import WindowSummary from "./WindowSummary";
import type { DateRange } from "../../../lib/types";

const PAGE_SIZE = 8;

/** The Spendings page's Purchases view: raw-material purchases in `range`,
 *  with each purchase's lines in a hover/tap breakdown. Remounted (by key)
 *  when the range changes, so a new window starts on its first page. */
export default function PurchasesView({ range }: { range: DateRange }) {
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetPurchasesQuery({
    from: range.start,
    to: range.end,
  });
  const purchases = useMemo(() => data ?? [], [data]);
  const totals = selectPurchaseWindowTotals(data);

  /* first load, or a new date range whose data hasn't arrived yet */
  const loading = isLoading || (isFetching && !isError);

  const pageCount = Math.max(1, Math.ceil(purchases.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const startIndex = (current - 1) * PAGE_SIZE;
  const pageRows = purchases.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div>
      <WindowSummary
        loading={loading}
        failed={isError}
        total={totals.spent}
        count={totals.purchases}
        noun={["purchase", "purchases"]}
        period={periodLabel(range)}
      />

      {isError && !isFetching ? (
        <ErrorState
          message={getApiErrorMessages(error)[0] ?? "Purchases could not be loaded."}
          onRetry={refetch}
        />
      ) : (
        <>
          <PurchasesList
            purchases={pageRows}
            loading={loading}
            emptyMessage="No raw-material purchases in this date range."
            showNotes={false}
          />
          {!loading && (
            <Pagination
              page={current}
              pageCount={pageCount}
              onPageChange={setPage}
              from={startIndex + 1}
              to={Math.min(startIndex + PAGE_SIZE, purchases.length)}
              total={purchases.length}
              noun="purchases"
            />
          )}
        </>
      )}
    </div>
  );
}
