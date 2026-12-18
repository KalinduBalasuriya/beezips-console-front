import { z } from "zod";
import { DISTRIBUTORS } from "../data/mockData";
import { bottlesByFlavor, finishedItemName, finishedStockFor } from "./issue";
import { toISODate } from "./period";
import type { BottleSize, PaymentMethod } from "./types";

/**
 * Validation for every Quick Action form.
 *
 * The schemas live here rather than in the components so the rules are stated
 * once, are readable end to end, and can be exercised without mounting a form.
 * Inputs arrive as strings from the DOM, so the numeric fields coerce and are
 * rejected together for blank, non-numeric, zero and negative values — one
 * message per field rather than a different one per failure mode.
 */

/* ---------- option lists, shared with the selects that render them ---------- */

export const PAYMENT_METHODS = ["Cash", "Bank transfer", "Cheque"] as const;

/* compile-time guard: this list must stay in step with the domain type, so a
   rename in types.ts fails the build here rather than silently drifting */
const _methods: readonly PaymentMethod[] = PAYMENT_METHODS;
void _methods;

/* ---------- reusable field rules ---------- */

/** A number typed into an input: blank, non-numeric, zero and negative all
 *  fail with the same message, because to the user they are one mistake. */
const positiveNumber = (message: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? Number.NaN : Number(v)))
    .refine((n) => Number.isFinite(n) && n > 0, message);

/** As above, but must also be a whole number — you cannot bottle half a bottle. */
const positiveCount = (message: string) =>
  positiveNumber(message).refine(Number.isInteger, "Enter a whole number.");

/** A bottle count that may be left blank (read as 0); anything typed must
 *  still be a whole, non-negative number. */
const optionalCount = (message: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? 0 : Number(v)))
    .refine((n) => Number.isFinite(n) && n >= 0, message)
    .refine(Number.isInteger, "Enter a whole number.");

const requiredText = (message: string) => z.string().trim().min(1, message);

/** A record chosen from a select whose option values are API ids. The DOM
 *  hands back a string; an empty one means nothing was picked. */
const selectedId = (message: string) =>
  z
    .union([z.string(), z.number()])
    .transform(Number)
    .refine((id) => Number.isInteger(id) && id > 0, message);

/** A business date: present, well formed, and never in the future — the
 *  dashboard's period rule excludes future records, so accepting one here
 *  would create a row no report could ever show. */
const businessDate = z
  .string()
  .min(1, "Choose a date.")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
  .refine((v) => v <= toISODate(new Date()), "The date cannot be in the future.");

/* ---------- bottle lines, shared by Issue Stock and Record Payment ---------- */

/** One flavor at one bottle size: "200 Tamarind small bottles". Both forms
 *  describe their quantities this way, going out and coming back. */
const bottleLine = (message: string) =>
  z.object({
    flavor: requiredText("Choose a flavor."),
    bottleSize: z.enum(["LARGE", "SMALL"], { message: "Choose a bottle size." }),
    bottles: positiveCount(message),
  });

/** A per-bottle rate. Only required for a size the form actually contains, so
 *  it is parsed here and judged in each schema's refinement. Blank lands on 0,
 *  which reads correctly for a size with no lines and still fails the check for
 *  one that has them. */
const rate = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? 0 : Number(v)));

/** The two sizes, with the wording each message needs. `label` reads
 *  mid-sentence ("per large bottle"), `sizeLabel` in parentheses ("(Large)")
 *  the way Inventory labels a row. */
const SIZE_RULES = [
  { size: "LARGE" as BottleSize, label: "large", sizeLabel: "Large", rateKey: "largePrice" },
  { size: "SMALL" as BottleSize, label: "small", sizeLabel: "Small", rateKey: "smallPrice" },
] as const;

/* ---------- Add production ---------- */

/**
 * Mirrors the API's own rules (CreateProductionRequestValidator) so staff see
 * a mistake beside the input that caused it, before a round trip. The API
 * remains the authority: it re-checks all of this, and also that every flavor
 * and material exists and is still in use.
 */
export const NOTES_MAX_LENGTH = 500;

