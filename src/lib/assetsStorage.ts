import {
  AssetsLiabilitiesData,
  DebtInstallmentItem,
  DepositItem,
} from '../types';
import { createId } from './storage';

export const ASSETS_STORAGE_KEY = 'daily_allowance_assets_v1';

export function createInitialAssetsData(): AssetsLiabilitiesData {
  const now = Date.now();
  return {
    version: 1,
    deposits: [
      {
        id: createId('dep'),
        type: 'demand',
        name: '薪轉活存帳戶',
        balance: 85000,
        createdAt: now - 4000,
      },
      {
        id: createId('dep'),
        type: 'dca',
        name: '0050 定期定額',
        balance: 120000,
        monthlyNote: '5000',
        createdAt: now - 3000,
      },
    ],
    debts: [
      {
        id: createId('debt'),
        type: 'cardless',
        name: '手機無卡分期',
        monthlyAmount: 2400,
        paidInstallments: 5,
        totalInstallments: 12,
        createdAt: now - 2000,
      },
      {
        id: createId('debt'),
        type: 'credit_card',
        name: '筆電信用卡分期',
        monthlyAmount: 3200,
        paidInstallments: 2,
        totalInstallments: 6,
        createdAt: now - 1000,
      },
    ],
  };
}

export function normalizeAssetsData(raw: unknown): AssetsLiabilitiesData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AssetsLiabilitiesData>;
  if (!Array.isArray(obj.deposits) && !Array.isArray(obj.debts)) {
    return null;
  }

  const deposits: DepositItem[] = Array.isArray(obj.deposits)
    ? obj.deposits
        .filter((d) => d && typeof d.name === 'string')
        .map((d) => ({
          id: typeof d.id === 'string' && d.id ? d.id : createId('dep'),
          type: d.type === 'dca' ? 'dca' : 'demand',
          name: d.name.trim() || '未命名存款',
          balance: Math.max(0, Math.round((Number(d.balance) || 0) * 100) / 100),
          monthlyNote: typeof d.monthlyNote === 'string' ? d.monthlyNote.trim() : '',
          createdAt: Number(d.createdAt) || Date.now(),
        }))
    : [];

  const debts: DebtInstallmentItem[] = Array.isArray(obj.debts)
    ? obj.debts
        .filter((d) => d && typeof d.name === 'string')
        .map((d) => {
          const total = Math.max(1, Math.round(Number(d.totalInstallments) || 1));
          const paid = Math.min(total, Math.max(0, Math.round(Number(d.paidInstallments) || 0)));
          return {
            id: typeof d.id === 'string' && d.id ? d.id : createId('debt'),
            type: d.type === 'credit_card' ? 'credit_card' : 'cardless',
            name: d.name.trim() || '未命名分期',
            monthlyAmount: Math.max(0, Math.round((Number(d.monthlyAmount) || 0) * 100) / 100),
            paidInstallments: paid,
            totalInstallments: total,
            createdAt: Number(d.createdAt) || Date.now(),
          };
        })
    : [];

  return {
    version: 1,
    deposits,
    debts,
  };
}

export function loadAssetsData(): AssetsLiabilitiesData {
  try {
    const raw = localStorage.getItem(ASSETS_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAssetsData();
      saveAssetsData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeAssetsData(parsed);
    if (!normalized) {
      const initial = createInitialAssetsData();
      saveAssetsData(initial);
      return initial;
    }
    return normalized;
  } catch {
    return createInitialAssetsData();
  }
}

export function saveAssetsData(data: AssetsLiabilitiesData): void {
  try {
    localStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function getDebtRemainingInstallments(debt: DebtInstallmentItem): number {
  return Math.max(0, debt.totalInstallments - debt.paidInstallments);
}

export function getDebtRemainingAmount(debt: DebtInstallmentItem): number {
  const rem = getDebtRemainingInstallments(debt);
  return Math.round(debt.monthlyAmount * rem * 100) / 100;
}

export function calculateNetWorthMetrics(data: AssetsLiabilitiesData): {
  totalDeposits: number;
  demandTotal: number;
  dcaTotal: number;
  totalDebts: number;
  cardlessTotal: number;
  creditCardTotal: number;
  netWorth: number;
} {
  let demandTotal = 0;
  let dcaTotal = 0;
  for (const dep of data.deposits) {
    if (dep.type === 'dca') {
      dcaTotal += dep.balance;
    } else {
      demandTotal += dep.balance;
    }
  }

  let cardlessTotal = 0;
  let creditCardTotal = 0;
  for (const debt of data.debts) {
    const rem = getDebtRemainingAmount(debt);
    if (debt.type === 'credit_card') {
      creditCardTotal += rem;
    } else {
      cardlessTotal += rem;
    }
  }

  const totalDeposits = Math.round((demandTotal + dcaTotal) * 100) / 100;
  const totalDebts = Math.round((cardlessTotal + creditCardTotal) * 100) / 100;
  const netWorth = Math.round((totalDeposits - totalDebts) * 100) / 100;

  return {
    totalDeposits,
    demandTotal: Math.round(demandTotal * 100) / 100,
    dcaTotal: Math.round(dcaTotal * 100) / 100,
    totalDebts,
    cardlessTotal: Math.round(cardlessTotal * 100) / 100,
    creditCardTotal: Math.round(creditCardTotal * 100) / 100,
    netWorth,
  };
}
