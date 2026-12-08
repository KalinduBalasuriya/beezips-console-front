import { useState } from "react";
import { Plus, ShoppingCart, Trash2 } from "lucide-react";
import { FLAVORS } from "../../data/mockData";
import {
  purchaseSchema,
  validate,
  PURCHASE_CATEGORIES,
  PURCHASE_UNITS,
  type PurchaseItemInput,
  type FormIssues,
} from "../../lib/schemas";
import { money } from "../../lib/format";
import { toISODate } from "../../lib/period";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import FormErrors from "./FormErrors";

interface PurchaseFormProps {
  onClose: () => void;
  onSaved: () => void;
}

type Category = PurchaseItemInput["category"];
type Unit = PurchaseItemInput["unit"];

/* the unit a material is usually bought in, so picking a category also picks
   a sensible unit; staff can still change it */
const DEFAULT_UNIT: Partial<Record<Category, Unit>> = {
  Fruits: "kg",
  Sugar: "kg",
};

const emptyItem = (): PurchaseItemInput => ({
  category: "Glass bottles",
  flavor: "",
  quantity: "",
  unit: "pcs",
  unitPrice: "",
});

const lineTotal = (item: PurchaseItemInput) =>
  (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);

/* the three numbers each line takes, captioned on every screen size since the
   line is laid out as a card rather than a table row */
const QUANTITY_CAPTION = "text-[10px] uppercase tracking-wide mb-0.5 block";

export default function PurchaseForm({ onClose, onSaved }: PurchaseFormProps) {
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [supplier, setSupplier] = useState("");
  const [invoice, setInvoice] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseItemInput[]>([emptyItem()]);
  /* hidden until the first save attempt, so a half-typed line isn't scolded */
  const [issues, setIssues] = useState<FormIssues | null>(null);

  const clearIssue = (key: string) =>
    setIssues((i) => (i ? { ...i, fields: { ...i.fields, [key]: "" } } : i));

  const addItem = () => setItems([...items, emptyItem()]);
  const removeItem = (i: number) => {
    setItems(items.filter((_, idx) => idx !== i));
    /* line indexes shift, so stale per-line messages would land on the wrong line */
    setIssues(null);
  };
  const updateItem = (i: number, patch: Partial<PurchaseItemInput>) => {
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
    for (const key of Object.keys(patch)) clearIssue(`items.${i}.${key}`);
  };

  const changeCategory = (i: number, category: Category) =>
    updateItem(i, {
      category,
      unit: DEFAULT_UNIT[category] ?? "pcs",
      flavor: category === "Fruits" ? items[i].flavor : "",
    });

  /* one message per line: the first unresolved complaint about any of its fields */
  const lineIssue = (i: number) => {
    const fields = issues?.fields ?? {};
    const key = Object.keys(fields).find((k) => k.startsWith(`items.${i}.`) && fields[k]);
    return key ? fields[key] : undefined;
  };

  const total = items.reduce((sum, it) => sum + lineTotal(it), 0);

  const submit = () => {
    const result = validate(purchaseSchema, { date, supplier, invoice, items, notes });
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    onSaved();
  };

  return (
    <Modal
      title="Add purchase"
      subtitle="Log raw-material purchases from one supplier and update stock"
      icon={ShoppingCart}
      onClose={onClose}
      submitLabel="Save purchase"
      onSubmit={submit}
    >
      {/* ---------- shared by every line on this invoice ---------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label="Supplier" error={issues?.fields.supplier || undefined}>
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
          className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 min-h-11 rounded-md transition-colors hover:bg-black/5 sm:min-h-9 sm:text-xs"
          style={{ fontFamily: FONT_BODY, color: C.brandInk, border: `1px solid ${C.line}` }}
        >
          <Plus size={13} aria-hidden /> Add material
        </button>
      </div>

      <div className="space-y-3 mb-4 sm:space-y-2 sm:mb-5">
        {items.map((item, i) => {
          const error = lineIssue(i);
          const isFruit = item.category === "Fruits";
          return (
            <div
              key={i}
              className="rounded-lg p-2.5 sm:p-3"
              style={{ border: `1px solid ${C.line}` }}
            >
              {/* top line: what was bought, and the remove button */}
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className={`grid grid-cols-1 gap-2 min-w-0 ${isFruit ? "sm:grid-cols-2" : ""}`}>
                  <Select
                    aria-label={`Material category for line ${i + 1}`}
                    value={item.category}
                    onChange={(e) => changeCategory(i, e.target.value as Category)}
                  >
                    {PURCHASE_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                  {isFruit && (
                    <Select
                      aria-label={`Fruit type for line ${i + 1}`}
                      value={item.flavor ?? ""}
                      onChange={(e) => updateItem(i, { flavor: e.target.value })}
                    >
                      <option value="" disabled>
                        Choose fruit
                      </option>
                      {FLAVORS.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </Select>
                  )}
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

              {/* second line: how much, at what price */}
              <div className="grid grid-cols-3 gap-2 mt-2">
                <label className="block min-w-0">
                  <span className={QUANTITY_CAPTION} style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                    Quantity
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
                  <span className={QUANTITY_CAPTION} style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                    Unit
                  </span>
                  <Select
                    aria-label={`Unit for line ${i + 1}`}
                    value={item.unit}
                    onChange={(e) => updateItem(i, { unit: e.target.value as Unit })}
                  >
                    {PURCHASE_UNITS.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </Select>
                </label>
                <label className="block min-w-0">
                  <span className={QUANTITY_CAPTION} style={{ fontFamily: FONT_BODY, color: C.ink400 }}>
                    Unit price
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
                  <span className="font-semibold" style={{ fontFamily: FONT_MONO, color: C.ink900 }}>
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

      <FormErrors messages={issues?.form ?? []} />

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
    </Modal>
  );
}
