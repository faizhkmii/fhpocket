export interface Category {
  id: string;
  name: string;
  balance: number; // MYR-equivalent captured when the budget was set
  budgetAmount?: number; // amount in `budgetCurrency` as the user set it
  budgetCurrency?: 'MYR' | 'JPY';
}

export interface Expense {
  id: string;
  categoryId: string;
  amount: number; // MYR-equivalent for budget math
  originalAmount?: number; // amount in `currency` as the user entered it
  date: string; // YYYY-MM-DD
  description: string;
  currency?: 'MYR' | 'JPY'; // optional, default MYR
  fromAccountId?: string; // wallet account the money was deducted from
}

export interface ChecklistItem {
  id: string;
  name: string;
  budgetedAmount: number;
  budgetCurrency?: 'MYR' | 'JPY';
  purchased: boolean;
  purchasedAmount?: number;
  purchasedCurrency?: 'MYR' | 'JPY';
}

export interface WalletAccount {
  id: string;
  name: string;
  balance: number;
  currency: 'MYR' | 'JPY';
  type: 'cash' | 'account' | 'credit';
  limit?: number; // for credit cards
  rmBalance?: number; // MYR portion for multi-currency accounts (e.g. RHB)
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense' | 'transfer' | 'deposit' | 'withdraw';
  amount: number;
  currency: 'MYR' | 'JPY';
  description: string;
  date: string; // ISO string
  categoryId?: string; // for expenses
  expenseId?: string; // links a transaction back to its source expense
  fromAccountId?: string; // for transfers/withdrawals
  toAccountId?: string; // for transfers/deposits
}
