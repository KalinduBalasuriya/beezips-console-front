import { useState } from "react";
import { Plus, ShoppingCart, Trash2 } from "lucide-react";
import {
  fixedAssetSchema,
  purchaseSchema,
  validate,
  type FixedAssetInput,
  type PurchaseItemInput,
  type FormIssues,
} from "../../lib/schemas";
import { toCreateFixedAssetRequest } from "../../lib/fixedAsset";
import { useCreateFixedAssetMutation } from "../../store/api/fixedAssetsApi";
import FixedAssetFields from "./FixedAssetFields";
import { money } from "../../lib/format";
import { toISODate } from "../../lib/period";
import { UNIT_LABEL } from "../../lib/rawMaterials";
import { toCreatePurchaseRequest } from "../../lib/purchase";
import { getApiErrorMessages } from "../../lib/api/errors";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useGetSelectableRawMaterialsQuery } from "../../store/api/rawMaterialsApi";
import { useCreatePurchaseMutation } from "../../store/api/purchasesApi";
import type { RawMaterialDto } from "../../lib/api/types";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import { ErrorState, Skeleton } from "../ui/States";
import FormErrors from "./FormErrors";
import { newRowKey, prependRow, type Keyed } from "../../lib/rowKey";

/** Raw materials go into stock; machinery & equipment is a fixed asset whose
 *  cost is written off over its useful life. Each saves to its own endpoint. */
export type PurchaseKind = "rawMaterial" | "fixedAsset";

const KIND_OPTIONS: { value: PurchaseKind; label: string }[] = [
  { value: "rawMaterial", label: "Raw material purchase" },
  { value: "fixedAsset", label: "Machinery & Equipment" },
];

interface PurchaseFormProps {
  /** which side the toggle starts on; default raw material */
  initialKind?: PurchaseKind;
  onClose: () => void;
  /** told which kind was saved, so the confirmation can say the right thing */
  onSaved: (kind: PurchaseKind) => void;
}

/** A material line with its React key (see lib/rowKey.ts). */
type ItemInput = Keyed<PurchaseItemInput>;

/* a new line starts with no material chosen, so staff pick one rather than
   saving whichever happened to be first in the list */
const emptyItem = (): ItemInput => ({
  key: newRowKey(),
  rawMaterialId: "",
  quantity: "",
  unitPrice: "",
});

const lineTotal = (item: PurchaseItemInput) =>
  (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);

const CAPTION = "text-[10px] uppercase tracking-wide mb-0.5 block truncate";

