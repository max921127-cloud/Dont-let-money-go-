import { ExpenseItem, MonthlySheet, RollingBudgetMetrics } from '../types';

const WEEKDAYS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateStr(): string {
  return formatLocalDate(new Date());
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return formatLocalDate(dt);
}

export function diffCalendarDays(targetDateStr: string, baseDateStr: string): number {
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const [by, bm, bd] = baseDateStr.split('-').map(Number);
  if (!ty || !tm || !td || !by || !bm || !bd) return 1;
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const baseUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((targetUtc - baseUtc) / 86400000);
}

export function calculateRollingMetrics(
  sheet: MonthlySheet,
  todayStr: string = getTodayDateStr()
): RollingBudgetMetrics {
  const rawDiff = diffCalendarDays(sheet.statementDate, todayStr);
  const isStatementClosed = rawDiff < 0;
  // 若今天已超過結帳日，顯示剩餘天數為 0 天；計算分母最小為 1 避免除以零或負數
  const remainingDays = isStatementClosed ? 0 : Math.max(1, rawDiff);
  const effectiveDivisor = Math.max(1, rawDiff);

  let spentBeforeToday = 0;
  let spentToday = 0;
  let totalSpent = 0;
  let totalIncome = 0;

  for (const item of sheet.expenses) {
    const amt = Number(item.amount) || 0;
    // 計算隔離：收入僅作紀錄，不計入總預算也不影響每日可花額度
    if (item.type === 'income') {
      totalIncome += amt;
      continue;
    }

    totalSpent += amt;
    if (item.date < todayStr) {
      spentBeforeToday += amt;
    } else if (item.date === todayStr) {
      spentToday += amt;
    }
  }

  const remainingBudgetBeforeToday = sheet.budget - spentBeforeToday;
  const dailyAllowance = Math.round(remainingBudgetBeforeToday / effectiveDivisor);
  const todayRemaining = Math.round((dailyAllowance - spentToday) * 100) / 100;
  const overallRemaining = Math.round((sheet.budget - totalSpent) * 100) / 100;
  const netBalance = Math.round((totalIncome - totalSpent) * 100) / 100;

  return {
    todayStr,
    remainingDays,
    isStatementClosed,
    spentBeforeToday,
    spentToday,
    totalSpent: Math.round(totalSpent * 100) / 100,
    totalIncome: Math.round(totalIncome * 100) / 100,
    netBalance,
    remainingBudgetBeforeToday,
    dailyAllowance,
    todayRemaining,
    overallRemaining,
  };
}

export function formatCurrency(amount: number, showPlus = false): string {
  const rounded = Math.round(amount * 100) / 100;
  const isNegative = rounded < 0;
  const absVal = Math.abs(rounded);
  const hasFraction = Math.abs(absVal - Math.round(absVal)) > 0.001;
  const formatted = absVal.toLocaleString('zh-TW', {
    minimumFractionDigits: hasFraction ? 1 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });

  if (isNegative) return `-$${formatted}`;
  if (showPlus && rounded > 0) return `+ $${formatted}`;
  return `$${formatted}`;
}

export function formatDateGroupHeader(dateStr: string, todayStr: string = getTodayDateStr()): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;

  const yesterdayStr = addDaysToDateStr(todayStr, -1);
  const [ty] = todayStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = WEEKDAYS_ZH[dateObj.getDay()];
  const mdText = `${m}月${d}日`;

  if (dateStr === todayStr) {
    return `今天 · ${mdText}`;
  }
  if (dateStr === yesterdayStr) {
    return `昨天 · ${mdText}`;
  }
  if (y !== ty) {
    return `${y}年${mdText} (${weekday})`;
  }
  return `${mdText} (${weekday})`;
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
}

export interface ExpenseDateGroup {
  date: string;
  label: string;
  expenseSubtotal: number;
  incomeSubtotal: number;
  items: ExpenseItem[];
}

export function groupExpensesByDate(
  expenses: ExpenseItem[],
  todayStr: string = getTodayDateStr()
): ExpenseDateGroup[] {
  const map = new Map<string, ExpenseItem[]>();

  for (const item of expenses) {
    const key = item.date || todayStr;
    const list = map.get(key);
    if (list) {
      list.push(item);
    } else {
      map.set(key, [item]);
    }
  }

  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([date, items]) => {
      const sortedItems = [...items].sort((a, b) => b.createdAt - a.createdAt);
      let expenseSubtotal = 0;
      let incomeSubtotal = 0;
      for (const item of sortedItems) {
        if (item.type === 'income') {
          incomeSubtotal += item.amount;
        } else {
          expenseSubtotal += item.amount;
        }
      }
      return {
        date,
        label: formatDateGroupHeader(date, todayStr),
        expenseSubtotal: Math.round(expenseSubtotal * 100) / 100,
        incomeSubtotal: Math.round(incomeSubtotal * 100) / 100,
        items: sortedItems,
      };
    });
}

export function suggestNextMonthSheetMeta(existingNames: string[]): {
  name: string;
  statementDate: string;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  let candidate = `${year}年${month}月`;
  let offset = 0;
  while (existingNames.includes(candidate) && offset < 24) {
    offset += 1;
    const dt = new Date(year, now.getMonth() + offset, 1);
    candidate = `${dt.getFullYear()}年${dt.getMonth() + 1}月`;
  }

  const targetStatementDate = new Date(now.getFullYear(), now.getMonth() + offset + 1, 5);
  return {
    name: candidate,
    statementDate: formatLocalDate(targetStatementDate),
  };
}
