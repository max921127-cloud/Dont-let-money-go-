export type ExpenseCategoryId =
  | 'food'
  | 'transport'
  | 'entertainment'
  | 'daily'
  | 'shopping'
  | 'other';

export type IncomeCategoryId = 'salary' | 'bonus' | 'other_income';

export type CategoryId = ExpenseCategoryId | IncomeCategoryId;

export type TransactionType = 'expense' | 'income';

export interface CategoryConfig {
  id: ExpenseCategoryId;
  name: string;
  emoji: string;
  color: string;
}

export interface IncomeCategoryConfig {
  id: IncomeCategoryId;
  name: string;
  emoji: string;
  color: string;
}

export interface QuickPreset {
  id: string;
  label: string;
  emoji: string;
  categoryId: ExpenseCategoryId;
  defaultNote: string;
}

export interface ExpenseItem {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: CategoryId;
  note: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
}

export interface CategoryBudgetItem {
  id: string;
  name: string;
  categoryId: ExpenseCategoryId;
  amount: number;
}

export interface MonthlySheet {
  id: string;
  name: string; // e.g., "2026年12月"
  budget: number;
  statementDate: string; // YYYY-MM-DD (本期信用卡結帳日)
  expenses: ExpenseItem[];
  categoryBudgets: CategoryBudgetItem[];
  createdAt: number;
}

export interface AppData {
  version: number;
  activeSheetId: string;
  sheets: MonthlySheet[];
  categories: CategoryConfig[];
  quickPresets: QuickPreset[];
}

export interface RollingBudgetMetrics {
  todayStr: string;
  remainingDays: number;
  isStatementClosed: boolean;
  spentBeforeToday: number;
  spentToday: number;
  totalSpent: number;
  totalIncome: number;
  netBalance: number;
  remainingBudgetBeforeToday: number;
  dailyAllowance: number;
  todayRemaining: number;
  overallRemaining: number;
}

export type DepositType = 'demand' | 'dca';

export interface DepositItem {
  id: string;
  type: DepositType;
  name: string;
  balance: number;
  monthlyNote?: string; // 定期定額選填：每月扣款金額或備註
  createdAt: number;
}

export type DebtType = 'cardless' | 'credit_card';

export interface DebtInstallmentItem {
  id: string;
  type: DebtType;
  name: string;
  monthlyAmount: number;
  paidInstallments: number;
  totalInstallments: number;
  createdAt: number;
}

export interface AssetsLiabilitiesData {
  version: number;
  deposits: DepositItem[];
  debts: DebtInstallmentItem[];
}
