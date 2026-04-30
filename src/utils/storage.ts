import { Category, Expense, ChecklistItem, WalletAccount, Transaction } from '@/types';
import { convertJPYtoMYRSync, convertMYRtoJPYSync } from '@/utils/currency';

const STORAGE_KEYS = {
  categories: 'categories',
  expenses: 'expenses',
  checklist: 'checklist',
  wallet: 'wallet',
  transactions: 'transactions',
};

type StorageKey = keyof typeof STORAGE_KEYS;

const STORAGE_CHANGE_EVENT = 'fhpocket-storage-change';

const notifyStorageChange = (key: StorageKey): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(STORAGE_CHANGE_EVENT, { detail: { key } }));
};

export const subscribeToStorage = (
  key: StorageKey,
  callback: () => void,
): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  const handleLocalChange = (event: Event) => {
    const changedKey = (event as CustomEvent<{ key?: StorageKey }>).detail?.key;
    if (changedKey === key) callback();
  };

  const handleBrowserStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS[key]) callback();
  };

  window.addEventListener(STORAGE_CHANGE_EVENT, handleLocalChange);
  window.addEventListener('storage', handleBrowserStorage);

  return () => {
    window.removeEventListener(STORAGE_CHANGE_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleBrowserStorage);
  };
};

const DEFAULT_WALLET: WalletAccount[] = [
  {
    id: 'cash-myr',
    name: 'Cash (RM)',
    balance: 0,
    currency: 'MYR',
    type: 'cash',
  },
  {
    id: 'cash',
    name: 'Cash (JPY)',
    balance: 160000,
    currency: 'JPY',
    type: 'cash',
  },
  {
    id: 'maybank',
    name: 'Maybank Account',
    balance: 0,
    currency: 'MYR',
    type: 'account',
  },
  {
    id: 'hong-leong-wise',
    name: 'Hong Leong Wise Credit Card',
    balance: 2000,
    currency: 'MYR',
    type: 'credit',
    limit: 2000,
  },
  {
    id: 'cimb',
    name: 'CIMB Credit Card',
    balance: 4000,
    currency: 'MYR',
    type: 'credit',
    limit: 4000,
  },
  {
    id: 'rhb-multi',
    name: 'RHB Multi Currency Account',
    balance: 0,
    currency: 'JPY',
    type: 'account',
    rmBalance: 0,
  },
];

const normalizeCategories = (categories: Category[]): Category[] =>
  categories.map((category) => {
    if (
      typeof category.budgetAmount === 'number' &&
      category.budgetCurrency
    ) {
      return category;
    }

    return {
      ...category,
      budgetAmount: convertMYRtoJPYSync(category.balance),
      budgetCurrency: 'JPY' as const,
    };
  });

export const getCategoriesSnapshot = (): string => {
  if (typeof window === 'undefined') return '[]';

  const data = localStorage.getItem(STORAGE_KEYS.categories);
  if (!data) return '[]';

  const categories: Category[] = JSON.parse(data);
  const normalized = normalizeCategories(categories);
  const normalizedData = JSON.stringify(normalized);

  if (normalizedData !== data) {
    localStorage.setItem(STORAGE_KEYS.categories, normalizedData);
  }

  return normalizedData;
};

export const getCategories = (): Category[] => {
  return JSON.parse(getCategoriesSnapshot());
};

export const setCategories = (categories: Category[]) => {
  localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  notifyStorageChange('categories');
};

export const deleteCategory = (categoryId: string): void => {
  // Cascade: delete each linked expense (which refunds wallet + drops linked transaction).
  const linked = getExpenses().filter((e) => e.categoryId === categoryId);
  linked.forEach((e) => deleteExpense(e.id));

  const categories = getCategories().filter((c) => c.id !== categoryId);
  setCategories(categories);
};

export const getExpenses = (): Expense[] => {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.expenses);
  return data ? JSON.parse(data) : [];
};

export const getExpensesSnapshot = (): string => {
  if (typeof window === 'undefined') return '[]';
  return localStorage.getItem(STORAGE_KEYS.expenses) ?? '[]';
};

export const setExpenses = (expenses: Expense[]) => {
  localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  notifyStorageChange('expenses');
};

export const getChecklist = (): ChecklistItem[] => {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.checklist);
  return data ? JSON.parse(data) : [];
};

export const setChecklist = (checklist: ChecklistItem[]) => {
  localStorage.setItem(STORAGE_KEYS.checklist, JSON.stringify(checklist));
};

