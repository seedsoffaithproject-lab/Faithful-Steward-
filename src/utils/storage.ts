import rolesData from '../data/roles.json';
import {
  AppState,
  DealDraft,
  ExpenseCategory,
  RoleId,
  RolePreset,
  SavedDeal,
} from '../types/steward';

export const STORAGE_KEY = 'tfs_app_state_v1';
export const TOUR_DISMISSED_KEY = 'tfs_tour_dismissed';

export const ROLE_PRESETS: RolePreset[] = rolesData.roles as RolePreset[];
export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategory[] =
  rolesData.defaultExpenseCategories as ExpenseCategory[];

function currentMonthString(offsetMonths = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMonths);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function daysAgoDate(days: number): string {
  return daysAgoIso(days).slice(0, 10);
}

export function getRolePreset(roleId: RoleId, customPreset?: AppState['customRolePreset']): RolePreset {
  const found = ROLE_PRESETS.find((r) => r.id === roleId) || ROLE_PRESETS[0];
  if (roleId === 'custom_role' && customPreset) {
    return {
      ...found,
      label: customPreset.label || found.label,
      defaultSplitPct: customPreset.defaultSplitPct,
      defaultHstRegistered: customPreset.defaultHstRegistered,
      defaultTaxSetAsidePct: customPreset.defaultTaxSetAsidePct,
      defaultFixedMonthlyOverhead: customPreset.defaultFixedMonthlyOverhead,
      dealExpenseChips: customPreset.dealExpenseChips,
      defaultOverheadItems: customPreset.defaultOverheadItems,
    };
  }
  return found;
}

export function createDraftFromRole(
  roleId: RoleId,
  customPreset?: AppState['customRolePreset']
): DealDraft {
  const preset = getRolePreset(roleId, customPreset);
  return {
    nickname: roleId === 'real_estate'
      ? 'Oakwood Condo #402'
      : roleId === 'tax_preparer'
        ? 'File T26-104 (Corp + T1)'
        : roleId === 'financial_advisor'
          ? 'Policy File FA-308'
          : 'Retainer File CR-12',
    roleId,
    compMode: preset.defaultCompMode,
    dealValue: preset.defaultDealValue,
    commissionRatePct: preset.defaultCommissionRatePct,
    flatFee: preset.defaultFlatFee,
    coopSplitPct: 100,
    brokerageSplitPct: preset.defaultSplitPct,
    referralPct: 0,
    transactionFee: preset.defaultTransactionFee,
    customDeductions:
      roleId === 'real_estate'
        ? [
            {
              id: 'ded-eo',
              label: 'E&O Per-Deal Fee',
              type: 'flat',
              value: 45,
              timing: 'after_split',
            },
          ]
        : [],
    dealExpenses:
      roleId === 'real_estate'
        ? [
            {
              id: 'exp-photo',
              name: 'Photography & Drone',
              amount: 395.5,
              hstIncluded: true,
            },
          ]
        : [],
    hstRegistered: preset.defaultHstRegistered,
    taxSetAsidePct: preset.defaultTaxSetAsidePct,
    giving: {
      enabled: true,
      tithePct: 10,
      basis: 'net',
      extraGenerosityPct: 0,
    },
    savingsBuckets: [
      {
        id: 'bkt-buffer',
        name: 'Slow-Month Buffer',
        pct: 10,
        enabled: true,
      },
    ],
    hoursWorked: roleId === 'tax_preparer' ? 4 : 32,
    closingMonth: currentMonthString(0),
    confidencePct: 100,
  };
}

export function createInitialState(): AppState {
  const initialRole: RoleId = 'real_estate';
  const preset = getRolePreset(initialRole);
  const initialDraft = createDraftFromRole(initialRole);

  const sampleClosedDeal: SavedDeal = {
    ...initialDraft,
    id: 'deal-sample-closed-1',
    nickname: 'Maple Ridge Semi #18',
    dealValue: 740000,
    commissionRatePct: 2.5,
    status: 'closed',
    createdAt: daysAgoIso(28),
    closedAt: daysAgoIso(18),
    closingMonth: currentMonthString(-1),
    confidencePct: 100,
  };

  const samplePendingDeal: SavedDeal = {
    ...initialDraft,
    id: 'deal-sample-pending-1',
    nickname: 'Harbourview Town #209',
    dealValue: 860000,
    commissionRatePct: 2.5,
    status: 'pending',
    createdAt: daysAgoIso(5),
    closingMonth: currentMonthString(1),
    confidencePct: 80,
  };

  return {
    activeRoleId: initialRole,
    customRolePreset: null,
    customChipsByRole: {},
    draft: initialDraft,
    deals: [sampleClosedDeal, samplePendingDeal],
    overheadItems: preset.defaultOverheadItems.map((item) => ({ ...item })),
    cashBufferBalance: 1800,
    targetMonthlyPersonalDraw: 4500,
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
    receipts: [
      {
        id: 'rcpt-1',
        date: daysAgoDate(12),
        description: 'Open House Flyers & Yard Sign Toppers',
        categoryId: 'cat-adv',
        categoryName: 'Advertising & promotion',
        totalAmount: 169.5,
        hstIncluded: true,
        deductiblePct: 100,
      },
      {
        id: 'rcpt-2',
        date: daysAgoDate(6),
        description: 'Client Strategy Coffee Meeting',
        categoryId: 'cat-meals',
        categoryName: 'Meals & entertainment',
        totalAmount: 48.2,
        hstIncluded: true,
        deductiblePct: 50,
      },
    ],
    ytdOdometerStart: 42100,
    ytdOdometerCurrent: 43850,
    mileageTrips: [
      {
        id: 'trip-1',
        date: daysAgoDate(9),
        nickname: 'Maple Ridge Showing + Inspection',
        roundTripKm: 42,
      },
      {
        id: 'trip-2',
        date: daysAgoDate(3),
        nickname: 'Harbourview Staging Walkthrough',
        roundTripKm: 28,
      },
    ],
    frequentRoutes: [
      { id: 'rt-1', nickname: 'Brokerage Office Round-Trip', roundTripKm: 24 },
      { id: 'rt-2', nickname: 'Downtown Client Tour Loop', roundTripKm: 36 },
    ],
    kmRateFirst5000: 0.73,
    kmRateAfter5000: 0.67,
    givingRecords: [
      {
        id: 'giv-1',
        date: daysAgoDate(15),
        recipientNickname: 'Local Community Pantry & Church Tithe',
        amount: 600,
        note: 'Partial allocation from Maple Ridge closing',
      },
    ],
    receiptProfile: {
      businessName: 'Ontario Professional Services',
      contactInfo: 'ontario.pro@example.ca · (416) 555-0148',
      hstNumber: '',
    },
    nextReceiptSeq: 1,
    demoUnlocked: false,
    privacyBannerDismissed: false,
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createInitialState();
    return {
      ...fallback,
      ...parsed,
      draft: {
        ...fallback.draft,
        ...(parsed.draft || {}),
        giving: {
          ...fallback.draft.giving,
          ...(parsed.draft?.giving || {}),
        },
      },
      receiptProfile: {
        ...fallback.receiptProfile,
        ...(parsed.receiptProfile || {}),
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isTourDismissed(): boolean {
  try {
    return localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTourDismissed(dismissed: boolean): void {
  try {
    localStorage.setItem(TOUR_DISMISSED_KEY, dismissed ? 'true' : 'false');
  } catch {
    // Ignore
  }
}
