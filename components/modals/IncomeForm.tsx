import { useState } from "react";
import type { ReactNode } from "react";
import { HandCoins, Plus, Trash2 } from "lucide-react";
import { balanceTone } from "../../lib/balance";
import {
  incomeCredit,
  returnsValue,
  round2,
  toCreateIncomeRequest,
  type ReturnQty,
} from "../../lib/income";
import {
  incomeSchema,
  validate,
  PAYMENT_METHODS,
  type FormIssues,
} from "../../lib/schemas";
import { newRowKey, prependRow, type Keyed } from "../../lib/rowKey";
import { getApiErrorMessages } from "../../lib/api/errors";
import { toISODate } from "../../lib/period";
import { money, qty as fmtQty } from "../../lib/format";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useGetFlavorsQuery } from "../../store/api/flavorsApi";
import {
  useGetDistributorsQuery,
  useGetDistributorAccountQuery,
} from "../../store/api/distributorsApi";
import { useCreateIncomeMutation } from "../../store/api/incomesApi";
import type { IncomeResultDto, ReturnCondition } from "../../lib/api/types";
import type { PaymentMethod } from "../../lib/types";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import FormErrors from "./FormErrors";
import { ErrorState, Skeleton } from "../ui/States";

interface IncomeFormProps {
  onClose: () => void;
  /** receives the API's result, for the confirmation message */
  onSaved: (result: IncomeResultDto) => void;
}

/** One payment as the form holds it, with its React key (lib/rowKey.ts). */
type PaymentInput = Keyed<{
  method: PaymentMethod;
  amount: string;
  reference: string;
}>;

/** One flavor of returned filled bottles, both sizes on the row. The flavor
 *  is an id from GET /flavors, kept as the select's string value. */
type ReturnInput = Keyed<{
  flavorId: string;
  smallQty: string;
  largeQty: string;
}>;

const emptyPayment = (): PaymentInput => ({
  key: newRowKey(),
  method: "Cash",
  amount: "",
  reference: "",
});
/* the flavor is left unchosen, so staff pick one rather than crediting
   whichever happened to be first in the list */
const emptyReturn = (): ReturnInput => ({
  key: newRowKey(),
  flavorId: "",
  smallQty: "",
  largeQty: "",
});

/** What the reference box asks for, by payment method. */
const REFERENCE_PLACEHOLDER: Record<PaymentMethod, string> = {
  Cash: "Receipt no. (optional)",
  Cheque: "Cheque no. (optional)",
  "Bank transfer": "Transfer ref. (optional)",
};

/** The two kinds of returned filled bottles, each its own section. */
const RETURN_SECTIONS: Record<
  ReturnCondition,
  { title: string; short: string; empty: string; field: "unsoldReturns" | "expiredReturns" }
> = {
  UNSOLD: {
    title: "Unsold bottles (back to stock)",
    short: "Unsold",
    empty: "No unsold bottles came back.",
    field: "unsoldReturns",
  },
  EXPIRED: {
    title: "Expired / damaged bottles (written off)",
    short: "Expired / damaged",
    empty: "No expired or damaged bottles came back.",
    field: "expiredReturns",
  },
};

/** A complete yyyy-mm-dd, as a date input gives it; anything else is not
 *  sent as asOf. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A number typed so far, ignoring anything not yet valid. */
const num = (v: string) => Math.max(0, Number(v) || 0);

/** A credit to the cent — the API checks totalCredit to the cent. */
const cents = (n: number) =>
  `${n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}Rs`;

/**
 * Record distributor payment.
 *
 * A distributor settles for stock taken earlier with any mix of: payments
 * (part cash, part cheque), filled bottles brought back — unsold ones go back
 * into stock, expired or damaged ones are written off — and empty bottles
 * handed in for a credit. All of it comes off what they owe.
 *
 * Everything is totalled here exactly as the API totals it (each line rounded
 * to the cent, then summed) and sent as totalCredit. Returned bottles of both
 * kinds are credited at the last unit price issued to the distributor up to
 * the payment date, read from GET /distributors/{id}/account?asOf=…, which
 * also gives the balance.
 */
