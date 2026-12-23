import { useState } from "react";
import { Truck, Plus, Trash2 } from "lucide-react";
import { issueSchema, validate, type FormIssues } from "../../lib/schemas";
import { toCreateStockIssueRequest } from "../../lib/stockIssue";
import { newRowKey, prependRow, type Keyed } from "../../lib/rowKey";
import { getApiErrorMessages } from "../../lib/api/errors";
import { toISODate } from "../../lib/period";
import { money, qty as fmtQty } from "../../lib/format";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import FormErrors from "./FormErrors";
import { ErrorState, Skeleton } from "../ui/States";
import { useGetFlavorsQuery } from "../../store/api/flavorsApi";
import { useGetDistributorsQuery } from "../../store/api/distributorsApi";
import { useCreateStockIssueMutation } from "../../store/api/stockIssuesApi";
import type { StockIssueResultDto } from "../../lib/api/types";

interface IssueStockFormProps {
  onClose: () => void;
  /** receives the API's result, for the confirmation message */
  onSaved: (result: StockIssueResultDto) => void;
}

/** One flavor with both sizes, as the form holds it. The flavor is an id from
 *  GET /flavors, kept as the select's string value. */
type IssueRowInput = Keyed<{
  flavorId: string;
  largeBottles: string;
  smallBottles: string;
}>;

/* the flavor is left unchosen, so staff pick one rather than issuing
   whichever happened to be first in the list */
const emptyRow = (): IssueRowInput => ({
  key: newRowKey(),
  flavorId: "",
  largeBottles: "",
  smallBottles: "",
});

/* desktop columns shared by the heading row and every flavor row, so the
   headings sit exactly over their inputs; the last track is the remove button */
const ROW_GRID =
  "sm:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))_2.5rem] sm:gap-2";

interface SizeOption {
  /** the row's count for this size */
  key: "largeBottles" | "smallBottles";
  /** as it labels a column or a total, e.g. "Large" */
  label: string;
  /** as it reads mid-sentence, e.g. "large bottle" */
  noun: string;
  /** validation path for this size's rate */
  rateKey: "largePrice" | "smallPrice";
}

const SIZES: SizeOption[] = [
  { key: "largeBottles", label: "Large", noun: "large bottle", rateKey: "largePrice" },
  { key: "smallBottles", label: "Small", noun: "small bottle", rateKey: "smallPrice" },
];

/** Bottles typed so far, ignoring anything not yet valid. */
const count = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

/**
 * Issue Stock quick action: bottles leaving the store for a distributor.
 *
 * One row per flavor with a large and a small count, the way Add Production
 * takes them, so 200 large and 200 small Soursop are one row; either size may
 * be left blank. The rate is per size rather than per flavor — 200 Tamarind
 * and 500 Soursop small bottles are 700 bottles at the one small rate — so a
 * rate field appears only for a size being issued, and the amount is
 * calculated rather than keyed in.
 */
