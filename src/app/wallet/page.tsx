'use client';

import { useState } from 'react';
import {
  getWallet,
  getTransactionsByAccount,
  setAccountRmBalance,
  transferWithTransaction,
  updateAccountBalanceWithTransaction,
} from '@/utils/storage';
import { convertJPYtoMYRSync } from '@/utils/currency';
import type { Transaction, WalletAccount } from '@/types';

const TYPE_META: Record<Transaction['type'], { label: string; icon: string }> = {
  expense: { label: 'Expense', icon: '💸' },
  income: { label: 'Income', icon: '💵' },
  deposit: { label: 'Deposit', icon: '⬇️' },
  withdraw: { label: 'Withdrawal', icon: '⬆️' },
  transfer: { label: 'Transfer', icon: '🔄' },
};

export default function Wallet() {
  const [wallet, setWalletState] = useState<WalletAccount[]>(() => getWallet());
  const [historyVersion, setHistoryVersion] = useState(0);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [depositAmount, setDepositAmount] = useState('');
  const [isWithdrawMode, setIsWithdrawMode] = useState(false);
  const [transferFromId, setTransferFromId] = useState('');
  const [transferToId, setTransferToId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [editingBalance, setEditingBalance] = useState<string | null>(null);
  const [editBalanceValue, setEditBalanceValue] = useState('');
  const [editingRmBalance, setEditingRmBalance] = useState<string | null>(null);
  const [editRmBalanceValue, setEditRmBalanceValue] = useState('');
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);

  const refreshWallet = () => {
    setWalletState(getWallet());
    setHistoryVersion((v) => v + 1);
  };

  const handleDeposit = (accountId: string) => {
    setSelectedAccountId(accountId);
    setDepositAmount('');
    setIsWithdrawMode(false);
    setShowDepositModal(true);
  };

  const handleWithdraw = (accountId: string) => {
    setSelectedAccountId(accountId);
    setDepositAmount('');
    setIsWithdrawMode(true);
    setShowDepositModal(true);
  };

  const submitDeposit = () => {
    const amount = parseFloat(depositAmount);
    if (!amount || amount <= 0) return;

    if (isWithdrawMode) {
      updateAccountBalanceWithTransaction(selectedAccountId, amount, 'subtract', `Withdrawal from ${selectedAccount?.name}`, 'withdraw');
    } else {
      updateAccountBalanceWithTransaction(selectedAccountId, amount, 'add', `Deposit to ${selectedAccount?.name}`, 'deposit');
    }

    setShowDepositModal(false);
    setDepositAmount('');
    setSelectedAccountId('');
    refreshWallet();
  };

  const handleEditBalance = (accountId: string, currentBalance: number) => {
    setEditingBalance(accountId);
    setEditBalanceValue(currentBalance.toString());
  };

  const saveBalanceEdit = () => {
    const newBalance = parseFloat(editBalanceValue);
    if (isNaN(newBalance) || newBalance < 0 || !editingBalance) return;

    const account = currentWallet.find(acc => acc.id === editingBalance);
    if (!account) return;

    const difference = newBalance - account.balance;
    if (difference === 0) {
      setEditingBalance(null);
      return;
    }

    const operation = difference > 0 ? 'add' : 'subtract';
    const type = difference > 0 ? 'deposit' : 'withdraw';
    const description = `Balance adjustment for ${account.name}`;

    updateAccountBalanceWithTransaction(editingBalance, Math.abs(difference), operation, description, type);

    setEditingBalance(null);
    setEditBalanceValue('');
    refreshWallet();
  };

  const cancelBalanceEdit = () => {
    setEditingBalance(null);
    setEditBalanceValue('');
  };

  const handleEditRmBalance = (accountId: string, currentRm: number) => {
    setEditingRmBalance(accountId);
    setEditRmBalanceValue(currentRm.toString());
  };

  const saveRmBalanceEdit = () => {
    const value = parseFloat(editRmBalanceValue);
    if (Number.isNaN(value) || value < 0 || !editingRmBalance) return;
    setAccountRmBalance(editingRmBalance, value);
    setEditingRmBalance(null);
    setEditRmBalanceValue('');
    refreshWallet();
  };

  const cancelRmBalanceEdit = () => {
    setEditingRmBalance(null);
    setEditRmBalanceValue('');
  };

  const submitTransfer = () => {
    const amount = parseFloat(transferAmount);
    if (!transferFromId || !transferToId || transferFromId === transferToId) return;
    if (Number.isNaN(amount) || amount <= 0) return;

    const from = currentWallet.find(acc => acc.id === transferFromId);
    if (!from) return;

    const description = `Transfer ${from.name} → ${currentWallet.find(acc => acc.id === transferToId)?.name ?? ''}`.trim();
    transferWithTransaction(transferFromId, transferToId, amount, from.currency, description);

    setShowTransferModal(false);
    setTransferFromId('');
    setTransferToId('');
    setTransferAmount('');
    refreshWallet();
  };

  const currentWallet: WalletAccount[] = wallet.length > 0 ? wallet : getWallet();

  const cashMyrTotal = currentWallet
    .filter(acc => acc.type === 'cash' && acc.currency === 'MYR')
    .reduce((sum, acc) => sum + acc.balance + (acc.rmBalance ?? 0), 0);

  const cashYenTotal = currentWallet
    .filter(acc => acc.type === 'cash' && acc.currency === 'JPY')
    .reduce((sum, acc) => sum + acc.balance, 0);

  const onlineRmTotal = currentWallet
    .filter(acc => acc.type === 'account')
    .reduce(
      (sum, acc) => sum + (acc.currency === 'MYR' ? acc.balance : 0) + (acc.rmBalance ?? 0),
      0,
    );

  const onlineYenTotal = currentWallet
    .filter(acc => acc.type === 'account')
    .reduce((sum, acc) => sum + (acc.currency === 'JPY' ? acc.balance : 0), 0);

  const totalCreditLimit = currentWallet
    .filter(account => account.type === 'credit')
    .reduce((sum, account) => sum + (account.limit || 0), 0);

  const selectedAccount = currentWallet.find(acc => acc.id === selectedAccountId);
  const fromAccount = currentWallet.find(acc => acc.id === transferFromId);
  const toAccount = currentWallet.find(acc => acc.id === transferToId);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">Wallet</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your accounts and balances</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-5 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.24em] font-semibold text-gray-500 dark:text-gray-400 truncate">Cash RM</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-gray-100 break-words">RM {cashMyrTotal.toFixed(2)}</p>
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 bg-emerald-100 dark:bg-emerald-900/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">💵</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-5 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.24em] font-semibold text-gray-500 dark:text-gray-400 truncate">Cash Yen</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-gray-100 break-words">JPY {Math.round(cashYenTotal).toLocaleString()}</p>
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 bg-amber-100 dark:bg-amber-900/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">💴</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-5 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.24em] font-semibold text-gray-500 dark:text-gray-400 truncate">Online RM</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-gray-100 break-words">RM {onlineRmTotal.toFixed(2)}</p>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 mt-1 truncate">Maybank + RHB&nbsp;(RM)</p>
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 bg-green-100 dark:bg-green-900/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">🏦</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-5 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.24em] font-semibold text-gray-500 dark:text-gray-400 truncate">Online Yen</p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-gray-100 break-words">JPY {Math.round(onlineYenTotal).toLocaleString()}</p>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 mt-1 truncate">RHB&nbsp;(JPY)</p>
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 bg-rose-100 dark:bg-rose-900/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">🏦</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-5 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.24em] font-semibold text-gray-500 dark:text-gray-400 truncate">Credit Card Limit</p>
                <p className="text-lg sm:text-2xl font-bold text-blue-600 dark:text-blue-400 break-words">RM {totalCreditLimit.toFixed(2)}</p>
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 bg-blue-100 dark:bg-blue-900/20 rounded-xl flex items-center justify-center">
                <span className="text-xl">💳</span>
              </div>
            </div>
          </div>
        </div>

        {/* Transfer Button */}
        <button
          onClick={() => {
            setTransferFromId('');
            setTransferToId('');
            setTransferAmount('');
            setShowTransferModal(true);
          }}
          className="mb-6 w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
        >
          <span>🔄</span>
          Transfer Money
        </button>

        {/* Accounts List */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center mb-6">
            <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center mr-3">
              <span className="text-lg">🏦</span>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Your Accounts</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {currentWallet.map((account) => {
              const displayCurrency = account.id === 'maybank' || account.id === 'cimb' || account.id === 'hong-leong-wise' ? 'RM' :
                                     account.id === 'cash' ? 'JPY' : 'JPY';
              const displayBalance = account.currency === 'JPY' && displayCurrency === 'RM' ? convertJPYtoMYRSync(account.balance) : account.balance;

              return (
                <div key={account.id} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6 border border-gray-200 dark:border-gray-600 hover:shadow-md dark:hover:shadow-lg transition-shadow duration-200">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{account.name}</h3>
                    <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/20 rounded-lg flex items-center justify-center">
                      <span className="text-sm font-bold">
                        {account.id === 'maybank' ? 'MB' :
                         account.id === 'cimb' ? 'CIMB' :
                         account.id === 'hong-leong-wise' ? 'HL' :
                         account.id === 'rhb-multi' ? 'RHB' :
                         account.id === 'cash' ? '💵' : '🏦'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {account.id === 'rhb-multi' ? (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600 dark:text-gray-400">RM Balance</span>
                          {editingRmBalance === account.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={editRmBalanceValue}
                                onChange={(e) => setEditRmBalanceValue(e.target.value)}
                                className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded"
                                autoFocus
                              />
                              <button
                                onClick={saveRmBalanceEdit}
                                className="text-green-600 hover:text-green-700 text-sm"
                              >
                                ✓
                              </button>
                              <button
                                onClick={cancelRmBalanceEdit}
                                className="text-red-600 hover:text-red-700 text-sm"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-green-600 dark:text-green-400">
                                RM {(account.rmBalance ?? 0).toLocaleString()}
                              </span>
                              <button
                                onClick={() => handleEditRmBalance(account.id, account.rmBalance ?? 0)}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm"
                              >
                                ✏️
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600 dark:text-gray-400">JPY Balance</span>
                          {editingBalance === account.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={editBalanceValue}
                                onChange={(e) => setEditBalanceValue(e.target.value)}
                                className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded"
                                autoFocus
                              />
                              <button
                                onClick={saveBalanceEdit}
                                className="text-green-600 hover:text-green-700 text-sm"
                              >
                                ✓
                              </button>
                              <button
                                onClick={cancelBalanceEdit}
                                className="text-red-600 hover:text-red-700 text-sm"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-green-600 dark:text-green-400">
                                JPY {account.balance.toLocaleString()}
                              </span>
                              <button
                                onClick={() => handleEditBalance(account.id, account.balance)}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm"
                              >
                                ✏️
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Balance</span>
                        {editingBalance === account.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={editBalanceValue}
                              onChange={(e) => setEditBalanceValue(e.target.value)}
                              className="w-20 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded"
                              autoFocus
                            />
                            <button
                              onClick={saveBalanceEdit}
                              className="text-green-600 hover:text-green-700 text-sm"
                            >
                              ✓
                            </button>
                            <button
                              onClick={cancelBalanceEdit}
                              className="text-red-600 hover:text-red-700 text-sm"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-green-600 dark:text-green-400">
                              {`${displayCurrency} ${displayBalance.toLocaleString()}`}
                            </span>
                            <button
                              onClick={() => handleEditBalance(account.id, account.balance)}
                              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm"
                            >
                              ✏️
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {account.type === 'credit' && account.limit && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600 dark:text-gray-400">Limit</span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {displayCurrency} {account.limit.toLocaleString()}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-gray-200 dark:border-gray-600">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Available</span>
                            <span className={`font-bold ${account.balance < account.limit ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                              {displayCurrency} {(account.limit - account.balance).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                    <div className="pt-3 border-t border-gray-200 dark:border-gray-600 flex gap-2">
                      <button
                        onClick={() => handleDeposit(account.id)}
                        className="flex-1 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 text-xs font-semibold rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors duration-200"
                      >
                        + Add
                      </button>
                      {account.type !== 'credit' && (
                        <button
                          onClick={() => handleWithdraw(account.id)}
                          className="flex-1 px-3 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs font-semibold rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors duration-200"
                        >
                          - Withdraw
                        </button>
                      )}
                    </div>
                    {(() => {
                      void historyVersion;
                      const accountHistory = getTransactionsByAccount(account.id);
                      const isExpanded = expandedAccountId === account.id;
                      return (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => setExpandedAccountId(isExpanded ? null : account.id)}
                            className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors"
                          >
                            <span>History ({accountHistory.length})</span>
                            <span>{isExpanded ? '▲' : '▼'}</span>
                          </button>
                          {isExpanded && (
                            <div className="mt-2">
                              {accountHistory.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 italic px-3 py-2">No transactions yet</p>
                              ) : (
                                <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                  {accountHistory.map((t) => {
                                    const inflow = t.toAccountId === account.id;
                                    const sign = inflow ? '+' : '-';
                                    const colorClass = inflow
                                      ? 'text-green-600 dark:text-green-400'
                                      : 'text-red-600 dark:text-red-400';
                                    const meta = TYPE_META[t.type];
                                    const counterpartId = inflow ? t.fromAccountId : t.toAccountId;
                                    const counterpart = counterpartId
                                      ? currentWallet.find((acc) => acc.id === counterpartId)?.name
                                      : null;
                                    return (
                                      <li
                                        key={t.id}
                                        className="flex items-start justify-between gap-2 text-xs bg-white dark:bg-gray-600 rounded px-2 py-2"
                                      >
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1 font-medium text-gray-900 dark:text-gray-100">
                                            <span>{meta.icon}</span>
                                            <span>{meta.label}</span>
                                          </div>
                                          <p className="text-gray-700 dark:text-gray-200 truncate">{t.description}</p>
                                          <p className="text-gray-500 dark:text-gray-400">
                                            {new Date(t.date).toLocaleString()}
                                            {counterpart ? ` · ${inflow ? 'from' : 'to'} ${counterpart}` : ''}
                                          </p>
                                        </div>
                                        <span className={`font-semibold whitespace-nowrap ${colorClass}`}>
                                          {sign} {t.currency} {t.amount.toLocaleString()}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Deposit/Withdraw Modal */}
      {showDepositModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-sm w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              {isWithdrawMode ? 'Withdraw Money' : 'Add Money'}
            </h2>
            {selectedAccount && (
              <>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Account: <span className="font-semibold text-gray-900 dark:text-gray-100">{selectedAccount.name}</span>
                </p>
                <div className="space-y-4">
                  <input
                    type="number"
                    placeholder={`Enter amount in ${selectedAccount.currency}`}
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setShowDepositModal(false);
                        setDepositAmount('');
                      }}
                      className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 font-semibold rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={submitDeposit}
                      className={`flex-1 px-4 py-2 font-semibold rounded-lg transition-colors duration-200 text-white ${
                        isWithdrawMode
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {isWithdrawMode ? 'Withdraw' : 'Add'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-sm w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Transfer Money
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  From Account
                </label>
                <select
                  value={transferFromId}
                  onChange={(e) => setTransferFromId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select source account</option>
                  {currentWallet.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency} {acc.balance.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  To Account
                </label>
                <select
                  value={transferToId}
                  onChange={(e) => setTransferToId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select destination account</option>
                  {currentWallet.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Amount
                </label>
                <input
                  type="number"
                  placeholder="Enter amount"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {fromAccount && toAccount && transferAmount && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                    {fromAccount.currency === toAccount.currency
                      ? `Transfer: ${fromAccount.currency} ${transferAmount}`
                      : `Convert: ${fromAccount.currency} ${transferAmount} → ${toAccount.currency} ${(
                          fromAccount.currency === 'JPY'
                            ? convertJPYtoMYRSync(parseFloat(transferAmount))
                            : parseFloat(transferAmount) / convertJPYtoMYRSync(1)
                        ).toLocaleString()}`
                    }
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowTransferModal(false);
                    setTransferFromId('');
                    setTransferToId('');
                    setTransferAmount('');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100 font-semibold rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={submitTransfer}
                  disabled={!transferFromId || !transferToId || !transferAmount || parseFloat(transferAmount) <= 0}
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold rounded-lg transition-colors duration-200"
                >
                  Transfer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}