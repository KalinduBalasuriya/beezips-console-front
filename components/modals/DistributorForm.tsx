import { useState } from "react";
import { UserPlus } from "lucide-react";
import {
  distributorSchema,
  validate,
  type DistributorInput,
  type FormIssues,
} from "../../lib/schemas";
import { toCreateDistributorRequest } from "../../lib/distributor";
import { getApiErrorMessages } from "../../lib/api/errors";
import { inputStyle, inputClass } from "../../lib/formStyles";
import { useCreateDistributorMutation } from "../../store/api/distributorsApi";
import Modal from "./Modal";
import Field from "../ui/Field";
import TextInput from "../ui/TextInput";
import FormErrors from "./FormErrors";

interface DistributorFormProps {
  onClose: () => void;
  /** receives the name that was saved, for the confirmation message */
  onSaved: (name: string) => void;
}

/** Adds a distributor account: name, contact details and the balance it
 *  carries over from before it was recorded here. */
export default function DistributorForm({ onClose, onSaved }: DistributorFormProps) {
  const [createDistributor, { isLoading: saving }] = useCreateDistributorMutation();

  const [values, setValues] = useState<DistributorInput>({
    name: "",
    phone: "",
    address: "",
    openingBalance: "",
  });
  /* hidden until the first save attempt, so a half-typed form isn't scolded */
  const [issues, setIssues] = useState<FormIssues | null>(null);
  /* what the API rejected the last save with; cleared on the next attempt */
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const set = <K extends keyof DistributorInput>(key: K, value: DistributorInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setIssues((i) => (i ? { ...i, fields: { ...i.fields, [key]: "" } } : i));
  };
  const errorFor = (key: keyof DistributorInput) => issues?.fields[key] || undefined;

  const submit = async () => {
    if (saving) return;
    const result = validate(distributorSchema, values);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues(null);
    setServerErrors([]);

    try {
      const request = toCreateDistributorRequest(result.data);
      await createDistributor(request).unwrap();
      /* the name comes from what was sent, not the response body, so the
         message doesn't depend on the response's shape */
      onSaved(request.name);
    } catch (error) {
      setServerErrors(
        getApiErrorMessages(error as Parameters<typeof getApiErrorMessages>[0]),
      );
    }
  };

  return (
    <Modal
      title="Add distributor"
      subtitle="Create a new distributor account"
      icon={UserPlus}
      onClose={onClose}
      submitLabel="Save distributor"
      onSubmit={submit}
      submitting={saving}
    >
      <Field label="Name" error={errorFor("name")}>
        <TextInput
          aria-label="Distributor name"
          placeholder="e.g. Silva Distributors"
          autoComplete="organization"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label="Phone (optional)" error={errorFor("phone")}>
          <TextInput
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-label="Phone number"
            placeholder="07X XXX XXXX"
            value={values.phone ?? ""}
            onChange={(e) => set("phone", e.target.value)}
          />
        </Field>
        <Field label="Opening balance (Rs)" error={errorFor("openingBalance")}>
          <TextInput
            type="number"
            step="any"
            inputMode="decimal"
            placeholder="0"
            aria-label="Opening balance in rupees"
            value={String(values.openingBalance)}
            onChange={(e) => set("openingBalance", e.target.value)}
          />
        </Field>
      </div>

      <FormErrors messages={[...(issues?.form ?? []), ...serverErrors]} title="This distributor cannot be saved" />

      <Field label="Address (optional)" error={errorFor("address")}>
        <textarea
          rows={2}
          className={inputClass}
          style={inputStyle}
          autoComplete="street-address"
          placeholder="Street, town"
          aria-label="Address"
          value={values.address ?? ""}
          onChange={(e) => set("address", e.target.value)}
        />
      </Field>
    </Modal>
  );
}
