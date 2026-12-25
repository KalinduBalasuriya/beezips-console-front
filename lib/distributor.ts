import type { DistributorOutput } from "./schemas";
import type { CreateDistributorRequest, DistributorStatementDto } from "./api/types";
import { money, qty } from "./format";

/** Maps a validated distributor form onto the body of POST /distributors. */
export function toCreateDistributorRequest(
  distributor: DistributorOutput,
): CreateDistributorRequest {
  return {
    name: distributor.name.trim(),
    /* blank or whitespace-only optional fields are sent as null */
    phone: distributor.phone?.trim() || null,
    address: distributor.address?.trim() || null,
    openingBalance: distributor.openingBalance,
  };
}

/**
 * Where a distributor's account stands: the ledger's balance carried on from
 * the opening balance entered when the distributor was created.
 *
 * The API's opening balance is positive when the distributor owes us; the
 * app's balances are negative when owed (see lib/balance.ts), so it is
 * subtracted rather than added.
 */
export function accountBalance(ledgerBalance: number, openingBalance: number): number {
  return ledgerBalance - openingBalance;
}

/** Words for a balance in the API's sign: positive is owed to us, negative is
 *  owed to the distributor. */
export function accountBalanceLabel(balance: number): string {
  if (balance > 0) return `Due ${money(balance)}`;
  if (balance < 0) return `Excess ${money(-balance)}`;
  return "Settled";
}

/** e.g. "2 issues · 1 return · 3 payments". */
export function statementCounts({
  issueCount,
  returnCount,
  paymentCount,
}: Pick<DistributorStatementDto, "issueCount" | "returnCount" | "paymentCount">): string {
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  return [
    count(issueCount, "issue"),
    count(returnCount, "return"),
    count(paymentCount, "payment"),
  ].join(" · ");
}

/** e.g. "5 small · 50 large". */
export function sizeCounts(small: number, large: number): string {
  return `${qty(small)} small · ${qty(large)} large`;
}

/** "Small" / "Large", whatever case the API sent it in. */
export function bottleSizeLabel(size: string | null): string {
  return size ? size.charAt(0).toUpperCase() + size.slice(1).toLowerCase() : "";
}

export function paymentMethodLabel(method: string | null): string {
  return method === "BankTransfer" ? "Bank transfer" : (method ?? "");
}
