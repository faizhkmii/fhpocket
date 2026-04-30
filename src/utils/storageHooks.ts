'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { Category, Expense } from '@/types';
import {
  getCategoriesSnapshot,
  getExpensesSnapshot,
  subscribeToStorage,
} from '@/utils/storage';

export const useCategories = (): Category[] => {
  const snapshot = useSyncExternalStore(
    (callback) => subscribeToStorage('categories', callback),
    getCategoriesSnapshot,
    () => '[]',
  );

  return useMemo(() => JSON.parse(snapshot) as Category[], [snapshot]);
};

export const useExpenses = (): Expense[] => {
  const snapshot = useSyncExternalStore(
    (callback) => subscribeToStorage('expenses', callback),
    getExpensesSnapshot,
    () => '[]',
  );

  return useMemo(() => JSON.parse(snapshot) as Expense[], [snapshot]);
};
