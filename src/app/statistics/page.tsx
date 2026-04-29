'use client';

import { useEffect, useState } from 'react';
import { deleteExpense, getCategories, getExpenses, updateExpense } from '@/utils/storage';
import { Expense, Category } from '@/types';
import { convertMYRtoJPYSync } from '@/utils/currency';

const getEnteredAmount = (exp: Expense): number => {
  if (typeof exp.originalAmount === 'number') return exp.originalAmount;
  // Legacy expenses without originalAmount: back-convert MYR → JPY when needed.
  if (exp.currency === 'JPY') return convertMYRtoJPYSync(exp.amount);
  return exp.amount;
};

const getEnteredCurrency = (exp: Expense): 'MYR' | 'JPY' => exp.currency ?? 'MYR';

const formatAmount = (amount: number, currency: 'MYR' | 'JPY') =>
  currency === 'JPY' ? `JPY ${Math.round(amount).toLocaleString()}` : `MYR ${amount.toFixed(2)}`;

type CumulativePoint = { date: string; cumulative: number };
type DailyPoint = { date: string; jpy: number };
type CategoryPoint = { name: string; jpy: number };
type Hover = { x: number; y: number; label: string; value: string };

function ChartTooltip({ hover }: { hover: Hover | null }) {
  if (!hover) return null;
  return (
    <div
      className="pointer-events-none absolute z-10 px-2 py-1 rounded-md bg-gray-900/95 text-white text-xs shadow-lg whitespace-nowrap"
      style={{
        left: hover.x,
        top: Math.max(0, hover.y - 12),
        transform: 'translate(-50%, -100%)',
      }}
    >
      <div className="font-semibold">{hover.label}</div>
      <div>{hover.value}</div>
    </div>
  );
}

const trackHover = (
  e: React.MouseEvent<SVGElement>,
  label: string,
  value: string,
  setHover: (h: Hover) => void,
) => {
  const target = e.currentTarget as SVGGraphicsElement;
  const svg = target.ownerSVGElement;
  if (!svg) return;
  const svgRect = svg.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  setHover({
    x: targetRect.left + targetRect.width / 2 - svgRect.left,
    y: targetRect.top - svgRect.top,
    label,
    value,
  });
};

function CumulativeAreaChart({ data }: { data: CumulativePoint[] }) {
  const width = 600;
  const height = 240;
  const padding = { top: 16, right: 16, bottom: 32, left: 64 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const [hover, setHover] = useState<Hover | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const maxY = Math.max(...data.map((d) => d.cumulative), 1);
  const xFor = (i: number) =>
    data.length === 1 ? padding.left + chartW / 2 : padding.left + (i / (data.length - 1)) * chartW;
  const yFor = (v: number) => padding.top + chartH - (v / maxY) * chartH;

  const linePoints = data.map((d, i) => `${xFor(i)},${yFor(d.cumulative)}`).join(' ');
  const areaPath =
    data.length === 1
      ? null
      : `M ${xFor(0)} ${yFor(0)} ` +
        data.map((d, i) => `L ${xFor(i)} ${yFor(d.cumulative)}`).join(' ') +
        ` L ${xFor(data.length - 1)} ${yFor(0)} Z`;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t));
  const hitWidth = data.length > 1 ? chartW / Math.max(data.length - 1, 1) : chartW;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        onMouseLeave={() => {
          setHover(null);
          setHoverIdx(null);
        }}
      >
        {ticks.map((v, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              x2={padding.left + chartW}
              y1={yFor(v)}
              y2={yFor(v)}
              className="stroke-gray-200 dark:stroke-gray-700"
              strokeWidth={1}
            />
            <text
              x={padding.left - 8}
              y={yFor(v) + 4}
              textAnchor="end"
              className="fill-gray-500 dark:fill-gray-400 text-[10px]"
            >
              {v.toLocaleString()}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} className="fill-indigo-500/20 dark:fill-indigo-400/20" />}

        <polyline
          points={linePoints}
          fill="none"
          className="stroke-indigo-600 dark:stroke-indigo-400"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {hoverIdx !== null && (
          <line
            x1={xFor(hoverIdx)}
            x2={xFor(hoverIdx)}
            y1={padding.top}
            y2={padding.top + chartH}
            className="stroke-indigo-400/60 dark:stroke-indigo-300/60"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
        )}

        {data.map((d, i) => (
          <circle
            key={`c-${d.date}`}
            cx={xFor(i)}
            cy={yFor(d.cumulative)}
            r={hoverIdx === i ? 5.5 : 3.5}
            className="fill-indigo-600 dark:fill-indigo-400 transition-[r]"
          />
        ))}

        {/* Invisible hit-test areas, one per data point, for easier hovering. */}
        {data.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={xFor(i) - hitWidth / 2}
            y={padding.top}
            width={hitWidth}
            height={chartH}
            fill="transparent"
            onMouseEnter={(e) => {
              setHoverIdx(i);
              trackHover(e, d.date, `JPY ${d.cumulative.toLocaleString()}`, setHover);
            }}
          />
        ))}

        {data.map((d, i) => {
          const showLabel =
            data.length <= 7 ||
            i === 0 ||
            i === data.length - 1 ||
            i === Math.floor(data.length / 2) ||
            i === Math.floor(data.length / 4) ||
            i === Math.floor((3 * data.length) / 4);
          if (!showLabel) return null;
          return (
            <text
              key={`x-${d.date}`}
              x={xFor(i)}
              y={height - 8}
              textAnchor="middle"
              className="fill-gray-500 dark:fill-gray-400 text-[10px]"
            >
              {d.date.slice(5)}
            </text>
          );
        })}
      </svg>
      <ChartTooltip hover={hover} />
    </div>
  );
}

