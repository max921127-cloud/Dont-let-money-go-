import { RollingBudgetMetrics } from '../types';
import { formatCurrency } from '../lib/budget';

interface HeroAllowanceCardProps {
  metrics: RollingBudgetMetrics;
}

export function HeroAllowanceCard({ metrics }: HeroAllowanceCardProps) {
  const isOver = metrics.todayRemaining < 0;
  const isTight =
    !isOver &&
    metrics.dailyAllowance > 0 &&
    metrics.todayRemaining <= metrics.dailyAllowance * 0.25;

  const statusLabel = isOver
    ? '今日已超支'
    : isTight
      ? '今日餘額偏低'
      : '今日剩餘額度';

  const amountColorClass = isOver
    ? 'text-[#FF6B6B]'
    : isTight
      ? 'text-[#FBBF24]'
      : 'text-[#34D399]';

  const subtleLabelColorClass = isOver
    ? 'text-[#FF8A8A]'
    : isTight
      ? 'text-[#FCD34D]'
      : 'text-[#9CA3AF]';

  return (
    <section
      aria-label="今日動態額度看板"
      className="rounded-3xl bg-[#15161A] border border-white/[0.07] px-6 py-7 sm:px-7 sm:py-8"
    >
      <p className={`text-[13px] font-medium tracking-wide ${subtleLabelColorClass}`}>
        {statusLabel}
      </p>

      <div
        className={`mt-2.5 text-[46px] sm:text-[54px] font-extrabold tracking-tight leading-none tabular-nums ${amountColorClass}`}
      >
        {formatCurrency(metrics.todayRemaining)}
      </div>

      <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#8E929B]">
        <span>
          每天可花{' '}
          <strong className="font-semibold text-[#F5F6F8] tabular-nums">
            {formatCurrency(metrics.dailyAllowance)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-white/25">
          ·
        </span>
        <span>
          距離結帳日剩{' '}
          <strong className="font-semibold text-[#F5F6F8] tabular-nums">
            {metrics.remainingDays}
          </strong>{' '}
          天
        </span>
        {metrics.isStatementClosed && (
          <>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="font-medium text-[#FBBF24]">已結帳</span>
          </>
        )}
      </div>
    </section>
  );
}
