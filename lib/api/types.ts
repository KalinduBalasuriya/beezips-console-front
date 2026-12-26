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
  /** where the account stood before the system; not the current balance */
  openingBalance: number;
  isActive: boolean;
  /** current balance: positive when the distributor owes us */
  balance: number;
  status: "Due" | "Excess" | "Settled";
}

/** GET /distributors/{id}/account?asOf=yyyy-mm-dd */
export interface GetDistributorAccountArgs {
  distributorId: number;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  asOf: string;
}

/** Response of GET /distributors/{id}/account: where the account stands on
 *  `asOf`. Unlike the app's balances (lib/balance.ts), the API's balance is
 *  positive when the distributor owes us. */
export interface DistributorAccountDto {
  distributorId: number;
  name: string;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  asOf: string;
  openingBalance: number;
  totalIssued: number;
  totalPaid: number;
  totalEmpties: number;
  /** unsold + expired */
  totalReturns: number;
  /** good bottles that went back into our stock */
  totalUnsoldReturns: number;
  /** damaged or expired bottles, written off */
  totalExpiredReturns: number;
  balance: number;
  status: "Due" | "Excess" | "Settled";
  /** small-bottle unit price of the last issue up to `asOf`; null if none */
  lastSmallUnitPrice: number | null;
  /** large-bottle unit price of the last issue up to `asOf`; null if none */
  lastLargeUnitPrice: number | null;
}

/** GET /distributors/{id}/statement?from=yyyy-mm-dd&to=yyyy-mm-dd; either end
 *  may be left out, and leaving out both gives the full history */
export interface GetDistributorStatementArgs {
  distributorId: number;
  from?: string;
  to?: string;
}

/** One item behind a statement entry: bottles of a flavor, empties, or a payment. */
export interface StatementLineDto {
  kind: "Issued" | "Unsold" | "Expired" | "Empty" | "Payment";
  flavorName: string | null;
  /** "Small" / "Large", in whatever case the API sends */
  bottleSize: string | null;
  quantity: number | null;
  unitPrice: number | null;
  /** e.g. "Cash", "Cheque", "BankTransfer" */
  paymentMethod: string | null;
  reference: string | null;
  amount: number;
}

/** One stock issue or one income on a distributor's statement. */
export interface StatementEntryDto {
  /** ISO date, yyyy-mm-dd (DateOnly) */
  date: string;
  type: "Issue" | "Income";
  /** the issue's or income's id; unique only within its type */
  referenceId: number;
  notes: string | null;
  issuedSmall: number;
  issuedLarge: number;
  issued: number;
  unsoldSmall: number;
  unsoldLarge: number;
  unsoldReturned: number;
  expiredSmall: number;
  expiredLarge: number;
  expiredReturned: number;
  paid: number;
  emptySmall: number;
  emptyLarge: number;
  empties: number;
  /** positive for an issue, negative for an income */
  change: number;
  /** running balance after this entry; positive when the distributor owes us */
  balanceAfter: number;
  lines: StatementLineDto[];
}

/** Response of GET /distributors/{id}/statement. Balances are positive when
 *  the distributor owes us. */
export interface DistributorStatementDto {
  distributorId: number;
  name: string;
  from: string | null;
  to: string | null;
  balanceAtStart: number;
  balanceAtEnd: number;
  issueCount: number;
  returnCount: number;
  paymentCount: number;
  totals: {
    issued: number;
    issuedSmall: number;
    issuedLarge: number;
    unsoldReturned: number;
    unsoldSmall: number;
    unsoldLarge: number;
    expiredReturned: number;
    expiredSmall: number;
    expiredLarge: number;
    paid: number;
    empties: number;
    emptySmall: number;
    emptyLarge: number;
  };
  /** oldest first */
  entries: StatementEntryDto[];
}

/** GET /sales-distribution?from=yyyy-mm-dd&to=yyyy-mm-dd; both are required */
export interface GetSalesDistributionArgs {
  from: string;
  to: string;
}