export const getWallet = (): WalletAccount[] => {
  if (typeof window === 'undefined') return DEFAULT_WALLET;
  const data = localStorage.getItem(STORAGE_KEYS.wallet);
  if (data) {
    let wallet: WalletAccount[] = JSON.parse(data);
    let mutated = false;

    // Backfill: ensure a Cash (RM) account exists.
    if (!wallet.some(a => a.id === 'cash-myr')) {
      wallet = [
        { id: 'cash-myr', name: 'Cash (RM)', balance: 0, currency: 'MYR', type: 'cash' },
        ...wallet,
      ];
      mutated = true;
    }

    // Backfill: ensure RHB has an explicit MYR portion.
    const rhb = wallet.find(a => a.id === 'rhb-multi');
    if (rhb && rhb.rmBalance === undefined) {
      rhb.rmBalance = 0;
      mutated = true;
    }

    if (mutated) {
      localStorage.setItem(STORAGE_KEYS.wallet, JSON.stringify(wallet));
    }
    return wallet;
  }

  localStorage.setItem(STORAGE_KEYS.wallet, JSON.stringify(DEFAULT_WALLET));
  return DEFAULT_WALLET;
};

export const setWallet = (wallet: WalletAccount[]) => {
  localStorage.setItem(STORAGE_KEYS.wallet, JSON.stringify(wallet));
};

export const setAccountRmBalance = (accountId: string, value: number) => {
  const wallet = getWallet();
  const account = wallet.find(acc => acc.id === accountId);
  if (!account) return;
  account.rmBalance = Math.max(0, value);
  setWallet(wallet);
};

export const updateAccountBalance = (accountId: string, amount: number, operation: 'add' | 'subtract') => {
  const wallet = getWallet();
  const account = wallet.find(acc => acc.id === accountId);
  
  if (!account) return;
  
  if (operation === 'add') {
    account.balance += amount;
  } else if (operation === 'subtract') {
    account.balance = Math.max(0, account.balance - amount);
  }
  
  setWallet(wallet);
};

export const transferBetweenAccounts = (
  fromAccountId: string,
  toAccountId: string,
  amount: number,
  fromCurrency: 'MYR' | 'JPY'
) => {
  const wallet = getWallet();
  const fromAccount = wallet.find(acc => acc.id === fromAccountId);
  const toAccount = wallet.find(acc => acc.id === toAccountId);
  
  if (!fromAccount || !toAccount) return;
  
  // Check if from account has enough balance
  if (fromAccount.balance < amount) return;
  
  // Deduct from source account
  fromAccount.balance -= amount;
  
  // Convert if currencies are different
  const convertedAmount = fromCurrency === 'JPY' && toAccount.currency === 'MYR'
    ? convertJPYtoMYRSync(amount)
    : fromCurrency === 'MYR' && toAccount.currency === 'JPY'
    ? amount / convertJPYtoMYRSync(1) // Reverse conversion
    : amount;
  
  // Add to destination account
  toAccount.balance += convertedAmount;
  
  setWallet(wallet);
};

// Transaction functions
export const getTransactions = (): Transaction[] => {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.transactions);
  return data ? JSON.parse(data) : [];
};

export const setTransactions = (transactions: Transaction[]) => {
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
};

export const addTransaction = (transaction: Omit<Transaction, 'id' | 'date'>) => {
  const transactions = getTransactions();
  const newTransaction: Transaction = {
    ...transaction,
    id: Date.now().toString(),
    date: new Date().toISOString(),
  };
  transactions.unshift(newTransaction); // Add to beginning for chronological order
  setTransactions(transactions);
  return newTransaction;
};

export const getTransactionsByCategory = (categoryId: string): Transaction[] => {
  return getTransactions().filter(t => t.categoryId === categoryId);
};

export const getTransactionsByAccount = (accountId: string): Transaction[] => {
  return getTransactions().filter(
    t => t.fromAccountId === accountId || t.toAccountId === accountId,
  );
};

// Convert an entered amount in `enteredCurrency` into the account's native currency.
const toAccountCurrency = (
  amount: number,
  enteredCurrency: 'MYR' | 'JPY',
  accountCurrency: 'MYR' | 'JPY',
): number => {
  if (enteredCurrency === accountCurrency) return amount;
  return accountCurrency === 'MYR'
    ? convertJPYtoMYRSync(amount)
    : convertMYRtoJPYSync(amount);
};

