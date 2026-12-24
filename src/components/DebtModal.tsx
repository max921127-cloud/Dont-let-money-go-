import React, { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { DebtInstallmentItem, DebtType } from '../types';
import { formatCurrency } from '../lib/budget';

interface DebtModalProps {
  isOpen: boolean;
  editingDebt: DebtInstallmentItem | null;
  defaultType: DebtType;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    type: DebtType;
    name: string;
    monthlyAmount: number;
    paidInstallments: number;
    totalInstallments: number;
  }) => void;
  onDelete: (id: string) => void;
}

export function DebtModal({
  isOpen,
  editingDebt,
  defaultType,
  onClose,
  onSave,
  onDelete,
}: DebtModalProps) {
  const [type, setType] = useState<DebtType>('cardless');
  const [name, setName] = useState('');
  const [monthlyAmountStr, setMonthlyAmountStr] = useState('');
  const [paidStr, setPaidStr] = useState('0');
  const [totalStr, setTotalStr] = useState('12');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingDebt) {
      setType(editingDebt.type);
      setName(editingDebt.name);
      setMonthlyAmountStr(String(editingDebt.monthlyAmount));
      setPaidStr(String(editingDebt.paidInstallments));
      setTotalStr(String(editingDebt.totalInstallments));
    } else {
      setType(defaultType);
      setName('');
      setMonthlyAmountStr('');
      setPaidStr('0');
      setTotalStr('12');
    }
    setConfirmDelete(false);
    setErrorMsg('');

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen, editingDebt, defaultType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isCreditCard = type === 'credit_card';
  const parsedMonthly = Math.max(0, Number(monthlyAmountStr) || 0);
  const parsedTotal = Math.max(1, Math.round(Number(totalStr) || 0));
  const parsedPaid = Math.min(parsedTotal, Math.max(0, Math.round(Number(paidStr) || 0)));
  const previewRemainingCount = Math.max(0, parsedTotal - parsedPaid);
  const previewRemainingAmount = Math.round(parsedMonthly * previewRemainingCount * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const monthly = Number(monthlyAmountStr);
    const total = Math.round(Number(totalStr));
    const paid = Math.round(Number(paidStr));

    if (!trimmedName) {
      setErrorMsg('請輸入分期項目名稱');
      return;
    }
    if (!Number.isFinite(monthly) || monthly <= 0) {
      setErrorMsg('請輸入大於 0 的每期金額');
      return;
    }
    if (!Number.isFinite(total) || total < 1) {
      setErrorMsg('總期數至少需為 1 期');
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setErrorMsg(`已繳期數需介於 0 至 ${total} 期之間`);
      return;
    }

    onSave({
      id: editingDebt?.id,
      type,
      name: trimmedName,
      monthlyAmount: Math.round(monthly * 100) / 100,
      paidInstallments: paid,
      totalInstallments: total,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={editingDebt ? '編輯分期負債' : '新增分期負債'}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-[420px] bg-[#131418] border-t sm:border border-white/[0.09] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-sheet-up"
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[16px] font-bold text-[#F5F6F8]">
            {editingDebt ? '編輯分期負債' : '新增分期負債'}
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

        {/* Sub-category Segmented Toggle */}
        <div
          role="tablist"
          aria-label="分期類別"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#1A1C22] border border-white/[0.06] mb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isCreditCard}
            onClick={() => setType('cardless')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              !isCreditCard
                ? 'bg-[#FF6B6B] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            無卡分期
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isCreditCard}
            onClick={() => setType('credit_card')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              isCreditCard
                ? 'bg-[#FF6B6B] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            信用卡分期
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="debt-name"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              項目名稱
            </label>
            <input
              ref={nameInputRef}
              id="debt-name"
              type="text"
              value={name}
              onChange={(e) => {
                setErrorMsg('');
                setName(e.target.value);
              }}
              placeholder={isCreditCard ? '例如：筆電分期、機票分期' : '例如：手機無卡分期、機車分期'}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[15px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="debt-monthly"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              每期金額 ($)
            </label>
            <input
              id="debt-monthly"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={monthlyAmountStr}
              onChange={(e) => {
                setErrorMsg('');
                setMonthlyAmountStr(e.target.value);
              }}
              placeholder="2000"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[18px] font-bold text-[#F5F6F8] tabular-nums placeholder:text-white/20 outline-none focus:border-white/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="debt-paid"
                className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
              >
                已繳期數
              </label>
              <input
                id="debt-paid"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={paidStr}
                onChange={(e) => {
                  setErrorMsg('');
                  setPaidStr(e.target.value);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[16px] font-semibold text-[#F5F6F8] tabular-nums outline-none focus:border-white/30"
              />
            </div>

            <div>
              <label
                htmlFor="debt-total"
                className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
              >
                總期數
              </label>
              <input
                id="debt-total"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={totalStr}
                onChange={(e) => {
                  setErrorMsg('');
                  setTotalStr(e.target.value);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[16px] font-semibold text-[#F5F6F8] tabular-nums outline-none focus:border-white/30"
              />
            </div>
          </div>

          {/* Live Calculation Preview */}
          <div className="p-3.5 rounded-2xl bg-[#191B21] border border-white/[0.06] flex items-center justify-between text-[13px] tabular-nums">
            <span className="text-[#8E929B]">
              剩餘 <strong className="text-[#F5F6F8]">{previewRemainingCount}</strong> 期
            </span>
            <span className="text-[#8E929B]">
              剩餘應繳{' '}
              <strong className="text-[#FF6B6B] font-bold">
                {formatCurrency(previewRemainingAmount)}
              </strong>
            </span>
          </div>

          {errorMsg && (
            <p className="text-[13px] font-medium text-[#FF6B6B]" role="alert">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          {editingDebt && (
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                } else {
                  onDelete(editingDebt.id);
                }
              }}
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
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#F5F6F8] hover:bg-white text-[#0B0C0E] text-[15px] font-bold active:scale-[0.98] transition-all cursor-pointer"
          >
            {editingDebt ? '儲存變更' : '新增分期'}
          </button>
        </div>
      </form>
    </div>
  );
}
