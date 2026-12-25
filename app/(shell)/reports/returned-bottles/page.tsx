import type { Metadata } from "next";
import ReturnedBottlesPage from "../../../../components/reports/ReturnedBottlesPage";

export const metadata: Metadata = { title: "Beezips | Returned bottles" };

export default function Page() {
  return <ReturnedBottlesPage />;
}
