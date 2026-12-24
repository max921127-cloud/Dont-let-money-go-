import { Plus } from 'lucide-react';
import { CategoryConfig, ExpenseItem } from '../types';
import { formatCurrency, groupExpensesByDate } from '../lib/budget';
import { INCOME_CATEGORIES } from '../lib/storage';

interface ExpenseListProps {
  expenses: ExpenseItem[];
  categories: CategoryConfig[];
  onSelectExpense: (expense: ExpenseItem) => void;
  onAddFirst: () => void;
}

export function ExpenseList({
  expenses,
  categories,
  onSelectExpense,
  onAddFirst,
}: ExpenseListProps) {
  const categoryMap = new Map<string, { name: string; emoji: string; color: string }>([
    ...categories.map((c): [string, { name: string; emoji: string; color: string }] => [
      c.id,
      c,
    ]),
    ...INCOME_CATEGORIES.map((c): [string, { name: string; emoji: string; color: string }] => [
      c.id,
      c,
    ]),
  ]);

  const groups = groupExpensesByDate(expenses);

  if (groups.length === 0) {
    return (
      <div className="rounded-3xl bg-[#15161A] border border-white/[0.07] px-6 py-12 text-center">
        <p className="text-3xl mb-3" aria-hidden="true">
          🧾
        </p>
        <p className="text-[15px] font-semibold text-[#F5F6F8]">
          本期帳目尚無收支紀錄
        </p>
        <p className="mt-1.5 text-[13px] text-[#8E929B]">
          點擊右下角「＋」即可快速記錄今天的第一筆消費或收入
        </p>
        <button
          type="button"
          onClick={onAddFirst}
          className="mt-5 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5F6F8] text-[#0B0C0E] text-[14px] font-semibold active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>立即記一筆</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.date} aria-label={group.label}>
          <div className="flex items-center justify-between gap-2 px-1.5 pb-2 text-[12px] font-medium text-[#8E929B]">
            <span>{group.label}</span>
            <div className="flex items-center gap-2 tabular-nums">
              {group.incomeSubtotal > 0 && (
                <span className="text-[#34D399]">
                  {formatCurrency(group.incomeSubtotal, true)}
                </span>
              )}
              {group.incomeSubtotal > 0 && group.expenseSubtotal > 0 && (
                <span aria-hidden="true" className="text-white/20">
                  ·
                </span>
              )}
              {group.expenseSubtotal > 0 && (
                <span>-{formatCurrency(group.expenseSubtotal)}</span>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-[#15161A] border border-white/[0.07] overflow-hidden divide-y divide-white/[0.06]">
            {group.items.map((item) => {
              const isIncome = item.type === 'income';
              const fallbackCat = isIncome
                ? INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1]
                : { name: '已移除類別', emoji: '📦', color: '#94A3B8' };
              const cat = categoryMap.get(item.categoryId) || fallbackCat;
              const hasNote = item.note.trim().length > 0;
              const title = hasNote ? item.note : cat.name;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectExpense(item)}
                  className="w-full min-h-[62px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/30"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[20px] shrink-0"
                    style={{ backgroundColor: `${cat.color}22` }}
                    aria-hidden="true"
                  >
                    {cat.emoji}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold text-[#F5F6F8] truncate">
                      {title}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#8E929B] flex items-center gap-1.5 truncate">
                      <span>{cat.name}</span>
                      {isIncome && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#34D399]">收入</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div
                    className={`text-[16px] font-bold tabular-nums shrink-0 ${
                      isIncome ? 'text-[#34D399]' : 'text-[#F5F6F8]'
                    }`}
                  >
                    {isIncome
                      ? formatCurrency(item.amount, true)
                      : `-${formatCurrency(item.amount)}`}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
