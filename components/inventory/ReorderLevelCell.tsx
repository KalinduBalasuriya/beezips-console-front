"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, Pencil, X } from "lucide-react";
import { getApiErrorMessages } from "../../lib/api/errors";
import type { InventoryItemDto } from "../../lib/api/types";
import { stockText } from "../../lib/inventory";
import { C, FONT_BODY, FONT_MONO } from "../../lib/theme";
import { useSetReorderLevelMutation } from "../../store/api/inventoryApi";

const iconButton =
  "inline-flex items-center justify-center rounded-lg shrink-0 h-11 w-11 disabled:opacity-50 lg:h-8 lg:w-8";

/** The level typed in, or why it can't be saved. Blank removes the level. */
function parseLevel(text: string, whole: boolean): { level: number | null } | { problem: string } {
  const value = text.trim();
  if (!value) return { level: null };
  if (whole) {
    return /^\d+$/.test(value) ? { level: Number(value) } : { problem: "Enter a whole number." };
  }
  return /^(\d+\.?\d{0,3}|\.\d{1,3})$/.test(value)
    ? { level: Number(value) }
    : { problem: "Enter a number with up to 3 decimals." };
}

/** An item's reorder level, edited in place. */
export default function ReorderLevelCell({ item }: { item: InventoryItemDto }) {
  const whole = item.itemType === "FinishedGoods";
  const [editing, setEditing] = useState(false);
  /** set once the editor has been open, so closing it returns the focus */
  const [edited, setEdited] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [save, { isLoading, error, reset }] = useSetReorderLevelMutation();
  const messageId = useId();

  const open = () => {
    setText(item.reorderLevel === null ? "" : String(item.reorderLevel));
    setProblem(null);
    reset();
    setEditing(true);
    setEdited(true);
  };
  const close = () => setEditing(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isLoading) return;
    const parsed = parseLevel(text, whole);
    if ("problem" in parsed) {
      reset();
      setProblem(parsed.problem);
      return;
    }
    setProblem(null);
    if (parsed.level === item.reorderLevel) return close();
    const result = await save({ item, reorderLevel: parsed.level });
    if (!result.error) close();
  };

  if (!editing) {
    const isSet = item.reorderLevel !== null;
    return (
      <button
        type="button"
        autoFocus={edited}
        onClick={open}
        aria-label={
          isSet
            ? `Reorder level of ${item.name}: ${stockText(item.reorderLevel ?? 0, item.unit)}. Edit`
            : `Set a reorder level for ${item.name}`
        }
        className="inline-flex items-center gap-1.5 min-h-11 min-w-11 whitespace-nowrap hover:underline lg:min-h-8"
        style={{ fontFamily: isSet ? FONT_MONO : FONT_BODY, color: isSet ? C.ink600 : C.ink400 }}
      >
        {isSet ? (
          <>
            {stockText(item.reorderLevel ?? 0, item.unit)}
            <Pencil size={11} color={C.ink400} className="shrink-0" aria-hidden />
          </>
        ) : (
          <span className="underline underline-offset-2">Set</span>
        )}
      </button>
    );
  }

  const message = problem ?? (error ? getApiErrorMessages(error).join(" ") : null);
  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && !isLoading && close()} noValidate>
      <div className="flex items-center gap-1.5">
        {/* a text field: a number field reports a typo as blank, and blank
            means "remove the level" */}
        <input
          autoFocus
          type="text"
          inputMode={whole ? "numeric" : "decimal"}
          autoComplete="off"
          value={text}
          /* not disabled, which would drop the focus */
          readOnly={isLoading}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          aria-label={`Reorder level of ${item.name}, in ${item.unit}`}
          aria-invalid={!!message}
          aria-describedby={message ? messageId : undefined}
          className="w-24 lg:w-20 min-w-0 rounded-lg px-2 h-11 text-base outline-none focus:ring-2 focus:ring-[#FFCD34] sm:text-sm lg:h-8"
          style={{
            fontFamily: FONT_MONO,
            color: C.ink900,
            background: C.surface,
            border: `1px solid ${message ? C.danger : C.line}`,
          }}
        />
        <button
          type="submit"
          disabled={isLoading}
          aria-label="Save reorder level"
          className={iconButton}
          style={{ background: C.brand }}
        >
          <Check size={15} color={C.ink900} aria-hidden />
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={close}
          aria-label="Cancel"
          className={iconButton}
          style={{ background: C.card, border: `1px solid ${C.line}` }}
        >
          <X size={15} color={C.ink600} aria-hidden />
        </button>
      </div>
      {message && (
        <p
          id={messageId}
          role="alert"
          className="mt-1 text-xs whitespace-normal max-w-56"
          style={{ color: C.danger, fontFamily: FONT_BODY }}
        >
          {message}
        </p>
      )}
    </form>
  );
}
