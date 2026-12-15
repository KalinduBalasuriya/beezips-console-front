import { useState } from "react";
import { Receipt } from "lucide-react";
import {
  EXPENSE_DESCRIPTION_MAX_LENGTH,
  EXPENSE_REFERENCE_MAX_LENGTH,
  EXPENSE_SPREAD_MAX_MONTHS,
  EXPENSE_SUPPLIER_MAX_LENGTH,
  expenseSchema,
  validate,
  PAYMENT_METHODS,
  type ExpenseInput,
  type FormIssues,
} from "../../lib/schemas";
import { toCreateExpenseRequest } from "../../lib/expense";
import { getApiErrorMessages } from "../../lib/api/errors";
import { toISODate } from "../../lib/period";
import { money } from "../../lib/format";
import { C, FONT_BODY } from "../../lib/theme";
import {
  useCreateExpenseMutation,
  useGetExpenseCategoriesQuery,
} from "../../store/api/expensesApi";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import { ErrorState, Skeleton } from "../ui/States";
import FormErrors from "./FormErrors";

interface ExpenseFormProps {
  onClose: () => void;
  onSaved: () => void;
}

export default function ExpenseForm({ onClose, onSaved }: ExpenseFormProps) {
  const categoriesQuery = useGetExpenseCategoriesQuery();
  const [createExpense, { isLoading: saving }] = useCreateExpenseMutation();

  /* the category is left unchosen, so staff pick one rather than saving
     whichever happened to be first in the list */
  const [values, setValues] = useState<ExpenseInput>(() => ({
    date: toISODate(new Date()),
    categoryId: "",
    amount: "",
    method: "Cash",
    reference: "",
    spreadOverMonths: "1",
    supplierName: "",
    description: "",
  }));
  /* hidden until the first save attempt, so a half-typed form isn't scolded */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const categories = categoriesQuery.data ?? [];
  const ready =
    !categoriesQuery.isLoading && !categoriesQuery.isError && categories.length > 0;
  const isCheque = values.method === "Cheque";

  /* what each month carries when the cost is spread — only shown once the
     amount and a whole number of months above 1 are both in */
  const amount = Number(values.amount) || 0;
  const spread = Number(values.spreadOverMonths);
  const monthlyShare =
    amount > 0 &&
    Number.isInteger(spread) &&
    spread > 1 &&
    spread <= EXPENSE_SPREAD_MAX_MONTHS
      ? amount / spread
      : null;

  const set = <K extends keyof ExpenseInput>(key: K, value: ExpenseInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    /* clear this field's complaint as soon as it is edited — leaving it on
       screen while the user fixes it reads as though nothing happened. A
       payment method change can also settle the reference's complaint. */
    setIssues((i) =>
      i
        ? {
            ...i,
            fields: {
              ...i.fields,
              [key]: "",
              ...(key === "method" ? { reference: "" } : {}),
            },
          }
        : i,
    );
  };

  const errorFor = (key: string) => issues?.fields[key] || undefined;

  const submit = async () => {
    if (saving) return;
    const result = validate(expenseSchema, values);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    setServerErrors([]);

    try {
      await createExpense(toCreateExpenseRequest(result.data)).unwrap();
      onSaved();
    } catch (error) {
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  return (
    <Modal
      title="Add expense"
      subtitle="Log an operating cost outside of raw materials"
      icon={Receipt}
      onClose={onClose}
      submitLabel="Save expense"
      onSubmit={submit}
      submitting={saving}
      submitDisabled={!ready}
    >
      {categoriesQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading form">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : categoriesQuery.isError ? (
        <ErrorState
          message="Could not load expense categories."
          onRetry={() => categoriesQuery.refetch()}
        />
      ) : categories.length === 0 ? (
        <p className="text-[13px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
          No expense categories are set up yet. Add one before recording an expense.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Date" error={errorFor("date")}>
              <TextInput
                type="date"
                aria-label="Expense date"
                max={toISODate(new Date())}
                value={values.date}
                onChange={(e) => set("date", e.target.value)}
              />
            </Field>
            <Field label="Category" error={errorFor("categoryId")}>
              <Select
                aria-label="Expense category"
                value={String(values.categoryId)}
                onChange={(e) => set("categoryId", e.target.value)}
              >
                <option value="" disabled>
                  Choose category
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Amount (LKR)" error={errorFor("amount")}>
              <TextInput
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                aria-label="Expense amount"
                value={String(values.amount)}
                onChange={(e) => set("amount", e.target.value)}
              />
            </Field>
            <Field label="Payment method" error={errorFor("method")}>
              <Select
                aria-label="Payment method"
                value={values.method}
                onChange={(e) => {
                  const method = e.target.value as ExpenseInput["method"];
                  set("method", method);
                  /* leaving cheque drops its number, so switching back
                     starts clean rather than reviving a stale one */
                  if (method !== "Cheque") set("reference", "");
                }}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            </Field>
          </div>

          {/* only a cheque needs a reference: its number, which is required */}
          {isCheque && (
            <Field label="Cheque number" error={errorFor("reference")}>
              <TextInput
                type="text"
                maxLength={EXPENSE_REFERENCE_MAX_LENGTH}
                placeholder="e.g. 004512"
                aria-label="Cheque number"
                aria-required
                autoFocus
                value={values.reference}
                onChange={(e) => set("reference", e.target.value)}
              />
            </Field>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Supplier name (optional)" error={errorFor("supplierName")}>
              <TextInput
                type="text"
                maxLength={EXPENSE_SUPPLIER_MAX_LENGTH}
                placeholder="Who was paid"
                aria-label="Supplier name"
                value={values.supplierName}
                onChange={(e) => set("supplierName", e.target.value)}
              />
            </Field>
            <Field
              label="Spread over (months)"
              error={errorFor("spreadOverMonths")}
              hint={
                monthlyShare !== null
                  ? `${money(monthlyShare)} per month for ${spread} months`
                  : undefined
              }
            >
              <TextInput
                type="number"
                min="1"
                max={EXPENSE_SPREAD_MAX_MONTHS}
                step="1"
                inputMode="numeric"
                placeholder="1"
                aria-label="Months to spread this expense over"
                value={String(values.spreadOverMonths)}
                onChange={(e) => set("spreadOverMonths", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Description (optional)" error={errorFor("description")}>
            <TextInput
              type="text"
              maxLength={EXPENSE_DESCRIPTION_MAX_LENGTH}
              placeholder="What was this expense for"
              aria-label="Expense description"
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>

          {/* ---------- problems from the form or from the API ---------- */}
          <FormErrors
            messages={[...(issues?.form ?? []), ...serverErrors]}
            title="This expense cannot be saved"
          />

          <p className="text-xs" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
            Note: one-off machinery or equipment purchases are tracked under Purchasing and
            excluded from monthly operating costs.
          </p>
        </>
      )}
    </Modal>
  );
}