export const productionSchema = z
  .object({
    date: businessDate,
    rows: z
      .array(
        z
          .object({
            flavorId: selectedId("Choose a flavor."),
            kg: positiveNumber("Enter the fruit used, in kg."),
            largeBottles: optionalCount("Enter the large bottles produced."),
            smallBottles: optionalCount("Enter the small bottles produced."),
            materials: z.array(
              z.object({
                rawMaterialId: selectedId("Choose a raw material."),
                quantity: positiveNumber("Enter the quantity used."),
              }),
            ),
          })
          .refine((row) => row.largeBottles > 0 || row.smallBottles > 0, {
            path: ["largeBottles"],
            message: "Enter the large or small bottles produced.",
          }),
      )
      .min(1, "Add at least one flavor."),
    notes: z
      .string()
      .max(NOTES_MAX_LENGTH, `Notes can't be longer than ${NOTES_MAX_LENGTH} characters.`)
      .optional(),
  })
  .superRefine((batch, ctx) => {
    /* one row already carries both sizes, so the same flavor twice would
       double-count one run */
    const seenRows = new Set<number>();
    batch.rows.forEach((row, index) => {
      if (seenRows.has(row.flavorId)) {
        ctx.addIssue({
          code: "custom",
          path: ["rows", index, "flavorId"],
          message: "This flavor is already listed — combine the rows.",
        });
      }
      seenRows.add(row.flavorId);

      /* materials belong to their flavor's run, so a repeat only matters
         within the same row */
      const seenMaterials = new Set<number>();
      row.materials.forEach((m, materialIndex) => {
        if (seenMaterials.has(m.rawMaterialId)) {
          ctx.addIssue({
            code: "custom",
            path: ["rows", index, "materials", materialIndex, "rawMaterialId"],
            message: "This material is already listed for this flavor.",
          });
        }
        seenMaterials.add(m.rawMaterialId);
      });
    });
  });

export type ProductionInput = z.input<typeof productionSchema>;
export type ProductionOutput = z.output<typeof productionSchema>;

/* ---------- Add expense ---------- */

export const EXPENSE_REFERENCE_MAX_LENGTH = 50;
export const EXPENSE_DESCRIPTION_MAX_LENGTH = 200;
export const EXPENSE_SUPPLIER_MAX_LENGTH = 100;
export const EXPENSE_SPREAD_MAX_MONTHS = 120;

/**
 * Mirrors the API's own rules (ExpenseService.CreateAsync) so staff see a
 * mistake beside the input that caused it, before a round trip. The API
 * remains the authority and also checks the category is still active.
 */
export const expenseSchema = z
  .object({
    date: businessDate,
    /* a category from GET /expenses/categories */
    categoryId: selectedId("Choose a category."),
    amount: positiveNumber("Enter the amount.").refine(
      /* toFixed rather than n * 100, which misjudges e.g. 0.29 (28.999…) */
      (n) => Number(n.toFixed(2)) === n,
      "Enter the amount to at most 2 decimal places.",
    ),
    method: z.enum(PAYMENT_METHODS, { message: "Choose a payment method." }),
    /* the cheque number — only asked for, and required, when paying by cheque */
    reference: z
      .string()
      .trim()
      .max(
        EXPENSE_REFERENCE_MAX_LENGTH,
        `The reference can't be longer than ${EXPENSE_REFERENCE_MAX_LENGTH} characters.`,
      ),
    /* how many months the cost is spread across, e.g. a year's rent paid at
       once is 12; an ordinary monthly bill is 1 */
    spreadOverMonths: positiveCount(
      `Enter the months to spread this over, from 1 to ${EXPENSE_SPREAD_MAX_MONTHS}.`,
    ).refine(
      (n) => n <= EXPENSE_SPREAD_MAX_MONTHS,
      `Enter the months to spread this over, from 1 to ${EXPENSE_SPREAD_MAX_MONTHS}.`,
    ),
    description: z
      .string()
      .trim()
      .max(
        EXPENSE_DESCRIPTION_MAX_LENGTH,
        `The description can't be longer than ${EXPENSE_DESCRIPTION_MAX_LENGTH} characters.`,
      ),
    supplierName: z
      .string()
      .trim()
      .max(
        EXPENSE_SUPPLIER_MAX_LENGTH,
        `The supplier name can't be longer than ${EXPENSE_SUPPLIER_MAX_LENGTH} characters.`,
      ),
  })
  .superRefine((expense, ctx) => {
    if (expense.method === "Cheque" && !expense.reference) {
      ctx.addIssue({
        code: "custom",
        path: ["reference"],
        message: "Enter the cheque number for a cheque payment.",
      });
    }
  });