const stripAutoSuffix = (description: string): string =>
  description.replace(/\s*\((MYR|JPY)\s+[^)]+\)\s*$/, '').trim();

export const deleteExpense = (expenseId: string): void => {
  const expenses = getExpenses();
  const exp = expenses.find(e => e.id === expenseId);
  if (!exp) return;

  // Refund the source wallet account in its native currency.
  if (exp.fromAccountId) {
    const account = getWallet().find(acc => acc.id === exp.fromAccountId);
    if (account) {
      const entered = exp.originalAmount ?? exp.amount;
      const enteredCurrency = exp.currency ?? 'MYR';
      const accountAmount = toAccountCurrency(entered, enteredCurrency, account.currency);
      updateAccountBalance(exp.fromAccountId, accountAmount, 'add');
    }
  }

  setExpenses(expenses.filter(e => e.id !== expenseId));

  // Remove the linked transaction so per-account history stays consistent.
  const transactions = getTransactions();
  setTransactions(transactions.filter(t => t.expenseId !== expenseId));
};

export const updateExpense = (
  expenseId: string,
  patch: { originalAmount?: number; currency?: 'MYR' | 'JPY'; date?: string },
): void => {
  const expenses = getExpenses();
  const idx = expenses.findIndex(e => e.id === expenseId);
  if (idx === -1) return;

  const exp = expenses[idx];
  const oldEntered = exp.originalAmount ?? exp.amount;
  const oldCurrency = exp.currency ?? 'MYR';

  const newCurrency = patch.currency ?? oldCurrency;
  const newEntered = patch.originalAmount ?? oldEntered;
  const newDate = patch.date ?? exp.date;

  // Adjust the source wallet by the delta in the account's native currency.
  if (exp.fromAccountId) {
    const account = getWallet().find(acc => acc.id === exp.fromAccountId);
    if (account) {
      const oldAccountAmount = toAccountCurrency(oldEntered, oldCurrency, account.currency);
      const newAccountAmount = toAccountCurrency(newEntered, newCurrency, account.currency);
      const delta = newAccountAmount - oldAccountAmount;
      if (delta > 0) {
        updateAccountBalance(exp.fromAccountId, delta, 'subtract');
      } else if (delta < 0) {
        updateAccountBalance(exp.fromAccountId, -delta, 'add');
      }
    }
  }

  const newMyr = newCurrency === 'JPY' ? convertJPYtoMYRSync(newEntered) : newEntered;
  const userPrefix = stripAutoSuffix(exp.description);
  const newDescription = userPrefix
    ? `${userPrefix} (${newCurrency} ${newEntered})`
    : `${newCurrency} ${newEntered}`;

  const updated: Expense = {
    ...exp,
    amount: newMyr,
    originalAmount: newEntered,
    currency: newCurrency,
    date: newDate,
    description: newDescription,
  };
  expenses[idx] = updated;
  setExpenses(expenses);

  // Mirror the change onto the linked transaction.
  const transactions = getTransactions();
  const txIdx = transactions.findIndex(t => t.expenseId === expenseId);
  if (txIdx !== -1) {
    transactions[txIdx] = {
      ...transactions[txIdx],
      amount: newEntered,
      currency: newCurrency,
    };
    setTransactions(transactions);
  }
};

export const updateAccountBalanceWithTransaction = (
  accountId: string,
  amount: number,
  operation: 'add' | 'subtract',
  description: string,
  type: 'deposit' | 'withdraw'
) => {
  updateAccountBalance(accountId, amount, operation);
  const account = getWallet().find(acc => acc.id === accountId);
  if (account) {
    addTransaction({
      type,
      amount,
      currency: account.currency,
      description,
      [type === 'deposit' ? 'toAccountId' : 'fromAccountId']: accountId,
    });
  }
};

export const transferWithTransaction = (
  fromAccountId: string,
  toAccountId: string,
  amount: number,
  fromCurrency: 'MYR' | 'JPY',
  description: string
) => {
  const wallet = getWallet();
  const fromAccount = wallet.find(acc => acc.id === fromAccountId);
  const toAccount = wallet.find(acc => acc.id === toAccountId);
  
  if (!fromAccount || !toAccount) return;
  
  // Check if from account has enough balance
  if (fromAccount.balance < amount) return;
  
  transferBetweenAccounts(fromAccountId, toAccountId, amount, fromCurrency);
  
  // Add transaction record
  addTransaction({
    type: 'transfer',
    amount,
    currency: fromCurrency,
    description,
    fromAccountId,
    toAccountId,
  });
};