export default function IncomeForm({ onClose, onSaved }: IncomeFormProps) {
  const flavorsQuery = useGetFlavorsQuery();
  const distributorsQuery = useGetDistributorsQuery();
  const [createIncome, { isLoading: saving }] = useCreateIncomeMutation();

  const [date, setDate] = useState(() => toISODate(new Date()));
  const [distributorId, setDistributorId] = useState("");
  const [payments, setPayments] = useState<PaymentInput[]>(() => [emptyPayment()]);
  const [returns, setReturns] = useState<Record<ReturnCondition, ReturnInput[]>>({
    UNSOLD: [],
    EXPIRED: [],
  });
  const [emptySmallQty, setEmptySmallQty] = useState("");
  const [emptySmallPrice, setEmptySmallPrice] = useState("");
  const [emptyLargeQty, setEmptyLargeQty] = useState("");
  const [emptyLargePrice, setEmptyLargePrice] = useState("");
  /* the empties fields appear only once staff add them, like the return rows */
  const [showEmpties, setShowEmpties] = useState(false);
  const [notes, setNotes] = useState("");
  /* problems stay hidden until the first save attempt */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const flavors = flavorsQuery.data ?? [];
  /* payments are taken from accounts that are still trading */
  const distributors = (distributorsQuery.data ?? []).filter((d) => d.isActive);
  const optionsLoading = flavorsQuery.isLoading || distributorsQuery.isLoading;
  const optionsFailed = flavorsQuery.isError || distributorsQuery.isError;
  const ready = !optionsLoading && !optionsFailed && distributors.length > 0;

  const retryOptions = () => {
    if (flavorsQuery.isError) flavorsQuery.refetch();
    if (distributorsQuery.isError) distributorsQuery.refetch();
  };

  const updatePayment = (i: number, patch: Partial<PaymentInput>) =>
    setPayments(payments.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const setSection = (kind: ReturnCondition, rows: ReturnInput[]) =>
    setReturns({ ...returns, [kind]: rows });
  /* a new row goes first, beside its Add button. Row positions shift on add
     and remove, so per-row messages are cleared rather than left on the
     wrong row. */
  const addPayment = () => {
    setPayments(prependRow(payments, emptyPayment()));
    setIssues(null);
  };
  const removePayment = (i: number) => {
    setPayments(payments.filter((_, idx) => idx !== i));
    setIssues(null);
  };
  const addReturn = (kind: ReturnCondition) => {
    setSection(kind, prependRow(returns[kind], emptyReturn()));
    setIssues(null);
  };
  /* empties are one set of counts for the visit, not per flavor, so Add shows
     the fields once; removing them clears what was typed, so nothing hidden
     is credited */
  const removeEmpties = () => {
    setShowEmpties(false);
    setEmptySmallQty("");
    setEmptySmallPrice("");
    setEmptyLargeQty("");
    setEmptyLargePrice("");
    setIssues(null);
  };
  const removeReturn = (kind: ReturnCondition, i: number) => {
    setSection(kind, returns[kind].filter((_, idx) => idx !== i));
    setIssues(null);
  };
  const updateReturn = (kind: ReturnCondition, i: number, patch: Partial<ReturnInput>) =>
    setSection(kind, returns[kind].map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const errorFor = (key: string) => issues?.fields[key] || undefined;
  /* one message per row: the first unresolved complaint about any of its fields */
  const rowErrorFor = (prefix: string) => {
    const fields = issues?.fields ?? {};
    const key = Object.keys(fields).find((k) => k.startsWith(prefix) && fields[k]);
    return key ? fields[key] : undefined;
  };

  const dist = distributors.find((d) => d.id === Number(distributorId));
  /* the account as of the payment date: its balance, and the unit prices of
     the last issue up to then, which returned bottles are credited at */
  const accountQuery = useGetDistributorAccountQuery(
    { distributorId: dist?.id ?? 0, asOf: date },
    { skip: !dist || !ISO_DATE.test(date) },
  );
  /* currentData, not data: never price returns with the previous
     distributor's or date's account while the next one loads */
  const account = accountQuery.currentData;
  const lastSmallPrice = account?.lastSmallUnitPrice ?? null;
  const lastLargePrice = account?.lastLargeUnitPrice ?? null;
  /* a size with no issue price has nothing to credit at: its inputs are
     disabled, and anything typed into them earlier is left out */
  const smallBlocked = !!account && lastSmallPrice == null;
  const largeBlocked = !!account && lastLargePrice == null;
  const prices = { small: lastSmallPrice ?? 0, large: lastLargePrice ?? 0 };

  /* the rows as they will be validated and sent: blocked sizes emptied */
  const effectiveRows = (kind: ReturnCondition): ReturnInput[] =>
    returns[kind].map((r) => ({
      ...r,
      smallQty: smallBlocked ? "" : r.smallQty,
      largeQty: largeBlocked ? "" : r.largeQty,
    }));
  /* the rows as far as pricing goes: only those with a flavor */
  const pricedRows = (kind: ReturnCondition): ReturnQty[] =>
    effectiveRows(kind)
      .filter((r) => r.flavorId !== "")
      .map((r) => ({
        smallQty: Math.floor(num(r.smallQty)),
        largeQty: Math.floor(num(r.largeQty)),
      }));

  const credit = incomeCredit({
    paymentAmounts: payments.map((p) => num(p.amount)),
    emptySmallQty: Math.floor(num(emptySmallQty)),
    emptySmallPrice: num(emptySmallPrice),
    emptyLargeQty: Math.floor(num(emptyLargeQty)),
    emptyLargePrice: num(emptyLargePrice),
    unsoldReturns: pricedRows("UNSOLD"),
    expiredReturns: pricedRows("EXPIRED"),
    returnPrices: prices,
  });

  /* the API's balance is positive when owed; the app's is negative when owed
     (lib/balance.ts), so both are flipped for display. Everything credited
     here comes off what the distributor owes. */
  const balance = account ? -account.balance : 0;
  const newBalance = account ? -round2(account.balance - credit.total) : 0;

  /* returned bottles typed before the prices to credit them at are known */
  const anyReturnQty = (["UNSOLD", "EXPIRED"] as const).some((k) =>
    returns[k].some((r) => num(r.smallQty) > 0 || num(r.largeQty) > 0),
  );
  const priceProblem =
    anyReturnQty && dist && !account
      ? accountQuery.isError
        ? "Could not load the distributor's last issue prices, so returned bottles cannot be credited. Try again."
        : "Still loading the distributor's last issue prices for returned bottles."
      : null;

  const submit = async () => {
    if (saving) return;
    const result = validate(incomeSchema, {
      date,
      distributorId,
      payments,
      unsoldReturns: effectiveRows("UNSOLD"),
      expiredReturns: effectiveRows("EXPIRED"),
      emptySmallQty,
      emptySmallPrice,
      emptyLargeQty,
      emptyLargePrice,
      notes,
    });
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    if (priceProblem) {
      setServerErrors([priceProblem]);
      return;
    }
    setServerErrors([]);

    try {
      const saved = await createIncome(toCreateIncomeRequest(result.data, prices)).unwrap();
      /* the parent closes the dialog (which clears the form) and confirms */
      onSaved(saved);
    } catch (error) {
      /* every message the API sent is shown; the form keeps what was typed */
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  const balanceLabel = (value: number) => balanceTone(value).label;

  const sectionHeader = (title: string, onAdd: () => void, addLabel: string, disabled = false) => (
    <div className="flex items-center justify-between gap-2 mb-2">
      <span
        className="text-[11px] font-medium sm:text-xs"
        style={{ fontFamily: FONT_BODY, color: C.ink600 }}
      >
        {title}
      </span>
      <button
        type="button"
        onClick={onAdd}
        disabled={disabled}
        className="flex items-center gap-1 shrink-0 text-[11px] font-semibold px-2.5 py-1 min-h-8 sm:py-1.5 sm:min-h-9 rounded-md transition-colors hover:bg-black/5 disabled:opacity-40 sm:text-xs"
        style={{ fontFamily: FONT_BODY, color: C.brandInk, border: `1px solid ${C.line}` }}
      >
        <Plus size={13} aria-hidden /> {addLabel}
      </button>
    </div>
  );

  const summaryRow = (label: ReactNode, amount: number) => (
    <div className="flex items-center justify-between gap-2 mb-1">
      <span className="text-[11px] sm:text-xs" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
        {label}
      </span>
      <span
        className="text-[13px] font-semibold shrink-0"
        style={{ fontFamily: FONT_MONO, color: C.ink900 }}
      >
        {cents(amount)}
      </span>
    </div>
  );

  /* why the returned-bottle quantities cannot be typed yet, if they cannot */
  const returnsNotes: string[] = [];
  if (!dist) returnsNotes.push("Choose a distributor to price returned bottles.");
  else if (!account && accountQuery.isFetching) returnsNotes.push("Loading last issue prices…");
  if (smallBlocked) returnsNotes.push("No small bottles issued to this distributor yet.");
  if (largeBlocked) returnsNotes.push("No large bottles issued to this distributor yet.");
  /* a quantity box is open only once its size has a price to credit at */
  const smallOpen = !!account && !smallBlocked;
  const largeOpen = !!account && !largeBlocked;

  const returnSection = (kind: ReturnCondition) => {
    const { title, short, empty, field } = RETURN_SECTIONS[kind];
    const rows = returns[kind];
    const chosen = new Set(rows.map((r) => r.flavorId).filter(Boolean));
    const allChosen = flavors.length > 0 && flavors.every((f) => chosen.has(String(f.id)));
    const subtotal = returnsValue(pricedRows(kind), prices);
    const disabledStyle = { opacity: 0.5, cursor: "not-allowed" };

    return (
      <div className="mb-4">
        {sectionHeader(
          title,
          () => addReturn(kind),
          "Add row",
          flavors.length === 0 || allChosen,
        )}
        {rows.length === 0 ? (
          <p className="text-[11px]" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
            {flavors.length === 0
              ? "No flavors are set up yet, so returned bottles cannot be recorded."
              : empty}
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((line, i) => {
              const error = rowErrorFor(`${field}.${i}.`);
              return (
                <div key={line.key}>
                  {/* on a phone the flavor takes the top line, with the two
                      quantities and remove on the line below */}
                  <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
                    <div className="col-span-3 sm:col-span-1">
                      <Select
                        value={line.flavorId}
                        onChange={(e) => updateReturn(kind, i, { flavorId: e.target.value })}
                        aria-label={`Flavor for ${short.toLowerCase()} row ${i + 1}`}
                      >
                        <option value="" disabled>
                          Choose flavor
                        </option>
                        {flavors.map((f) => (
                          /* a flavor is listed once per section */
                          <option
                            key={f.id}
                            value={f.id}
                            disabled={chosen.has(String(f.id)) && line.flavorId !== String(f.id)}
                          >
                            {f.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <TextInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Small qty"
                      aria-label={`Small bottles for ${short.toLowerCase()} row ${i + 1}`}
                      disabled={!smallOpen}
                      style={smallOpen ? undefined : disabledStyle}
                      value={smallBlocked ? "" : line.smallQty}
                      onChange={(e) => updateReturn(kind, i, { smallQty: e.target.value })}
                    />
                    <TextInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Large qty"
                      aria-label={`Large bottles for ${short.toLowerCase()} row ${i + 1}`}
                      disabled={!largeOpen}
                      style={largeOpen ? undefined : disabledStyle}
                      value={largeBlocked ? "" : line.largeQty}
                      onChange={(e) => updateReturn(kind, i, { largeQty: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => removeReturn(kind, i)}
                      className="flex items-center justify-center h-11 w-11 shrink-0 rounded-md transition-colors hover:bg-black/5 sm:h-9 sm:w-9"
                      aria-label={`Remove ${short.toLowerCase()} row ${i + 1}`}
                    >
                      <Trash2 size={15} color={C.danger} />
                    </button>
                  </div>
                  {error && (
                    <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.danger }}>
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                {short} value
              </span>
              <span className="text-[12px] font-semibold" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
                {cents(subtotal)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      title="Record distributor payment"
      subtitle="Log payments, returned bottles and empties"
      icon={HandCoins}
      onClose={onClose}
      submitLabel="Record payment"
      onSubmit={submit}
      submitting={saving}
      submitDisabled={!ready}
    >
      {optionsLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading form">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : optionsFailed ? (
        <ErrorState message="Could not load distributors and flavors." onRetry={retryOptions} />
      ) : distributors.length === 0 ? (
        <p className="text-[13px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
          No active distributors yet. Add a distributor before recording a payment.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Date" error={errorFor("date")}>
              <TextInput
                type="date"
                aria-label="Payment date"
                max={toISODate(new Date())}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Distributor" error={errorFor("distributorId")}>
              <Select
                aria-label="Distributor"
                value={distributorId}
                onChange={(e) => setDistributorId(e.target.value)}
              >
                <option value="" disabled>
                  Choose distributor
                </option>
                {distributors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {dist && accountQuery.isError && !accountQuery.isFetching ? (
            <div className="mb-3 sm:mb-4">
              <ErrorState
                message="Could not load this distributor's account."
                onRetry={accountQuery.refetch}
              />
            </div>
          ) : dist && accountQuery.isFetching ? (
            <Skeleton className="h-11 w-full mb-3 sm:h-12 sm:mb-4" />
          ) : dist && account ? (
            <div
              className="rounded-lg px-3 py-2.5 mb-3 sm:px-4 sm:py-3 sm:mb-4"
              style={{
                background: balance < 0 ? C.dangerBg : balance > 0 ? C.infoBg : C.surface,
                border: `1px solid ${C.line}`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-medium sm:text-xs"
                  style={{ fontFamily: FONT_BODY, color: C.ink600 }}
                >
                  Current balance
                </span>
                <span
                  className="text-sm font-semibold shrink-0"
                  style={{
                    fontFamily: FONT_MONO,
                    color: balance < 0 ? C.danger : balance > 0 ? C.info : C.ink900,
                  }}
                >
                  {balanceLabel(balance)}
                </span>
              </div>
              <p className="text-[11px] mt-1" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                Last issue price · large{" "}
                <span style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
                  {lastLargePrice == null ? "—" : money(lastLargePrice)}
                </span>
                {" · "}small{" "}
                <span style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
                  {lastSmallPrice == null ? "—" : money(lastSmallPrice)}
                </span>
              </p>
            </div>
          ) : null}

          {/* ---------- payments: part cash, part cheque, … ---------- */}
          {sectionHeader("Payments", addPayment, "Add payment")}
          {payments.length === 0 ? (
            <p className="text-[11px] mb-3" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
              No money with this visit — only bottles. Add a payment if any was received.
            </p>
          ) : (
            <div className="space-y-3 mb-4">
              {payments.map((p, i) => {
                const error = rowErrorFor(`payments.${i}.`);
                return (
                  <div key={p.key}>
                    {/* on a phone the method and amount share the top line,
                        with the reference and remove on the line below */}
                    <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto]">
                      <Select
                        aria-label={`Payment method for payment ${i + 1}`}
                        value={p.method}
                        onChange={(e) => updatePayment(i, { method: e.target.value as PaymentMethod })}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </Select>
                      <div className="col-span-2 sm:col-span-1">
                        <TextInput
                          type="number"
                          min="0"
                          step="any"
                          inputMode="decimal"
                          placeholder="Amount"
                          aria-label={`Amount for payment ${i + 1}`}
                          value={p.amount}
                          onChange={(e) => updatePayment(i, { amount: e.target.value })}
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <TextInput
                          type="text"
                          placeholder={REFERENCE_PLACEHOLDER[p.method]}
                          aria-label={`Reference for payment ${i + 1}`}
                          value={p.reference}
                          onChange={(e) => updatePayment(i, { reference: e.target.value })}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removePayment(i)}
                        className="flex items-center justify-center h-10 w-10 shrink-0 rounded-md transition-colors hover:bg-black/5 sm:h-9 sm:w-9"
                        aria-label={`Remove payment ${i + 1}`}
                      >
                        <Trash2 size={15} color={C.danger} />
                      </button>
                    </div>
                    {error && (
                      <p className="text-[11px] mt-0.5" style={{ fontFamily: FONT_BODY, color: C.danger }}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ---------- filled bottles brought back, by condition ---------- */}
          {returnsNotes.length > 0 && (
            <div className="mb-2">
              {returnsNotes.map((n) => (
                <p key={n} className="text-[11px]" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                  {n}
                </p>
              ))}
            </div>
          )}
          {returnSection("UNSOLD")}
          {returnSection("EXPIRED")}

          {/* ---------- empty bottles handed in for a credit ---------- */}
          {sectionHeader(
            "Empty bottles returned",
            () => setShowEmpties(true),
            "Add row",
            showEmpties,
          )}
          {!showEmpties ? (
            <p className="text-[11px] mb-4" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
              No empty bottles handed in.
            </p>
          ) : (
            <div className="mb-1 rounded-lg p-2.5 sm:p-3" style={{ border: `1px solid ${C.line}` }}>
              <div className="flex justify-end -mt-1 -mr-1 mb-1">
                <button
                  type="button"
                  onClick={removeEmpties}
                  className="flex items-center justify-center h-11 w-11 shrink-0 rounded-md transition-colors hover:bg-black/5 sm:h-9 sm:w-9"
                  aria-label="Remove empty bottles"
                >
                  <Trash2 size={15} color={C.danger} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4">
                <Field label="Small empties" error={errorFor("emptySmallQty")}>
                  <TextInput
                    type="number"
                    min="0"
                    inputMode="numeric"
                    placeholder="0"
                    aria-label="Small empty bottles returned"
                    value={emptySmallQty}
                    onChange={(e) => setEmptySmallQty(e.target.value)}
                  />
                </Field>
                <Field label="Rate per small empty" error={errorFor("emptySmallPrice")}>
                  <TextInput
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label="Rate per small empty bottle"
                    value={emptySmallPrice}
                    onChange={(e) => setEmptySmallPrice(e.target.value)}
                  />
                </Field>
                <Field label="Large empties" error={errorFor("emptyLargeQty")}>
                  <TextInput
                    type="number"
                    min="0"
                    inputMode="numeric"
                    placeholder="0"
                    aria-label="Large empty bottles returned"
                    value={emptyLargeQty}
                    onChange={(e) => setEmptyLargeQty(e.target.value)}
                  />
                </Field>
                <Field label="Rate per large empty" error={errorFor("emptyLargePrice")}>
                  <TextInput
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label="Rate per large empty bottle"
                    value={emptyLargePrice}
                    onChange={(e) => setEmptyLargePrice(e.target.value)}
                  />
                </Field>
              </div>
            </div>
          )}

          {/* ---------- what this visit is credited ----------
              worked out as the API does it; the same sum is sent */}
          <div
            className="rounded-lg px-3 py-2.5 mb-3 sm:px-4 sm:py-3 sm:mb-4"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            {summaryRow(
              `Payments${payments.length > 1 ? ` (${payments.length})` : ""}`,
              credit.payments,
            )}
            {(num(emptySmallQty) > 0 || num(emptyLargeQty) > 0) &&
              summaryRow(
                <>
                  Empties ·{" "}
                  <span style={{ fontFamily: FONT_MONO }}>
                    {fmtQty(Math.floor(num(emptyLargeQty)))} large +{" "}
                    {fmtQty(Math.floor(num(emptySmallQty)))} small
                  </span>
                </>,
                credit.empties,
              )}
            {credit.unsold > 0 && summaryRow("Unsold bottles (back to stock)", credit.unsold)}
            {credit.expired > 0 && summaryRow("Expired / damaged (written off)", credit.expired)}

            <div
              className="flex items-center justify-between gap-2 mt-2 pt-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <span
                className="text-[11px] font-medium sm:text-xs"
                style={{ fontFamily: FONT_BODY, color: C.ink600 }}
              >
                Total credit
              </span>
              <span
                className="text-[15px] font-semibold shrink-0 sm:text-base"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {cents(credit.total)}
              </span>
            </div>
            {priceProblem && (
              <p className="text-[11px] mt-1" style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                {priceProblem}
              </p>
            )}
            {dist && account && (
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-[11px] sm:text-xs" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
                  New balance after this payment
                </span>
                <span
                  className="text-xs sm:text-sm font-semibold shrink-0"
                  style={{
                    fontFamily: FONT_MONO,
                    color: newBalance < 0 ? C.danger : newBalance > 0 ? C.info : C.success,
                  }}
                >
                  {balanceLabel(newBalance)}
                </span>
              </div>
            )}
          </div>

          <Field label="Notes (optional)">
            <textarea
              rows={2}
              className={inputClass}
              style={inputStyle}
              placeholder="Partial payment reason, condition of returns, etc."
              aria-label="Payment notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>

          {/* last thing before the submit button, so what stopped the save
              is next to it */}
          <FormErrors
            messages={[...(issues?.form ?? []), ...serverErrors]}
            title="This payment cannot be saved"
          />
        </>
      )}
    </Modal>
  );
}