function DailyBarChart({ data }: { data: DailyPoint[] }) {
  const width = 600;
  const height = 220;
  const padding = { top: 16, right: 16, bottom: 32, left: 64 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const [hover, setHover] = useState<Hover | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;
  const maxY = Math.max(...data.map((d) => d.jpy), 1);
  const barWidth = chartW / data.length;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t));

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        onMouseLeave={() => {
          setHover(null);
          setHoverIdx(null);
        }}
      >
        {ticks.map((v, i) => {
          const y = padding.top + chartH - (v / maxY) * chartH;
          return (
            <g key={i}>
              <line
                x1={padding.left}
                x2={padding.left + chartW}
                y1={y}
                y2={y}
                className="stroke-gray-200 dark:stroke-gray-700"
                strokeWidth={1}
              />
              <text
                x={padding.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-gray-500 dark:fill-gray-400 text-[10px]"
              >
                {v.toLocaleString()}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const x = padding.left + i * barWidth;
          const barH = (d.jpy / maxY) * chartH;
          const y = padding.top + chartH - barH;
          const showLabel =
            data.length <= 10 ||
            i === 0 ||
            i === data.length - 1 ||
            i % Math.ceil(data.length / 8) === 0;
          const isActive = hoverIdx === i;
          return (
            <g key={d.date}>
              <rect
                x={x + barWidth * 0.15}
                y={y}
                width={Math.max(barWidth * 0.7, 1)}
                height={barH}
                className={isActive ? 'fill-blue-600 dark:fill-blue-300' : 'fill-blue-500 dark:fill-blue-400'}
                rx={2}
              />
              {/* Full-column hit area so users can hover anywhere above the bar too. */}
              <rect
                x={x}
                y={padding.top}
                width={barWidth}
                height={chartH}
                fill="transparent"
                onMouseEnter={(e) => {
                  setHoverIdx(i);
                  trackHover(e, d.date, `JPY ${d.jpy.toLocaleString()}`, setHover);
                }}
              />
              {showLabel && (
                <text
                  x={x + barWidth / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-gray-500 dark:fill-gray-400 text-[10px]"
                >
                  {d.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <ChartTooltip hover={hover} />
    </div>
  );
}

function CategoryBars({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) return <p className="text-sm text-gray-500 dark:text-gray-400">No spending recorded yet.</p>;
  const max = Math.max(...data.map((d) => d.jpy), 1);
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.name} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-gray-700 dark:text-gray-300 truncate min-w-0">{d.name}</span>
            <span className="font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
              JPY {d.jpy.toLocaleString()}
            </span>
          </div>
          <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-purple-500 dark:bg-purple-400 rounded-full transition-all"
              style={{ width: `${(d.jpy / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Statistics() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCurrency, setEditCurrency] = useState<'MYR' | 'JPY'>('JPY');
  const [editDate, setEditDate] = useState('');

  useEffect(() => {
    setExpenses(getExpenses());
    setCategories(getCategories());
  }, []);

  const refresh = () => {
    setExpenses(getExpenses());
  };

  const startEdit = (exp: Expense) => {
    setEditingId(exp.id);
    const currency = getEnteredCurrency(exp);
    setEditCurrency(currency);
    const entered = getEnteredAmount(exp);
    setEditAmount(currency === 'JPY' ? Math.round(entered).toString() : entered.toFixed(2));
    setEditDate(exp.date);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditAmount('');
    setEditDate('');
  };

  const saveEdit = (expenseId: string) => {
    const parsed = parseFloat(editAmount);
    if (Number.isNaN(parsed) || parsed <= 0 || !editDate) return;
    updateExpense(expenseId, {
      originalAmount: parsed,
      currency: editCurrency,
      date: editDate,
    });
    cancelEdit();
    refresh();
  };

  const handleDelete = (expenseId: string) => {
    if (!window.confirm('Delete this expense and refund the wallet account?')) return;
    deleteExpense(expenseId);
    refresh();
  };

  const categoryMap = categories.reduce((map, cat) => {
    map[cat.id] = cat.name;
    return map;
  }, {} as Record<string, string>);

  // Group expenses by date
  const expensesByDate = expenses.reduce((acc, exp) => {
    if (!acc[exp.date]) acc[exp.date] = [];
    acc[exp.date].push(exp);
    return acc;
  }, {} as Record<string, Expense[]>);

  const sortedDates = Object.keys(expensesByDate).sort((a, b) => b.localeCompare(a));
  const totalSpentJPY = expenses.reduce((sum, exp) => sum + convertMYRtoJPYSync(exp.amount), 0);

  // Chart data — all amounts in JPY.
  const ascDates = [...sortedDates].reverse();
  const dailyData: DailyPoint[] = ascDates.map((d) => ({
    date: d,
    jpy: Math.round(
      expensesByDate[d].reduce((sum, exp) => sum + convertMYRtoJPYSync(exp.amount), 0),
    ),
  }));

  let runningTotal = 0;
  const cumulativeData: CumulativePoint[] = dailyData.map((d) => {
    runningTotal += d.jpy;
    return { date: d.date, cumulative: runningTotal };
  });

  const categoryData: CategoryPoint[] = categories
    .map((cat) => ({
      name: cat.name,
      jpy: Math.round(
        expenses
          .filter((e) => e.categoryId === cat.id)
          .reduce((sum, e) => sum + convertMYRtoJPYSync(e.amount), 0),
      ),
    }))
    .filter((c) => c.jpy > 0)
    .sort((a, b) => b.jpy - a.jpy);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">Spendings</h1>
          <p className="text-gray-600 dark:text-gray-400">Track your daily spending patterns and insights · all totals in JPY</p>
        </div>

        {sortedDates.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-8">
            <div className="flex items-center mb-6">
              <div className="w-8 h-8 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center mr-3">
                <span className="text-lg">📈</span>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Summary</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-blue-600 dark:text-blue-400">Total Days</div>
                    <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">{sortedDates.length}</div>
                  </div>
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <span className="text-blue-600 dark:text-blue-400">📅</span>
                  </div>
                </div>
              </div>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 border border-green-200 dark:border-green-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-green-600 dark:text-green-400">Total Spent</div>
                    <div className="text-2xl font-bold text-green-900 dark:text-green-100">
                      JPY {Math.round(totalSpentJPY).toLocaleString()}
                    </div>
                  </div>
                  <div className="w-10 h-10 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                    <span className="text-green-600 dark:text-green-400">💰</span>
                  </div>
                </div>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-purple-600 dark:text-purple-400">Avg per Day</div>
                    <div className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                      JPY {Math.round(totalSpentJPY / sortedDates.length).toLocaleString()}
                    </div>
                  </div>
                  <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center">
                    <span className="text-purple-600 dark:text-purple-400">📊</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {sortedDates.length > 0 && (
          <div className="space-y-6 mb-8">
            {/* Spending per day — primary visual */}
            <div className="bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] font-semibold text-white/80">Spending per day</p>
                  <p className="text-4xl font-bold text-white mt-1">JPY {Math.round(totalSpentJPY).toLocaleString()}</p>
                  <p className="text-sm text-white/80 mt-1">{sortedDates.length} day{sortedDates.length === 1 ? '' : 's'} · daily</p>
                </div>
              </div>
              <div className="bg-white/95 dark:bg-gray-900/95 px-4 py-4">
                <DailyBarChart data={dailyData} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Trip total cumulative */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center mb-4">
                  <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/20 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-lg">📈</span>
                  </div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Trip total spending</h2>
                </div>
                <CumulativeAreaChart data={cumulativeData} />
              </div>

              {/* By category */}
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center mb-4">
                  <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center mr-3">
                    <span className="text-lg">🏷️</span>
                  </div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">By category</h2>
                </div>
                <CategoryBars data={categoryData} />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-6">
          {sortedDates.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">📊</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">No expenses yet</h3>
              <p className="text-gray-600 dark:text-gray-400">Start tracking your expenses to see analytics here</p>
            </div>
          ) : (
            sortedDates.map((date) => {
              const dayTotalJPY = expensesByDate[date].reduce(
                (sum, exp) => sum + convertMYRtoJPYSync(exp.amount),
                0,
              );
              return (
                <div key={date} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center mr-3">
                          <span className="text-white text-sm">📅</span>
                        </div>
                        <h2 className="text-xl font-semibold text-white">{date}</h2>
                      </div>
                      <div className="text-right">
                        <div className="text-white/80 text-sm">Daily Total</div>
                        <div className="text-white font-bold text-lg">JPY {Math.round(dayTotalJPY).toLocaleString()}</div>
                      </div>
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="space-y-4">
                      {expensesByDate[date].map((exp) => {
                        const isEditing = editingId === exp.id;
                        const entered = getEnteredAmount(exp);
                        const currency = getEnteredCurrency(exp);
                        return (
                          <div key={exp.id} className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                            <div className="flex items-start justify-between gap-2 sm:gap-4">
                              <div className="flex items-start min-w-0 flex-1">
                                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-red-100 dark:bg-red-900/20 rounded-lg flex items-center justify-center mr-3 sm:mr-4 shrink-0">
                                  <span className="text-red-600 dark:text-red-400 text-sm">💸</span>
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-gray-900 dark:text-gray-100">{categoryMap[exp.categoryId] || 'Unknown'}</div>
                                  <div className="text-sm text-gray-600 dark:text-gray-400 break-words">{exp.description}</div>
                                </div>
                              </div>
                              {!isEditing && (
                                <div className="text-right shrink-0">
                                  <div className="font-bold text-red-600 dark:text-red-400 text-lg whitespace-nowrap">
                                    {formatAmount(entered, currency)}
                                  </div>
                                  <div className="mt-2 flex gap-2 justify-end">
                                    <button
                                      type="button"
                                      onClick={() => startEdit(exp)}
                                      className="px-3 py-1 text-xs bg-yellow-500 hover:bg-yellow-600 text-white rounded-md transition-colors"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(exp.id)}
                                      className="px-3 py-1 text-xs bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>

                            {isEditing && (
                              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Amount</label>
                                  <input
                                    type="number"
                                    value={editAmount}
                                    onChange={(e) => setEditAmount(e.target.value)}
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Currency</label>
                                  <select
                                    value={editCurrency}
                                    onChange={(e) => setEditCurrency(e.target.value as 'MYR' | 'JPY')}
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  >
                                    <option value="JPY">JPY</option>
                                    <option value="MYR">MYR</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Date</label>
                                  <input
                                    type="date"
                                    value={editDate}
                                    onChange={(e) => setEditDate(e.target.value)}
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  />
                                </div>
                                <div className="sm:col-span-3 flex gap-2 justify-end">
                                  <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="px-3 py-1 text-xs bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => saveEdit(exp.id)}
                                    className="px-3 py-1 text-xs bg-green-600 hover:bg-green-700 text-white rounded-md transition-colors"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-600">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Day Summary</span>
                        <span className="text-xl font-bold text-gray-900 dark:text-gray-100">JPY {Math.round(dayTotalJPY).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}
