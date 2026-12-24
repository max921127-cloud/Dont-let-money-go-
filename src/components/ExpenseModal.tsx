import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Delete, Trash2, X } from 'lucide-react';
import {
  CategoryConfig,
  CategoryId,
  ExpenseItem,
  QuickPreset,
  TransactionType,
} from '../types';
import { getTodayDateStr } from '../lib/budget';
import { INCOME_CATEGORIES, INCOME_QUICK_PRESETS } from '../lib/storage';

interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: ExpenseItem | null;
  categories: CategoryConfig[];
  quickPresets: QuickPreset[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    type: TransactionType;
    amount: number;
    categoryId: CategoryId;
    note: string;
    date: string;
  }) => void;
  onDelete: (id: string) => void;
}

const KEYPAD_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'BACK'] as const;

export function ExpenseModal({
  isOpen,
  editingExpense,
  categories,
  quickPresets,
  onClose,
  onSave,
  onDelete,
}: ExpenseModalProps) {
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const defaultExpenseCatId = categories[0]?.id || 'other';

  useEffect(() => {
    if (!isOpen) return;

    if (editingExpense) {
      const nextType = editingExpense.type === 'income' ? 'income' : 'expense';
      setTxType(nextType);
      setAmountStr(String(editingExpense.amount));
      setCategoryId(editingExpense.categoryId);
      setNote(editingExpense.note);
      setDate(editingExpense.date);
    } else {
      setTxType('expense');
      setAmountStr('');
      setCategoryId(defaultExpenseCatId);
      setNote('');
      setDate(getTodayDateStr());
    }
    setActivePresetId(null);
    setConfirmDelete(false);
    setErrorMsg('');

    const timer = setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen, editingExpense, defaultExpenseCatId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isIncome = txType === 'income';
  const activeCategories = isIncome ? INCOME_CATEGORIES : categories;
  const activePresets = isIncome ? INCOME_QUICK_PRESETS : quickPresets;

  const handleSwitchType = (nextType: TransactionType) => {
    if (nextType === txType) return;
    setTxType(nextType);
    setActivePresetId(null);
    setCategoryId(nextType === 'income' ? 'salary' : defaultExpenseCatId);
  };

  const sanitizeAmountInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      return `${parts[0]}.${parts.slice(1).join('')}`;
    }
    if (parts[1] && parts[1].length > 2) {
      return `${parts[0]}.${parts[1].slice(0, 2)}`;
    }
    if (parts[0].length > 8) {
      return `${parts[0].slice(0, 8)}${parts[1] !== undefined ? `.${parts[1]}` : ''}`;
    }
    return cleaned;
  };

  const handleKeypadPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    setErrorMsg('');
    if (key === 'BACK') {
      setAmountStr((prev) => prev.slice(0, -1));
      return;
    }
    setAmountStr((prev) => {
      if (key === '.' && prev.includes('.')) return prev;
      if (key === '.' && prev === '') return '0.';
      if (prev === '0' && key !== '.') return key;
      return sanitizeAmountInput(prev + key);
    });
  };

  const handlePresetClick = (preset: {
    id: string;
    categoryId: CategoryId;
    defaultNote: string;
  }) => {
    const existsInActive = activeCategories.some((c) => c.id === preset.categoryId);
    setCategoryId(existsInActive ? preset.categoryId : activeCategories[0]?.id || preset.categoryId);
    setNote(preset.defaultNote);
    setActivePresetId(preset.id);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const numeric = Number(amountStr);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setErrorMsg('請輸入大於 0 的金額');
      amountInputRef.current?.focus();
      return;
    }

    onSave({
      id: editingExpense?.id,
      type: txType,
      amount: Math.round(numeric * 100) / 100,
      categoryId,
      note: note.trim(),
      date: date || getTodayDateStr(),
    });
  };

  const handleDeleteClick = () => {
    if (!editingExpense) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDelete(editingExpense.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? '編輯收支紀錄' : '快速記帳'}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-[440px] max-h-[94dvh] overflow-y-auto bg-[#131418] border-t sm:border border-white/[0.09] rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-6 sm:p-6 shadow-2xl animate-sheet-up"
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-semibold text-[#F5F6F8]">
            {editingExpense ? '編輯紀錄' : '快速記帳'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉記帳面板"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#8E929B] hover:text-[#F5F6F8] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Expense / Income Segmented Switch */}
        <div
          role="tablist"
          aria-label="收支類型切換"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#1A1C22] border border-white/[0.06] mb-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isIncome}
            onClick={() => handleSwitchType('expense')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              !isIncome
                ? 'bg-[#F5F6F8] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            支出
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isIncome}
            onClick={() => handleSwitchType('income')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              isIncome
                ? 'bg-[#34D399] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            收入
          </button>
        </div>

        {/* Hero Amount Display / Input */}
        <div className="py-1.5 flex flex-col items-center">
          <div className="flex items-baseline justify-center gap-1 w-full">
            <span
              className={`text-2xl font-bold select-none ${
                isIncome ? 'text-[#34D399]' : 'text-[#8E929B]'
              }`}
            >
              {isIncome ? '+$' : '$'}
            </span>
            <input
              ref={amountInputRef}
              type="text"
              inputMode="decimal"
              value={amountStr}
              onChange={(e) => {
                setErrorMsg('');
                setAmountStr(sanitizeAmountInput(e.target.value));
              }}
              placeholder="0"
              aria-label={isIncome ? '收入金額' : '支出金額'}
              className={`w-48 bg-transparent text-center text-[42px] font-extrabold tracking-tight placeholder:text-white/20 tabular-nums outline-none ${
                isIncome ? 'text-[#34D399]' : 'text-[#F5F6F8]'
              }`}
            />
          </div>
          {isIncome && (
            <p className="text-[11px] text-[#8E929B]">
              收入僅供收支統計紀錄，不影響每日可花額度
            </p>
          )}
          {errorMsg ? (
            <p className="mt-1 text-[12px] font-medium text-[#FF6B6B]" role="alert">
              {errorMsg}
            </p>
          ) : null}
        </div>

        {/* Quick Preset Tag Bar */}
        {activePresets.length > 0 && (
          <div className="mt-1 mb-3">
            <div className="text-[11px] font-medium text-[#8E929B] mb-1.5 px-0.5">
              常用快捷
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {activePresets.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className={`shrink-0 min-h-[40px] px-3 py-1.5 rounded-xl text-[13px] font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer active:scale-[0.97] ${
                      isSelected
                        ? 'bg-white/[0.14] border-white/30 text-[#F5F6F8]'
                        : 'bg-[#1B1D23] border-white/[0.07] text-[#D1D5DB] hover:bg-white/[0.09]'
                    }`}
                  >
                    <span className="text-[15px]" aria-hidden="true">
                      {preset.emoji}
                    </span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Emoji Category Selector Grid */}
        <div
          className={`grid gap-1.5 mb-3 ${
            isIncome
              ? 'grid-cols-3'
              : activeCategories.length <= 3
                ? 'grid-cols-3'
                : activeCategories.length === 4
                  ? 'grid-cols-4'
                  : activeCategories.length === 5
                    ? 'grid-cols-5'
                    : activeCategories.length === 6
                      ? 'grid-cols-6'
                      : 'grid-cols-4 sm:grid-cols-5'
          }`}
        >
          {activeCategories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryId(cat.id);
                  setActivePresetId(null);
                }}
                className={`min-h-[60px] rounded-2xl py-2 px-1 flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer active:scale-[0.96] ${
                  active
                    ? 'text-[#F5F6F8]'
                    : 'bg-[#191B20] border-white/[0.06] text-[#8E929B] hover:text-[#D1D5DB]'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: `${cat.color}24`,
                        borderColor: `${cat.color}99`,
                      }
                    : undefined
                }
              >
                <span className="text-[20px] leading-none" aria-hidden="true">
                  {cat.emoji}
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Optional Note + Date Row */}
        <div className="grid grid-cols-12 gap-2 mb-3">
          <input
            type="text"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setActivePresetId(null);
            }}
            placeholder={isIncome ? '備註／來源（選填）' : '備註／商家（選填）'}
            aria-label="備註或來源名稱"
            className="col-span-7 min-h-[44px] px-3.5 rounded-xl bg-[#191B20] border border-white/[0.08] text-[14px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/25"
          />
          <div className="col-span-5 relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#8E929B] absolute left-3 pointer-events-none" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="日期"
              className="w-full min-h-[44px] pl-8 pr-2 rounded-xl bg-[#191B20] border border-white/[0.08] text-[13px] text-[#F5F6F8] tabular-nums outline-none focus:border-white/25"
            />
          </div>
        </div>

        {/* Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2 mb-3.5">
          {KEYPAD_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKeypadPress(key)}
              aria-label={key === 'BACK' ? '倒退刪除' : `數字 ${key}`}
              className="h-12 rounded-xl bg-[#1C1E24] hover:bg-[#242730] active:bg-[#2E323D] active:scale-[0.97] border border-white/[0.06] text-[20px] font-semibold text-[#F5F6F8] tabular-nums flex items-center justify-center transition-all cursor-pointer select-none"
            >
              {key === 'BACK' ? <Delete className="w-5 h-5 text-[#D1D5DB]" /> : key}
            </button>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2.5">
          {editingExpense && (
            <button
              type="button"
              onClick={handleDeleteClick}
              className={`min-h-[48px] px-4 rounded-xl text-[14px] font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                confirmDelete
                  ? 'bg-[#FF6B6B] text-[#0B0C0E] border-transparent'
                  : 'bg-[#FF6B6B]/12 text-[#FF6B6B] border-[#FF6B6B]/25 hover:bg-[#FF6B6B]/20'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>{confirmDelete ? '確認刪除' : '刪除'}</span>
            </button>
          )}

          <button
            type="submit"
            className={`flex-1 min-h-[48px] px-5 rounded-xl text-[#0B0C0E] text-[15px] font-bold active:scale-[0.98] transition-all cursor-pointer ${
              isIncome
                ? 'bg-[#34D399] hover:bg-[#4ADE80]'
                : 'bg-[#F5F6F8] hover:bg-white'
            }`}
          >
            {editingExpense
              ? '儲存變更'
              : isIncome
                ? '記錄收入'
                : '記一筆'}
          </button>
        </div>
      </form>
    </div>
  );
}
