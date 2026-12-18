/**
 * Wire contracts of the Beezips ERP API.
 *
 * These mirror the backend DTOs exactly (camelCase, as ASP.NET serialises them)
 * and are kept apart from the UI's domain types in lib/types.ts, so a change on
 * either side is a deliberate mapping change rather than a silent drift.
 */

/** RawMaterialUnit — serialised as its name by JsonStringEnumConverter. */
export type RawMaterialUnit = "Kg" | "G" | "L" | "Ml" | "Pcs" | "Cylinder";

/** GET /flavors */
export interface FlavorDto {
  id: number;
  name: string;
}

/** RawMaterialPurpose — which form a selectable list is for. Sent as the
 *  `purpose` query parameter; ASP.NET binds enum names case-insensitively. */
export type RawMaterialPurpose = "production" | "purchase" | "pulpExtraction";

/** GET /raw-materials/selectable?purpose=… — the materials a form may offer.
 *  For `production` the API leaves out fruit, empty bottles, lids and labels,
 *  since it derives those from the batch itself; for `purchase` it lists what
 *  can be bought in. */
export interface RawMaterialDto {
  id: number;
  name: string;
  unit: RawMaterialUnit;
}

export interface ProductionRawMaterialRequest {
  rawMaterialId: number;
  quantity: number;
}

/** One material bought on a purchase. */
export interface CreatePurchaseItemRequest {
  rawMaterialId: number;
  quantity: number;
  unitPrice: number;
  /** quantity × unitPrice, rounded to cents */
  lineTotal: number;
}

/** POST /purchases — one supplier invoice with one or more materials. */
export interface CreatePurchaseRequest {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  purchaseDate: string;
  supplierName: string | null;
  invoiceNo: string | null;
  notes: string | null;
  /** sum of the items' line totals */
  totalAmount: number;
  items: CreatePurchaseItemRequest[];
}

/** One material line of a saved purchase, as GET /purchases reports it. */
export interface PurchaseItemDto {
  rawMaterialId: number;
  rawMaterialName: string;
  unit: RawMaterialUnit;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  /** how much of this lot is still in stock, after later consumption */
  remainingQuantity: number;
}

/** GET /purchases?from=yyyy-mm-dd&to=yyyy-mm-dd — one entry per purchase. */
export interface PurchaseDto {
  id: number;
  /** ISO date, yyyy-mm-dd */
  purchaseDate: string;
  supplierName: string | null;
  invoiceNo: string | null;
  notes: string | null;
  totalAmount: number;
  /** ISO date-time the record was entered */
  createdAt: string;
  items: PurchaseItemDto[];
}

export interface GetPurchasesArgs {
  from: string;
  to: string;
}

/** POST /pulp-extractions — raw fruit pulped ahead of a production day. */
export interface CreatePulpExtractionRequest {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  extractionDate: string;
  rawFruitMaterialId: number;
  rawFruitKg: number;
  pulpKg: number;
  notes: string | null;
}

/** Response of POST /pulp-extractions: what the pulp cost, in total and per kg. */
export interface PulpExtractionResultDto {
  id: number;
  /** cost of the raw fruit drawn for this extraction */
  totalCost: number;
  /** totalCost ÷ pulpKg — what production is charged per kg of pulp */
  pulpUnitCost: number;
}

/** GET /expenses/categories */
export interface ExpenseCategoryDto {
  id: number;
  name: string;
}

/** PaymentMethod — serialised as its name by JsonStringEnumConverter. */
export type ApiPaymentMethod = "Cash" | "Cheque" | "BankTransfer";

/** POST /expenses */
export interface CreateExpenseRequest {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  expenseDate: string;
  expenseCategoryId: number;
  amount: number;
  paymentMethod: ApiPaymentMethod;
  /** the cheque number for a cheque payment; null for cash or bank transfer */
  paymentReference: string | null;
  /** months the cost is spread across, 1–120 */
  spreadOverMonths: number;
  description: string | null;
  supplierName: string | null;
}

