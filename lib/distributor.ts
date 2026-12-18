import type { DistributorOutput } from "./schemas";
import type { CreateDistributorRequest } from "./api/types";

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
