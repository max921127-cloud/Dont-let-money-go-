import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { MonthlySheet } from '../types';
import { suggestNextMonthSheetMeta } from '../lib/budget';

interface SheetModalProps {
  isOpen: boolean;
  editingSheet: MonthlySheet | null;
  existingNames: string[];
  canDelete: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    budget: number;
    statementDate: string;
  }) => void;
  onDelete: (id: string) => void;
}

export function SheetModal({
  isOpen,
  editingSheet,
  existingNames,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: SheetModalProps) {
  const [name, setName] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [statementDate, setStatementDate] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteBlockedHint, setDeleteBlockedHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const budgetInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingSheet) {
      setName(editingSheet.name);
      setBudgetStr(String(editingSheet.budget));
      setStatementDate(editingSheet.statementDate);
    } else {
      const suggestion = suggestNextMonthSheetMeta(existingNames);
      setName(suggestion.name);
      setBudgetStr('15000');
      setStatementDate(suggestion.statementDate);
    }
    setShowDeleteConfirm(false);
    setDeleteBlockedHint(false);
    setErrorMsg('');

    const timer = setTimeout(() => {
      budgetInputRef.current?.focus();
      budgetInputRef.current?.select();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen, editingSheet, existingNames]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDeleteConfirm) {
          setShowDeleteConfirm(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, showDeleteConfirm, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericBudget = Number(budgetStr);
    if (!Number.isFinite(numericBudget) || numericBudget < 0) {
      setErrorMsg('請輸入有效的本期總預算金額');
      return;
    }
    if (!statementDate) {
      setErrorMsg('請選擇本期信用卡結帳日');
      return;
    }

    onSave({
      id: editingSheet?.id,
      name: name.trim() || '新月份帳目',
      budget: Math.round(numericBudget),
      statementDate,
    });
  };

  const handleRequestDelete = () => {
    if (!editingSheet) return;
    if (!canDelete) {
      setDeleteBlockedHint(true);
      return;
    }
    setDeleteBlockedHint(false);
    setShowDeleteConfirm(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={editingSheet ? '編輯月份帳目' : '新增月份帳目'}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !showDeleteConfirm) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-[420px] bg-[#131418] border-t sm:border border-white/[0.09] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-sheet-up"
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[16px] font-bold text-[#F5F6F8]">
            {editingSheet ? '編輯月份帳目' : '新增月份帳目'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#8E929B] hover:text-[#F5F6F8] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="sheet-name"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              帳目名稱
            </label>
            <input
              id="sheet-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：2026年12月"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[15px] text-[#F5F6F8] outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="sheet-budget"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              本期總預算 ($)
            </label>
            <input
              ref={budgetInputRef}
              id="sheet-budget"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={budgetStr}
              onChange={(e) => {
                setErrorMsg('');
                setBudgetStr(e.target.value);
              }}
              placeholder="15000"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[18px] font-bold text-[#F5F6F8] tabular-nums outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="sheet-statement-date"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              本期信用卡結帳日
            </label>
            <input
              id="sheet-statement-date"
              type="date"
              value={statementDate}
              onChange={(e) => {
                setErrorMsg('');
                setStatementDate(e.target.value);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[15px] text-[#F5F6F8] tabular-nums outline-none focus:border-white/30"
            />
            <p className="mt-1.5 text-[12px] text-[#8E929B]">
              系統會依信用卡結帳日自動計算每日滾動可花額度；超過結帳日將顯示「已結帳」
            </p>
          </div>

          {errorMsg && (
            <p className="text-[13px] font-medium text-[#FF6B6B]" role="alert">
              {errorMsg}
            </p>
          )}

          {deleteBlockedHint && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/25 text-[12px] text-[#FCD34D] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>至少需保留一個月份帳目，無法刪除最後一個帳目。請先新增其他月份帳目後再進行刪除。</span>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-2.5">
          <button
            type="submit"
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#F5F6F8] hover:bg-white text-[#0B0C0E] text-[15px] font-bold active:scale-[0.98] transition-all cursor-pointer"
          >
            {editingSheet ? '儲存設定' : '建立月份帳目'}
          </button>

          {editingSheet && (
            <button
              type="button"
              onClick={handleRequestDelete}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#FF6B6B]/12 hover:bg-[#FF6B6B]/20 text-[#FF6B6B] border border-[#FF6B6B]/25 text-[14px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>刪除此帳目</span>
            </button>
          )}
        </div>

        {/* Dedicated Delete Confirmation Modal Dialog */}
        {showDeleteConfirm && editingSheet && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-sheet-title"
            className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowDeleteConfirm(false);
            }}
          >
            <div className="w-full max-w-[360px] rounded-2xl bg-[#181A20] border border-white/[0.1] p-5 shadow-2xl">
              <h3
                id="confirm-delete-sheet-title"
                className="text-[16px] font-bold text-[#F5F6F8]"
              >
                確認刪除此帳目？
              </h3>
              <p className="mt-2 text-[13px] text-[#9CA3AF] leading-relaxed">
                確定要刪除「<strong className="text-[#F5F6F8]">{editingSheet.name}</strong>」嗎？
                帳目內的 <strong className="text-[#F5F6F8] tabular-nums">{editingSheet.expenses.length}</strong> 筆收支紀錄與分類預算設定將一併永久移除，無法復原。
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[14px] font-semibold text-[#F5F6F8] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(editingSheet.id)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#FF6B6B] hover:bg-[#FF8080] text-[14px] font-bold text-[#0B0C0E] cursor-pointer"
                >
                  確認刪除
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
