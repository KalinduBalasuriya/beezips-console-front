import type { PurchaseOutput } from "./schemas";
import type { CreatePurchaseRequest } from "./api/types";

/** Money to the cent, so totals don't carry float noise like 0.30000000000000004. */
const cents = (n: number) => Math.round(n * 100) / 100;

/** An optional text field: blank or whitespace-only is sent as null. */
const optionalText = (v: string | undefined) => v?.trim() || null;

/** Maps a validated purchase form onto the body of POST /purchases. */
export function toCreatePurchaseRequest(purchase: PurchaseOutput): CreatePurchaseRequest {
  const items = purchase.items.map((item) => ({
    rawMaterialId: item.rawMaterialId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: cents(item.quantity * item.unitPrice),
  }));

  return {
    purchaseDate: purchase.date,
    supplierName: optionalText(purchase.supplier),
    invoiceNo: optionalText(purchase.invoice),
    notes: optionalText(purchase.notes),
    totalAmount: cents(items.reduce((sum, item) => sum + item.lineTotal, 0)),
    items,
  };
}