/** Bottles of one flavor at one size. */
export interface FlavorCountDto {
  flavorId: number;
  flavorName: string;
  issued: number;
  /** unsold + expired */
  returned: number;
  /** issued − returned; negative when more came back than went out in the range */
  net: number;
}

/** Bottles of one size, with the flavors behind them. */
export interface BottleSummaryDto {
  issued: number;
  returned: number;
  net: number;
  byFlavor: FlavorCountDto[];
}

export interface SalesDistributionRowDto {
  distributorId: number;
  name: string;
  issueCount: number;
  returnCount: number;
  large: BottleSummaryDto;
  small: BottleSummaryDto;
  issuedValue: number;
  returnedValue: number;
  valueAfterReturns: number;
  /** on the range's last day; positive when the distributor owes us */
  balance: number;
  status: "Due" | "Excess" | "Settled";
}

/** Response of GET /sales-distribution. The totals cover every distributor. */
export interface SalesDistributionDto {
  from: string;
  to: string;
  distributorCount: number;
  large: BottleSummaryDto;
  small: BottleSummaryDto;
  totalBottles: number;
  valueAfterReturns: number;
  /** only distributors with an issue or return in the range */
  distributors: SalesDistributionRowDto[];
}

/** GET /incomes?from=yyyy-mm-dd&to=yyyy-mm-dd; without dates, every income */
export interface GetIncomesArgs {
  from?: string;
  to?: string;
}

/** One payment within an income. */
export interface IncomePaymentLineDto {
  /** e.g. "Cash", "Cheque", "BankTransfer" */
  paymentMethod: string;
  amount: number;
  reference: string | null;
}

export interface IncomeListItemDto {
  incomeId: number;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  incomeDate: string;
  distributorId: number;
  distributorName: string;
  methods: string[];
  /** cheque and bank references; empty when there are none */
  references: string[];
  /** money only: returned and empty bottles are not in it */
  amount: number;
  payments: IncomePaymentLineDto[];
  notes: string | null;
}

/** Response of GET /incomes. */
export interface IncomeListDto {
  from: string | null;
  to: string | null;
  count: number;
  totalCollected: number;
  /** newest first */
  items: IncomeListItemDto[];
}

/** GET /cost-reports/monthly?year=2026&month=12 */
export interface GetMonthlyCostReportArgs {
  year: number;
  /** 1–12 */
  month: number;
}

/** One cost within a group, e.g. "Sugar" under "Materials used". */
export interface CostLineDto {
  name: string;
  amount: number;
  /** share of the month's total cost, 0–100 */
  percentage: number;
}

/** A group of costs, e.g. "Materials used", "Expenses", "Depreciation". */
export interface CostGroupDto {
  name: string;
  amount: number;
  /** share of the month's total cost, 0–100 */
  percentage: number;
  lines: CostLineDto[];
}

/** Response of GET /cost-reports/monthly: where the month's money went. */
export interface MonthlyCostReportDto {
  year: number;
  month: number;
  totalCost: number;
  groups: CostGroupDto[];
}

/** GET /profit-and-loss/monthly?year=2026&month=12 */
export interface GetMonthlyProfitAndLossArgs {
  year: number;
  /** 1–12 */
  month: number;
}

/** A bottle size as the API spells it (the BottleSize enum); either casing
 *  may arrive. */
export type ApiBottleSize = "Small" | "Large" | "SMALL" | "LARGE";

/** What came in during the month, and what it paid for. Payments settle the
 *  oldest debt first: balances from before the system, then unpaid bottles
 *  (which become sales); anything over is an advance. */
export interface CashCollectedDto {
  /** cash + cheque + bank transfer */
  payments: number;
  /** empty bottles handed over, which count as collected */
  emptiesValue: number;
  /** payments + emptiesValue */
  total: number;
  /** paid for bottles: becomes sales */
  forBottles: number;
  /** old debts from before the system: cash, not profit */
  fromOldBalances: number;
  /** extra money held until bottles are issued: not profit yet */
  advancesReceived: number;
}

