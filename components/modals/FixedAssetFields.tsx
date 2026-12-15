import {
  FIXED_ASSET_MAX_LIFE_MONTHS,
  FIXED_ASSET_NAME_MAX_LENGTH,
  FIXED_ASSET_NOTES_MAX_LENGTH,
  FIXED_ASSET_REFERENCE_MAX_LENGTH,
  FIXED_ASSET_SUPPLIER_MAX_LENGTH,
  PAYMENT_METHODS,
  type FixedAssetInput,
} from "../../lib/schemas";
import { money } from "../../lib/format";
import { toISODate } from "../../lib/period";
import { inputStyle, inputClass } from "../../lib/formStyles";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";

interface FixedAssetFieldsProps {
  values: FixedAssetInput;
  onChange: <K extends keyof FixedAssetInput>(key: K, value: FixedAssetInput[K]) => void;
  /** the validation message for a field, if it has one */
  errorFor: (key: keyof FixedAssetInput) => string | undefined;
}

/**
 * The Machinery & equipment side of Add purchase: one asset bought outright,
 * its cost written off evenly over its useful life. Controlled by
 * PurchaseForm, which owns the values and the save.
 */
export default function FixedAssetFields({ values, onChange, errorFor }: FixedAssetFieldsProps) {
  const isCheque = values.method === "Cheque";

  /* what each month of the asset's life carries — only shown once the cost
     and a whole number of months in range are both in */
  const cost = Number(values.cost) || 0;
  const life = Number(values.usefulLifeMonths);
  const monthly =
    cost > 0 && Number.isInteger(life) && life >= 1 && life <= FIXED_ASSET_MAX_LIFE_MONTHS
      ? cost / life
      : null;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label="Purchase date" error={errorFor("date")}>
          <TextInput
            type="date"
            aria-label="Purchase date"
            max={toISODate(new Date())}
            value={values.date}
            onChange={(e) => onChange("date", e.target.value)}
          />
        </Field>
        <Field label="Asset name" error={errorFor("name")}>
          <TextInput
            type="text"
            maxLength={FIXED_ASSET_NAME_MAX_LENGTH}
            placeholder="e.g. Bottle filling machine"
            aria-label="Asset name"
            value={values.name}
            onChange={(e) => onChange("name", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Supplier name (optional)" error={errorFor("supplierName")}>
        <TextInput
          type="text"
          maxLength={FIXED_ASSET_SUPPLIER_MAX_LENGTH}
          placeholder="Who it was bought from"
          aria-label="Supplier name"
          value={values.supplierName}
          onChange={(e) => onChange("supplierName", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label="Cost (LKR)" error={errorFor("cost")}>
          <TextInput
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Asset cost"
            value={String(values.cost)}
            onChange={(e) => onChange("cost", e.target.value)}
          />
        </Field>
        <Field
          label="Useful life (months)"
          error={errorFor("usefulLifeMonths")}
          hint={monthly !== null ? `${money(monthly)} per month` : undefined}
        >
          <TextInput
            type="number"
            min="1"
            max={FIXED_ASSET_MAX_LIFE_MONTHS}
            step="1"
            inputMode="numeric"
            placeholder="e.g. 60"
            aria-label="Useful life in months"
            value={String(values.usefulLifeMonths)}
            onChange={(e) => onChange("usefulLifeMonths", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label="Payment method" error={errorFor("method")}>
          <Select
            aria-label="Payment method"
            value={values.method}
            onChange={(e) => onChange("method", e.target.value as FixedAssetInput["method"])}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        {/* a cheque must carry its number; for cash or a transfer the
            reference is optional bookkeeping */}
        <Field
          label={isCheque ? "Cheque number" : "Reference (optional)"}
          error={errorFor("reference")}
        >
          <TextInput
            type="text"
            maxLength={FIXED_ASSET_REFERENCE_MAX_LENGTH}
            placeholder={isCheque ? "e.g. 004512" : "e.g. TRF-88231"}
            aria-label={isCheque ? "Cheque number" : "Payment reference"}
            aria-required={isCheque}
            value={values.reference}
            onChange={(e) => onChange("reference", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Notes (optional)" error={errorFor("notes")}>
        <textarea
          rows={2}
          maxLength={FIXED_ASSET_NOTES_MAX_LENGTH}
          className={inputClass}
          style={inputStyle}
          placeholder="Warranty, serial number, etc."
          aria-label="Asset notes"
          value={values.notes}
          onChange={(e) => onChange("notes", e.target.value)}
        />
      </Field>
    </>
  );
}
