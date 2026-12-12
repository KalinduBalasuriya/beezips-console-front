import { useState } from "react";
import { Blender } from "lucide-react";
import {
  NOTES_MAX_LENGTH,
  pulpExtractionSchema,
  validate,
  type FormIssues,
  type PulpExtractionInput,
} from "../../lib/schemas";
import { qty as fmtQty } from "../../lib/format";
import { toISODate } from "../../lib/period";
import { toCreatePulpExtractionRequest } from "../../lib/pulpExtraction";
import { getApiErrorMessages } from "../../lib/api/errors";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useGetSelectableRawMaterialsQuery } from "../../store/api/rawMaterialsApi";
import { useCreatePulpExtractionMutation } from "../../store/api/pulpExtractionsApi";
import type { PulpExtractionResultDto } from "../../lib/api/types";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import Select from "../ui/Select";
import { ErrorState, Skeleton } from "../ui/States";
import FormErrors from "./FormErrors";

interface PulpExtractionFormProps {
  onClose: () => void;
  /** receives the API's costing of the pulp, for the confirmation message */
  onSaved: (result: PulpExtractionResultDto) => void;
}

/**
 * Records fruit pulped ahead of a production day: which fruit, how much raw
 * fruit went in, and how much pulp came out. The raw fruit leaves stock, and
 * the pulp carries its whole cost — production then consumes pulp kg.
 */
export default function PulpExtractionForm({
  onClose,
  onSaved,
}: PulpExtractionFormProps) {
  const fruitsQuery = useGetSelectableRawMaterialsQuery("pulpExtraction");
  const [createPulpExtraction, { isLoading: saving }] =
    useCreatePulpExtractionMutation();

  /* a fruit is left unchosen, so staff pick one rather than saving whichever
     happened to be first in the list */
  const [values, setValues] = useState<PulpExtractionInput>(() => ({
    date: toISODate(new Date()),
    rawMaterialId: "",
    rawFruitKg: "",
    pulpKg: "",
    notes: "",
  }));
  /* hidden until the first save attempt, so a half-typed form isn't scolded */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with — e.g. more fruit than is in
     stock; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const fruits = fruitsQuery.data ?? [];
  const ready =
    !fruitsQuery.isLoading && !fruitsQuery.isError && fruits.length > 0;

  const set = <K extends keyof PulpExtractionInput>(
    key: K,
    value: PulpExtractionInput[K],
  ) => {
    setValues((v) => ({ ...v, [key]: value }));
    setIssues((i) => (i ? { ...i, fields: { ...i.fields, [key]: "" } } : i));
  };
  const errorFor = (key: keyof PulpExtractionInput) =>
    issues?.fields[key] || undefined;

  const rawKg = Number(values.rawFruitKg) || 0;
  const pulpKg = Number(values.pulpKg) || 0;
  /* only meaningful once both weights are in and make physical sense */
  const yieldPct =
    rawKg > 0 && pulpKg > 0 && pulpKg <= rawKg ? (pulpKg / rawKg) * 100 : null;
  const wasteKg = rawKg > 0 && pulpKg <= rawKg ? rawKg - pulpKg : null;

  const submit = async () => {
    if (saving) return;
    const result = validate(pulpExtractionSchema, values);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    setServerErrors([]);

    try {
      const saved = await createPulpExtraction(
        toCreatePulpExtractionRequest(result.data),
      ).unwrap();
      onSaved(saved);
    } catch (error) {
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  return (
    <Modal
      title="Extract pulp"
      subtitle="Record raw fruit pulped and the pulp it yielded"
      icon={Blender}
      onClose={onClose}
      submitLabel="Save extraction"
      onSubmit={submit}
      submitting={saving}
      submitDisabled={!ready}
    >
      {fruitsQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading form">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : fruitsQuery.isError ? (
        <ErrorState
          message="Could not load fruits."
          onRetry={() => fruitsQuery.refetch()}
        />
      ) : fruits.length === 0 ? (
        <p
          className="text-[13px]"
          style={{ fontFamily: FONT_BODY, color: C.ink600 }}
        >
          No fruits are set up for pulp extraction yet. Add a fruit raw material
          first.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Date" error={errorFor("date")}>
              <TextInput
                type="date"
                aria-label="Extraction date"
                max={toISODate(new Date())}
                value={values.date}
                onChange={(e) => set("date", e.target.value)}
              />
            </Field>
            <Field label="Fruit" error={errorFor("rawMaterialId")}>
              <Select
                aria-label="Fruit"
                value={String(values.rawMaterialId)}
                onChange={(e) => set("rawMaterialId", e.target.value)}
              >
                <option value="" disabled>
                  Choose fruit
                </option>
                {fruits.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label="Raw fruit used (kg)" error={errorFor("rawFruitKg")}>
              <TextInput
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                placeholder="0"
                aria-label="Raw fruit used in kg"
                value={String(values.rawFruitKg)}
                onChange={(e) => set("rawFruitKg", e.target.value)}
              />
            </Field>
            <Field label="Pulp extracted (kg)" error={errorFor("pulpKg")}>
              <TextInput
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                placeholder="0"
                aria-label="Pulp extracted in kg"
                value={String(values.pulpKg)}
                onChange={(e) => set("pulpKg", e.target.value)}
              />
            </Field>
          </div>

          {/* ---------- what this extraction works out to ---------- */}
          <div
            className="rounded-lg px-3 py-2.5 mb-3 sm:px-4 sm:py-3 sm:mb-4"
            style={{ background: C.surface, border: `1px solid ${C.line}` }}
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {[
                {
                  label: "Raw stock drawn",
                  value: rawKg > 0 ? `${fmtQty(rawKg)} kg` : "—",
                },
                {
                  label: "Pulp yield",
                  value: yieldPct !== null ? `${yieldPct.toFixed(1)}%` : "—",
                },
                {
                  label: "Peel & seed loss",
                  value: wasteKg !== null ? `${fmtQty(wasteKg)} kg` : "—",
                },
              ].map(({ label, value }) => (
                <div key={label}>
                  <dt
                    className="text-[10px] uppercase tracking-wide"
                    style={{ color: C.ink400 }}
                  >
                    {label}
                  </dt>
                  <dd
                    className="text-[13px] font-semibold"
                    style={{ fontFamily: FONT_MONO, color: C.ink900 }}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p
              className="text-[11px] mt-2"
              style={{ fontFamily: FONT_BODY, color: C.ink400 }}
            >
              The pulp carries the full cost of the raw fruit used, so its cost
              per kg is that fruit cost divided by the pulp weight.
            </p>
          </div>

          {/* ---------- problems from the form or from the API ---------- */}
          <FormErrors
            messages={[...(issues?.form ?? []), ...serverErrors]}
            title="This extraction cannot be saved"
          />

          <Field label="Notes (optional)" error={errorFor("notes")}>
            <textarea
              rows={2}
              maxLength={NOTES_MAX_LENGTH}
              className={inputClass}
              style={inputStyle}
              placeholder="Fruit quality, freezer, etc."
              aria-label="Extraction notes"
              value={values.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </Field>
        </>
      )}
    </Modal>
  );
}
