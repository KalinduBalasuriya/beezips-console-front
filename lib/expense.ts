import type { ExpenseOutput } from "./schemas";
import type { ApiPaymentMethod, CreateExpenseRequest } from "./api/types";
import type { PaymentMethod } from "./types";

/** The UI's payment-method labels as the API's PaymentMethod enum names.
 *  Shared with fixed-asset purchases, which use the same enum. */
export const API_PAYMENT_METHOD: Record<PaymentMethod, ApiPaymentMethod> = {
  Cash: "Cash",
  Cheque: "Cheque",
  "Bank transfer": "BankTransfer",
};

/** The API's PaymentMethod enum names as the UI labels them. */
export const PAYMENT_METHOD_LABEL: Record<ApiPaymentMethod, PaymentMethod> = {
  Cash: "Cash",
  Cheque: "Cheque",
  BankTransfer: "Bank transfer",
};

/** Maps a validated expense form onto the body of POST /expenses. */
export function toCreateExpenseRequest(expense: ExpenseOutput): CreateExpenseRequest {
  return {
    expenseDate: expense.date,
    expenseCategoryId: expense.categoryId,
    amount: expense.amount,
    paymentMethod: API_PAYMENT_METHOD[expense.method],
    spreadOverMonths: expense.spreadOverMonths,
    /* only a cheque carries a reference (its number); already trimmed by the
       schema, and blank is sent as null */
    paymentReference: expense.method === "Cheque" ? expense.reference || null : null,
    description: expense.description || null,
    supplierName: expense.supplierName || null,
  };
}