export default function PurchaseForm({
  initialKind = "rawMaterial",
  onClose,
  onSaved,
}: PurchaseFormProps) {
  const [kind, setKind] = useState<PurchaseKind>(initialKind);

  const materialsQuery = useGetSelectableRawMaterialsQuery("purchase");
  const [createPurchase, { isLoading: savingPurchase }] = useCreatePurchaseMutation();
  const [createFixedAsset, { isLoading: savingAsset }] = useCreateFixedAssetMutation();
  const saving = savingPurchase || savingAsset;

  /* ---------- machinery & equipment: kept apart from the raw-material
     state, so switching back and forth loses nothing typed on either side */
  const [asset, setAsset] = useState<FixedAssetInput>(() => ({
    date: toISODate(new Date()),
    name: "",
    supplierName: "",
    cost: "",
    usefulLifeMonths: "",
    method: "Bank transfer",
    reference: "",
    notes: "",
  }));
  const [assetIssues, setAssetIssues] = useState<FormIssues | null>(null);
  const [assetServerErrors, setAssetServerErrors] = useState<string[]>([]);

  const setAssetField = <K extends keyof FixedAssetInput>(key: K, value: FixedAssetInput[K]) => {
    setAsset((a) => ({ ...a, [key]: value }));
    /* a payment method change can also settle the reference's complaint */
    setAssetIssues((i) =>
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

  const submitAsset = async () => {
    const result = validate(fixedAssetSchema, asset);
    if (!result.ok) {
      setAssetIssues(result.issues);
      return;
    }
    setAssetIssues(null);
    setAssetServerErrors([]);

    try {
      await createFixedAsset(toCreateFixedAssetRequest(result.data)).unwrap();
      onSaved("fixedAsset");
    } catch (error) {
      setAssetServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  /* ---------- raw materials ---------- */

  const [date, setDate] = useState(() => toISODate(new Date()));
  const [supplier, setSupplier] = useState("");
  const [invoice, setInvoice] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemInput[]>(() => [emptyItem()]);
  /* hidden until the first save attempt, so a half-typed line isn't scolded */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const materials = materialsQuery.data ?? [];
  const ready = !materialsQuery.isLoading && !materialsQuery.isError && materials.length > 0;
  const materialById = new Map<number, RawMaterialDto>(materials.map((m) => [m.id, m]));

  const clearIssue = (key: string) =>
    setIssues((i) => (i ? { ...i, fields: { ...i.fields, [key]: "" } } : i));

  /* a new line goes first, beside the Add button; line indexes shift, so
     stale per-line messages would land on the wrong line */
  const addItem = () => {
    setItems(prependRow(items, emptyItem()));
    setIssues(null);
  };
  const removeItem = (i: number) => {
    setItems(items.filter((_, idx) => idx !== i));
    /* line indexes shift, so stale per-line messages would land on the wrong line */
    setIssues(null);
  };
  const updateItem = (i: number, patch: Partial<ItemInput>) => {
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
    for (const key of Object.keys(patch)) clearIssue(`items.${i}.${key}`);
  };

  /* one message per line: the first unresolved complaint about any of its fields */
  const lineIssue = (i: number) => {
    const fields = issues?.fields ?? {};
    const key = Object.keys(fields).find((k) => k.startsWith(`items.${i}.`) && fields[k]);
    return key ? fields[key] : undefined;
  };

  const total = items.reduce((sum, it) => sum + lineTotal(it), 0);

  const submit = async () => {
    if (saving) return;
    if (kind === "fixedAsset") return submitAsset();

    const result = validate(purchaseSchema, { date, supplier, invoice, items, notes });
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    setServerErrors([]);

    try {
      await createPurchase(toCreatePurchaseRequest(result.data)).unwrap();
      onSaved("rawMaterial");
    } catch (error) {
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  return (
    <Modal
      title="Add purchase"
      subtitle={
        kind === "fixedAsset"
          ? "Log a machine or equipment bought outright"
          : "Log raw-material purchases from one supplier and update stock"
      }
      icon={ShoppingCart}
      onClose={onClose}
      submitLabel={kind === "fixedAsset" ? "Save asset" : "Save purchase"}
      onSubmit={submit}
      submitting={saving}
      /* an asset needs no option lists, so only raw materials wait on them */
      submitDisabled={kind === "rawMaterial" && !ready}
    >
      {/* ---------- which kind of purchase ---------- */}
      <div
        role="group"
        aria-label="Purchase type"
        className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-lg sm:inline-grid sm:mb-5"
        style={{ background: C.surface, border: `1px solid ${C.line}` }}
      >
        {KIND_OPTIONS.map((o) => {
          const active = kind === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => setKind(o.value)}
              aria-pressed={active}
              disabled={saving}
              className="rounded-md px-2 py-1 min-h-8 text-[12px] font-semibold leading-tight transition-colors disabled:opacity-60 sm:min-h-9 sm:px-3.5 sm:text-xs"
              style={{
                fontFamily: FONT_BODY,
                background: active ? C.brand : "transparent",
                color: active ? C.ink900 : C.ink600,
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      {kind === "fixedAsset" ? (
        <>
          <FixedAssetFields
            values={asset}
            onChange={setAssetField}
            errorFor={(key) => assetIssues?.fields[key] || undefined}
          />
          <FormErrors
            messages={[...(assetIssues?.form ?? []), ...assetServerErrors]}
            title="This asset cannot be saved"
          />
        </>
      ) : materialsQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading form">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : materialsQuery.isError ? (
        <ErrorState
          message="Could not load raw materials."
          onRetry={() => materialsQuery.refetch()}
        />
      ) : materials.length === 0 ? (
        <p className="text-[13px]" style={{ fontFamily: FONT_BODY, color: C.ink600 }}>
          No raw materials are set up for purchasing yet. Add one before recording a
          purchase.
        </p>
      ) : (
        <>
          {/* ---------- shared by every line on this invoice ---------- */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Supplier (optional)" error={issues?.fields.supplier || undefined}>
              <TextInput
                type="text"
                placeholder="Supplier name"
                aria-label="Supplier"
                value={supplier}
                onChange={(e) => {
                  setSupplier(e.target.value);
                  clearIssue("supplier");
                }}
              />
            </Field>
            <Field label="Date" error={issues?.fields.date || undefined}>
              <TextInput
                type="date"
                aria-label="Purchase date"
                max={toISODate(new Date())}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  clearIssue("date");
                }}
              />
            </Field>
          </div>

          <Field label="Invoice number (optional)">
            <TextInput
              type="text"
              placeholder="INV-0421"
              aria-label="Invoice number"
              value={invoice}
              onChange={(e) => setInvoice(e.target.value)}
            />
          </Field>

          {/* ---------- materials bought ---------- */}
          <div className="flex items-center justify-between mb-2">
            <span
              className="text-[11px] font-medium sm:text-xs"
              style={{ fontFamily: FONT_BODY, color: C.ink600 }}
            >
              Materials purchased
            </span>
            <button
              type="button"
              onClick={addItem}
              disabled={items.length >= materials.length}
              className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 min-h-8 sm:py-1.5 sm:min-h-9 rounded-md transition-colors hover:bg-black/5 disabled:opacity-40 sm:text-xs"
              style={{ fontFamily: FONT_BODY, color: C.brandInk, border: `1px solid ${C.line}` }}
            >
              <Plus size={13} aria-hidden /> Add material
            </button>
          </div>

          <div className="space-y-3 mb-4 sm:space-y-2 sm:mb-5">
            {items.map((item, i) => {
              const error = lineIssue(i);
              const material = materialById.get(Number(item.rawMaterialId));
              const unit = material ? UNIT_LABEL[material.unit] : undefined;
              return (
                <div
                  key={item.key}
                  className="rounded-lg p-2.5 sm:p-3"
                  style={{ border: `1px solid ${C.line}` }}
                >
                  {/* top line: what was bought, and the remove button */}
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <div className="min-w-0">
                      <Select
                        aria-label={`Raw material for line ${i + 1}`}
                        value={item.rawMaterialId}
                        onChange={(e) => updateItem(i, { rawMaterialId: e.target.value })}
                      >
                        <option value="" disabled>
                          Choose material
                        </option>
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({UNIT_LABEL[m.unit]})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(i)}
                      disabled={items.length === 1}
                      className="flex items-center justify-center h-11 w-11 shrink-0 rounded-md transition-colors hover:bg-black/5 disabled:opacity-30 sm:h-10 sm:w-10"
                      aria-label={`Remove purchase line ${i + 1}`}
                    >
                      <Trash2 size={15} color={C.danger} />
                    </button>
                  </div>

                  {/* second line: how much, at what price — in the material's own unit */}
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <label className="block min-w-0">
                      <span className={CAPTION} style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                        Quantity{unit ? ` (${unit})` : ""}
                      </span>
                      <TextInput
                        type="number"
                        min="0"
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={`Quantity for line ${i + 1}`}
                        value={String(item.quantity)}
                        onChange={(e) => updateItem(i, { quantity: e.target.value })}
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className={CAPTION} style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                        Price per {unit ?? "unit"} (LKR)
                      </span>
                      <TextInput
                        type="number"
                        min="0"
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Unit price for line ${i + 1}`}
                        value={String(item.unitPrice)}
                        onChange={(e) => updateItem(i, { unitPrice: e.target.value })}
                      />
                    </label>
                  </div>

                  <div className="flex items-start justify-between gap-2 mt-1.5">
                    <p
                      className="text-[11px] min-h-4"
                      style={{ fontFamily: FONT_BODY, color: C.danger }}
                    >
                      {error}
                    </p>
                    <p
                      className="text-[11px] shrink-0"
                      style={{ fontFamily: FONT_BODY, color: C.ink600 }}
                    >
                      Line total{" "}
                      <span
                        className="font-semibold"
                        style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                      >
                        {money(lineTotal(item))}
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------- invoice total ---------- */}
          <div
            className="rounded-lg px-3 py-2.5 mb-3 flex items-center justify-between sm:px-4 sm:py-3 sm:mb-4"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            <span
              className="text-[11px] font-medium sm:text-xs"
              style={{ fontFamily: FONT_BODY, color: C.ink600 }}
            >
              Total amount
              {items.length > 1 && ` (${items.length} lines)`}
            </span>
            <span
              className="text-[15px] font-semibold sm:text-base"
              style={{ fontFamily: FONT_MONO, color: C.ink900 }}
            >
              {money(total)}
            </span>
          </div>

          {/* ---------- invoice-wide problems, from the form or from the API ---------- */}
          <FormErrors
            messages={[...(issues?.form ?? []), ...serverErrors]}
            title="This purchase cannot be saved"
          />

          <Field label="Notes (optional)">
            <textarea
              rows={2}
              className={inputClass}
              style={inputStyle}
              placeholder="Anything worth remembering about this purchase"
              aria-label="Purchase notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </>
      )}
    </Modal>
  );
}
