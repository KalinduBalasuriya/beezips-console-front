import { isFilledReturn, type IncomeOutput } from "./schemas";
import type {
  CreateIncomeRequest,
  CreateIncomeReturnRequest,
  ReturnCondition,
} from "./api/types";
import { API_PAYMENT_METHOD } from "./expense";

/** Rounds to cents, as the API does. Every line is rounded before it is
 *  added, so the form's total matches the API's to the cent. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** What each returned filled bottle is credited at: the unit price of the
 *  last issue to the distributor, from GET /distributors/{id}/account. */
export interface ReturnUnitPrices {
  small: number;
  large: number;
}

/** One returned-bottle row as far as pricing goes. */
export interface ReturnQty {
  smallQty: number;
  largeQty: number;
}

/** The numbers an income is credited from. */
export interface IncomeCreditInput {
  paymentAmounts: number[];
  emptySmallQty: number;
  emptySmallPrice: number;
  emptyLargeQty: number;
  emptyLargePrice: number;
  unsoldReturns: ReturnQty[];
  expiredReturns: ReturnQty[];
  returnPrices: ReturnUnitPrices;
}

export interface IncomeCredit {
  payments: number;
  empties: number;
  unsold: number;
  expired: number;
  total: number;
}

/** A section's returned bottles at the last issue prices: each row's sizes
 *  rounded on their own, then added. */
export function returnsValue(rows: ReturnQty[], prices: ReturnUnitPrices): number {
  return rows.reduce(
    (sum, r) => sum + round2(r.smallQty * prices.small) + round2(r.largeQty * prices.large),
    0,
  );
}

/**
 * The credit an income gives the distributor: the money paid, the empties
 * handed in at their rates, and the filled bottles brought back (unsold and
 * expired alike) at the last unit price issued. Computed exactly as the API
 * does — each line rounded, then summed — and sent as totalCredit, which the
 * API rejects if it differs from its own figure.
 */
export function incomeCredit(x: IncomeCreditInput): IncomeCredit {
  const payments = x.paymentAmounts.reduce((sum, a) => sum + a, 0);
  const empties =
    round2(x.emptySmallQty * x.emptySmallPrice) + round2(x.emptyLargeQty * x.emptyLargePrice);
  const unsold = returnsValue(x.unsoldReturns, x.returnPrices);
  const expired = returnsValue(x.expiredReturns, x.returnPrices);
  return {
    payments,
    empties,
    unsold,
    expired,
    total: round2(payments + empties + unsold + expired),
  };
}

/**
 * Maps a validated Record Payment form onto the body of POST /incomes.
 *
 * The two return sections become one `returnedBottles` list, each row tagged
 * with its condition; rows without a flavor or without bottles are left out.
 * Returned bottles are priced at `returnPrices`.
 */
export function toCreateIncomeRequest(
  income: IncomeOutput,
  returnPrices: ReturnUnitPrices,
): CreateIncomeRequest {
  const tag = (
    rows: IncomeOutput["unsoldReturns"],
    condition: ReturnCondition,
  ): CreateIncomeReturnRequest[] =>
    rows.filter(isFilledReturn).map((r) => ({
      flavorId: r.flavorId,
      condition,
      smallQty: r.smallQty,
      largeQty: r.largeQty,
    }));
  const unsold = tag(income.unsoldReturns, "UNSOLD");
  const expired = tag(income.expiredReturns, "EXPIRED");

  /* a count of 0 sends a rate of 0: there is nothing to price */
  const emptySmallUnitPrice = income.emptySmallQty > 0 ? income.emptySmallPrice : 0;
  const emptyLargeUnitPrice = income.emptyLargeQty > 0 ? income.emptyLargePrice : 0;

  const credit = incomeCredit({
    paymentAmounts: income.payments.map((p) => p.amount),
    emptySmallQty: income.emptySmallQty,
    emptySmallPrice: emptySmallUnitPrice,
    emptyLargeQty: income.emptyLargeQty,
    emptyLargePrice: emptyLargeUnitPrice,
    unsoldReturns: unsold,
    expiredReturns: expired,
    returnPrices,
  });

  return {
    distributorId: income.distributorId,
    incomeDate: income.date,
    /* blank or whitespace-only is sent as null */
    notes: income.notes?.trim() || null,
    payments: income.payments.map((p) => ({
      paymentMethod: API_PAYMENT_METHOD[p.method],
      amount: p.amount,
      paymentReference: p.reference?.trim() || null,
    })),
    emptySmallQty: income.emptySmallQty,
    emptySmallUnitPrice,
    emptyLargeQty: income.emptyLargeQty,
    emptyLargeUnitPrice,
    returnedBottles: [...unsold, ...expired],
    totalCredit: credit.total,
  };
}
