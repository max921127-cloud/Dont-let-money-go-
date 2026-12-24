import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Landmark,
  PieChart,
  Plus,
  ReceiptText,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AppData,
  AssetsLiabilitiesData,
  CategoryBudgetItem,
  CategoryConfig,
  CategoryId,
  DebtType,
  DepositType,
  ExpenseCategoryId,
  ExpenseItem,
  QuickPreset,
  TransactionType,
} from './types';
import { calculateRollingMetrics, formatCurrency, formatShortDate } from './lib/budget';
import { createId, loadAppData, saveAppData } from './lib/storage';
import { loadAssetsData, saveAssetsData } from './lib/assetsStorage';
import {
  exportFullJsonBackup,
  exportSheetToCsv,
  exportStandaloneSingleHtml,
  parseCsvIntoExpenses,
  validateImportedJson,
} from './lib/exportUtils';
import { HeroAllowanceCard } from './components/HeroAllowanceCard';
import { ExpenseList } from './components/ExpenseList';
import { ExpenseModal } from './components/ExpenseModal';
import { SheetModal } from './components/SheetModal';
import { StatsAndSettingsView } from './components/StatsAndSettingsView';
import { AssetsLiabilitiesView } from './components/AssetsLiabilitiesView';

type ActiveTab = 'home' | 'assets' | 'stats';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [assetsData, setAssetsData] = useState<AssetsLiabilitiesData>(() => loadAssetsData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [editingSheetMode, setEditingSheetMode] = useState<'create' | 'edit'>('create');

  // Toast message
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    saveAssetsData(assetsData);
  }, [assetsData]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const activeSheet = useMemo(() => {
    return data.sheets.find((s) => s.id === data.activeSheetId) || data.sheets[0];
  }, [data.sheets, data.activeSheetId]);

  const metrics = useMemo(() => {
    return calculateRollingMetrics(activeSheet);
  }, [activeSheet]);

  const budgetUsedPercent =
    activeSheet.budget > 0
      ? Math.min(100, Math.round((metrics.totalSpent / activeSheet.budget) * 100))
      : 0;

  // Sheet switching & CRUD
  const handleSelectSheet = (sheetId: string) => {
    setData((prev) => ({ ...prev, activeSheetId: sheetId }));
  };

  const handleOpenNewSheet = () => {
    setEditingSheetMode('create');
    setSheetModalOpen(true);
  };

  const handleOpenEditSheet = () => {
    setEditingSheetMode('edit');
    setSheetModalOpen(true);
  };

  const handleSaveSheet = (payload: {
    id?: string;
    name: string;
    budget: number;
    statementDate: string;
  }) => {
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) =>
          s.id === payload.id
            ? {
                ...s,
                name: payload.name,
                budget: payload.budget,
                statementDate: payload.statementDate,
              }
            : s
        ),
      }));
      showToast('已更新帳目設定');
    } else {
      const newId = createId('sheet');
      setData((prev) => ({
        ...prev,
        activeSheetId: newId,
        sheets: [
          {
            id: newId,
            name: payload.name,
            budget: payload.budget,
            statementDate: payload.statementDate,
            expenses: [],
            categoryBudgets: [],
            createdAt: Date.now(),
          },
          ...prev.sheets,
        ],
      }));
      showToast(`已新增「${payload.name}」帳目`);
    }
    setSheetModalOpen(false);
  };

  const handleDeleteSheet = (sheetId: string) => {
    if (data.sheets.length <= 1) {
      showToast('至少需保留一個月份帳目，無法刪除');
      return;
    }
    setData((prev) => {
      const remaining = prev.sheets.filter((s) => s.id !== sheetId);
      return {
        ...prev,
        sheets: remaining,
        activeSheetId: remaining[0].id,
      };
    });
    setSheetModalOpen(false);
    showToast('已刪除月份帳目');
  };

  // Expense & Income CRUD
  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const handleOpenEditExpense = (expense: ExpenseItem) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = (payload: {
    id?: string;
    type: TransactionType;
    amount: number;
    categoryId: CategoryId;
    note: string;
    date: string;
  }) => {
    setData((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) => {
        if (s.id !== activeSheet.id) return s;
        if (payload.id) {
          return {
            ...s,
            expenses: s.expenses.map((exp) =>
              exp.id === payload.id
                ? {
                    ...exp,
                    type: payload.type,
                    amount: payload.amount,
                    categoryId: payload.categoryId,
                    note: payload.note,
                    date: payload.date,
                  }
                : exp
            ),
          };
        }
        return {
          ...s,
          expenses: [
            {
              id: createId('exp'),
              type: payload.type,
              amount: payload.amount,
              categoryId: payload.categoryId,
              note: payload.note,
              date: payload.date,
              createdAt: Date.now(),
            },
            ...s.expenses,
          ],
        };
      }),
    }));
    setExpenseModalOpen(false);
    showToast(
      payload.id
        ? '已更新收支紀錄'
        : payload.type === 'income'
          ? '已記錄一筆收入'
          : '已新增消費紀錄'
    );
  };

  const handleDeleteExpense = (expenseId: string) => {
    setData((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) =>
        s.id === activeSheet.id
          ? { ...s, expenses: s.expenses.filter((e) => e.id !== expenseId) }
          : s
      ),
    }));
    setExpenseModalOpen(false);
    showToast('已刪除紀錄');
  };

  // Category budgets CRUD
  const handleAddCategoryBudget = (item: Omit<CategoryBudgetItem, 'id'>) => {
    setData((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) =>
        s.id === activeSheet.id
          ? {
              ...s,
              categoryBudgets: [
                ...s.categoryBudgets,
                { ...item, id: createId('cb') },
              ],
            }
          : s
      ),
    }));
    showToast(`已新增「${item.name}」分類預算`);
  };

  const handleUpdateCategoryBudget = (
    id: string,
    patch: Pick<CategoryBudgetItem, 'name' | 'categoryId' | 'amount'>
  ) => {
    setData((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) =>
        s.id === activeSheet.id
          ? {
              ...s,
              categoryBudgets: s.categoryBudgets.map((cb) =>
                cb.id === id ? { ...cb, ...patch } : cb
              ),
            }
          : s
      ),
    }));
    showToast('已更新分類預算');
  };

  const handleDeleteCategoryBudget = (id: string) => {
    setData((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) =>
        s.id === activeSheet.id
          ? {
              ...s,
              categoryBudgets: s.categoryBudgets.filter((cb) => cb.id !== id),
            }
          : s
      ),
    }));
    showToast('已刪除分類預算');
  };

  // Category CRUD & style customization (preserves all existing records)
  const handleAddCategory = (payload: {
    name: string;
    emoji: string;
    color: string;
  }) => {
    const trimmed = payload.name.trim();
    if (!trimmed) return;
    setData((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id: createId('cat'),
          name: trimmed,
          emoji: payload.emoji.trim() || '✨',
          color: payload.color || '#94A3B8',
        },
      ],
    }));
    showToast(`已新增支出類別「${trimmed}」`);
  };

  const handleUpdateCategory = (
    id: ExpenseCategoryId,
    patch: Partial<Pick<CategoryConfig, 'name' | 'color' | 'emoji'>>
  ) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleDeleteCategory = (id: ExpenseCategoryId) => {
    if (data.categories.length <= 1) {
      showToast('至少需保留一個支出類別');
      return;
    }
    const target = data.categories.find((c) => c.id === id);
    setData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
    showToast(
      target
        ? `已刪除「${target.name}」類別（既有紀錄已保留）`
        : '已刪除類別（既有紀錄已保留）'
    );
  };

  const handleAddQuickPreset = (preset: Omit<QuickPreset, 'id'>) => {
    setData((prev) => ({
      ...prev,
      quickPresets: [
        ...prev.quickPresets,
        {
          ...preset,
          id: createId('preset'),
        },
      ],
    }));
    showToast(`已新增快捷「${preset.label}」`);
  };

  const handleRemoveQuickPreset = (id: string) => {
    setData((prev) => ({
      ...prev,
      quickPresets: prev.quickPresets.filter((p) => p.id !== id),
    }));
    showToast('已移除快捷標籤');
  };

  // Deposits & Liabilities CRUD (strictly isolated from monthly budgets)
  const handleSaveDeposit = (payload: {
    id?: string;
    type: DepositType;
    name: string;
    balance: number;
    monthlyNote: string;
  }) => {
    setAssetsData((prev) => {
      if (payload.id) {
        return {
          ...prev,
          deposits: prev.deposits.map((d) =>
            d.id === payload.id
              ? {
                  ...d,
                  type: payload.type,
                  name: payload.name,
                  balance: payload.balance,
                  monthlyNote: payload.monthlyNote,
                }
              : d
          ),
        };
      }
      return {
        ...prev,
        deposits: [
          {
            id: createId('dep'),
            type: payload.type,
            name: payload.name,
            balance: payload.balance,
            monthlyNote: payload.monthlyNote,
            createdAt: Date.now(),
          },
          ...prev.deposits,
        ],
      };
    });
    showToast(payload.id ? '已更新存款項目' : '已新增存款項目');
  };

  const handleDeleteDeposit = (id: string) => {
    setAssetsData((prev) => ({
      ...prev,
      deposits: prev.deposits.filter((d) => d.id !== id),
    }));
    showToast('已刪除存款項目');
  };

  const handleSaveDebt = (payload: {
    id?: string;
    type: DebtType;
    name: string;
    monthlyAmount: number;
    paidInstallments: number;
    totalInstallments: number;
  }) => {
    setAssetsData((prev) => {
      if (payload.id) {
        return {
          ...prev,
          debts: prev.debts.map((d) =>
            d.id === payload.id
              ? {
                  ...d,
                  type: payload.type,
                  name: payload.name,
                  monthlyAmount: payload.monthlyAmount,
                  paidInstallments: payload.paidInstallments,
                  totalInstallments: payload.totalInstallments,
                }
              : d
          ),
        };
      }
      return {
        ...prev,
        debts: [
          {
            id: createId('debt'),
            type: payload.type,
            name: payload.name,
            monthlyAmount: payload.monthlyAmount,
            paidInstallments: payload.paidInstallments,
            totalInstallments: payload.totalInstallments,
            createdAt: Date.now(),
          },
          ...prev.debts,
        ],
      };
    });
    showToast(payload.id ? '已更新分期項目' : '已新增分期項目');
  };

  const handleDeleteDebt = (id: string) => {
    setAssetsData((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== id),
    }));
    showToast('已刪除分期項目');
  };

  const handlePayOneInstallment = (id: string) => {
    let updatedName = '';
    let reachedTotal = false;

    setAssetsData((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => {
        if (d.id !== id) return d;
        if (d.paidInstallments >= d.totalInstallments) return d;
        const nextPaid = Math.min(d.totalInstallments, d.paidInstallments + 1);
        updatedName = d.name;
        reachedTotal = nextPaid >= d.totalInstallments;
        return { ...d, paidInstallments: nextPaid };
      }),
    }));

    if (updatedName) {
      showToast(
        reachedTotal
          ? `「${updatedName}」已全數繳清`
          : `「${updatedName}」已繳期數 +1`
      );
    }
  };

  // Backup handlers
  const handleExportCsv = () => {
    exportSheetToCsv(activeSheet, data.categories);
    showToast(`已匯出 ${activeSheet.name} CSV`);
  };

  const handleImportCsvFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { expenses, skipped } = parseCsvIntoExpenses(text, data.categories);
      if (expenses.length === 0) {
        showToast('未讀取到有效的 CSV 紀錄');
        return;
      }
      setData((prev) => ({
        ...prev,
        sheets: prev.sheets.map((s) =>
          s.id === activeSheet.id
            ? { ...s, expenses: [...expenses, ...s.expenses] }
            : s
        ),
      }));
      showToast(
        skipped > 0
          ? `已匯入 ${expenses.length} 筆紀錄（略過 ${skipped} 筆）`
          : `已匯入 ${expenses.length} 筆紀錄至 ${activeSheet.name}`
      );
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExportJson = () => {
    exportFullJsonBackup(data, assetsData);
    showToast('已匯出 JSON 完整備份（含存款與負債）');
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const validated = validateImportedJson(String(reader.result || ''));
      if (!validated) {
        showToast('JSON 備份格式無效，無法還原');
        return;
      }
      setData(validated.appData);
      if (validated.assetsLiabilities) {
        setAssetsData(validated.assetsLiabilities);
      }
      showToast(
        validated.assetsLiabilities
          ? `已還原 ${validated.appData.sheets.length} 個月份帳目與存款負債`
          : `已還原 ${validated.appData.sheets.length} 個月份帳目`
      );
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExportStandaloneHtml = () => {
    exportStandaloneSingleHtml(data);
    showToast('已下載單一 HTML 離線版');
  };

  return (
    <div className="min-h-dvh bg-[#0B0C0E] text-[#F5F6F8] flex flex-col">
      {/* Compact Sticky Top Bar (56px) */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0C0E]/90 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Monthly Sheet Switcher + Edit Button */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative flex items-center min-w-0">
              <select
                value={activeSheet.id}
                onChange={(e) => handleSelectSheet(e.target.value)}
                aria-label="切換月份帳目"
                className="appearance-none min-h-[40px] pl-3.5 pr-8 rounded-xl bg-[#15161A] hover:bg-[#1B1D23] border border-white/[0.08] text-[14px] sm:text-[15px] font-bold text-[#F5F6F8] max-w-[155px] sm:max-w-[195px] truncate outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer transition-colors"
              >
                {data.sheets.map((sheet) => (
                  <option key={sheet.id} value={sheet.id} className="bg-[#15161A] text-[#F5F6F8]">
                    {sheet.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-[#8E929B] absolute right-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenEditSheet}
              aria-label="編輯目前帳目預算、結帳日或刪除帳目"
              title="編輯帳目設定與刪除"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8E929B] hover:text-[#F5F6F8] hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Center (Desktop): Clean 3-Tab Text Navigation */}
          <nav
            aria-label="主要分頁導覽"
            className="hidden md:flex items-center gap-7 text-[14px] font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'home'
                  ? 'text-[#F5F6F8] font-semibold'
                  : 'text-[#8E929B] hover:text-[#D1D5DB]'
              }`}
            >
              記帳
              {activeTab === 'home' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#F5F6F8] rounded-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assets')}
              className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'assets'
                  ? 'text-[#F5F6F8] font-semibold'
                  : 'text-[#8E929B] hover:text-[#D1D5DB]'
              }`}
            >
              存款與負債
              {activeTab === 'assets' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#F5F6F8] rounded-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'stats'
                  ? 'text-[#F5F6F8] font-semibold'
                  : 'text-[#8E929B] hover:text-[#D1D5DB]'
              }`}
            >
              統計與設定
              {activeTab === 'stats' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#F5F6F8] rounded-full" />
              )}
            </button>
          </nav>

          {/* Right: Add Monthly Sheet Button */}
          <button
            type="button"
            onClick={handleOpenNewSheet}
            className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-[#F5F6F8] hover:bg-white text-[#0B0C0E] text-[13px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">新增月份帳目</span>
            <span className="sm:hidden">新增月份</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-14">
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Rail: Hero Daily Allowance Card */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              <HeroAllowanceCard metrics={metrics} />

              {/* Desktop-only quiet monthly context summary */}
              <div className="hidden lg:block rounded-2xl bg-[#15161A] border border-white/[0.07] p-5">
                <div className="flex items-center justify-between text-[13px] text-[#8E929B]">
                  <span>{activeSheet.name} 預算進度</span>
                  <span className="tabular-nums text-[#D1D5DB] font-medium">
                    {budgetUsedPercent}%
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      metrics.overallRemaining < 0 ? 'bg-[#FF6B6B]' : 'bg-[#34D399]'
                    }`}
                    style={{ width: `${budgetUsedPercent}%` }}
                  />
                </div>
                <div className="mt-3.5 flex items-center justify-between text-[12px] text-[#8E929B] tabular-nums">
                  <span>
                    已支出{' '}
                    <strong className="text-[#F5F6F8] font-semibold">
                      {formatCurrency(metrics.totalSpent)}
                    </strong>{' '}
                    / {formatCurrency(activeSheet.budget)}
                  </span>
                  <span>結帳日 {formatShortDate(activeSheet.statementDate)}</span>
                </div>
              </div>
            </div>

            {/* Right Rail: Date-Grouped Expense & Income List */}
            <div className="lg:col-span-7">
              <ExpenseList
                expenses={activeSheet.expenses}
                categories={data.categories}
                onSelectExpense={handleOpenEditExpense}
                onAddFirst={handleOpenAddExpense}
              />
            </div>
          </div>
        )}

        {activeTab === 'assets' && (
          <AssetsLiabilitiesView
            data={assetsData}
            onSaveDeposit={handleSaveDeposit}
            onDeleteDeposit={handleDeleteDeposit}
            onSaveDebt={handleSaveDebt}
            onDeleteDebt={handleDeleteDebt}
            onPayOneInstallment={handlePayOneInstallment}
          />
        )}

        {activeTab === 'stats' && (
          <StatsAndSettingsView
            sheet={activeSheet}
            metrics={metrics}
            categories={data.categories}
            quickPresets={data.quickPresets}
            onEditSheet={handleOpenEditSheet}
            onAddCategory={handleAddCategory}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
            onAddCategoryBudget={handleAddCategoryBudget}
            onUpdateCategoryBudget={handleUpdateCategoryBudget}
            onDeleteCategoryBudget={handleDeleteCategoryBudget}
            onAddQuickPreset={handleAddQuickPreset}
            onRemoveQuickPreset={handleRemoveQuickPreset}
            onExportCsv={handleExportCsv}
            onImportCsvFile={handleImportCsvFile}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onExportStandaloneHtml={handleExportStandaloneHtml}
          />
        )}
      </main>

      {/* Prominent Bottom-Right Quick Add "+" FAB on Home tab */}
      {activeTab === 'home' && (
        <button
          type="button"
          onClick={handleOpenAddExpense}
          aria-label="新增一筆記帳"
          className="fixed right-5 bottom-[76px] md:right-8 md:bottom-8 z-30 w-14 h-14 rounded-full bg-[#F5F6F8] hover:bg-white text-[#0B0C0E] shadow-[0_10px_28px_rgba(0,0,0,0.55)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0C0E]"
        >
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </button>
      )}

      {/* Mobile Fixed 3-Tab Bottom Navigation Bar (56px) */}
      <nav
        aria-label="底部功能切換"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#101114]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-3 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'home' ? 'text-[#F5F6F8]' : 'text-[#737882]'
            }`}
          >
            <ReceiptText className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">記帳</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'assets' ? 'text-[#F5F6F8]' : 'text-[#737882]'
            }`}
          >
            <Landmark className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">存款與負債</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'stats' ? 'text-[#F5F6F8]' : 'text-[#737882]'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">統計與設定</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <ExpenseModal
        isOpen={expenseModalOpen}
        editingExpense={editingExpense}
        categories={data.categories}
        quickPresets={data.quickPresets}
        onClose={() => setExpenseModalOpen(false)}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
      />

      <SheetModal
        isOpen={sheetModalOpen}
        editingSheet={editingSheetMode === 'edit' ? activeSheet : null}
        existingNames={data.sheets.map((s) => s.name)}
        canDelete={data.sheets.length > 1}
        onClose={() => setSheetModalOpen(false)}
        onSave={handleSaveSheet}
        onDelete={handleDeleteSheet}
      />

      {/* Non-blocking Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#22252D] border border-white/[0.1] text-[13px] font-medium text-[#F5F6F8] shadow-xl whitespace-nowrap animate-fade-in"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
