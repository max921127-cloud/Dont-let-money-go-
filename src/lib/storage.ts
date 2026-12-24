import {
  AppData,
  CategoryBudgetItem,
  CategoryConfig,
  ExpenseCategoryId,
  ExpenseItem,
  IncomeCategoryConfig,
  IncomeCategoryId,
  MonthlySheet,
  QuickPreset,
} from '../types';
import { addDaysToDateStr, formatLocalDate, getTodayDateStr } from './budget';

export const STORAGE_KEY = 'daily_allowance_ledger_v1';

export const CATEGORY_COLOR_PALETTE = [
  '#F59E0B', // Warm Amber
  '#38BDF8', // Sky Blue
  '#A78BFA', // Soft Violet
  '#34D399', // Mint Green
  '#FB7185', // Coral Rose
  '#94A3B8', // Cool Slate
  '#FB923C', // Tangerine
  '#2DD4BF', // Teal
  '#F472B6', // Pink
  '#60A5FA', // Periwinkle
  '#FACC15', // Soft Yellow
  '#E879F9', // Orchid
];

export const CATEGORY_EMOJI_OPTIONS = [
  '🍜', '🍱', '☕', '🧋', '🚇', '🚌', '⛽', '🚕',
  '🎬', '🎮', '🎵', '🍺', '🧴', '🏪', '🧻', '💊',
  '🛍️', '👕', '👟', '📱', '📦', '✨', '🏠', '🎁',
];

export const DEFAULT_CATEGORIES: CategoryConfig[] = [
  { id: 'food', name: '餐飲', emoji: '🍜', color: '#F59E0B' },
  { id: 'transport', name: '交通', emoji: '🚇', color: '#38BDF8' },
  { id: 'entertainment', name: '娛樂', emoji: '🎬', color: '#A78BFA' },
  { id: 'daily', name: '日用', emoji: '🧴', color: '#34D399' },
  { id: 'shopping', name: '購物', emoji: '🛍️', color: '#FB7185' },
  { id: 'other', name: '其他', emoji: '📦', color: '#94A3B8' },
];

export const INCOME_CATEGORIES: IncomeCategoryConfig[] = [
  { id: 'salary', name: '薪水', emoji: '💰', color: '#34D399' },
  { id: 'bonus', name: '獎金', emoji: '🎁', color: '#2DD4BF' },
  { id: 'other_income', name: '其他收入', emoji: '💵', color: '#60A5FA' },
];

export const INCOME_QUICK_PRESETS: Array<{
  id: string;
  label: string;
  emoji: string;
  categoryId: IncomeCategoryId;
  defaultNote: string;
}> = [
  { id: 'inc-salary', label: '月薪', emoji: '💰', categoryId: 'salary', defaultNote: '本月薪資' },
  { id: 'inc-bonus', label: '獎金', emoji: '🎁', categoryId: 'bonus', defaultNote: '績效獎金' },
  { id: 'inc-side', label: '副業', emoji: '💵', categoryId: 'other_income', defaultNote: '兼職收入' },
  { id: 'inc-refund', label: '退款', emoji: '🧾', categoryId: 'other_income', defaultNote: '消費退款' },
];

export const DEFAULT_QUICK_PRESETS: QuickPreset[] = [
  { id: 'preset-coffee', label: '咖啡', emoji: '☕', categoryId: 'food', defaultNote: '咖啡' },
  { id: 'preset-lunch', label: '午餐', emoji: '🍱', categoryId: 'food', defaultNote: '午餐' },
  { id: 'preset-dinner', label: '晚餐', emoji: '🍜', categoryId: 'food', defaultNote: '晚餐' },
  { id: 'preset-drink', label: '飲料', emoji: '🧋', categoryId: 'food', defaultNote: '手搖飲' },
  { id: 'preset-mrt', label: '捷運', emoji: '🚇', categoryId: 'transport', defaultNote: '捷運通勤' },
  { id: 'preset-cvs', label: '超商', emoji: '🏪', categoryId: 'daily', defaultNote: '超商採買' },
  { id: 'preset-gas', label: '加油', emoji: '⛽', categoryId: 'transport', defaultNote: '機車加油' },
  { id: 'preset-movie', label: '電影', emoji: '🎬', categoryId: 'entertainment', defaultNote: '電影票' },
  { id: 'preset-shop', label: '網購', emoji: '🛍️', categoryId: 'shopping', defaultNote: '網購消費' },
];

export const EXPENSE_CATEGORY_IDS: ExpenseCategoryId[] = [
  'food',
  'transport',
  'entertainment',
  'daily',
  'shopping',
  'other',
];

