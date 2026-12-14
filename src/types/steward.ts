export type RoleId = 'real_estate' | 'tax_preparer' | 'financial_advisor' | 'custom_role';

export type CompensationMode = 'percent' | 'flat' | 'hybrid';

export type DeductionTiming = 'before_split' | 'after_split';
export type DeductionType = 'percent' | 'flat';

export interface CustomDeduction {
  id: string;
  label: string;
  type: DeductionType;
  value: number;
  timing: DeductionTiming;
}

export interface DealExpenseItem {
  id: string;
  name: string;
  amount: number;
  hstIncluded: boolean;
}

export interface SavingsBucket {
  id: string;
  name: string;
  pct: number;
  enabled: boolean;
}

export type GivingBasis = 'net' | 'gross';

export interface GivingSettings {
  enabled: boolean;
  tithePct: number;
  basis: GivingBasis;
  extraGenerosityPct: number;
}

export interface DealDraft {
  id?: string;
  nickname: string;
  roleId: RoleId;
  compMode: CompensationMode;
  dealValue: number;
  commissionRatePct: number;
  flatFee: number;
  coopSplitPct: number; // 100 = full side, 50 = dual-end/co-op split
  brokerageSplitPct: number; // Agent keeps X%
  referralPct: number;
  transactionFee: number;
  customDeductions: CustomDeduction[];
  dealExpenses: DealExpenseItem[];
  hstRegistered: boolean;
  taxSetAsidePct: number;
  giving: GivingSettings;
  savingsBuckets: SavingsBucket[];
  hoursWorked: number;
  closingMonth: string; // YYYY-MM
  confidencePct: number; // 0-100
}

export interface SavedDeal extends DealDraft {
  id: string;
  status: 'pending' | 'closed';
  createdAt: string;
  closedAt?: string;
}

export interface OverheadItem {
  id: string;
  name: string;
  monthlyAmount: number;
  taxDeductible: boolean;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  defaultDeductiblePct: number;
  t2125Line?: string;
  note?: string;
  isCustom?: boolean;
}

export interface BusinessReceipt {
  id: string;
  date: string;
  description: string;
  categoryId: string;
  categoryName: string;
  totalAmount: number;
  hstIncluded: boolean;
  deductiblePct: number;
}

export interface MileageTrip {
  id: string;
  date: string;
  nickname: string;
  roundTripKm: number;
}

export interface FrequentRoute {
  id: string;
  nickname: string;
  roundTripKm: number;
}

export interface GivingRecord {
  id: string;
  date: string;
  recipientNickname: string;
  amount: number;
  note?: string;
}

export interface CustomRolePreset {
  label: string;
  defaultSplitPct: number;
  defaultHstRegistered: boolean;
  defaultTaxSetAsidePct: number;
  defaultFixedMonthlyOverhead: number;
  dealExpenseChips: string[];
  defaultOverheadItems: OverheadItem[];
}

export interface RolePreset {
  id: RoleId;
  label: string;
  shortLabel: string;
  defaultSplitPct: number;
  defaultHstRegistered: boolean;
  defaultTaxSetAsidePct: number;
  defaultFixedMonthlyOverhead: number;
  defaultCompMode: CompensationMode;
  defaultDealValue: number;
  defaultCommissionRatePct: number;
  defaultFlatFee: number;
  defaultTransactionFee: number;
  dealExpenseChips: string[];
  defaultOverheadItems: OverheadItem[];
}

export interface WaterfallResult {
  grossCommission: number;
  hstCollected: number;
  referralAmount: number;
  beforeSplitCustomDetails: { id: string; label: string; amount: number }[];
  afterBeforeSplit: number;
  brokerageFee: number;
  afterBrokerageSplit: number;
  transactionFee: number;
  afterSplitCustomDetails: { id: string; label: string; amount: number }[];
  agentGrossAfterSplits: number;
  dealExpensesCash: number;
  dealExpensesItc: number;
  dealExpensesNetCost: number;
  netTakeHomeBeforeTax: number;
  taxSetAside: number;
  titheAmount: number;
  extraGenerosityAmount: number;
  totalGiving: number;
  bucketDetails: { id: string; name: string; pct: number; amount: number }[];
  totalBuckets: number;
  safeToPayYourself: number;
  effectiveHourlyRate: number;
}

export type PaymentMethod = 'Interac e-Transfer' | 'PayPal' | 'Cash' | 'Cheque' | 'Other';

export interface ReceiptIssuerProfile {
  businessName: string;
  contactInfo: string;
  hstNumber: string;
}

export interface ClientReceiptLineItem {
  id: string;
  description: string;
  amount: number;
}

export interface AppState {
  activeRoleId: RoleId;
  customRolePreset: CustomRolePreset | null;
  customChipsByRole: Record<string, string[]>;
  draft: DealDraft;
  deals: SavedDeal[];
  overheadItems: OverheadItem[];
  cashBufferBalance: number;
  targetMonthlyPersonalDraw: number;
  expenseCategories: ExpenseCategory[];
  receipts: BusinessReceipt[];
  ytdOdometerStart: number;
  ytdOdometerCurrent: number;
  mileageTrips: MileageTrip[];
  frequentRoutes: FrequentRoute[];
  kmRateFirst5000: number;
  kmRateAfter5000: number;
  givingRecords: GivingRecord[];
  receiptProfile: ReceiptIssuerProfile;
  nextReceiptSeq: number;
  demoUnlocked: boolean;
  privacyBannerDismissed: boolean;
}

