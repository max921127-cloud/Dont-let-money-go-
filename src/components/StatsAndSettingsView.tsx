import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  FileSpreadsheet,
  FolderUp,
  Palette,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CategoryBudgetItem,
  CategoryConfig,
  ExpenseCategoryId,
  MonthlySheet,
  QuickPreset,
  RollingBudgetMetrics,
} from '../types';
import { formatCurrency, formatShortDate } from '../lib/budget';
import { CATEGORY_COLOR_PALETTE, CATEGORY_EMOJI_OPTIONS } from '../lib/storage';

interface StatsAndSettingsViewProps {
  sheet: MonthlySheet;
  metrics: RollingBudgetMetrics;
  categories: CategoryConfig[];
  quickPresets: QuickPreset[];
  onEditSheet: () => void;
  onAddCategory: (payload: { name: string; emoji: string; color: string }) => void;
  onUpdateCategory: (
    id: ExpenseCategoryId,
    patch: Partial<Pick<CategoryConfig, 'name' | 'color' | 'emoji'>>
  ) => void;
  onDeleteCategory: (id: ExpenseCategoryId) => void;
  onAddCategoryBudget: (item: Omit<CategoryBudgetItem, 'id'>) => void;
  onUpdateCategoryBudget: (
    id: string,
    patch: Pick<CategoryBudgetItem, 'name' | 'categoryId' | 'amount'>
  ) => void;
  onDeleteCategoryBudget: (id: string) => void;
  onAddQuickPreset: (preset: Omit<QuickPreset, 'id'>) => void;
  onRemoveQuickPreset: (id: string) => void;
  onExportCsv: () => void;
  onImportCsvFile: (file: File) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onExportStandaloneHtml: () => void;
}

interface CategoryStatRow {
  category: CategoryConfig;
  amount: number;
  count: number;
  percentage: number;
}

