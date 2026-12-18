import type { Metadata } from "next";
import DistributorProfilePage from "../../../../components/distributors/DistributorProfilePage";

interface PageProps {
  /** dynamic segments arrive as a promise in this version of Next */
  params: Promise<{ name: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { name } = await params;
  const segment = decodeURIComponent(name);
  /* an id says nothing to the reader; the name is only known once loaded */
  return { title: /^\d+$/.test(segment) ? "Beezips | Distributor" : `Beezips | ${segment}` };
}

export default async function Page({ params }: PageProps) {
  const { name } = await params;
  /* the [name] segment is a distributor id, or a name from a ledger page */
  return <DistributorProfilePage segment={decodeURIComponent(name)} />;
}