/**
 * How one distributor's balance changed this month. Balances are positive
 * when they owe us (Due), negative when we owe them (Excess), 0 when Settled:
 * balanceAtStart + issued − unsoldReturned − expiredReturned − paid − empties
 * = balanceAtEnd.
 */
export interface DistributorBalanceLineDto {
  distributorId: number;
  name: string;
  balanceAtStart: number;
  issued: number;
  issuedBottles: number;
  unsoldReturned: number;
  unsoldBottles: number;
  expiredReturned: number;
  expiredBottles: number;
  /** cash + cheque + bank transfer */
  paid: number;
  /** empty bottles handed over */
  empties: number;
  balanceAtEnd: number;
}

/** Profit made from one distributor this month (paid-for bottles only). */
export interface DistributorProfitLineDto {
  distributorId: number;
  name: string;
  sales: number;
  costOfBottlesSold: number;
  expiredLoss: number;
  grossProfit: number;
}

/** One flavor at one size. An estimate: payments are not for a specific
 *  product, so they are split by each distributor's recent issue mix. */
export interface ProductProfitLineDto {
  flavorId: number;
  flavorName: string;
  bottleSize: ApiBottleSize;
  sales: number;
  costOfBottlesSold: number;
  expiredLoss: number;
  grossProfit: number;
}

/**
 * Response of GET /profit-and-loss/monthly, on a revenue (payment) basis: a
 * sale is counted when bottles have been issued AND paid for, in the month
 * the second happens. Issuing alone shows only in `valueIssued`.
 */
export interface MonthlyProfitAndLossDto {
  year: number;
  month: number;
  cashCollected: CashCollectedDto;
  sales: number;
  costOfBottlesSold: number;
  /** what the expired bottles returned cost to make */
  expiredLoss: number;
  grossProfit: number;
  /** % of sales */
  grossMarginPercent: number;
  expenses: CostGroupDto;
  depreciation: CostGroupDto;
  /** expenses + depreciation */
  totalOverheads: number;
  netProfit: number;
  /** % of sales; negative for a loss */
  netMarginPercent: number;
  /** information only: issued stock becomes a sale when it is paid for */
  valueIssued: number;
  /** all distributors, at month end */
  advancesHeld: number;
  /** at month end */
  totalOwedByDistributors: number;
  distributorBalances: DistributorBalanceLineDto[];
  profitByDistributor: DistributorProfitLineDto[];
  /** estimated split */
  byProduct: ProductProfitLineDto[];
}

/** One flavor on a stock issue, both sizes together. */
export interface CreateStockIssueFlavorRequest {
  flavorId: number;
  smallQty: number;
  largeQty: number;
}

/** POST /stock-issues — bottles leaving the store for a distributor. */
export interface CreateStockIssueRequest {
  distributorId: number;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  issueDate: string;
  smallUnitPrice: number;
  largeUnitPrice: number;
  notes: string | null;
  /** small bottles × small rate + large bottles × large rate */
  totalAmount: number;
  flavors: CreateStockIssueFlavorRequest[];
}

/** Response of POST /stock-issues. */
export interface StockIssueResultDto {
  id: number;
  /** what the distributor is charged for the issue */
  totalAmount: number;
  /** what the issued bottles cost to produce */
  costOfBottles: number;
}

/** One payment within an income. */
export interface CreateIncomePaymentRequest {
  paymentMethod: ApiPaymentMethod;
  amount: number;
  paymentReference: string | null;
}

/** Why filled bottles came back. UNSOLD: good bottles that go back into
 *  finished stock. EXPIRED: expired, damaged or otherwise faulty, written off.
 *  Both are credited at the distributor's last issue price for the size. */
export type ReturnCondition = "UNSOLD" | "EXPIRED";

