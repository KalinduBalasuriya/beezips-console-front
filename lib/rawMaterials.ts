import type { RawMaterialUnit } from "./api/types";

/** How each API unit reads beside a quantity. */
export const UNIT_LABEL: Record<RawMaterialUnit, string> = {
  Kg: "kg",
  G: "g",
  L: "L",
  Ml: "ml",
  Pcs: "pcs",
  Cylinder: "cylinders",
};