export default function IssueStockForm({ onClose, onSaved }: IssueStockFormProps) {
  const flavorsQuery = useGetFlavorsQuery();
  const distributorsQuery = useGetDistributorsQuery();
  const [createStockIssue, { isLoading: saving }] = useCreateStockIssueMutation();

  const [date, setDate] = useState(() => toISODate(new Date()));
  const [distributorId, setDistributorId] = useState("");
  const [rows, setRows] = useState<IssueRowInput[]>(() => [emptyRow()]);
  const [largePrice, setLargePrice] = useState("");
  const [smallPrice, setSmallPrice] = useState("");
  const [notes, setNotes] = useState("");
  /* problems stay hidden until the first save attempt, so a half-typed row is
     not scolded while the user is still filling it in */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with — e.g. more bottles than are in
     stock; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const flavors = flavorsQuery.data ?? [];
  /* stock only goes to accounts that are still trading */
  const distributors = (distributorsQuery.data ?? []).filter((d) => d.isActive);
  const optionsLoading = flavorsQuery.isLoading || distributorsQuery.isLoading;
  const optionsFailed = flavorsQuery.isError || distributorsQuery.isError;
  const ready =
    !optionsLoading && !optionsFailed && flavors.length > 0 && distributors.length > 0;

  const retryOptions = () => {
    if (flavorsQuery.isError) flavorsQuery.refetch();
    if (distributorsQuery.isError) distributorsQuery.refetch();
  };

  /* a new row goes first, beside the Add button. Row positions shift either
     way, so per-row messages are cleared rather than left on the wrong row. */
  const addRow = () => {
    setRows(prependRow(rows, emptyRow()));
    setIssues(null);
  };
  const removeRow = (i: number) => {
    setRows(rows.filter((_, idx) => idx !== i));
    setIssues(null);
  };
  const updateRow = (i: number, patch: Partial<IssueRowInput>) =>
    setRows(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const rateFor = (size: SizeOption) =>
    size.rateKey === "largePrice"
      ? { value: largePrice, set: setLargePrice }
      : { value: smallPrice, set: setSmallPrice };

  /* one message per row: the first unresolved complaint about any of its
     fields, so a half-filled row shows a single line rather than three */
  const issueFor = (index: number) => {
    const fields = issues?.fields ?? {};
    const key = Object.keys(fields).find(
      (k) => k.startsWith("rows." + index + ".") && fields[k],
    );
    return key ? fields[key] : undefined;
  };

  /* each size's bottles times its own rate */
  const totals = SIZES.map((size) => {
    const bottles = rows.reduce((sum, r) => sum + count(r[size.key]), 0);
    const rate = Math.max(0, Number(rateFor(size).value) || 0);
    return { size, bottles, rate, amount: bottles * rate };
  });
  /* only the sizes being issued: the rate and the subtotal for a size nobody
     sent would be noise, and the schema does not ask for them either */
  const issued = totals.filter((t) => t.bottles > 0);
  const totalBottles = totals.reduce((sum, t) => sum + t.bottles, 0);
  const totalAmount = totals.reduce((sum, t) => sum + t.amount, 0);

  /* each flavor once: one already on a row is not offered on another */
  const chosen = new Set(rows.map((r) => r.flavorId).filter(Boolean));

  const submit = async () => {
    if (saving) return;
    const result = validate(issueSchema, {
      date,
      distributorId,
      rows,
      largePrice,
      smallPrice,
      notes,
    });
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    setServerErrors([]);

    try {
      const saved = await createStockIssue(toCreateStockIssueRequest(result.data)).unwrap();
      onSaved(saved);
    } catch (error) {
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  return (
    <Modal
      title="Issue stock to distributor"
      subtitle="Record bottles issued and the rate they were charged at"
      icon={Truck}
      onClose={onClose}
      submitLabel="Issue stock"
      onSubmit={submit}
      submitting={saving}
      submitDisabled={!ready}
    >
      {optionsLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading form">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : optionsFailed ? (
        <ErrorState message="Could not load distributors and flavors." onRetry={retryOptions} />
      ) : distributors.length === 0 || flavors.length === 0 ? (
        <p className="text-[13px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
          {distributors.length === 0
            ? "No active distributors yet. Add a distributor before issuing stock."
            : "No flavors are set up yet. Add a flavor before issuing stock."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Date" error={issues?.fields.date}>
              <TextInput
                type="date"
                aria-label="Issue date"
                max={toISODate(new Date())}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Distributor" error={issues?.fields.distributorId}>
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

          {/* ---------- bottles issued, one row per flavor ---------- */}
          <div className="flex items-center justify-between mb-2">
            <span
              className="text-[11px] font-medium sm:text-xs"
              style={{ fontFamily: FONT_BODY, color: C.ink600 }}
            >
              Bottles issued
            </span>
            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= flavors.length}
              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 min-h-8 sm:py-1.5 sm:min-h-9 rounded-md transition-colors hover:bg-black/5 disabled:opacity-40 sm:text-xs"
              style={{
                fontFamily: FONT_BODY,
                color: C.brandInk,
                border: `1px solid ${C.line}`,
              }}
            >
              <Plus size={13} aria-hidden /> Add flavor
            </button>
          </div>

          {/* desktop column headings; on a phone each field carries its own caption */}
          <div
            className={`hidden ${ROW_GRID} mb-1 px-3 text-[10px] uppercase tracking-wide sm:grid`}
            style={{ fontFamily: FONT_BODY, color: C.ink400 }}
            aria-hidden
          >
            <span>Flavor</span>
            {SIZES.map((s) => (
              <span key={s.key} className="truncate">
                {s.label} bottles
              </span>
            ))}
          </div>

          <div className="space-y-3 mb-4 sm:space-y-2 sm:mb-5">
            {rows.map((row, i) => {
              const error = issueFor(i);
              return (
                <div
                  key={row.key}
                  className="rounded-lg p-2.5 sm:p-3"
                  style={{ border: `1px solid ${C.line}` }}
                >
                  {/* on a phone the flavor select and remove button share the top
                      line, with large / small on the line below; from sm up the
                      quantities join the main grid as one line */}
                  <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 ${ROW_GRID} sm:items-center`}>
                    <div className="min-w-0">
                      <Select
                        value={row.flavorId}
                        onChange={(e) => updateRow(i, { flavorId: e.target.value })}
                        aria-label={`Flavor for row ${i + 1}`}
                      >
                        <option value="" disabled>
                          Choose flavor
                        </option>
                        {flavors.map((f) => (
                          <option
                            key={f.id}
                            value={f.id}
                            disabled={chosen.has(String(f.id)) && row.flavorId !== String(f.id)}
                          >
                            {f.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      disabled={rows.length === 1}
                      className="flex items-center justify-center h-11 w-11 shrink-0 rounded-md transition-colors hover:bg-black/5 disabled:opacity-30 sm:order-last sm:h-10 sm:w-10"
                      aria-label={`Remove flavor row ${i + 1}`}
                    >
                      <Trash2 size={15} color={C.danger} />
                    </button>
                    <div className="col-span-2 grid grid-cols-2 gap-2 sm:contents">
                      {SIZES.map((s) => (
                        <label key={s.key} className="block min-w-0">
                          <span
                            className="block text-[10px] uppercase tracking-wide mb-0.5 sm:hidden"
                            style={{ fontFamily: FONT_BODY, color: C.ink400 }}
                          >
                            {s.label} bottles
                          </span>
                          <TextInput
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder="0"
                            aria-label={`${s.label} bottles issued for row ${i + 1}`}
                            value={row[s.key]}
                            onChange={(e) => updateRow(i, { [s.key]: e.target.value })}
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p
                      className="text-[11px] mt-0.5"
                      style={{ fontFamily: FONT_BODY, color: C.danger }}
                    >
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* ---------- one rate per size being issued ---------- */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            {issued.map(({ size }) => {
              const { value, set } = rateFor(size);
              return (
                <Field
                  key={size.key}
                  label={`Rate per ${size.noun} (LKR)`}
                  error={issues?.fields[size.rateKey]}
                  hint="Same for every flavor of this size."
                >
                  <TextInput
                    type="number"
                    min="0"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label={`Rate per ${size.noun}`}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                  />
                </Field>
              );
            })}
          </div>

          {/* ---------- what the issue comes to ----------
              Each size's quantity times its own rate, so the amount cannot
              disagree with the rows above and is never keyed in. */}
          <div
            className="rounded-lg px-3 py-2.5 mb-3 sm:px-4 sm:py-3 sm:mb-4"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            {issued.map(({ size, bottles, rate, amount }) => (
              <div key={size.key} className="flex items-center justify-between gap-2 mb-1">
                <span
                  className="text-[11px] sm:text-xs"
                  style={{ fontFamily: FONT_BODY, color: C.ink600 }}
                >
                  {size.label} ·{" "}
                  <span style={{ fontFamily: FONT_MONO }}>{fmtQty(bottles)}</span>{" "}
                  bottles × <span style={{ fontFamily: FONT_MONO }}>{money(rate)}</span>
                </span>
                <span
                  className="text-[13px] font-semibold shrink-0"
                  style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                >
                  {money(amount)}
                </span>
              </div>
            ))}

            <div
              className="flex items-center justify-between gap-2 mt-2 pt-2"
              style={{ borderTop: `1px solid ${C.line}` }}
            >
              <span
                className="text-[11px] font-medium sm:text-xs"
                style={{ fontFamily: FONT_BODY, color: C.ink600 }}
              >
                Total amount issued ({fmtQty(totalBottles)} bottles)
              </span>
              <span
                className="text-[15px] font-semibold shrink-0 sm:text-base"
                style={{ fontFamily: FONT_MONO, color: C.ink900 }}
              >
                {money(totalAmount)}
              </span>
            </div>
          </div>

          <FormErrors
            messages={[...(issues?.form ?? []), ...serverErrors]}
            title="This issue cannot be saved"
          />

          <Field label="Notes (optional)">
            <textarea
              rows={2}
              className={inputClass}
              style={inputStyle}
              placeholder="Vehicle, driver, delivery note number, etc."
              aria-label="Issue notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </>
      )}
    </Modal>
  );
}