/** Filled bottles of one flavor brought back in one condition, both sizes
 *  together. A flavor may appear once per condition, never twice in one;
 *  the quantities cannot both be 0. */
export interface CreateIncomeReturnRequest {
  flavorId: number;
  condition: ReturnCondition;
  smallQty: number;
  largeQty: number;
}

/** POST /incomes — what a distributor settled with: payments, returned
 *  bottles and empties. */
export interface CreateIncomeRequest {
  distributorId: number;
  /** ISO date, yyyy-mm-dd (DateOnly) */
  incomeDate: string;
  notes: string | null;
  payments: CreateIncomePaymentRequest[];
  emptySmallQty: number;
  emptySmallUnitPrice: number;
  emptyLargeQty: number;
  emptyLargeUnitPrice: number;
  returnedBottles: CreateIncomeReturnRequest[];
  /** payments + empties at their rates + returned bottles at the last unit
   *  price they were issued at (from GET /distributors/{id}/account) */
  totalCredit: number;
}

/** Response of POST /incomes. */
export interface IncomeResultDto {
  id: number;
  totalCredit: number;
}

/** One flavor's share of a bottle count. */
export interface FlavorSizeCountDto {
  flavorId: number;
  flavorName: string;
  large: number;
  small: number;
  total: number;
}

/** A bottle count by size, and the flavors behind it. */
export interface SizeCountDto {
  large: number;
  small: number;
  total: number;
  /** sorted by total, highest first */
  byFlavor: FlavorSizeCountDto[];
}

/** GET /dashboard/summary — the dashboard's stat cards, current month to date. */
export interface DashboardSummaryDto {
  year: number;
  /** 1–12 */
  month: number;
  /** ISO yyyy-mm-dd, first day of the month */
  from: string;
  /** ISO yyyy-mm-dd, today */
  to: string;
  bottlesProduced: SizeCountDto;
  /** issued − returned (unsold + expired); can be negative */
  bottlesSold: SizeCountDto;
  /** right now, whatever the month */
  finishedBottlesInStock: SizeCountDto;
  /** cash + cheque + bank transfer */
  cashCollected: number;
  /** purchases + expenses + fixed assets */
  spendings: number;
  /** net profit from the month's profit and loss; negative for a loss */
  profitOrLoss: number;
}

/** Why a bottle came back; either casing may arrive. */
export type ReturnedBottleCondition = "Unsold" | "Expired" | "UNSOLD" | "EXPIRED";

/** GET /returned-bottles; every filter is optional, and leaving one out means
 *  all time, both conditions or all distributors. */
export interface GetReturnedBottlesArgs {
  /** ISO yyyy-mm-dd, inclusive */
  from?: string;
  /** ISO yyyy-mm-dd, inclusive */
  to?: string;
  condition?: "Unsold" | "Expired";
  distributorId?: number;
}

export interface ReturnedBottlesByFlavorDto {
  flavorId: number;
  flavorName: string;
  smallBottles: number;
  largeBottles: number;
  totalBottles: number;
  value: number;
}

export interface ReturnedBottleRowDto {
  incomeId: number;
  /** ISO yyyy-mm-dd */
  date: string;
  distributorId: number;
  distributorName: string;
  flavorId: number;
  flavorName: string;
  bottleSize: ApiBottleSize;
  condition: ReturnedBottleCondition;
  quantity: number;
  unitPrice: number;
  /** credit given: quantity × the distributor's last issue price */
  value: number;
  /** the income's notes */
  notes: string | null;
}

/** Response of GET /returned-bottles; the totals cover every row. */
export interface ReturnedBottlesReportDto {
  from: string | null;
  to: string | null;
  condition: ReturnedBottleCondition | null;
  distributorId: number | null;
  smallBottles: number;
  largeBottles: number;
  totalBottles: number;
  totalValue: number;
  byFlavor: ReturnedBottlesByFlavorDto[];
  /** newest first */
  rows: ReturnedBottleRowDto[];
}