export type ExpenseInput = z.input<typeof expenseSchema>;
export type ExpenseOutput = z.output<typeof expenseSchema>;

/* ---------- Record distributor payment ---------- */

/**
 * A payment settles for stock already taken, and the bottles that came back
 * with it are recorded here — per flavor and size, credited at a rate per size.
 * Returns are optional: a distributor may arrive with money and nothing else.
 */
export const incomeSchema = z
  .object({
    date: businessDate,
    distributorId: z.coerce
      .number()
      .refine((id) => DISTRIBUTORS.some((d) => d.id === id), "Choose a distributor."),
    amount: positiveNumber("Enter the amount received."),
    returns: z.array(bottleLine("Enter the bottles returned.")),
    largePrice: rate,
    smallPrice: rate,
    method: z.enum(PAYMENT_METHODS, { message: "Choose a payment method." }),
    reference: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((payment, ctx) => {
    /* the same flavor at the same size twice would double-count the credit */
    const seen = new Set<string>();
    payment.returns.forEach((line, index) => {
      const key = `${line.flavor}__${line.bottleSize}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["returns", index, "flavor"],
          message: `${line.flavor} (${line.bottleSize === "LARGE" ? "Large" : "Small"}) is already listed — combine the rows.`,
        });
      }
      seen.add(key);
    });

    /* the rate is per size, so one blank rate invalidates every line of it.
       What a distributor is holding is deliberately not checked: bottles come
       back before the paperwork catches up, and staff must be able to record
       what physically arrived. */
    for (const group of SIZE_RULES) {
      if (!payment.returns.some((line) => line.bottleSize === group.size)) continue;

      if (!(Number.isFinite(payment[group.rateKey]) && payment[group.rateKey] > 0)) {
        ctx.addIssue({
          code: "custom",
          path: [group.rateKey],
          message: `Enter the rate per ${group.label} bottle.`,
        });
      }
    }
  });

export type IncomeInput = z.input<typeof incomeSchema>;

/* ---------- Add purchase ---------- */

/**
 * One supplier invoice: the date, supplier, invoice number and notes are
 * shared, and each line is one
 * material bought on it — so a single delivery of bottles, lids and sugar is
 * recorded once rather than as three separate purchases. Mirrors the body of
 * POST /purchases (see lib/purchase.ts).
 */
export const purchaseSchema = z
  .object({
    date: businessDate,
    supplier: requiredText("Enter the supplier."),
    invoice: z.string().optional(),
    items: z
      .array(
        /* the unit comes with the material (GET /raw-materials/selectable
           ?purpose=purchase), so a line only says which, how much and at what price */
        z.object({
          rawMaterialId: selectedId("Choose a raw material."),
          quantity: positiveNumber("Enter the quantity."),
          unitPrice: positiveNumber("Enter the unit price."),
        }),
      )
      .min(1, "Add at least one material."),
    notes: z.string().optional(),
  })
  .superRefine((purchase, ctx) => {
    /* the same material twice on one invoice would double-count its stock */
    const seen = new Set<number>();
    purchase.items.forEach((item, index) => {
      if (seen.has(item.rawMaterialId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "rawMaterialId"],
          message: "This material is already listed — combine the lines.",
        });
      }
      seen.add(item.rawMaterialId);
    });
  });

export type PurchaseInput = z.input<typeof purchaseSchema>;
export type PurchaseOutput = z.output<typeof purchaseSchema>;
export type PurchaseItemInput = PurchaseInput["items"][number];

/* ---------- Machinery & equipment (fixed asset) purchase ---------- */

export const FIXED_ASSET_NAME_MAX_LENGTH = 100;
export const FIXED_ASSET_SUPPLIER_MAX_LENGTH = 100;
export const FIXED_ASSET_REFERENCE_MAX_LENGTH = 50;
export const FIXED_ASSET_NOTES_MAX_LENGTH = 500;
export const FIXED_ASSET_MAX_LIFE_MONTHS = 600;

/**
 * A machine or piece of equipment bought outright. It is not stock: its cost
 * is written off evenly across its useful life rather than charged at once.
 * Mirrors the API's own rules (CreateFixedAssetRequestValidator) so staff see
 * a mistake beside the input that caused it, before a round trip.
 */
export const fixedAssetSchema = z
  .object({
    date: businessDate,
    name: requiredText("Enter the asset name.").max(
      FIXED_ASSET_NAME_MAX_LENGTH,
      `The asset name can't be longer than ${FIXED_ASSET_NAME_MAX_LENGTH} characters.`,
    ),
    supplierName: z
      .string()
      .trim()
      .max(
        FIXED_ASSET_SUPPLIER_MAX_LENGTH,
        `The supplier name can't be longer than ${FIXED_ASSET_SUPPLIER_MAX_LENGTH} characters.`,
      ),
    cost: positiveNumber("Enter the cost.").refine(
      /* toFixed rather than n * 100, which misjudges e.g. 0.29 (28.999…) */
      (n) => Number(n.toFixed(2)) === n,
      "Enter the cost to at most 2 decimal places.",
    ),
    usefulLifeMonths: positiveCount(
      `Enter the useful life, from 1 to ${FIXED_ASSET_MAX_LIFE_MONTHS} months.`,
    ).refine(
      (n) => n <= FIXED_ASSET_MAX_LIFE_MONTHS,
      `Enter the useful life, from 1 to ${FIXED_ASSET_MAX_LIFE_MONTHS} months.`,
    ),
    method: z.enum(PAYMENT_METHODS, { message: "Choose a payment method." }),
    /* optional for cash or a transfer; a cheque must carry its number */
    reference: z
      .string()
      .trim()
      .max(
        FIXED_ASSET_REFERENCE_MAX_LENGTH,
        `The reference can't be longer than ${FIXED_ASSET_REFERENCE_MAX_LENGTH} characters.`,
      ),
    notes: z
      .string()
      .trim()
      .max(
        FIXED_ASSET_NOTES_MAX_LENGTH,
        `Notes can't be longer than ${FIXED_ASSET_NOTES_MAX_LENGTH} characters.`,
      ),
  })
  .superRefine((asset, ctx) => {
    if (asset.method === "Cheque" && !asset.reference) {
      ctx.addIssue({
        code: "custom",
        path: ["reference"],
        message: "Enter the cheque number for a cheque payment.",
      });
    }
  });

export type FixedAssetInput = z.input<typeof fixedAssetSchema>;
export type FixedAssetOutput = z.output<typeof fixedAssetSchema>;

/* ---------- Pulp extraction ---------- */

/**
 * Raw fruit is not used in production directly: it is pulped first, and the
 * pulp is what production consumes. One extraction draws `rawFruitKg` of the
 * fruit's raw stock down and yields `pulpKg` of pulp, which carries the whole
 * cost of the fruit it came from — so the pulp's per-kg cost is that fruit
 * cost divided by `pulpKg`.
 */
export const pulpExtractionSchema = z
  .object({
    date: businessDate,
    /* a fruit from GET /raw-materials/selectable?purpose=pulpExtraction */
    rawMaterialId: selectedId("Choose a fruit."),
    rawFruitKg: positiveNumber("Enter the raw fruit weight, in kg."),
    pulpKg: positiveNumber("Enter the pulp weight, in kg."),
    notes: z
      .string()
      .max(NOTES_MAX_LENGTH, `Notes can't be longer than ${NOTES_MAX_LENGTH} characters.`)
      .optional(),
  })
  .refine((x) => x.pulpKg <= x.rawFruitKg, {
    path: ["pulpKg"],
    message: "Pulp can't weigh more than the fruit it came from.",
  });

export type PulpExtractionInput = z.input<typeof pulpExtractionSchema>;
export type PulpExtractionOutput = z.output<typeof pulpExtractionSchema>;

/* ---------- Issue stock to a distributor ---------- */

export const issueSchema = z
  .object({
    date: businessDate,
    distributorId: z.coerce
      .number()
      .refine((id) => DISTRIBUTORS.some((d) => d.id === id), "Choose a distributor."),
    rows: z.array(bottleLine("Enter the bottles issued.")),
    largePrice: rate,
    smallPrice: rate,
    notes: z.string().optional(),
  })
  .superRefine((issue, ctx) => {
    /* whole-form rather than field-level: with no rows there is no row for the
       message to sit under */
    if (issue.rows.length === 0) {
      ctx.addIssue({ code: "custom", message: "Add at least one flavor." });
    }

    /* the same flavor at the same size twice would double-count the issue */
    const seen = new Set<string>();
    issue.rows.forEach((row, index) => {
      const key = `${row.flavor}__${row.bottleSize}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["rows", index, "flavor"],
          message: `${row.flavor} (${row.bottleSize === "LARGE" ? "Large" : "Small"}) is already listed — combine the rows.`,
        });
      }
      seen.add(key);
    });

    for (const group of SIZE_RULES) {
      /* an issue of small bottles alone is complete without a large rate */
      const required = bottlesByFlavor(
        issue.rows.map((r) => ({
          flavor: r.flavor,
          bottleSize: r.bottleSize,
          bottles: String(r.bottles),
        })),
        group.size,
      );
      if (required.size === 0) continue;

      /* the rate is per size, so one blank rate invalidates every row of it */
      if (!(Number.isFinite(issue[group.rateKey]) && issue[group.rateKey] > 0)) {
        ctx.addIssue({
          code: "custom",
          path: [group.rateKey],
          message: `Enter the rate per ${group.label} bottle.`,
        });
      }

      /* stock check — you cannot issue bottles that were never bottled */
      for (const [flavor, needed] of required) {
        if (needed <= 0) continue;
        const item = finishedStockFor(flavor, group.size);
        if (!item) {
          ctx.addIssue({
            code: "custom",
            message: `${finishedItemName(flavor)} (${group.sizeLabel}) is not in the inventory register.`,
          });
          continue;
        }
        if (needed > item.qty) {
          ctx.addIssue({
            code: "custom",
            message: `Not enough ${item.name} (${group.sizeLabel}): ${needed.toLocaleString()} bottles needed, ${item.qty.toLocaleString()} in stock.`,
          });
        }
      }
    }
  });

export type IssueInput = z.input<typeof issueSchema>;

/* ---------- Add distributor ---------- */

export const distributorSchema = z.object({
  name: requiredText("Enter the distributor's name."),
  phone: z.string().optional(),
  address: z.string().optional(),
  /* left blank, the account opens at zero */
  openingBalance: z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? 0 : Number(v)))
    .refine(Number.isFinite, "Enter the opening balance as a number."),
});

export type DistributorInput = z.input<typeof distributorSchema>;
export type DistributorOutput = z.output<typeof distributorSchema>;

/* ---------- turning a ZodError into something a form can render ---------- */

export interface FormIssues {
  /** keyed by dot path, e.g. `amount` or `rows.1.bottles` */
  fields: Record<string, string>;
  /** issues that belong to the whole form rather than one input */
  form: string[];
}

/** First message per field wins — showing three complaints about one input at
 *  once is noise, and fixing the first usually clears the rest. */
export function collectIssues(error: z.ZodError): FormIssues {
  const fields: Record<string, string> = {};
  const form: string[] = [];

  for (const issue of error.issues) {
    if (issue.path.length === 0) {
      if (!form.includes(issue.message)) form.push(issue.message);
      continue;
    }
    const key = issue.path.join(".");
    if (!(key in fields)) fields[key] = issue.message;
  }
  return { fields, form };
}

/** Validates and returns either the parsed value or renderable issues. */
export function validate<S extends z.ZodType>(
  schema: S,
  value: unknown,
): { ok: true; data: z.output<S> } | { ok: false; issues: FormIssues } {
  const result = schema.safeParse(value);
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, issues: collectIssues(result.error) };
}
