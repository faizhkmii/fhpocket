'use client';

import { useState } from 'react';
import {
  getCategories,
  getChecklist,
  getExpenses,
  getWallet,
  setChecklist,
  setExpenses,
  addTransaction,
  updateAccountBalance,
} from '@/utils/storage';
import { Expense } from '@/types';
import { convertJPYtoMYRSync, convertMYRtoJPYSync } from '@/utils/currency';

const todayISO = () => new Date().toISOString().split('T')[0];

export default function PlusButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'expense' | 'checklist'>('expense');
  const [amount, setAmount] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState<'MYR' | 'JPY'>('JPY');
  const [expenseDate, setExpenseDate] = useState<string>(todayISO());
  const [fromAccountId, setFromAccountId] = useState('');

  const categories = getCategories();
  const checklist = getChecklist();
  const wallet = getWallet();

  const resetForm = () => {
    setAmount('');
    setSelectedId('');
    setDescription('');
    setCurrency('JPY');
    setMode('expense');
    setExpenseDate(todayISO());
    setFromAccountId('');
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !selectedId || !fromAccountId) return;

    const enteredAmount = parseFloat(amount);
    const myrAmount = currency === 'JPY' ? convertJPYtoMYRSync(enteredAmount) : enteredAmount;

    const account = wallet.find((acc) => acc.id === fromAccountId);
    if (!account) return;

    // Convert entered amount into the account's native currency before deducting.
    let accountAmount = enteredAmount;
    if (currency !== account.currency) {
      accountAmount =
        account.currency === 'MYR'
          ? convertJPYtoMYRSync(enteredAmount) // entered JPY → MYR account
          : convertMYRtoJPYSync(enteredAmount); // entered MYR → JPY account
    }

    updateAccountBalance(fromAccountId, accountAmount, 'subtract');

    const expenseId = crypto.randomUUID();
    const newExpense: Expense = {
      id: expenseId,
      categoryId: selectedId,
      amount: myrAmount,
      originalAmount: enteredAmount,
      date: expenseDate,
      description: description ? `${description} (${currency} ${amount})` : `${currency} ${amount}`,
      currency,
      fromAccountId,
    };

    const expenses = getExpenses();
    setExpenses([...expenses, newExpense]);

    const category = categories.find((cat) => cat.id === selectedId);
    addTransaction({
      type: 'expense',
      amount: enteredAmount,
      currency,
      description: description || `Expense in ${category?.name}`,
      categoryId: selectedId,
      expenseId,
      fromAccountId,
    });

    setIsOpen(false);
    resetForm();
  };

  const handleChecklistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !selectedId) return;

    const purchasedAmount = parseFloat(amount);

    const updatedChecklist = checklist.map((item) =>
      item.id === selectedId
        ? {
            ...item,
            purchased: true,
            purchasedAmount,
            purchasedCurrency: currency,
          }
        : item
    );

    setChecklist(updatedChecklist);
    setIsOpen(false);
    resetForm();
  };

  const handleClose = () => {
    setIsOpen(false);
    resetForm();
  };

  const selectedChecklistItem = checklist.find((item) => item.id === selectedId);
  const selectedAccount = wallet.find((acc) => acc.id === fromAccountId);

  // Preview: what gets deducted from the selected account, in that account's currency.
  let deductionPreview: { amount: number; currency: 'MYR' | 'JPY' } | null = null;
  if (mode === 'expense' && amount && selectedAccount) {
    const entered = parseFloat(amount);
    if (!Number.isNaN(entered)) {
      let converted = entered;
      if (currency !== selectedAccount.currency) {
        converted =
          selectedAccount.currency === 'MYR'
            ? convertJPYtoMYRSync(entered)
            : convertMYRtoJPYSync(entered);
      }
      deductionPreview = { amount: converted, currency: selectedAccount.currency };
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white rounded-full shadow-lg hover:shadow-xl dark:shadow-2xl transform hover:scale-105 transition-all duration-200 flex items-center justify-center z-40 group"
        aria-label="Open add modal"
      >
        <svg className="w-6 h-6 group-hover:rotate-90 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-indigo-600 dark:bg-indigo-500 px-6 py-4">
              <h2 className="text-xl font-semibold text-white">
                {mode === 'expense' ? 'Add Category Expense' : 'Record Checklist Purchase'}
              </h2>
            </div>
            <form onSubmit={mode === 'expense' ? handleExpenseSubmit : handleChecklistSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMode('expense');
                    setSelectedId('');
                  }}
                  className={`rounded-lg px-4 py-2 ${mode === 'expense' ? 'bg-white text-indigo-700 dark:bg-indigo-700 dark:text-white shadow' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                >
                  Categories
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('checklist');
                    setSelectedId('');
                  }}
                  className={`rounded-lg px-4 py-2 ${mode === 'checklist' ? 'bg-white text-indigo-700 dark:bg-indigo-700 dark:text-white shadow' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                >
                  Checklist
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {mode === 'expense' ? 'Category' : 'Checklist item'}
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                  required
                >
                  <option value="">Select an option</option>
                  {mode === 'expense'
                    ? categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))
                    : checklist.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Amount</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                    placeholder="0.00"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'MYR' | 'JPY')}
                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                  >
                    <option value="JPY">JPY</option>
                    <option value="MYR">MYR</option>
                  </select>
                </div>
              </div>

              {mode === 'expense' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Date</label>
                    <input
                      type="date"
                      value={expenseDate}
                      max={todayISO()}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Deducted from</label>
                    <select
                      value={fromAccountId}
                      onChange={(e) => setFromAccountId(e.target.value)}
                      className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                      required
                    >
                      <option value="">Select an account</option>
                      {wallet.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.currency} {acc.balance.toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {mode === 'expense' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Description</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                      placeholder="Optional description"
                    />
                  </div>
                  {deductionPreview && selectedAccount && (
                    <div className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-3 text-sm text-indigo-900 dark:text-indigo-100">
                      Deducting <span className="font-semibold">{deductionPreview.currency} {deductionPreview.amount.toFixed(2)}</span> from <span className="font-semibold">{selectedAccount.name}</span>.
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-gray-300 dark:border-gray-600 p-4 bg-gray-50 dark:bg-gray-900 text-sm text-gray-600 dark:text-gray-300">
                  {selectedChecklistItem ? (
                    <p>
                      Recording purchase for <span className="font-semibold text-gray-900 dark:text-white">{selectedChecklistItem.name}</span>.
                    </p>
                  ) : (
                    <p>Select a checklist item to mark it as purchased.</p>
                  )}
                  <p className="mt-2">This will tick the item and store the amount spent.</p>
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-600">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white rounded-lg transition-colors"
                >
                  {mode === 'expense' ? 'Add Expense' : 'Record Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
