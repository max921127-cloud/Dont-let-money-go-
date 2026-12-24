import { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import {
  AssetsLiabilitiesData,
  DebtInstallmentItem,
  DebtType,
  DepositItem,
  DepositType,
} from '../types';
import { formatCurrency } from '../lib/budget';
import {
  calculateNetWorthMetrics,
  getDebtRemainingAmount,
  getDebtRemainingInstallments,
} from '../lib/assetsStorage';
import { DepositModal } from './DepositModal';
import { DebtModal } from './DebtModal';

interface AssetsLiabilitiesViewProps {
  data: AssetsLiabilitiesData;
  onSaveDeposit: (payload: {
    id?: string;
    type: DepositType;
    name: string;
    balance: number;
    monthlyNote: string;
  }) => void;
  onDeleteDeposit: (id: string) => void;
  onSaveDebt: (payload: {
    id?: string;
    type: DebtType;
    name: string;
    monthlyAmount: number;
    paidInstallments: number;
    totalInstallments: number;
  }) => void;
  onDeleteDebt: (id: string) => void;
  onPayOneInstallment: (id: string) => void;
}

function formatMonthlyNote(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return `每月扣款 ${formatCurrency(Number(trimmed))}`;
  }
  return trimmed;
}

export function AssetsLiabilitiesView({
  data,
  onSaveDeposit,
  onDeleteDeposit,
  onSaveDebt,
  onDeleteDebt,
  onPayOneInstallment,
}: AssetsLiabilitiesViewProps) {
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [editingDeposit, setEditingDeposit] = useState<DepositItem | null>(null);
  const [defaultDepositType, setDefaultDepositType] = useState<DepositType>('demand');

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtInstallmentItem | null>(null);
  const [defaultDebtType, setDefaultDebtType] = useState<DebtType>('cardless');

  const metrics = useMemo(() => calculateNetWorthMetrics(data), [data]);

  const demandDeposits = useMemo(
    () => data.deposits.filter((d) => d.type === 'demand'),
    [data.deposits]
  );
  const dcaDeposits = useMemo(
    () => data.deposits.filter((d) => d.type === 'dca'),
    [data.deposits]
  );

  const cardlessDebts = useMemo(
    () => data.debts.filter((d) => d.type === 'cardless'),
    [data.debts]
  );
  const creditCardDebts = useMemo(
    () => data.debts.filter((d) => d.type === 'credit_card'),
    [data.debts]
  );

  const openNewDeposit = (type: DepositType) => {
    setEditingDeposit(null);
    setDefaultDepositType(type);
    setDepositModalOpen(true);
  };

  const openEditDeposit = (item: DepositItem) => {
    setEditingDeposit(item);
    setDefaultDepositType(item.type);
    setDepositModalOpen(true);
  };

  const openNewDebt = (type: DebtType) => {
    setEditingDebt(null);
    setDefaultDebtType(type);
    setDebtModalOpen(true);
  };

  const openEditDebt = (item: DebtInstallmentItem) => {
    setEditingDebt(item);
    setDefaultDebtType(item.type);
    setDebtModalOpen(true);
  };

  const renderDepositGroup = (
    title: string,
    emoji: string,
    subtotal: number,
    items: DepositItem[],
    emptyText: string,
    type: DepositType
  ) => (
    <div>
      <div className="flex items-center justify-between px-1 pb-2 text-[12px] font-medium text-[#8E929B]">
        <span>
          {emoji} {title} · {items.length} 項
        </span>
        <span className="tabular-nums text-[#D1D5DB]">{formatCurrency(subtotal)}</span>
      </div>

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => openNewDeposit(type)}
          className="w-full min-h-[56px] rounded-2xl bg-[#15161A] border border-dashed border-white/[0.1] px-4 py-3 text-[13px] text-[#8E929B] hover:text-[#D1D5DB] hover:border-white/[0.2] transition-colors cursor-pointer"
        >
          {emptyText}
        </button>
      ) : (
        <div className="rounded-2xl bg-[#15161A] border border-white/[0.07] overflow-hidden divide-y divide-white/[0.06]">
          {items.map((item) => {
            const noteLabel = item.type === 'dca' ? formatMonthlyNote(item.monthlyNote) : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openEditDeposit(item)}
                className="w-full min-h-[62px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-[#F5F6F8] truncate">
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#8E929B] truncate">
                    {item.type === 'dca'
                      ? noteLabel
                        ? `定期定額 · ${noteLabel}`
                        : '定期定額'
                      : '活期存款'}
                  </div>
                </div>
                <div className="text-[16px] font-bold text-[#34D399] tabular-nums shrink-0">
                  {formatCurrency(item.balance)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderDebtGroup = (
    title: string,
    emoji: string,
    subtotal: number,
    items: DebtInstallmentItem[],
    emptyText: string,
    type: DebtType
  ) => (
    <div>
      <div className="flex items-center justify-between px-1 pb-2 text-[12px] font-medium text-[#8E929B]">
        <span>
          {emoji} {title} · {items.length} 項
        </span>
        <span className="tabular-nums text-[#FF8A8A]">{formatCurrency(subtotal)}</span>
      </div>

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => openNewDebt(type)}
          className="w-full min-h-[56px] rounded-2xl bg-[#15161A] border border-dashed border-white/[0.1] px-4 py-3 text-[13px] text-[#8E929B] hover:text-[#D1D5DB] hover:border-white/[0.2] transition-colors cursor-pointer"
        >
          {emptyText}
        </button>
      ) : (
        <div className="rounded-2xl bg-[#15161A] border border-white/[0.07] overflow-hidden divide-y divide-white/[0.06]">
          {items.map((debt) => {
            const remainingCount = getDebtRemainingInstallments(debt);
            const remainingAmount = getDebtRemainingAmount(debt);
            const isPaidOff = remainingCount === 0;
            const progressPct =
              debt.totalInstallments > 0
                ? Math.min(100, Math.round((debt.paidInstallments / debt.totalInstallments) * 100))
                : 100;

            return (
              <div
                key={debt.id}
                className="px-4 py-3.5 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Tappable info area to edit */}
                  <button
                    type="button"
                    onClick={() => openEditDebt(debt)}
                    className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-lg"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[15px] font-semibold text-[#F5F6F8] truncate">
                        {debt.name}
                      </span>
                      {isPaidOff && (
                        <span className="text-[12px] font-medium text-[#34D399] whitespace-nowrap">
                          · 已繳清
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[12px] text-[#8E929B] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>每期 {formatCurrency(debt.monthlyAmount)}</span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span>
                        已繳 {debt.paidInstallments}/{debt.totalInstallments} 期
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span>剩餘 {remainingCount} 期</span>
                    </div>
                  </button>

                  {/* Right: Remaining Total + Quick "+1 期（已繳）" Button */}
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] text-[#8E929B]">剩餘應繳</div>
                      <div
                        className={`text-[16px] font-bold tabular-nums ${
                          isPaidOff ? 'text-[#34D399]' : 'text-[#FF6B6B]'
                        }`}
                      >
                        {formatCurrency(remainingAmount)}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isPaidOff}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPayOneInstallment(debt.id);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-[12px] font-semibold flex items-center gap-1 whitespace-nowrap transition-all ${
                        isPaidOff
                          ? 'bg-[#34D399]/12 text-[#34D399] border border-[#34D399]/25 cursor-default'
                          : 'bg-white/[0.08] hover:bg-white/[0.15] active:scale-[0.96] text-[#F5F6F8] border border-white/[0.1] cursor-pointer'
                      }`}
                    >
                      {isPaidOff ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>已繳清</span>
                        </>
                      ) : (
                        <span>+1 期（已繳）</span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Installment Progress Bar */}
                <div className="mt-3 flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: isPaidOff ? '#34D399' : '#FF6B6B',
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-[#8E929B] tabular-nums shrink-0">
                    {progressPct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const isNegativeNetWorth = metrics.netWorth < 0;

  return (
    <div className="space-y-6">
      {/* Top Net Worth Summary Hero Card */}
      <section
        aria-label="淨資產總覽"
        className="rounded-3xl bg-[#15161A] border border-white/[0.07] px-6 py-7 sm:px-7 sm:py-8"
      >
        <p className="text-[13px] font-medium tracking-wide text-[#9CA3AF]">
          {isNegativeNetWorth ? '淨資產（負債大於存款）' : '淨資產'}
        </p>

        <div
          className={`mt-2.5 text-[44px] sm:text-[52px] font-extrabold tracking-tight leading-none tabular-nums ${
            isNegativeNetWorth ? 'text-[#FF6B6B]' : 'text-[#F5F6F8]'
          }`}
        >
          {formatCurrency(metrics.netWorth)}
        </div>

        <div className="mt-6 pt-5 border-t border-white/[0.06] grid grid-cols-2 gap-4">
          <div>
            <div className="text-[12px] text-[#8E929B]">總存款</div>
            <div className="mt-1 text-[20px] sm:text-[22px] font-bold text-[#34D399] tabular-nums">
              {formatCurrency(metrics.totalDeposits)}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-[#8E929B]">總負債</div>
            <div className="mt-1 text-[20px] sm:text-[22px] font-bold text-[#FF6B6B] tabular-nums">
              {formatCurrency(metrics.totalDebts)}
            </div>
          </div>
        </div>
      </section>

      {/* Two-column Desktop Split / Stacked Mobile Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Deposits Column */}
        <section className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div>
              <h2 className="text-[16px] font-bold text-[#F5F6F8]">存款</h2>
              <p className="text-[12px] text-[#8E929B]">活期帳戶與定期定額累積</p>
            </div>
            <button
              type="button"
              onClick={() => openNewDeposit('demand')}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-[13px] font-semibold text-[#F5F6F8] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增存款</span>
            </button>
          </div>

          {renderDepositGroup(
            '活期存款',
            '🏦',
            metrics.demandTotal,
            demandDeposits,
            '＋ 新增第一筆活期存款',
            'demand'
          )}

          {renderDepositGroup(
            '定期定額',
            '📈',
            metrics.dcaTotal,
            dcaDeposits,
            '＋ 新增定期定額投資紀錄',
            'dca'
          )}
        </section>

        {/* Liabilities / Installments Column */}
        <section className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div>
              <h2 className="text-[16px] font-bold text-[#F5F6F8]">負債分期</h2>
              <p className="text-[12px] text-[#8E929B]">點擊項目可編輯，或按 +1 期快速更新進度</p>
            </div>
            <button
              type="button"
              onClick={() => openNewDebt('cardless')}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-[13px] font-semibold text-[#F5F6F8] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增分期</span>
            </button>
          </div>

          {renderDebtGroup(
            '無卡分期',
            '📱',
            metrics.cardlessTotal,
            cardlessDebts,
            '＋ 新增無卡分期項目',
            'cardless'
          )}

          {renderDebtGroup(
            '信用卡分期',
            '💳',
            metrics.creditCardTotal,
            creditCardDebts,
            '＋ 新增信用卡分期項目',
            'credit_card'
          )}
        </section>
      </div>

      {/* Modals */}
      <DepositModal
        isOpen={depositModalOpen}
        editingDeposit={editingDeposit}
        defaultType={defaultDepositType}
        onClose={() => setDepositModalOpen(false)}
        onSave={(payload) => {
          onSaveDeposit(payload);
          setDepositModalOpen(false);
        }}
        onDelete={(id) => {
          onDeleteDeposit(id);
          setDepositModalOpen(false);
        }}
      />

      <DebtModal
        isOpen={debtModalOpen}
        editingDebt={editingDebt}
        defaultType={defaultDebtType}
        onClose={() => setDebtModalOpen(false)}
        onSave={(payload) => {
          onSaveDebt(payload);
          setDebtModalOpen(false);
        }}
        onDelete={(id) => {
          onDeleteDebt(id);
          setDebtModalOpen(false);
        }}
      />
    </div>
  );
}
