import { Suspense } from "react";
import type { Metadata } from "next";
import BottleMovementsPage from "../../../../components/sales/BottleMovementsPage";
import { Skeleton } from "../../../../components/ui/States";

export const metadata: Metadata = { title: "Beezips | Bottle movements" };

/** The filters live in the query string, which only the browser knows on a
 *  prerendered route, so the page sits behind a Suspense boundary. */
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="px-3 py-4 space-y-3 sm:px-6 sm:py-5 lg:px-8 lg:py-7" aria-busy="true">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <BottleMovementsPage />
    </Suspense>
  );
}