/** GET /expenses?from=yyyy-mm-dd&to=yyyy-mm-dd — one entry per expense. */
export interface ExpenseDto {
  id: number;
  /** ISO date, yyyy-mm-dd */
  expenseDate: string;
  expenseCategoryId: number;
  categoryName: string;
  description: string | null;
  supplierName: string | null;
  paymentMethod: ApiPaymentMethod;
  /** the cheque number; null for cash or bank transfer */
  paymentReference: string | null;
  amount: number;
  spreadOverMonths: number;
}

export interface GetExpensesArgs {
  from: string;
  to: string;
}

/** 201 response of POST /expenses */
export interface CreateExpenseResponse {
  expenseId: number;
}

/** POST /fixed-assets — a machine or piece of equipment bought outright. */
export interface CreateFixedAssetRequest {
  name: string;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  purchaseDate: string;
  cost: number;
  /** months the cost is written off over, 1–600 */
  usefulLifeMonths: number;
  paymentMethod: ApiPaymentMethod;
  /** required for a cheque (its number); optional otherwise */
  paymentReference: string | null;
  supplierName: string | null;
  notes: string | null;
}

/** 201 response of POST /fixed-assets */
export interface CreateFixedAssetResponse {
  fixedAssetId: number;
}

/** GET /fixed-assets/purchases?from=yyyy-mm-dd&to=yyyy-mm-dd — one entry per
 *  machine or piece of equipment bought in the window. */
export interface FixedAssetPurchaseDto {
  id: number;
  /** ISO date, yyyy-mm-dd */
  purchaseDate: string;
  name: string;
  supplierName: string | null;
  paymentMethod: ApiPaymentMethod;
  /** the cheque number for a cheque; may carry a transfer reference too */
  paymentReference: string | null;
  usefulLifeMonths: number;
  cost: number;
}

export interface GetFixedAssetPurchasesArgs {
  from: string;
  to: string;
}

/** GET /spending/summary?from=yyyy-mm-dd&to=yyyy-mm-dd — money out, by kind. */
export interface SpendingSummaryDto {
  purchases: number;
  expenses: number;
  fixedAssets: number;
  total: number;
}

export interface GetSpendingSummaryArgs {
  from: string;
  to: string;
}

/** One flavor run within a production. */
export interface CreateProductionBatchRequest {
  flavorId: number;
  smallQty: number;
  largeQty: number;
  usedFruitKg: number;
  notes?: string | null;
  rawMaterials: ProductionRawMaterialRequest[];
}

/** POST /productions */
export interface CreateProductionRequest {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  productionDate: string;
  batches: CreateProductionBatchRequest[];
}

/** 201 response of POST /productions — one production id per batch. */
export interface CreateProductionResponse {
  productionIds: number[];
}

/** A raw material drawn by a production, as GET /productions reports it. */
export interface ProductionRawMaterialDto {
  rawMaterialId: number;
  name: string;
  unit: RawMaterialUnit;
  quantity: number;
}

/** One saved production (a single flavor run) within a day. */
export interface ProductionFlavorDto {
  productionId: number;
  flavorId: number;
  flavorName: string;
  fruitKg: number;
  largeQty: number;
  smallQty: number;
  rawMaterials: ProductionRawMaterialDto[];
}

/** GET /productions?from=yyyy-mm-dd&to=yyyy-mm-dd — one entry per production
 *  day; `rawMaterials` is the day's total, `flavors` lists each production. */
export interface ProductionDayDto {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  date: string;
  fruitKg: number;
  largeQty: number;
  smallQty: number;
  totalBottles: number;
  rawMaterials: ProductionRawMaterialDto[];
  flavors: ProductionFlavorDto[];
}

/** Query arguments of GET /productions, both ends inclusive. */
export interface GetProductionsArgs {
  from: string;
  to: string;
}

/** POST /distributors — a new distributor account. */
export interface CreateDistributorRequest {
  name: string;
  phone: string | null;
  address: string | null;
  /** what the account stood at when it was brought into the system */
  openingBalance: number;
}

/** 201 response of POST /distributors */
export interface CreateDistributorResponse {
  distributorId: number;
}

/** GET /distributors — one entry per distributor. */
export interface DistributorDto {
  id: number;
  name: string;
  phone: string;
  address: string | null;
  openingBalance: number;
  isActive: boolean;
}

/** RFC 7807 problem details, as returned by the API's exception handler.
 *  `errors` is a list of messages for a validation failure (400). */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: string[] | Record<string, string[]>;
}
