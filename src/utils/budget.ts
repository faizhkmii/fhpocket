import { Category, Expense } from '@/types';
import { convertJPYtoMYRSync, convertMYRtoJPYSync } from '@/utils/currency';

export type Currency = 'MYR' | 'JPY';

export type CategoryBudgetSummary = Category & {
  budget: number;
  spent: number;
  remaining: number;
};

export const convertAmount = (amount: number, from: Currency, to: Currency): number => {
  if (from === to) return amount;
  return to === 'MYR' ? convertJPYtoMYRSync(amount) : convertMYRtoJPYSync(amount);
};

export const getCategoryBudgetAmount = (category: Category): number =>
  category.budgetAmount ?? convertMYRtoJPYSync(category.balance);

export const getCategoryBudgetCurrency = (category: Category): Currency =>
  category.budgetCurrency ?? 'JPY';

export const getCategoryBudgetForDisplay = (
  category: Category,
  displayCurrency: Currency,
): number =>
  convertAmount(
    getCategoryBudgetAmount(category),
    getCategoryBudgetCurrency(category),
    displayCurrency,
  );

export const getExpenseForDisplay = (
  expense: Expense,
  displayCurrency: Currency,
): number => {
  if (typeof expense.originalAmount === 'number') {
    return convertAmount(expense.originalAmount, expense.currency ?? 'MYR', displayCurrency);
  }

  return convertAmount(expense.amount, 'MYR', displayCurrency);
};

export const getCategoryBudgetSummaries = (
  categories: Category[],
  expenses: Expense[],
  displayCurrency: Currency,
): CategoryBudgetSummary[] =>
  categories.map((category) => {
    const spent = expenses
      .filter((expense) => expense.categoryId === category.id)
      .reduce((sum, expense) => sum + getExpenseForDisplay(expense, displayCurrency), 0);
    const budget = getCategoryBudgetForDisplay(category, displayCurrency);

    return {
      ...category,
      budget,
      spent,
      remaining: budget - spent,
    };
  });

export const getBudgetTotals = (summaries: CategoryBudgetSummary[]) => {
  const totalBudget = summaries.reduce((sum, category) => sum + category.budget, 0);
  const totalSpent = summaries.reduce((sum, category) => sum + category.spent, 0);

  return {
    totalBudget,
    totalSpent,
    remaining: totalBudget - totalSpent,
  };
};