export const INCOME_CATEGORY_IDS: IncomeCategoryId[] = [
  'salary',
  'bonus',
  'other_income',
];

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialAppData(): AppData {
  const now = new Date();
  const todayStr = getTodayDateStr();
  const yesterdayStr = addDaysToDateStr(todayStr, -1);
  const twoDaysAgoStr = addDaysToDateStr(todayStr, -2);

  const nextMonthFifth = new Date(now.getFullYear(), now.getMonth() + 1, 5);
  const statementDateStr = formatLocalDate(nextMonthFifth);
  const sheetName = `${now.getFullYear()}年${now.getMonth() + 1}月`;
  const sheetId = createId('sheet');

  return {
    version: 2,
    activeSheetId: sheetId,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    quickPresets: DEFAULT_QUICK_PRESETS.map((p) => ({ ...p })),
    sheets: [
      {
        id: sheetId,
        name: sheetName,
        budget: 15000,
        statementDate: statementDateStr,
        createdAt: Date.now(),
        categoryBudgets: [
          { id: createId('cb'), name: '飲食', categoryId: 'food', amount: 6000 },
          { id: createId('cb'), name: '交通', categoryId: 'transport', amount: 2000 },
          { id: createId('cb'), name: '娛樂', categoryId: 'entertainment', amount: 2500 },
        ],
        expenses: [
          {
            id: createId('exp'),
            type: 'expense',
            amount: 85,
            categoryId: 'food',
            note: '冰美式咖啡',
            date: todayStr,
            createdAt: Date.now() - 1000 * 60 * 30,
          },
          {
            id: createId('exp'),
            type: 'expense',
            amount: 145,
            categoryId: 'food',
            note: '健康餐盒午餐',
            date: todayStr,
            createdAt: Date.now() - 1000 * 60 * 120,
          },
          {
            id: createId('exp'),
            type: 'expense',
            amount: 500,
            categoryId: 'transport',
            note: '悠遊卡儲值',
            date: yesterdayStr,
            createdAt: Date.now() - 1000 * 60 * 60 * 22,
          },
          {
            id: createId('exp'),
            type: 'expense',
            amount: 360,
            categoryId: 'daily',
            note: '全聯日用品補貨',
            date: yesterdayStr,
            createdAt: Date.now() - 1000 * 60 * 60 * 26,
          },
          {
            id: createId('exp'),
            type: 'expense',
            amount: 290,
            categoryId: 'entertainment',
            note: '串流與電影',
            date: twoDaysAgoStr,
            createdAt: Date.now() - 1000 * 60 * 60 * 50,
          },
        ],
      },
    ],
  };
}

interface LegacySheetShape extends Partial<MonthlySheet> {
  nextPayday?: string;
}

export function normalizeSheet(raw: LegacySheetShape): MonthlySheet {
  const statementDate =
    typeof raw.statementDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.statementDate)
      ? raw.statementDate
      : typeof raw.nextPayday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.nextPayday)
        ? raw.nextPayday
        : getTodayDateStr();

  const expenses: ExpenseItem[] = Array.isArray(raw.expenses)
    ? raw.expenses
        .filter((e) => e && Number(e.amount) > 0)
        .map((e) => {
          const isIncome =
            e.type === 'income' ||
            INCOME_CATEGORY_IDS.includes(e.categoryId as IncomeCategoryId);
          const type = isIncome ? 'income' : 'expense';
          const categoryId = isIncome
            ? INCOME_CATEGORY_IDS.includes(e.categoryId as IncomeCategoryId)
              ? (e.categoryId as IncomeCategoryId)
              : 'other_income'
            : typeof e.categoryId === 'string' && e.categoryId.trim()
              ? e.categoryId.trim()
              : 'other';

          return {
            id: typeof e.id === 'string' && e.id ? e.id : createId('exp'),
            type,
            amount: Math.round(Number(e.amount) * 100) / 100,
            categoryId,
            note: typeof e.note === 'string' ? e.note : '',
            date:
              typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
                ? e.date
                : getTodayDateStr(),
            createdAt: Number(e.createdAt) || Date.now(),
          };
        })
    : [];

  const categoryBudgets: CategoryBudgetItem[] = Array.isArray(raw.categoryBudgets)
    ? raw.categoryBudgets
        .filter((cb) => cb && typeof cb.name === 'string' && Number(cb.amount) > 0)
        .map((cb) => ({
          id: typeof cb.id === 'string' && cb.id ? cb.id : createId('cb'),
          name: cb.name.trim() || '未命名分類',
          categoryId:
            typeof cb.categoryId === 'string' && cb.categoryId.trim()
              ? cb.categoryId.trim()
              : 'other',
          amount: Math.round(Number(cb.amount)),
        }))
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : createId('sheet'),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '未命名帳目',
    budget: Math.max(0, Number(raw.budget) || 0),
    statementDate,
    expenses,
    categoryBudgets,
    createdAt: Number(raw.createdAt) || Date.now(),
  };
}

export function sanitizeCategories(rawCategories: unknown): CategoryConfig[] {
  if (!Array.isArray(rawCategories) || rawCategories.length === 0) {
    return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  }

  const seen = new Set<string>();
  const sanitized: CategoryConfig[] = [];

  for (const item of rawCategories) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Partial<CategoryConfig>;
    const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : '';
    const name = typeof c.name === 'string' && c.name.trim() ? c.name.trim() : '';
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    sanitized.push({
      id,
      name,
      emoji: typeof c.emoji === 'string' && c.emoji.trim() ? c.emoji.trim() : '📦',
      color: typeof c.color === 'string' && c.color.trim() ? c.color.trim() : '#94A3B8',
    });
  }

  return sanitized.length > 0 ? sanitized : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAppData();
      saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.sheets) || parsed.sheets.length === 0) {
      const initial = createInitialAppData();
      saveAppData(initial);
      return initial;
    }

    const sheets = parsed.sheets.map((s) => normalizeSheet(s as LegacySheetShape));
    const categories = sanitizeCategories(parsed.categories);

    const quickPresets =
      Array.isArray(parsed.quickPresets) && parsed.quickPresets.length > 0
        ? parsed.quickPresets
        : DEFAULT_QUICK_PRESETS.map((p) => ({ ...p }));

    const activeSheetId = sheets.some((s) => s.id === parsed.activeSheetId)
      ? (parsed.activeSheetId as string)
      : sheets[0].id;

    return {
      version: 2,
      activeSheetId,
      sheets,
      categories,
      quickPresets,
    };
  } catch {
    return createInitialAppData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues silently
  }
}
