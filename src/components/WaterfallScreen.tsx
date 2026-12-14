import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  DollarSign,
  Heart,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  CompensationMode,
  CustomDeduction,
  DealDraft,
  DealExpenseItem,
  DeductionTiming,
  DeductionType,
  RoleId,
  SavingsBucket,
} from '../types/steward';
import {
  calculateWaterfall,
  formatCAD,
  FREE_PREVIEW_DEAL_LIMIT,
} from '../utils/calculations';
import {
  createDraftFromRole,
  getRolePreset,
  ROLE_PRESETS,
} from '../utils/storage';

interface WaterfallScreenProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onSaveDeal: (status: 'pending' | 'closed') => { ok: boolean; reason?: string };
  onNavigateTab: (tab: 'waterfall' | 'runway' | 'expenses' | 'jars') => void;
}

export const WaterfallScreen: React.FC<WaterfallScreenProps> = ({
  state,
  onUpdateState,
  onSaveDeal,
  onNavigateTab,
}) => {
  const { draft, activeRoleId, customRolePreset, customChipsByRole } = state;
  const preset = getRolePreset(activeRoleId, customRolePreset);
  const wf = calculateWaterfall(draft);

  // Inline builders state
  const [showCustomRoleForm, setShowCustomRoleForm] = useState(false);
  const [customRoleName, setCustomRoleName] = useState(
    customRolePreset?.label || 'My Custom Commission Role'
  );

  const [showDeductionBuilder, setShowDeductionBuilder] = useState(false);
  const [newDedLabel, setNewDedLabel] = useState('');
  const [newDedType, setNewDedType] = useState<DeductionType>('percent');
  const [newDedValue, setNewDedValue] = useState('3');
  const [newDedTiming, setNewDedTiming] = useState<DeductionTiming>('before_split');

  const [showExpenseBuilder, setShowExpenseBuilder] = useState(false);
  const [newExpName, setNewExpName] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpHst, setNewExpHst] = useState(true);
  const [saveAsChip, setSaveAsChip] = useState(true);

  const [showBucketBuilder, setShowBucketBuilder] = useState(false);
  const [newBucketName, setNewBucketName] = useState('');
  const [newBucketPct, setNewBucketPct] = useState('10');

  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'limit';
    message: string;
  } | null>(null);

  const updateDraft = (patch: Partial<DealDraft>) => {
    onUpdateState((prev) => ({
      ...prev,
      draft: { ...prev.draft, ...patch },
    }));
  };

  const handleSelectRole = (roleId: RoleId) => {
    const nextPreset = getRolePreset(roleId, state.customRolePreset);
    const freshDraft = createDraftFromRole(roleId, state.customRolePreset);
    onUpdateState((prev) => ({
      ...prev,
      activeRoleId: roleId,
      draft: {
        ...freshDraft,
        giving: prev.draft.giving,
        savingsBuckets: prev.draft.savingsBuckets,
      },
      overheadItems: nextPreset.defaultOverheadItems.map((item) => ({ ...item })),
    }));
  };

  const handleSaveCustomRolePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customRoleName.trim() || 'Custom Commission Role';
    const currentMonthlyTotal = state.overheadItems.reduce(
      (s, i) => s + Math.max(0, i.monthlyAmount || 0),
      0
    );
    const allChips = Array.from(
      new Set([
        ...preset.dealExpenseChips,
        ...(customChipsByRole[activeRoleId] || []),
      ])
    );
    onUpdateState((prev) => ({
      ...prev,
      activeRoleId: 'custom_role',
      customRolePreset: {
        label: trimmed,
        defaultSplitPct: prev.draft.brokerageSplitPct,
        defaultHstRegistered: prev.draft.hstRegistered,
        defaultTaxSetAsidePct: prev.draft.taxSetAsidePct,
        defaultFixedMonthlyOverhead: currentMonthlyTotal,
        dealExpenseChips: allChips,
        defaultOverheadItems: prev.overheadItems.map((i) => ({ ...i })),
      },
      draft: {
        ...prev.draft,
        roleId: 'custom_role',
      },
    }));
    setShowCustomRoleForm(false);
    setSaveFeedback({
      type: 'success',
      message: `Saved "${trimmed}" as your Custom Role preset.`,
    });
    setTimeout(() => setSaveFeedback(null), 3500);
  };

  const roleChips = Array.from(
    new Set([
      ...preset.dealExpenseChips,
      ...(customChipsByRole[activeRoleId] || []),
    ])
  );

  const handleAddChipExpense = (chipName: string) => {
    const item: DealExpenseItem = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: chipName,
      amount: 100,
      hstIncluded: true,
    };
    updateDraft({ dealExpenses: [...draft.dealExpenses, item] });
  };

  const handleAddCustomExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newExpName.trim();
    const amount = parseFloat(newExpAmount);
    if (!name || Number.isNaN(amount) || amount < 0) return;

    const item: DealExpenseItem = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      amount,
      hstIncluded: newExpHst,
    };

    onUpdateState((prev) => {
      const existingChips = prev.customChipsByRole[prev.activeRoleId] || [];
      const nextChips =
        saveAsChip && !existingChips.includes(name) && !preset.dealExpenseChips.includes(name)
          ? {
              ...prev.customChipsByRole,
              [prev.activeRoleId]: [...existingChips, name],
            }
          : prev.customChipsByRole;

      return {
        ...prev,
        customChipsByRole: nextChips,
        draft: {
          ...prev.draft,
          dealExpenses: [...prev.draft.dealExpenses, item],
        },
      };
    });

    setNewExpName('');
    setNewExpAmount('');
    setShowExpenseBuilder(false);
  };

  const handleAddDeduction = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newDedLabel.trim();
    const value = parseFloat(newDedValue);
    if (!label || Number.isNaN(value) || value < 0) return;

    const next: CustomDeduction = {
      id: `ded-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      type: newDedType,
      value,
      timing: newDedTiming,
    };
    updateDraft({ customDeductions: [...draft.customDeductions, next] });
    setNewDedLabel('');
    setNewDedValue('0');
    setShowDeductionBuilder(false);
  };

  const handleAddBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newBucketName.trim();
    const pct = parseFloat(newBucketPct);
    if (!name || Number.isNaN(pct) || pct < 0) return;

    const next: SavingsBucket = {
      id: `bkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      pct: Math.min(100, pct),
      enabled: true,
    };
    updateDraft({ savingsBuckets: [...draft.savingsBuckets, next] });
    setNewBucketName('');
    setNewBucketPct('10');
    setShowBucketBuilder(false);
  };

  const handleSave = (status: 'pending' | 'closed') => {
    const res = onSaveDeal(status);
    if (res.ok) {
      setSaveFeedback({
        type: 'success',
        message:
          status === 'closed'
            ? `Saved "${draft.nickname || 'Deal'}" as Closed & Paid — Tax & Giving Jars updated.`
            : `Saved "${draft.nickname || 'Deal'}" to Pending Runway Pipeline.`,
      });
    } else {
      setSaveFeedback({
        type: 'limit',
        message:
          res.reason ||
          `Free preview allows up to ${FREE_PREVIEW_DEAL_LIMIT} saved deals. Enable Demo Unlock on Tax & Giving or remove an older deal.`,
      });
    }
    setTimeout(() => setSaveFeedback(null), 5000);
  };

  const handleResetDraft = () => {
    const fresh = createDraftFromRole(activeRoleId, customRolePreset);
    updateDraft({
      ...fresh,
      id: undefined,
    });
  };

  return (
    <div className="space-y-5">
      {/* Role Preset Strip */}
      <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#141414]">Ontario Professional Role Preset</h2>
            <p className="text-xs text-[#52555E]">
              Loads your default brokerage split, HST status, overhead, and deal expense chips.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomRoleForm((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#C5C8D0] bg-[#ECEEF1] px-3 py-1.5 text-xs font-semibold text-[#141414] hover:bg-[#E2E5E9] transition-colors whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Save Custom Role Preset
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ROLE_PRESETS.map((r) => {
            const isSelected = activeRoleId === r.id;
            const label =
              r.id === 'custom_role' && customRolePreset
                ? customRolePreset.label
                : r.shortLabel;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRole(r.id)}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-left transition-colors border ${
                  isSelected
                    ? 'bg-[#141414] text-white border-[#141414]'
                    : 'bg-[#ECEEF1] text-[#141414] border-[#C5C8D0] hover:bg-[#E4E6EB]'
                }`}
              >
                <div className="text-xs font-semibold truncate">{label}</div>
                <div
                  className={`text-[11px] font-mono-num mt-0.5 ${
                    isSelected ? 'text-[#C59B27]' : 'text-[#52555E]'
                  }`}
                >
                  {r.id === 'custom_role' && customRolePreset
                    ? `${customRolePreset.defaultSplitPct}% split`
                    : `${r.defaultSplitPct}% split · ${r.defaultHstRegistered ? 'HST On' : 'HST Off'}`}
                </div>
              </button>
            );
          })}
        </div>

        {showCustomRoleForm && (
          <form
            onSubmit={handleSaveCustomRolePreset}
            className="mt-3 p-3 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] flex flex-col sm:flex-row gap-2 items-stretch sm:items-end"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-[#141414] mb-1">
                Custom Role Name (saves current split, HST, tax %, chips &amp; overhead)
              </label>
              <input
                type="text"
                value={customRoleName}
                onChange={(e) => setCustomRoleName(e.target.value)}
                placeholder="e.g., Mortgage Agent / Commercial Broker"
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-lg bg-[#141414] text-white text-xs font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
              >
                Save Preset
              </button>
              <button
                type="button"
                onClick={() => setShowCustomRoleForm(false)}
                className="min-h-[42px] px-3 rounded-lg border border-[#C5C8D0] bg-white text-xs font-medium text-[#52555E]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Main 2-column grid on desktop, single stack on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Deal Inputs */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Deal Identity & Compensation Mode */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141414]">
                1. Deal &amp; Compensation Structure
              </h2>
              <button
                type="button"
                onClick={handleResetDraft}
                className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-[#52555E] hover:text-[#141414] px-2 py-1 rounded-lg"
                title="Reset current draft to preset defaults"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Deal Nickname or File Code (no SIN or client PII)
                </label>
                <input
                  type="text"
                  value={draft.nickname}
                  onChange={(e) => updateDraft({ nickname: e.target.value })}
                  placeholder="e.g., Oakwood Condo #402 or File T26-019"
                  className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-medium text-[#141414] focus:outline-none focus:border-[#141414]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Est. Hours Worked
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={draft.hoursWorked}
                  onChange={(e) =>
                    updateDraft({ hoursWorked: Math.max(0, parseFloat(e.target.value) || 0) })
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414] focus:outline-none focus:border-[#141414]"
                />
              </div>
            </div>

            {/* Compensation Mode Toggle */}
            <div>
              <span className="block text-xs font-medium text-[#52555E] mb-1.5">
                Compensation Mode
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0]">
                {(
                  [
                    { id: 'percent', label: '% on Deal Value' },
                    { id: 'flat', label: 'Flat Fee / Retainer' },
                    { id: 'hybrid', label: 'Hybrid (Base + %)' },
                  ] as { id: CompensationMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateDraft({ compMode: mode.id })}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                      draft.compMode === mode.id
                        ? 'bg-[#141414] text-white'
                        : 'text-[#52555E] hover:text-[#141414]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mode-Specific Numeric Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(draft.compMode === 'percent' || draft.compMode === 'hybrid') && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#52555E] mb-1">
                      Deal / Asset Value (CAD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.dealValue}
                      onChange={(e) =>
                        updateDraft({ dealValue: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52555E] mb-1">
                      Commission Rate (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={draft.commissionRatePct}
                      onChange={(e) =>
                        updateDraft({
                          commissionRatePct: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                    />
                  </div>
                </>
              )}

              {(draft.compMode === 'flat' || draft.compMode === 'hybrid') && (
                <div>
                  <label className="block text-xs font-medium text-[#52555E] mb-1">
                    {draft.compMode === 'hybrid' ? 'Base Fee (CAD)' : 'Flat Fee / Retainer (CAD)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={draft.flatFee}
                    onChange={(e) =>
                      updateDraft({ flatFee: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Co-op / Dual-End Share (%)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    step={5}
                    value={draft.coopSplitPct}
                    onChange={(e) =>
                      updateDraft({ coopSplitPct: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                  />
                  <button
                    type="button"
                    onClick={() => updateDraft({ coopSplitPct: draft.coopSplitPct === 50 ? 100 : 50 })}
                    className="min-h-[44px] px-2.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] text-xs font-semibold text-[#141414] hover:bg-[#E2E5E9] whitespace-nowrap"
                    title="Quick toggle 50% co-op vs 100% full side"
                  >
                    {draft.coopSplitPct === 50 ? '50%' : '100%'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Splits & Custom Brokerage Deductions */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141414]">
                2. Splits &amp; Brokerage Deductions
              </h2>
              <button
                type="button"
                onClick={() => setShowDeductionBuilder((v) => !v)}
                className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 py-1.5 text-xs font-semibold text-[#141414] hover:bg-[#E2E5E9]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Deduction / Fee
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Your Split % (You Keep)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={draft.brokerageSplitPct}
                  onChange={(e) =>
                    updateDraft({
                      brokerageSplitPct: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Referral Fee (% of Gross)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={draft.referralPct}
                  onChange={(e) =>
                    updateDraft({
                      referralPct: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Transaction / Admin Fee ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={draft.transactionFee}
                  onChange={(e) =>
                    updateDraft({ transactionFee: Math.max(0, parseFloat(e.target.value) || 0) })
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-sm font-mono-num font-medium text-[#141414]"
                />
              </div>
            </div>

            {showDeductionBuilder && (
              <form
                onSubmit={handleAddDeduction}
                className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] space-y-3"
              >
                <div className="text-xs font-semibold text-[#141414]">
                  New Custom Deduction / Fee (Royalty, Mentorship, E&amp;O, Team Override)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newDedLabel}
                    onChange={(e) => setNewDedLabel(e.target.value)}
                    placeholder="Label (e.g., Franchise Royalty)"
                    required
                    className="min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newDedType}
                      onChange={(e) => setNewDedType(e.target.value as DeductionType)}
                      className="min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs font-semibold text-[#141414]"
                    >
                      <option value="percent">% of gross</option>
                      <option value="flat">$ flat CAD</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={newDedValue}
                      onChange={(e) => setNewDedValue(e.target.value)}
                      className="flex-1 min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm font-mono-num text-[#141414]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 bg-white rounded-lg p-1 border border-[#C5C8D0]">
                    <button
                      type="button"
                      onClick={() => setNewDedTiming('before_split')}
                      className={`min-h-[34px] px-2.5 rounded-md text-xs font-medium ${
                        newDedTiming === 'before_split'
                          ? 'bg-[#141414] text-white'
                          : 'text-[#52555E]'
                      }`}
                    >
                      Before Split
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDedTiming('after_split')}
                      className={`min-h-[34px] px-2.5 rounded-md text-xs font-medium ${
                        newDedTiming === 'after_split'
                          ? 'bg-[#141414] text-white'
                          : 'text-[#52555E]'
                      }`}
                    >
                      After Split
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                    >
                      Add Deduction
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeductionBuilder(false)}
                      className="min-h-[40px] px-3 rounded-lg border border-[#C5C8D0] bg-white text-xs text-[#52555E]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </form>
            )}

            {draft.customDeductions.length > 0 && (
              <div className="divide-y divide-[#ECEEF1] border border-[#D8D9DE] rounded-xl overflow-hidden">
                {draft.customDeductions.map((ded) => (
                  <div
                    key={ded.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#F7F7F5]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#141414] truncate">{ded.label}</div>
                      <div className="text-xs text-[#52555E] font-mono-num">
                        {ded.type === 'percent' ? `${ded.value}% of gross` : formatCAD(ded.value)}
                        {' · '}
                        {ded.timing === 'before_split' ? 'Before brokerage split' : 'After brokerage split'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          customDeductions: draft.customDeductions.filter((x) => x.id !== ded.id),
                        })
                      }
                      aria-label={`Remove ${ded.label}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Custom Deal Expenses & Reusable Chips */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#141414]">
                  3. Direct Deal Expenses
                </h2>
                <p className="text-xs text-[#52555E]">
                  Tap a quick chip to add, or build a custom deal expense.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseBuilder((v) => !v)}
                className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 py-1.5 text-xs font-semibold text-[#141414] hover:bg-[#E2E5E9]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Deal Expense
              </button>
            </div>

            {/* Quick Reusable Chips */}
            <div className="flex flex-wrap gap-2">
              {roleChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleAddChipExpense(chip)}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 py-1 text-xs font-medium text-[#141414] hover:bg-[#E2E5E9] active:scale-[0.98] transition"
                >
                  <Plus className="w-3 h-3 text-[#8A6810]" />
                  {chip}
                </button>
              ))}
            </div>

            {showExpenseBuilder && (
              <form
                onSubmit={handleAddCustomExpense}
                className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#52555E] mb-1">
                      Expense Name
                    </label>
                    <input
                      type="text"
                      value={newExpName}
                      onChange={(e) => setNewExpName(e.target.value)}
                      placeholder="e.g., Virtual Tour / Courier"
                      required
                      className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52555E] mb-1">
                      Amount (CAD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={newExpAmount}
                      onChange={(e) => setNewExpAmount(e.target.value)}
                      placeholder="150.00"
                      required
                      className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm font-mono-num text-[#141414]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414] cursor-pointer min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={newExpHst}
                        onChange={(e) => setNewExpHst(e.target.checked)}
                        className="w-4 h-4 accent-[#141414]"
                      />
                      13% ON HST paid (ITC eligible)
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414] cursor-pointer min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={saveAsChip}
                        onChange={(e) => setSaveAsChip(e.target.checked)}
                        className="w-4 h-4 accent-[#141414]"
                      />
                      Save as Reusable Chip
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                    >
                      Add Expense
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowExpenseBuilder(false)}
                      className="min-h-[40px] px-3 rounded-lg border border-[#C5C8D0] bg-white text-xs text-[#52555E]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </form>
            )}

            {draft.dealExpenses.length === 0 ? (
              <p className="text-xs text-[#52555E] py-2">
                No direct deal expenses added yet. Tap a chip above or add a custom cost.
              </p>
            ) : (
              <div className="space-y-2">
                {draft.dealExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-[#F7F7F5] border border-[#D8D9DE]"
                  >
                    <input
                      type="text"
                      value={exp.name}
                      onChange={(e) =>
                        updateDraft({
                          dealExpenses: draft.dealExpenses.map((item) =>
                            item.id === exp.id ? { ...item, name: e.target.value } : item
                          ),
                        })
                      }
                      className="flex-1 min-w-[130px] min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm text-[#141414]"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#52555E]">$</span>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={exp.amount}
                        onChange={(e) =>
                          updateDraft({
                            dealExpenses: draft.dealExpenses.map((item) =>
                              item.id === exp.id
                                ? { ...item, amount: Math.max(0, parseFloat(e.target.value) || 0) }
                                : item
                            ),
                          })
                        }
                        className="w-24 min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          dealExpenses: draft.dealExpenses.map((item) =>
                            item.id === exp.id
                              ? { ...item, hstIncluded: !item.hstIncluded }
                              : item
                          ),
                        })
                      }
                      className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                        exp.hstIncluded
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : 'bg-[#ECEEF1] text-[#52555E] border-[#C5C8D0]'
                      }`}
                    >
                      {exp.hstIncluded ? '13% HST' : 'No HST'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          dealExpenses: draft.dealExpenses.filter((item) => item.id !== exp.id),
                        })
                      }
                      aria-label={`Delete ${exp.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Tax, Tithing & Custom Savings Buckets */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#141414]">
              4. Ontario Tax, Tithing &amp; Savings Buckets
            </h2>

            {/* HST + Income Tax & CPP */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#141414]">Ontario HST Registered</div>
                  <div className="text-xs text-[#52555E]">
                    {draft.hstRegistered
                      ? 'Collects 13% HST & claims ITCs'
                      : 'Under $30k small-supplier radar'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.hstRegistered}
                  onClick={() => updateDraft({ hstRegistered: !draft.hstRegistered })}
                  className={`min-h-[40px] min-w-[68px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                    draft.hstRegistered
                      ? 'bg-[#141414] text-white'
                      : 'bg-white text-[#52555E] border border-[#C5C8D0]'
                  }`}
                >
                  {draft.hstRegistered ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0]">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-semibold text-[#141414]">Income Tax + CPP %</span>
                  <span className="text-sm font-mono-num font-bold text-[#141414]">
                    {draft.taxSetAsidePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={draft.taxSetAsidePct}
                  onChange={(e) =>
                    updateDraft({ taxSetAsidePct: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full accent-[#141414]"
                />
              </div>
            </div>

            {/* Dedicated Tithing & Generosity Card */}
            <div className="rounded-2xl bg-[#FBF5E4] border border-[#C59B27] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#8A6810]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#8A6810]">Tithing &amp; Generosity</h3>
                    <p className="text-xs text-[#8A6810]/85">
                      Deal Giving Set-Aside:{' '}
                      <span className="font-mono-num font-bold">{formatCAD(wf.totalGiving)}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.giving.enabled}
                  onClick={() =>
                    updateDraft({
                      giving: { ...draft.giving, enabled: !draft.giving.enabled },
                    })
                  }
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                    draft.giving.enabled
                      ? 'bg-[#141414] text-white'
                      : 'bg-white text-[#8A6810] border border-[#C59B27]'
                  }`}
                >
                  {draft.giving.enabled ? 'Enabled' : 'Paused'}
                </button>
              </div>

              {draft.giving.enabled && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#8A6810] mb-1">
                        Tithe Percentage (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        value={draft.giving.tithePct}
                        onChange={(e) =>
                          updateDraft({
                            giving: {
                              ...draft.giving,
                              tithePct: Math.max(0, parseFloat(e.target.value) || 0),
                            },
                          })
                        }
                        className="w-full min-h-[42px] rounded-xl bg-white border border-[#C59B27] px-3 text-sm font-mono-num font-semibold text-[#141414]"
                      />
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-[#8A6810] mb-1">
                        Calculation Basis
                      </span>
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white border border-[#C59B27]">
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft({ giving: { ...draft.giving, basis: 'net' } })
                          }
                          className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold ${
                            draft.giving.basis === 'net'
                              ? 'bg-[#141414] text-white'
                              : 'text-[#8A6810]'
                          }`}
                        >
                          Net Take-Home
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft({ giving: { ...draft.giving, basis: 'gross' } })
                          }
                          className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold ${
                            draft.giving.basis === 'gross'
                              ? 'bg-[#141414] text-white'
                              : 'text-[#8A6810]'
                          }`}
                        >
                          Gross Comm.
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#8A6810] mb-1">
                      <span>Extra Generosity / Kingdom Giving (%)</span>
                      <span className="font-mono-num">
                        +{draft.giving.extraGenerosityPct}% ({formatCAD(wf.extraGenerosityAmount)})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      step={0.5}
                      value={draft.giving.extraGenerosityPct}
                      onChange={(e) =>
                        updateDraft({
                          giving: {
                            ...draft.giving,
                            extraGenerosityPct: parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full accent-[#8A6810]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Custom Savings Buckets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#141414]">Custom Savings Buckets</h3>
                  <p className="text-xs text-[#52555E]">
                    Carve out reserves (e.g., Slow-Month Buffer, Marketing Reinvestment) before personal pay.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBucketBuilder((v) => !v)}
                  className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 py-1.5 text-xs font-semibold text-[#141414]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Savings Bucket
                </button>
              </div>

              {showBucketBuilder && (
                <form
                  onSubmit={handleAddBucket}
                  className="p-3 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={newBucketName}
                    onChange={(e) => setNewBucketName(e.target.value)}
                    placeholder="e.g., Marketing Reinvestment"
                    required
                    className="flex-1 min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={newBucketPct}
                      onChange={(e) => setNewBucketPct(e.target.value)}
                      className="w-20 min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
                    />
                    <span className="text-xs font-medium text-[#52555E]">%</span>
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              {draft.savingsBuckets.map((bucket) => (
                <div
                  key={bucket.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F7F5] border border-[#D8D9DE]"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bucket.enabled}
                      onChange={(e) =>
                        updateDraft({
                          savingsBuckets: draft.savingsBuckets.map((b) =>
                            b.id === bucket.id ? { ...b, enabled: e.target.checked } : b
                          ),
                        })
                      }
                      className="w-4 h-4 accent-[#141414]"
                    />
                    <span className="text-sm font-medium text-[#141414] truncate">
                      {bucket.name}
                    </span>
                  </label>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={bucket.pct}
                      onChange={(e) =>
                        updateDraft({
                          savingsBuckets: draft.savingsBuckets.map((b) =>
                            b.id === bucket.id
                              ? { ...b, pct: Math.max(0, parseFloat(e.target.value) || 0) }
                              : b
                          ),
                        })
                      }
                      className="w-16 min-h-[38px] rounded-lg bg-white border border-[#C5C8D0] px-2 text-xs font-mono-num text-right text-[#141414]"
                    />
                    <span className="text-xs text-[#52555E]">%</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          savingsBuckets: draft.savingsBuckets.filter((b) => b.id !== bucket.id),
                        })
                      }
                      aria-label={`Remove ${bucket.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Live Waterfall Readout & Save to Pipeline */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          {/* Safe-to-Pay-Yourself Champagne Gold Hero Card */}
          <section className="rounded-2xl bg-[#FBF5E4] border border-[#C59B27] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8A6810]">
                Safe-to-Pay-Yourself Net Cash
              </span>
              <span className="text-xs font-mono-num font-semibold text-[#8A6810]">
                {wf.grossCommission > 0
                  ? `${Math.round((wf.safeToPayYourself / wf.grossCommission) * 100)}% of Gross`
                  : '0%'}
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-display font-bold text-[#141414] font-mono-num">
              {formatCAD(wf.safeToPayYourself)}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C59B27]/35 text-xs text-[#8A6810]">
              <span>
                Effective Hourly Rate ({draft.hoursWorked} hrs):{' '}
                <strong className="font-mono-num text-[#141414]">
                  {formatCAD(wf.effectiveHourlyRate)}/hr
                </strong>
              </span>
              {draft.hstRegistered && (
                <span>
                  HST Held for CRA:{' '}
                  <strong className="font-mono-num text-[#141414]">
                    {formatCAD(Math.max(0, wf.hstCollected - wf.dealExpensesItc))}
                  </strong>
                </span>
              )}
            </div>
          </section>

          {/* Line-by-Line Waterfall Breakdown */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#ECEEF1]">
              <h3 className="text-sm font-semibold text-[#141414] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#C59B27]" />
                Deal-to-Pocket Waterfall
              </h3>
              <span className="text-xs text-[#52555E]">CAD</span>
            </div>

            <WaterfallRow label="Gross Commission / Fee" value={wf.grossCommission} bold />

            {draft.hstRegistered && (
              <WaterfallRow
                label="+ 13% ON HST Collected (held in trust for CRA)"
                value={wf.hstCollected}
                muted
                noteOnly
              />
            )}

            {wf.referralAmount > 0 && (
              <WaterfallRow
                label={`− Referral Fee (${draft.referralPct}%)`}
                value={-wf.referralAmount}
              />
            )}

            {wf.beforeSplitCustomDetails.map((d) => (
              <WaterfallRow key={d.id} label={`− ${d.label} (pre-split)`} value={-d.amount} />
            ))}

            {wf.brokerageFee > 0 && (
              <WaterfallRow
                label={`− Brokerage Split (${100 - draft.brokerageSplitPct}%)`}
                value={-wf.brokerageFee}
              />
            )}

            {wf.transactionFee > 0 && (
              <WaterfallRow label="− Transaction / Admin Fee" value={-wf.transactionFee} />
            )}

            {wf.afterSplitCustomDetails.map((d) => (
              <WaterfallRow key={d.id} label={`− ${d.label} (post-split)`} value={-d.amount} />
            ))}

            <WaterfallRow
              label="= Agent Net After Splits"
              value={wf.agentGrossAfterSplits}
              subtotal
            />

            {wf.dealExpensesCash > 0 && (
              <WaterfallRow
                label={
                  draft.hstRegistered && wf.dealExpensesItc > 0
                    ? `− Deal Expenses (pre-HST; ${formatCAD(wf.dealExpensesItc)} ITC)`
                    : '− Deal Expenses'
                }
                value={-wf.dealExpensesNetCost}
              />
            )}

            <WaterfallRow
              label="= Pre-Tax Deal Profit"
              value={wf.netTakeHomeBeforeTax}
              subtotal
            />

            <WaterfallRow
              label={`− Income Tax + CPP Jar (${draft.taxSetAsidePct}%)`}
              value={-wf.taxSetAside}
            />

            {draft.giving.enabled && (
              <WaterfallRow
                label={`− Tithing & Generosity (${draft.giving.tithePct + draft.giving.extraGenerosityPct}% of ${draft.giving.basis})`}
                value={-wf.totalGiving}
                gold
              />
            )}

            {wf.bucketDetails.map((b) => (
              <WaterfallRow
                key={b.id}
                label={`− ${b.name} (${b.pct}%)`}
                value={-b.amount}
              />
            ))}

            <div className="pt-2 border-t border-[#D8D9DE] flex items-center justify-between">
              <span className="text-sm font-bold text-[#141414]">Safe-to-Pay-Yourself</span>
              <span className="text-base font-mono-num font-bold text-[#8A6810] bg-[#FBF5E4] border border-[#C59B27] px-2.5 py-0.5 rounded-lg">
                {formatCAD(wf.safeToPayYourself)}
              </span>
            </div>
          </section>

          {/* Save to Pipeline Card */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#141414] flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-[#C59B27]" />
              Save Deal to Pipeline
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Closing Month
                </label>
                <input
                  type="month"
                  value={draft.closingMonth}
                  onChange={(e) => updateDraft({ closingMonth: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-mono-num text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52555E] mb-1">
                  Pending Confidence %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  value={draft.confidencePct}
                  onChange={(e) =>
                    updateDraft({
                      confidencePct: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                    })
                  }
                  className="w-full min-h-[42px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-xs font-mono-num text-[#141414]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleSave('pending')}
                className="min-h-[46px] rounded-xl border border-[#141414] bg-white text-[#141414] text-xs font-semibold hover:bg-[#ECEEF1] transition-colors px-3"
              >
                Save as Pending
              </button>
              <button
                type="button"
                onClick={() => handleSave('closed')}
                className="min-h-[46px] rounded-xl bg-[#141414] text-white text-xs font-semibold hover:bg-[#2A2A2A] transition-colors px-3 flex items-center justify-center gap-1.5 border-b-2 border-[#C59B27]"
              >
                <Check className="w-4 h-4 text-[#C59B27]" />
                Save Closed &amp; Paid
              </button>
            </div>

            {saveFeedback && (
              <div
                className={`rounded-xl p-3 text-xs font-medium border ${
                  saveFeedback.type === 'success'
                    ? 'bg-[#FBF5E4] border-[#C59B27] text-[#8A6810]'
                    : 'bg-[#ECEEF1] border-[#C5C8D0] text-[#141414]'
                }`}
              >
                <p>{saveFeedback.message}</p>
                {saveFeedback.type === 'limit' && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('jars')}
                    className="mt-1.5 underline font-semibold text-[#8A6810]"
                  >
                    Open Tax &amp; Giving Membership Card →
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

interface WaterfallRowProps {
  label: string;
  value: number;
  bold?: boolean;
  subtotal?: boolean;
  muted?: boolean;
  gold?: boolean;
  noteOnly?: boolean;
}

const WaterfallRow: React.FC<WaterfallRowProps> = ({
  label,
  value,
  bold,
  subtotal,
  muted,
  gold,
  noteOnly,
}) => {
  return (
    <div
      className={`flex items-center justify-between gap-2 text-xs py-1 ${
        subtotal ? 'border-t border-[#ECEEF1] pt-2 font-semibold text-[#141414]' : ''
      } ${muted ? 'text-[#52555E]' : gold ? 'text-[#8A6810] font-semibold' : 'text-[#141414]'}`}
    >
      <span className={bold ? 'font-semibold' : ''}>{label}</span>
      <span className={`font-mono-num shrink-0 ${bold || subtotal ? 'font-semibold' : ''}`}>
        {noteOnly ? `(${formatCAD(value)})` : formatCAD(value)}
      </span>
    </div>
  );
};
