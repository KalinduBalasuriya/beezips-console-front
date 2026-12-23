import { createSelector } from "@reduxjs/toolkit";
import { baseApi } from "./baseApi";
import type {
  CreateExpenseRequest,
  CreateExpenseResponse,
  ExpenseCategoryDto,
  ExpenseDto,
  GetExpensesArgs,
} from "../../lib/api/types";

export const expensesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** The active categories an expense can be filed under. */
    getExpenseCategories: build.query<ExpenseCategoryDto[], void>({
      query: () => "/expenses/categories",
    }),

    getExpenses: build.query<ExpenseDto[], GetExpensesArgs>({
      query: ({ from, to }) => ({ url: "/expenses", params: { from, to } }),
      /* newest first — by business date, then most recently entered —
         whatever order the API returns them in */
      transformResponse: (response: ExpenseDto[]) =>
        [...response].sort(
          (a, b) => b.expenseDate.localeCompare(a.expenseDate) || b.id - a.id,
        ),
      providesTags: [{ type: "Expense", id: "LIST" }],
    }),

    createExpense: build.mutation<CreateExpenseResponse, CreateExpenseRequest>({
      query: (body) => ({ url: "/expenses", method: "POST", body }),
      /* the expense list and the spending totals are stale once one saves */
      invalidatesTags: [{ type: "Expense", id: "LIST" }, "Spending", "CostReport", "ProfitAndLoss"],
    }),
  }),
});

export const {
  useGetExpenseCategoriesQuery,
  useGetExpensesQuery,
  useCreateExpenseMutation,
} = expensesApi;

/** Money spent across the expenses a getExpenses query returned. Memoised on
 *  the array, which RTK Query keeps stable until the data actually changes. */
export const selectExpensesTotal = createSelector(
  [(expenses: ExpenseDto[] | undefined) => expenses],
  (expenses) => (expenses ?? []).reduce((sum, e) => sum + e.amount, 0),
);

/** Expense totals by category, largest first — drives the P&L breakdown. */
export const selectExpensesByCategory = createSelector(
  [(expenses: ExpenseDto[] | undefined) => expenses],
  (expenses): { category: string; amount: number }[] => {
    const totals = new Map<string, number>();
    for (const e of expenses ?? []) {
      totals.set(e.categoryName, (totals.get(e.categoryName) ?? 0) + e.amount);
    }
    return [...totals.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  },
);
