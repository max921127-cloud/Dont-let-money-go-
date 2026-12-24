import React, { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { DepositItem, DepositType } from '../types';

interface DepositModalProps {
  isOpen: boolean;
  editingDeposit: DepositItem | null;
  defaultType: DepositType;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    type: DepositType;
    name: string;
    balance: number;
    monthlyNote: string;
  }) => void;
  onDelete: (id: string) => void;
}

export function DepositModal({
  isOpen,
  editingDeposit,
  defaultType,
  onClose,
  onSave,
  onDelete,
}: DepositModalProps) {
  const [type, setType] = useState<DepositType>('demand');
  const [name, setName] = useState('');
  const [balanceStr, setBalanceStr] = useState('');
  const [monthlyNote, setMonthlyNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingDeposit) {
      setType(editingDeposit.type);
      setName(editingDeposit.name);
      setBalanceStr(String(editingDeposit.balance));
      setMonthlyNote(editingDeposit.monthlyNote || '');
    } else {
      setType(defaultType);
      setName('');
      setBalanceStr('');
      setMonthlyNote('');
    }
    setConfirmDelete(false);
    setErrorMsg('');

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen, editingDeposit, defaultType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDca = type === 'dca';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const balance = Number(balanceStr);

    if (!trimmedName) {
      setErrorMsg('請輸入存款項目名稱');
      return;
    }
    if (!Number.isFinite(balance) || balance < 0) {
      setErrorMsg(isDca ? '請輸入有效的累積總額' : '請輸入有效的目前餘額');
      return;
    }

    onSave({
      id: editingDeposit?.id,
      type,
      name: trimmedName,
      balance: Math.round(balance * 100) / 100,
      monthlyNote: isDca ? monthlyNote.trim() : '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={editingDeposit ? '編輯存款' : '新增存款'}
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
            {editingDeposit ? '編輯存款項目' : '新增存款項目'}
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
          aria-label="存款類別"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#1A1C22] border border-white/[0.06] mb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isDca}
            onClick={() => setType('demand')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              !isDca
                ? 'bg-[#34D399] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            活期存款
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isDca}
            onClick={() => setType('dca')}
            className={`min-h-[38px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              isDca
                ? 'bg-[#34D399] text-[#0B0C0E]'
                : 'text-[#8E929B] hover:text-[#D1D5DB]'
            }`}
          >
            定期定額
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="dep-name"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              名稱
            </label>
            <input
              ref={nameInputRef}
              id="dep-name"
              type="text"
              value={name}
              onChange={(e) => {
                setErrorMsg('');
                setName(e.target.value);
              }}
              placeholder={isDca ? '例如：0050 定期定額、美股 ETF' : '例如：薪轉活存、數位帳戶'}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[15px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="dep-balance"
              className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
            >
              {isDca ? '目前累積總額 ($)' : '目前餘額 ($)'}
            </label>
            <input
              id="dep-balance"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={balanceStr}
              onChange={(e) => {
                setErrorMsg('');
                setBalanceStr(e.target.value);
              }}
              placeholder="0"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[18px] font-bold text-[#34D399] tabular-nums placeholder:text-white/20 outline-none focus:border-white/30"
            />
          </div>

          {isDca && (
            <div>
              <label
                htmlFor="dep-monthly-note"
                className="block text-[13px] font-medium text-[#9CA3AF] mb-1.5"
              >
                每月扣款金額／備註（選填）
              </label>
              <input
                id="dep-monthly-note"
                type="text"
                value={monthlyNote}
                onChange={(e) => setMonthlyNote(e.target.value)}
                placeholder="例如：5000 或 每月 6 號扣款 $3,000"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#1A1C22] border border-white/[0.08] text-[14px] text-[#F5F6F8] placeholder:text-[#6B7280] outline-none focus:border-white/30"
              />
            </div>
          )}

          {errorMsg && (
            <p className="text-[13px] font-medium text-[#FF6B6B]" role="alert">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          {editingDeposit && (
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                } else {
                  onDelete(editingDeposit.id);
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
            {editingDeposit ? '儲存變更' : '新增存款'}
          </button>
        </div>
      </form>
    </div>
  );
}