export function StatsAndSettingsView({
  sheet,
  metrics,
  categories,
  quickPresets,
  onEditSheet,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddCategoryBudget,
  onUpdateCategoryBudget,
  onDeleteCategoryBudget,
  onAddQuickPreset,
  onRemoveQuickPreset,
  onExportCsv,
  onImportCsvFile,
  onExportJson,
  onImportJsonFile,
  onExportStandaloneHtml,
}: StatsAndSettingsViewProps) {
  const defaultCatId = categories[0]?.id || 'other';
  const [selectedCatId, setSelectedCatId] = useState<ExpenseCategoryId | null>(null);
  const [editingStyleCatId, setEditingStyleCatId] = useState<ExpenseCategoryId | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<ExpenseCategoryId | null>(null);

  // Add new expense category form state
  const [showAddCatForm, setShowAddCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('✨');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLOR_PALETTE[0]);

  // Category budget allocation states
  const [showAddBudgetForm, setShowAddBudgetForm] = useState(false);
  const [newBudgetCatId, setNewBudgetCatId] = useState<ExpenseCategoryId>(defaultCatId);
  const [newBudgetName, setNewBudgetName] = useState(categories[0]?.name || '餐飲');
  const [newBudgetAmount, setNewBudgetAmount] = useState('');

  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editBudgetName, setEditBudgetName] = useState('');
  const [editBudgetCatId, setEditBudgetCatId] = useState<ExpenseCategoryId>(defaultCatId);
  const [editBudgetAmount, setEditBudgetAmount] = useState('');

  // Quick preset creator state
  const [presetEmoji, setPresetEmoji] = useState('☕');
  const [presetLabel, setPresetLabel] = useState('');
  const [presetCatId, setPresetCatId] = useState<ExpenseCategoryId>(defaultCatId);
  const [showPresetForm, setShowPresetForm] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  // Expense-only category breakdown (income strictly isolated; removed categories preserved as fallback bucket)
  const { categoryStats, spentByCategory, expenseCount } = useMemo(() => {
    const totals = new Map<ExpenseCategoryId, { amount: number; count: number }>();
    const activeIds = new Set(categories.map((c) => c.id));
    for (const c of categories) {
      totals.set(c.id, { amount: 0, count: 0 });
    }
    const removedBucket = { amount: 0, count: 0 };
    let expCount = 0;

    for (const exp of sheet.expenses) {
      if (exp.type === 'income') continue;
      expCount += 1;
      const rawId = exp.categoryId as ExpenseCategoryId;
      const existing = totals.get(rawId);
      if (existing) {
        existing.amount += exp.amount;
        existing.count += 1;
      } else {
        totals.set(rawId, { amount: exp.amount, count: 1 });
      }
      if (!activeIds.has(rawId)) {
        removedBucket.amount += exp.amount;
        removedBucket.count += 1;
      }
    }

    const totalSpent = metrics.totalSpent;
    const stats: CategoryStatRow[] = categories.map((cat) => {
      const entry = totals.get(cat.id) || { amount: 0, count: 0 };
      const percentage = totalSpent > 0 ? (entry.amount / totalSpent) * 100 : 0;
      return {
        category: cat,
        amount: Math.round(entry.amount * 100) / 100,
        count: entry.count,
        percentage,
      };
    });

    if (removedBucket.amount > 0) {
      stats.push({
        category: {
          id: '__removed__',
          name: '已移除類別',
          emoji: '📦',
          color: '#64748B',
        },
        amount: Math.round(removedBucket.amount * 100) / 100,
        count: removedBucket.count,
        percentage: totalSpent > 0 ? (removedBucket.amount / totalSpent) * 100 : 0,
      });
    }

    stats.sort((a, b) => b.amount - a.amount);

    return { categoryStats: stats, spentByCategory: totals, expenseCount: expCount };
  }, [categories, sheet.expenses, metrics.totalSpent]);

  const activeStat = selectedCatId
    ? categoryStats.find((s) => s.category.id === selectedCatId) || null
    : null;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    let accumulatedRatio = 0;
    return categoryStats
      .filter((s) => s.amount > 0)
      .map((stat) => {
        const ratio = metrics.totalSpent > 0 ? stat.amount / metrics.totalSpent : 0;
        const dashLength = ratio * circumference;
        const dashOffset = -accumulatedRatio * circumference;
        accumulatedRatio += ratio;
        return {
          ...stat,
          dashLength,
          dashOffset,
        };
      });
  }, [categoryStats, metrics.totalSpent, circumference]);

  const budgetUsedPct =
    sheet.budget > 0 ? Math.min(100, Math.round((metrics.totalSpent / sheet.budget) * 100)) : 0;

  const totalAllocatedCategoryBudget = useMemo(
    () => sheet.categoryBudgets.reduce((sum, item) => sum + item.amount, 0),
    [sheet.categoryBudgets]
  );

  const handleOpenAddBudget = () => {
    const defaultCat = categories[0];
    setNewBudgetCatId(defaultCat.id);
    setNewBudgetName(defaultCat.name);
    setNewBudgetAmount('');
    setShowAddBudgetForm(true);
  };

  const handleCreateBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newBudgetAmount);
    const trimmed = newBudgetName.trim();
    if (!trimmed || !Number.isFinite(amt) || amt <= 0) return;

    onAddCategoryBudget({
      name: trimmed,
      categoryId: newBudgetCatId,
      amount: Math.round(amt),
    });
    setShowAddBudgetForm(false);
    setNewBudgetAmount('');
  };

  const handleStartEditBudget = (item: CategoryBudgetItem) => {
    setEditingBudgetId(item.id);
    setEditBudgetName(item.name);
    setEditBudgetCatId(item.categoryId);
    setEditBudgetAmount(String(item.amount));
  };

  const handleSaveEditBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBudgetId) return;
    const amt = Number(editBudgetAmount);
    const trimmed = editBudgetName.trim();
    if (!trimmed || !Number.isFinite(amt) || amt <= 0) return;

    onUpdateCategoryBudget(editingBudgetId, {
      name: trimmed,
      categoryId: editBudgetCatId,
      amount: Math.round(amt),
    });
    setEditingBudgetId(null);
  };

  const handleAddPresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetLabel.trim();
    if (!trimmed) return;
    onAddQuickPreset({
      label: trimmed,
      emoji: presetEmoji.trim() || '✨',
      categoryId: presetCatId,
      defaultNote: trimmed,
    });
    setPresetLabel('');
    setShowPresetForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Cashflow/Spending Chart & Custom Category Budgets */}
      <div className="lg:col-span-7 space-y-5">
        {/* Monthly Cashflow & Spending Breakdown Card */}
        <section className="rounded-3xl bg-[#15161A] border border-white/[0.07] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-[17px] font-bold text-[#F5F6F8]">
                {sheet.name} 收支與支出佔比
              </h2>
              <p className="mt-0.5 text-[12px] text-[#8E929B]">
                結帳日 {formatShortDate(sheet.statementDate)} ·{' '}
                {metrics.isStatementClosed
                  ? '已結帳（剩 0 天）'
                  : `剩 ${metrics.remainingDays} 天`}{' '}
                · {expenseCount} 筆支出
              </p>
            </div>
            <button
              type="button"
              onClick={onEditSheet}
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-[13px] font-medium text-[#E5E7EB] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>帳目設定</span>
            </button>
          </div>

          {/* 3-Column Cashflow Summary: 本期總收入 / 總支出 / 淨結餘 */}
          <div className="grid grid-cols-3 gap-3 pb-4 mb-4 border-b border-white/[0.06]">
            <div>
              <div className="text-[12px] text-[#8E929B]">本期總收入</div>
              <div className="mt-1 text-[17px] sm:text-[20px] font-bold text-[#34D399] tabular-nums">
                {metrics.totalIncome > 0
                  ? formatCurrency(metrics.totalIncome, true)
                  : '$0'}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[#8E929B]">本期總支出</div>
              <div className="mt-1 text-[17px] sm:text-[20px] font-bold text-[#F5F6F8] tabular-nums">
                {formatCurrency(metrics.totalSpent)}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[#8E929B]">淨結餘</div>
              <div
                className={`mt-1 text-[17px] sm:text-[20px] font-bold tabular-nums ${
                  metrics.netBalance < 0 ? 'text-[#FF6B6B]' : 'text-[#34D399]'
                }`}
              >
                {metrics.netBalance > 0
                  ? formatCurrency(metrics.netBalance, true)
                  : formatCurrency(metrics.netBalance)}
              </div>
            </div>
          </div>

          {/* Quiet Budget Context Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-5 mb-5 border-b border-white/[0.06] text-[12px] text-[#8E929B] tabular-nums">
            <span>
              本期總預算{' '}
              <strong className="text-[#F5F6F8] font-semibold">
                {formatCurrency(sheet.budget)}
              </strong>
            </span>
            <span>
              預算剩餘{' '}
              <strong
                className={`font-semibold ${
                  metrics.overallRemaining < 0 ? 'text-[#FF6B6B]' : 'text-[#34D399]'
                }`}
              >
                {formatCurrency(metrics.overallRemaining)}
              </strong>{' '}
              · 已使用 {budgetUsedPct}%
            </span>
          </div>

          {/* Interactive Donut Chart + Expense Category Bars */}
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 164 164"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="各類別支出佔比圓餅圖"
              >
                <circle
                  cx="82"
                  cy="82"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => {
                  const isDimmed =
                    selectedCatId !== null && selectedCatId !== seg.category.id;
                  return (
                    <circle
                      key={seg.category.id}
                      cx="82"
                      cy="82"
                      r={radius}
                      fill="none"
                      stroke={seg.category.color}
                      strokeWidth={selectedCatId === seg.category.id ? 20 : 16}
                      strokeDasharray={`${Math.max(0, seg.dashLength - 2)} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.28 : 1}
                      className="transition-all duration-200 cursor-pointer"
                      onClick={() =>
                        setSelectedCatId((prev) =>
                          prev === seg.category.id ? null : seg.category.id
                        )
                      }
                    />
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                {activeStat ? (
                  <>
                    <span className="text-[12px] text-[#8E929B]">
                      {activeStat.category.emoji} {activeStat.category.name}
                    </span>
                    <span className="mt-0.5 text-[20px] font-extrabold text-[#F5F6F8] tabular-nums">
                      {formatCurrency(activeStat.amount)}
                    </span>
                    <span className="text-[12px] font-medium text-[#9CA3AF] tabular-nums">
                      {Math.round(activeStat.percentage)}%
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[12px] text-[#8E929B]">總支出</span>
                    <span className="mt-0.5 text-[20px] font-extrabold text-[#F5F6F8] tabular-nums">
                      {formatCurrency(metrics.totalSpent)}
                    </span>
                    <span className="text-[12px] text-[#8E929B] tabular-nums">
                      預算 {budgetUsedPct}%
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="w-full flex-1 space-y-3.5">
              {categoryStats.map((stat) => {
                const isSelected = selectedCatId === stat.category.id;
                const pctDisplay =
                  metrics.totalSpent > 0
                    ? stat.percentage >= 1 || stat.amount === 0
                      ? `${Math.round(stat.percentage)}%`
                      : '<1%'
                    : '0%';

                return (
                  <button
                    key={stat.category.id}
                    type="button"
                    onClick={() =>
                      setSelectedCatId((prev) =>
                        prev === stat.category.id ? null : stat.category.id
                      )
                    }
                    className={`w-full text-left rounded-xl p-2 -mx-2 transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[14px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[16px]" aria-hidden="true">
                          {stat.category.emoji}
                        </span>
                        <span className="font-medium text-[#F5F6F8] truncate">
                          {stat.category.name}
                        </span>
                        <span className="text-[12px] text-[#8E929B] tabular-nums whitespace-nowrap">
                          {pctDisplay} · {stat.count} 筆
                        </span>
                      </div>
                      <span className="font-bold text-[#F5F6F8] tabular-nums shrink-0">
                        {formatCurrency(stat.amount)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, stat.percentage)}%`,
                          backgroundColor: stat.category.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Custom Category Budget Allocation Card */}
        <section className="rounded-3xl bg-[#15161A] border border-white/[0.07] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[15px] font-bold text-[#F5F6F8]">分類預算分配</h3>
              <p className="mt-0.5 text-[12px] text-[#8E929B]">
                自訂各分類輔助上限（不覆蓋本期總預算 {formatCurrency(sheet.budget)}）
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                showAddBudgetForm ? setShowAddBudgetForm(false) : handleOpenAddBudget()
              }
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-[13px] font-medium text-[#F5F6F8] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增分類預算</span>
            </button>
          </div>

          {showAddBudgetForm && (
            <form
              onSubmit={handleCreateBudgetSubmit}
              className="mb-4 p-4 rounded-2xl bg-[#1B1D23] border border-white/[0.08] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#8E929B] mb-1">
                    對應消費類別
                  </label>
                  <select
                    value={newBudgetCatId}
                    onChange={(e) => {
                      const nextId = e.target.value as ExpenseCategoryId;
                      const prevCat = categoryMap.get(newBudgetCatId);
                      const nextCat = categoryMap.get(nextId);
                      setNewBudgetCatId(nextId);
                      if (!newBudgetName.trim() || newBudgetName === prevCat?.name) {
                        setNewBudgetName(nextCat?.name || '');
                      }
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[13px] text-[#F5F6F8] outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.emoji} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#8E929B] mb-1">
                    預算名稱
                  </label>
                  <input
                    type="text"
                    value={newBudgetName}
                    onChange={(e) => setNewBudgetName(e.target.value)}
                    placeholder="例如：飲食"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[14px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/25"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#8E929B] mb-1">
                    預算金額 ($)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={newBudgetAmount}
                    onChange={(e) => setNewBudgetAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[14px] font-semibold text-[#F5F6F8] tabular-nums placeholder:text-[#6B7280] outline-none focus:border-white/25"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBudgetForm(false)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] text-[13px] text-[#D1D5DB] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-[#F5F6F8] text-[#0B0C0E] text-[13px] font-bold cursor-pointer"
                >
                  新增
                </button>
              </div>
            </form>
          )}

          {sheet.categoryBudgets.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#8E929B]">
              尚未設定分類預算，點擊右上角「新增分類預算」即可開始追蹤各類別花費進度
            </p>
          ) : (
            <div className="space-y-4">
              {sheet.categoryBudgets.map((item) => {
                const cat = categoryMap.get(item.categoryId) || {
                  id: item.categoryId,
                  name: '已移除類別',
                  emoji: '📦',
                  color: '#94A3B8',
                };
                const spent = Math.round((spentByCategory.get(item.categoryId)?.amount || 0) * 100) / 100;
                const isOver = spent > item.amount;
                const pct = item.amount > 0 ? Math.min(100, Math.round((spent / item.amount) * 100)) : 0;
                const isEditing = editingBudgetId === item.id;

                if (isEditing) {
                  return (
                    <form
                      key={item.id}
                      onSubmit={handleSaveEditBudget}
                      className="p-3.5 rounded-2xl bg-[#1B1D23] border border-white/[0.1] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <select
                          value={editBudgetCatId}
                          onChange={(e) => setEditBudgetCatId(e.target.value as ExpenseCategoryId)}
                          aria-label="對應消費類別"
                          className="sm:col-span-4 min-h-[40px] px-2.5 rounded-xl bg-[#131418] border border-white/[0.08] text-[13px] text-[#F5F6F8] outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.emoji} {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editBudgetName}
                          onChange={(e) => setEditBudgetName(e.target.value)}
                          aria-label="分類預算名稱"
                          className="sm:col-span-4 min-h-[40px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[13px] text-[#F5F6F8] outline-none"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          step="1"
                          value={editBudgetAmount}
                          onChange={(e) => setEditBudgetAmount(e.target.value)}
                          aria-label="分類預算金額"
                          className="sm:col-span-4 min-h-[40px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[13px] font-semibold text-[#F5F6F8] tabular-nums outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingBudgetId(null)}
                          className="min-h-[38px] px-3 rounded-lg bg-white/[0.06] text-[12px] text-[#D1D5DB] flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>取消</span>
                        </button>
                        <button
                          type="submit"
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#F5F6F8] text-[#0B0C0E] text-[12px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>儲存</span>
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 text-[14px]">
                        <span className="text-[16px]" aria-hidden="true">
                          {cat.emoji}
                        </span>
                        <span className="font-semibold text-[#F5F6F8] truncate">
                          {item.name}：
                        </span>
                        <span
                          className={`tabular-nums font-semibold ${
                            isOver ? 'text-[#FF6B6B]' : 'text-[#D1D5DB]'
                          }`}
                        >
                          {formatCurrency(spent)}
                        </span>
                        <span className="text-[#8E929B] tabular-nums">
                          / {formatCurrency(item.amount)}
                        </span>
                        {isOver && (
                          <span className="text-[12px] font-medium text-[#FF6B6B] whitespace-nowrap">
                            · 超支 {formatCurrency(spent - item.amount)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditBudget(item)}
                          aria-label={`編輯 ${item.name} 預算`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8E929B] hover:text-[#F5F6F8] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCategoryBudget(item.id)}
                          aria-label={`刪除 ${item.name} 預算`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8E929B] hover:text-[#FF6B6B] hover:bg-[#FF6B6B]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isOver ? '#FF6B6B' : cat.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[12px] text-[#8E929B] tabular-nums">
                <span>已分配分類預算合計</span>
                <span className="font-semibold text-[#D1D5DB]">
                  {formatCurrency(totalAllocatedCategoryBudget)}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Quick Preset Tags Manager */}
        <section className="rounded-3xl bg-[#15161A] border border-white/[0.07] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#F5F6F8]">常用快捷標籤</h3>
              <p className="text-[12px] text-[#8E929B] mt-0.5">
                支出記帳面板點擊一鍵帶入類別與備註
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPresetForm((v) => !v)}
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-[13px] font-medium text-[#F5F6F8] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增快捷</span>
            </button>
          </div>

          {showPresetForm && (
            <form
              onSubmit={handleAddPresetSubmit}
              className="mb-4 p-3.5 rounded-2xl bg-[#1B1D23] border border-white/[0.07] space-y-3"
            >
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={presetEmoji}
                  onChange={(e) => setPresetEmoji(e.target.value)}
                  maxLength={4}
                  aria-label="快捷 Emoji"
                  className="col-span-3 min-h-[42px] text-center text-[18px] rounded-xl bg-[#131418] border border-white/[0.08] text-[#F5F6F8] outline-none"
                />
                <input
                  type="text"
                  value={presetLabel}
                  onChange={(e) => setPresetLabel(e.target.value)}
                  placeholder="標籤與預設備註（例如：早餐）"
                  className="col-span-9 min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[14px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/25"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={presetCatId}
                  onChange={(e) => setPresetCatId(e.target.value as ExpenseCategoryId)}
                  aria-label="對應類別"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[13px] text-[#F5F6F8] outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#F5F6F8] text-[#0B0C0E] text-[13px] font-bold whitespace-nowrap cursor-pointer"
                >
                  加入
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-white/[0.06]">
            {quickPresets.map((preset) => {
              const cat = categories.find((c) => c.id === preset.categoryId);
              return (
                <div
                  key={preset.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[18px]" aria-hidden="true">
                      {preset.emoji}
                    </span>
                    <span className="text-[14px] font-medium text-[#F5F6F8] truncate">
                      {preset.label}
                    </span>
                    <span className="text-[12px] text-[#8E929B] whitespace-nowrap">
                      · {cat?.name || '其他'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveQuickPreset(preset.id)}
                    aria-label={`移除 ${preset.label}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#8E929B] hover:text-[#FF6B6B] hover:bg-[#FF6B6B]/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Column: Category Style & Backup Tools */}
      <div className="lg:col-span-5 space-y-5">
        {/* Category Color, Emoji, Add & Delete Customization */}
        <section className="rounded-3xl bg-[#15161A] border border-white/[0.07] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#9CA3AF]" />
                <h3 className="text-[15px] font-bold text-[#F5F6F8]">
                  支出類別顏色與圖示
                </h3>
              </div>
              <p className="text-[12px] text-[#8E929B] mt-1">
                可自由新增、調整或刪除類別，既有記帳紀錄皆會完整保留
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowAddCatForm((v) => !v);
                setNewCatName('');
                setNewCatEmoji('✨');
                setNewCatColor(
                  CATEGORY_COLOR_PALETTE[categories.length % CATEGORY_COLOR_PALETTE.length]
                );
              }}
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-[13px] font-medium text-[#F5F6F8] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增類別</span>
            </button>
          </div>

          {showAddCatForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newCatName.trim();
                if (!trimmed) return;
                onAddCategory({
                  name: trimmed,
                  emoji: newCatEmoji.trim() || '✨',
                  color: newCatColor,
                });
                setNewCatName('');
                setShowAddCatForm(false);
              }}
              className="mb-4 p-3.5 rounded-2xl bg-[#1B1D23] border border-white/[0.08] space-y-3"
            >
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newCatEmoji}
                  onChange={(e) => setNewCatEmoji(e.target.value)}
                  maxLength={4}
                  aria-label="新類別 Emoji"
                  className="col-span-3 min-h-[42px] text-center text-[18px] rounded-xl bg-[#131418] border border-white/[0.08] text-[#F5F6F8] outline-none"
                />
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="輸入類別名稱（例如：醫療、寵物）"
                  aria-label="新類別名稱"
                  className="col-span-9 min-h-[42px] px-3 rounded-xl bg-[#131418] border border-white/[0.08] text-[14px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/25"
                />
              </div>

              <div>
                <div className="text-[11px] text-[#8E929B] mb-2">選擇顏色</div>
                <div className="flex flex-wrap items-center gap-2">
                  {CATEGORY_COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewCatColor(hex)}
                      aria-label={`選擇顏色 ${hex}`}
                      className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                        newCatColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1B1D23] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label
                    title="自訂色碼"
                    className="w-6 h-6 rounded-full border border-dashed border-white/30 flex items-center justify-center text-[11px] text-[#9CA3AF] cursor-pointer overflow-hidden relative"
                  >
                    <span>+</span>
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={(e) => setNewCatColor(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#8E929B] mb-1.5">快速挑選 Emoji</div>
                <div className="grid grid-cols-8 gap-1.5">
                  {CATEGORY_EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setNewCatEmoji(emoji)}
                      className={`h-8 rounded-lg text-[16px] flex items-center justify-center transition-colors cursor-pointer ${
                        newCatEmoji === emoji
                          ? 'bg-white/[0.16] ring-1 ring-white/40'
                          : 'bg-[#131418] hover:bg-white/[0.09]'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddCatForm(false)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.06] text-[13px] text-[#D1D5DB] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-[#F5F6F8] text-[#0B0C0E] text-[13px] font-bold cursor-pointer"
                >
                  新增類別
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-white/[0.06]">
            {categories.map((cat) => {
              const expanded = editingStyleCatId === cat.id;
              const isConfirmingDelete = confirmDeleteCatId === cat.id;
              const canDeleteCat = categories.length > 1;
              return (
                <div key={cat.id} className="py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteCatId(null);
                      setEditingStyleCatId((prev) => (prev === cat.id ? null : cat.id));
                    }}
                    className="w-full min-h-[46px] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-[18px] shrink-0"
                        style={{ backgroundColor: `${cat.color}24` }}
                      >
                        {cat.emoji}
                      </span>
                      <span className="text-[14px] font-semibold text-[#F5F6F8] truncate">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className="w-5 h-5 rounded-full border border-white/20"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[12px] text-[#8E929B]">
                        {expanded ? '收合' : '調整'}
                      </span>
                    </div>
                  </button>

                  {expanded && (
                    <div className="mt-3 pb-2 space-y-3">
                      <div className="grid grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={cat.emoji}
                          maxLength={4}
                          onChange={(e) =>
                            onUpdateCategory(cat.id, { emoji: e.target.value })
                          }
                          aria-label={`${cat.name} Emoji`}
                          className="col-span-3 min-h-[40px] text-center text-[17px] rounded-xl bg-[#1C1E24] border border-white/[0.08] text-[#F5F6F8] outline-none"
                        />
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) =>
                            onUpdateCategory(cat.id, { name: e.target.value })
                          }
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              onUpdateCategory(cat.id, { name: '未命名類別' });
                            }
                          }}
                          aria-label="類別名稱"
                          className="col-span-9 min-h-[40px] px-3 rounded-xl bg-[#1C1E24] border border-white/[0.08] text-[14px] text-[#F5F6F8] outline-none focus:border-white/25"
                        />
                      </div>

                      <div>
                        <div className="text-[11px] text-[#8E929B] mb-2">選擇顏色</div>
                        <div className="flex flex-wrap items-center gap-2">
                          {CATEGORY_COLOR_PALETTE.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => onUpdateCategory(cat.id, { color: hex })}
                              aria-label={`設定 ${cat.name} 顏色為 ${hex}`}
                              className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                                cat.color.toLowerCase() === hex.toLowerCase()
                                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#15161A] scale-110'
                                  : 'hover:scale-105'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <label
                            title="自訂色碼"
                            className="w-7 h-7 rounded-full border border-dashed border-white/30 flex items-center justify-center text-[11px] text-[#9CA3AF] cursor-pointer overflow-hidden relative"
                          >
                            <span>+</span>
                            <input
                              type="color"
                              value={cat.color}
                              onChange={(e) =>
                                onUpdateCategory(cat.id, { color: e.target.value })
                              }
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-[#8E929B] mb-2">選擇 Emoji 圖示</div>
                        <div className="grid grid-cols-8 gap-1.5">
                          {CATEGORY_EMOJI_OPTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => onUpdateCategory(cat.id, { emoji })}
                              className={`h-9 rounded-lg text-[17px] flex items-center justify-center transition-colors cursor-pointer ${
                                cat.emoji === emoji
                                  ? 'bg-white/[0.16] ring-1 ring-white/40'
                                  : 'bg-[#1C1E24] hover:bg-white/[0.09]'
                              }`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Delete Category Action */}
                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#8E929B]">
                          {canDeleteCat
                            ? '刪除後既有紀錄不會遺失'
                            : '至少需保留一個支出類別'}
                        </span>
                        <button
                          type="button"
                          disabled={!canDeleteCat}
                          onClick={() => {
                            if (!canDeleteCat) return;
                            if (!isConfirmingDelete) {
                              setConfirmDeleteCatId(cat.id);
                            } else {
                              onDeleteCategory(cat.id);
                              setConfirmDeleteCatId(null);
                              setEditingStyleCatId(null);
                            }
                          }}
                          className={`min-h-[38px] px-3 rounded-xl text-[12px] font-semibold flex items-center gap-1.5 border whitespace-nowrap transition-colors ${
                            !canDeleteCat
                              ? 'bg-white/[0.04] text-[#6B7280] border-white/[0.06] cursor-not-allowed'
                              : isConfirmingDelete
                                ? 'bg-[#FF6B6B] text-[#0B0C0E] border-transparent cursor-pointer'
                                : 'bg-[#FF6B6B]/12 text-[#FF6B6B] border-[#FF6B6B]/25 hover:bg-[#FF6B6B]/20 cursor-pointer'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isConfirmingDelete ? '確認刪除' : '刪除此類別'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Data Backup & Export Section */}
        <section className="rounded-3xl bg-[#15161A] border border-white/[0.07] p-5 sm:p-6">
          <h3 className="text-[15px] font-bold text-[#F5F6F8]">
            資料備份與離線匯出
          </h3>
          <p className="mt-1 text-[12px] text-[#8E929B] leading-relaxed">
            所有資料皆儲存於本機瀏覽器。JSON 完整備份包含各月帳目與「存款與負債」資料，換機或清除快取時可一鍵還原。
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportCsv}
              className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1D1F26] hover:bg-[#252831] border border-white/[0.07] text-[13px] font-semibold text-[#F5F6F8] flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#34D399]" />
              <span>匯出 CSV</span>
            </button>

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1D1F26] hover:bg-[#252831] border border-white/[0.07] text-[13px] font-semibold text-[#F5F6F8] flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#38BDF8]" />
              <span>匯入 CSV</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1D1F26] hover:bg-[#252831] border border-white/[0.07] text-[13px] font-semibold text-[#F5F6F8] flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FBBF24]" />
              <span>JSON 完整備份</span>
            </button>

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#1D1F26] hover:bg-[#252831] border border-white/[0.07] text-[13px] font-semibold text-[#F5F6F8] flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              <FolderUp className="w-4 h-4 text-[#A78BFA]" />
              <span>還原 JSON</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExportStandaloneHtml}
            className="mt-2.5 w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-[13px] font-semibold text-[#E5E7EB] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <FileCode2 className="w-4 h-4 text-[#9CA3AF]" />
            <span>下載單一 HTML 離線版（含目前資料）</span>
          </button>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportCsvFile(file);
              e.target.value = '';
            }}
          />

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJsonFile(file);
              e.target.value = '';
            }}
          />
        </section>
      </div>
    </div>
  );
}
