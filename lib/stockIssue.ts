import type { IssueOutput } from "./schemas";
import type { CreateStockIssueRequest } from "./api/types";

/**
 * Maps a validated Issue Stock form onto the body of POST /stock-issues.
 *
 * The form takes one row per flavor with both sizes, as the API does.
 */
export function toCreateStockIssueRequest(issue: IssueOutput): CreateStockIssueRequest {
  const flavors = issue.rows.map((row) => ({
    flavorId: row.flavorId,
    smallQty: row.smallBottles,
    largeQty: row.largeBottles,
  }));

  const smallQty = flavors.reduce((sum, f) => sum + f.smallQty, 0);
  const largeQty = flavors.reduce((sum, f) => sum + f.largeQty, 0);
  /* a size not issued sends a rate of 0: there is nothing to price */
  const smallUnitPrice = smallQty > 0 ? issue.smallPrice : 0;
  const largeUnitPrice = largeQty > 0 ? issue.largePrice : 0;

  return {
    distributorId: issue.distributorId,
    issueDate: issue.date,
    smallUnitPrice,
    largeUnitPrice,
    /* blank or whitespace-only is sent as null */
    notes: issue.notes?.trim() || null,
    totalAmount: smallQty * smallUnitPrice + largeQty * largeUnitPrice,
    flavors,
  };
}
