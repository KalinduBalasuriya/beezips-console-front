"use client";

import { Plus } from "lucide-react";
import { useModals } from "../layout/AppShell";
import { C, FONT_BODY } from "../../lib/theme";

/** Opens the shared Add Distributor dialog. */
export default function AddDistributorButton() {
  const { open } = useModals();

  return (
    <button
      type="button"
      onClick={() => open("distributor")}
      className="flex items-center justify-center gap-2 rounded-lg px-4 py-2 min-h-11 text-[13px] sm:text-sm font-semibold w-full sm:w-auto self-stretch sm:self-auto shrink-0 transition-transform active:scale-[0.98]"
      style={{ fontFamily: FONT_BODY, color: C.ink900, background: C.brand }}
    >
      <Plus size={15} aria-hidden /> Add distributor
    </button>
  );
}