export type BottleMovementType = "Issued" | "Returned";

/** GET /bottle-movements; every filter is optional, the API does the paging. */
export interface GetBottleMovementsArgs {
  /** ISO yyyy-mm-dd, inclusive */
  from?: string;
  /** ISO yyyy-mm-dd, inclusive */
  to?: string;
  type?: BottleMovementType;
  distributorId?: number;
  page: number;
  /** 1–100 */
  pageSize: number;
}

export interface BottleMovementFlavorDto {
  flavorId: number;
  flavorName: string;
  quantity: number;
  /** returns only */
  unsold: number;
  /** returns only */
  expired: number;
}

/** The bottles of one size on a movement. */
export interface BottleMovementSizeDto {
  quantity: number;
  /** null when quantity is 0 */
  unitPrice: number | null;
  unsold: number;
  expired: number;
  byFlavor: BottleMovementFlavorDto[];
}

/** One stock issue, or the bottles that came back with one income. */
export interface BottleMovementDto {
  /** ISO yyyy-mm-dd */
  date: string;
  type: BottleMovementType;
  /** the issue's or income's id; unique only within its type */
  referenceId: number;
  distributorId: number;
  distributorName: string;
  large: BottleMovementSizeDto;
  small: BottleMovementSizeDto;
  /** 0 for a return */
  stockValue: number;
  /** unsold + expired; 0 for an issue */
  returnedValue: number;
  unsoldValue: number;
  expiredValue: number;
  notes: string | null;
}

/** Response of GET /bottle-movements. */
export interface BottleMovementsDto {
  from: string | null;
  to: string | null;
  type: BottleMovementType | null;
  distributorId: number | null;
  page: number;
  pageSize: number;
  /** every matching movement, not only this page */
  totalCount: number;
  /** over every matching movement, not only this page */
  totals: {
    issuedValue: number;
    issuedLarge: number;
    issuedSmall: number;
    returnedValue: number;
    returnedLarge: number;
    returnedSmall: number;
  };
  /** newest first */
  items: BottleMovementDto[];
}

/** The categories a raw material can be moved between. */
export type RawMaterialCategory = "Packaging" | "Ingredients" | "Fruits" | "Utilities";

/** One stock line of GET /inventory. */
export interface InventoryItemDto {
  /** unique, e.g. "rm-5" or "fg-2-Small" */
  key: string;
  itemType: "RawMaterial" | "FinishedGoods";
  /** null for finished goods */
  rawMaterialId: number | null;
  /** null for raw materials, as is bottleSize */
  flavorId: number | null;
  bottleSize: ApiBottleSize | null;
  /** includes the bottle size, e.g. "Soursop juice (Small)" */
  name: string;
  category: RawMaterialCategory | "Finished goods";
  currentStock: number;
  unit: string;
  reorderLevel: number | null;
  /** production cost for finished goods */
  lastUnitPrice: number | null;
  /** ISO yyyy-mm-dd */
  updated: string | null;
  status: "In stock" | "Low stock" | "Out of stock";
  stockValue: number;
  averageUnitCost: number | null;
}

/** Response of GET /inventory. */
export interface InventoryDto {
  itemCount: number;
  /** low stock + out of stock */
  belowReorderCount: number;
  outOfStockCount: number;
  /** sorted by category, then name */
  items: InventoryItemDto[];
}

/** Bottles one distributor is holding: issued less returned. */
export interface DistributorHoldingDto {
  distributorId: number;
  name: string;
  small: number;
  large: number;
  total: number;
  byFlavor: {
    flavorId: number;
    flavorName: string;
    small: number;
    large: number;
    total: number;
  }[];
}

/** Response of GET /inventory/with-distributors. */
export interface DistributorHoldingsDto {
  smallTotal: number;
  largeTotal: number;
  total: number;
  /** sorted by total, highest first */
  distributors: DistributorHoldingDto[];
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
