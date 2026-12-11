import type { Metadata } from "next";
import PurchasesPage from "../../../components/purchasing/PurchasesPage";

export const metadata: Metadata = { title: "Beezips | Purchasing" };

export default function Page() {
  return <PurchasesPage />;
}
