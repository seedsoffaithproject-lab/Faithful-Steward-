import React, { useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Edit3,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AppState, OverheadItem, SavedDeal } from '../types/steward';
import {
  calculateMonthlyProfitTracker,
  calculateRunwayMetrics,
  calculateWaterfall,
  formatCAD,
} from '../utils/calculations';

interface RunwayScreenProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onEditDealInWaterfall: (deal: SavedDeal) => void;
  onOpenClientReceipt: (deal: SavedDeal) => void;
}

export const RunwayScreen: React.FC<RunwayScreenProps> = ({
  state,
  onUpdateState,
  onEditDealInWaterfall,
  onOpenClientReceipt,
}) => {
  const metrics = calculateRunwayMetrics(state);
  const tracker = calculateMonthlyProfitTracker(state);
  const isSurplus = tracker.surplusOrDeficit >= 0;

  const [showAddOverhead, setShowAddOverhead] = useState(false);
  const [newOhName, setNewOhName] = useState('');
  const [newOhAmount, setNewOhAmount] = useState('');
  const [newOhDeductible, setNewOhDeductible] = useState(true);
  const [editingOhId, setEditingOhId] = useState<string | null>(null);
  const [showClosedList, setShowClosedList] = useState(true);

  const handleAddOverhead = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newOhName.trim();
    const monthlyAmount = parseFloat(newOhAmount);
    if (!name || Number.isNaN(monthlyAmount) || monthlyAmount < 0) return;

    const item: OverheadItem = {
      id: `oh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      monthlyAmount,
      taxDeductible: newOhDeductible,
    };

    onUpdateState((prev) => ({
      ...prev,
      overheadItems: [...prev.overheadItems, item],
    }));

    setNewOhName('');
    setNewOhAmount('');
    setNewOhDeductible(true);
    setShowAddOverhead(false);
  };

  const handleUpdateDeal = (dealId: string, patch: Partial<SavedDeal>) => {
    onUpdateState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? { ...d, ...patch } : d)),
    }));
  };

  const handleMarkClosedPaid = (dealId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      deals: prev.deals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              status: 'closed',
              confidencePct: 100,
              closedAt: new Date().toISOString(),
            }
          : d
      ),
    }));
  };

  const handleDeleteDeal = (dealId: string) => {
    onUpdateState((prev) => ({
      ...prev,
      deals: prev.deals.filter((d) => d.id !== dealId),
    }));
  };

  return (
    <div className="space-y-5">
      {/* 1. Monthly Profit vs. Debt-Risk Tracker */}
      <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#141414]">
              Monthly Profit vs. Debt-Risk Tracker ({tracker.currentMonthLabel})
            </h2>
            <p className="text-xs text-[#52555E]">
              Compares this month&apos;s true safe-to-spend net against business overhead + personal draw.
            </p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-[#52555E]">
            Break-Even Target:{' '}
            <strong className="text-[#141414]">
              {tracker.averageNetPayout > 0
                ? `${tracker.breakEvenDealsPerMonth.toFixed(1)} deals/mo`
                : 'N/A'}
            </strong>
          </span>
        </div>

        {/* Inputs & Totals Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] p-3">
            <label className="block text-[11px] font-medium text-[#52555E] mb-1">
              Target Monthly Personal / Household Draw (CAD)
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono-num text-[#52555E]">$</span>
              <input
                type="number"
                min={0}
                step={100}
                value={state.targetMonthlyPersonalDraw}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    targetMonthlyPersonalDraw: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                aria-label="Target Monthly Personal / Household Draw (CAD)"
                className="w-full min-h-[38px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num font-semibold text-[#141414]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] p-3">
            <div className="text-[11px] font-medium text-[#52555E]">Monthly Business Overhead</div>
            <div className="text-lg font-mono-num font-bold text-[#141414] mt-1">
              {formatCAD(tracker.monthlyOverhead)}
            </div>
            <div className="text-[11px] text-[#52555E]">From ledger below</div>
          </div>

          <div className="rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] p-3">
            <div className="text-[11px] font-medium text-[#52555E]">
              Total Monthly Need (Overhead + Draw)
            </div>
            <div className="text-lg font-mono-num font-bold text-[#141414] mt-1">
              {formatCAD(tracker.totalMonthlyNeed)}
            </div>
            <div className="text-[11px] text-[#52555E]">Monthly break-even floor</div>
          </div>

          <div className="rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] p-3">
            <div className="text-[11px] font-medium text-[#52555E]">
              This Month&apos;s True Safe-to-Spend Net
            </div>
            <div className="text-lg font-mono-num font-bold text-[#141414] mt-1">
              {formatCAD(tracker.trueSafeToSpendNet)}
            </div>
            <div className="text-[11px] text-[#52555E] font-mono-num">
              {tracker.currentMonthClosedCount} closed ({formatCAD(tracker.currentMonthClosedSafeNet, false)}) − {tracker.currentMonthReceiptsCount} rcpts ({formatCAD(tracker.currentMonthReceiptsNet, false)})
            </div>
          </div>
        </div>

        {/* Prominent Surplus / Deficit Status Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isSurplus
              ? 'bg-[#FBF5E4] border-[#C59B27] text-[#141414]'
              : 'bg-amber-50 border-red-300 text-red-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center shrink-0 ${
                isSurplus ? 'bg-[#141414] text-[#C59B27]' : 'bg-red-700 text-white'
              }`}
            >
              {isSurplus ? (
                <TrendingUp className="w-5 h-5" />
              ) : (
                <TrendingDown className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold font-mono-num">
                {isSurplus ? (
                  <span className="text-emerald-800">
                    In the Black: +{formatCAD(tracker.surplusOrDeficit)} net surplus this month
                  </span>
                ) : (
                  <span className="text-red-800">
                    In the Red / Debt Risk: -{formatCAD(Math.abs(tracker.surplusOrDeficit))} shortfall this month
                  </span>
                )}
              </div>
              <p className="text-xs opacity-85 mt-0.5">
                Break-Even Target:{' '}
                <strong className="font-mono-num">
                  {tracker.averageNetPayout > 0
                    ? `${tracker.breakEvenDealsPerMonth.toFixed(1)} deals/month needed`
                    : 'Add a deal to calculate'}
                </strong>{' '}
                at your average net payout ({formatCAD(tracker.averageNetPayout)}/deal).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Runway Hero Summary */}
      <section className="rounded-2xl bg-[#141414] text-white p-5 sm:p-6 border border-[#141414]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#C59B27]">
              Cash Runway Coverage
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl sm:text-5xl font-display font-bold font-mono-num">
                {metrics.monthlyOverhead > 0 ? metrics.monthsCoveredTotal.toFixed(1) : '∞'}
              </span>
              <span className="text-sm text-[#D8D9DE]">months of overhead covered</span>
            </div>
            <p className="text-xs text-[#C5C8D0]">
              Closed cash alone covers{' '}
              <strong className="font-mono-num text-white">
                {metrics.monthlyOverhead > 0 ? `${metrics.monthsClosedOnly.toFixed(1)} mo` : '∞'}
              </strong>{' '}
              if no pending deals close.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/10 border border-white/15 p-3">
              <div className="text-[11px] text-[#C5C8D0]">Closed Safe + Buffer</div>
              <div className="text-base sm:text-lg font-mono-num font-bold text-[#FBF5E4] mt-0.5">
                {formatCAD(metrics.totalCashReserve, false)}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-3">
              <div className="text-[11px] text-[#C5C8D0]">Weighted Pending</div>
              <div className="text-base sm:text-lg font-mono-num font-bold text-[#C59B27] mt-0.5">
                {formatCAD(metrics.weightedPendingNet, false)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-white/10 border border-white/15 p-3">
              <div className="text-[11px] text-[#C5C8D0]">Monthly Overhead</div>
              <div className="text-base sm:text-lg font-mono-num font-bold text-white mt-0.5">
                {formatCAD(metrics.monthlyOverhead, false)}/mo
              </div>
            </div>
          </div>
        </div>

        {/* Starting Cash Buffer Input */}
        <div className="mt-4 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#D8D9DE]">
            Existing Business Cash Buffer (outside closed deals tracked here)
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#C59B27] font-mono-num">$</span>
            <input
              type="number"
              min={0}
              step={100}
              value={state.cashBufferBalance}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  cashBufferBalance: Math.max(0, parseFloat(e.target.value) || 0),
                }))
              }
              aria-label="Existing Business Cash Buffer"
              className="w-28 min-h-[38px] rounded-lg bg-white text-[#141414] px-2.5 text-sm font-mono-num font-semibold"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pending & Closed Pipeline Deals */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#C59B27]" />
                Pending Pipeline ({metrics.pendingDeals.length})
              </h2>
              <p className="text-xs text-[#52555E]">
                Adjust closing month or probability % for conditional deals, or mark Closed &amp; Paid.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowClosedList((v) => !v)}
              className="min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-xs font-semibold text-[#141414]"
            >
              {showClosedList
                ? `Hide Closed (${metrics.closedDeals.length})`
                : `View Closed (${metrics.closedDeals.length})`}
            </button>
          </div>

          {metrics.pendingDeals.length === 0 ? (
            <div className="rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] p-5 text-center space-y-1">
              <p className="text-sm font-medium text-[#141414]">No pending deals in pipeline</p>
              <p className="text-xs text-[#52555E]">
                Build a deal in the Waterfall tab and tap &ldquo;Save as Pending&rdquo; to project your runway.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.pendingDeals.map((deal) => {
                const wf = calculateWaterfall(deal);
                const weightedSafe = wf.safeToPayYourself * ((deal.confidencePct ?? 100) / 100);
                return (
                  <div
                    key={deal.id}
                    className="rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#141414]">{deal.nickname}</div>
                        <div className="text-xs text-[#52555E] font-mono-num">
                          Gross {formatCAD(wf.grossCommission)} · Full Safe Net {formatCAD(wf.safeToPayYourself)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-[#52555E]">Weighted Runway Value</div>
                        <div className="text-sm font-mono-num font-bold text-[#8A6810]">
                          {formatCAD(weightedSafe)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <div>
                        <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                          Expected Closing Month
                        </label>
                        <input
                          type="month"
                          value={deal.closingMonth}
                          onChange={(e) =>
                            handleUpdateDeal(deal.id, { closingMonth: e.target.value })
                          }
                          className="w-full min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs font-mono-num text-[#141414]"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#52555E] mb-1">
                          <span>Confidence / Probability</span>
                          <span className="font-mono-num font-bold text-[#141414]">
                            {deal.confidencePct ?? 100}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={deal.confidencePct ?? 100}
                          onChange={(e) =>
                            handleUpdateDeal(deal.id, {
                              confidencePct: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full accent-[#141414]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#D8D9DE]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditDealInWaterfall(deal)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs font-medium text-[#141414] hover:bg-[#ECEEF1]"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Edit in Waterfall
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDeal(deal.id)}
                          aria-label={`Delete ${deal.nickname}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleMarkClosedPaid(deal.id)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#141414] text-white px-3.5 text-xs font-semibold hover:bg-[#2A2A2A] border-b-2 border-[#C59B27]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#C59B27]" />
                        Mark Closed &amp; Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional Closed Deals Drawer */}
          {showClosedList && (
            <div className="pt-3 border-t border-[#ECEEF1] space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52555E]">
                Closed &amp; Paid Deals ({metrics.closedDeals.length})
              </h3>
              {metrics.closedDeals.length === 0 ? (
                <p className="text-xs text-[#52555E]">No closed deals yet.</p>
              ) : (
                metrics.closedDeals.map((deal) => {
                  const wf = calculateWaterfall(deal);
                  return (
                    <div
                      key={deal.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FBF5E4] border border-[#C59B27]"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#141414]">{deal.nickname}</div>
                        <div className="text-xs text-[#8A6810] font-mono-num">
                          Closed · Gross {formatCAD(wf.grossCommission)} · Safe Net {formatCAD(wf.safeToPayYourself)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenClientReceipt(deal)}
                          className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#141414] text-white px-2.5 text-xs font-semibold hover:bg-[#2A2A2A] border-b-2 border-[#C59B27]"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#C59B27]" />
                          Generate Client Receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditDealInWaterfall(deal)}
                          className="min-h-[36px] rounded-lg bg-white border border-[#C59B27] px-2.5 text-xs font-medium text-[#8A6810]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDeal(deal.id)}
                          aria-label={`Delete closed deal ${deal.nickname}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8A6810] hover:bg-white/60"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        {/* Editable Monthly Overhead Ledger */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C59B27]" />
                Monthly Overhead Ledger
              </h2>
              <p className="text-xs text-[#52555E] font-mono-num">
                {formatCAD(metrics.monthlyOverhead)}/mo ({formatCAD(metrics.monthlyOverhead * 12, false)}/yr)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddOverhead((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#141414] text-white px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Overhead Item
            </button>
          </div>

          {showAddOverhead && (
            <form
              onSubmit={handleAddOverhead}
              className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] space-y-2.5"
            >
              <input
                type="text"
                value={newOhName}
                onChange={(e) => setNewOhName(e.target.value)}
                placeholder="Item name (e.g., Virtual Assistant, Desk Fee)"
                required
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#52555E]">$/mo</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={newOhAmount}
                    onChange={(e) => setNewOhAmount(e.target.value)}
                    placeholder="150"
                    required
                    className="w-24 min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141414] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newOhDeductible}
                    onChange={(e) => setNewOhDeductible(e.target.checked)}
                    className="w-4 h-4 accent-[#141414]"
                  />
                  Tax-deductible
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddOverhead(false)}
                    className="min-h-[38px] px-2.5 rounded-lg bg-white border border-[#C5C8D0] text-xs text-[#52555E]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#ECEEF1] border border-[#D8D9DE] rounded-xl overflow-hidden">
            {state.overheadItems.length === 0 ? (
              <div className="p-4 text-xs text-[#52555E] text-center">
                No overhead items added yet.
              </div>
            ) : (
              state.overheadItems.map((item) => {
                const isEditing = editingOhId === item.id;
                return (
                  <div key={item.id} className="p-3 bg-[#F7F7F5] space-y-2">
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            onUpdateState((prev) => ({
                              ...prev,
                              overheadItems: prev.overheadItems.map((o) =>
                                o.id === item.id ? { ...o, name: e.target.value } : o
                              ),
                            }))
                          }
                          className="w-full min-h-[38px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm text-[#141414]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="number"
                            min={0}
                            step={5}
                            value={item.monthlyAmount}
                            onChange={(e) =>
                              onUpdateState((prev) => ({
                                ...prev,
                                overheadItems: prev.overheadItems.map((o) =>
                                  o.id === item.id
                                    ? { ...o, monthlyAmount: Math.max(0, parseFloat(e.target.value) || 0) }
                                    : o
                                ),
                              }))
                            }
                            className="w-24 min-h-[38px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs text-[#141414]">
                            <input
                              type="checkbox"
                              checked={item.taxDeductible}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  overheadItems: prev.overheadItems.map((o) =>
                                    o.id === item.id ? { ...o, taxDeductible: e.target.checked } : o
                                  ),
                                }))
                              }
                              className="w-4 h-4 accent-[#141414]"
                            />
                            Tax-deductible
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditingOhId(null)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#141414] truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-[#52555E]">
                            {item.taxDeductible ? 'Tax-deductible' : 'Non-deductible'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-sm font-mono-num font-semibold text-[#141414]">
                            {formatCAD(item.monthlyAmount, false)}/mo
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingOhId(item.id)}
                            aria-label={`Edit ${item.name}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateState((prev) => ({
                                ...prev,
                                overheadItems: prev.overheadItems.filter((o) => o.id !== item.id),
                              }))
                            }
                            aria-label={`Delete ${item.name}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] p-3 flex items-center justify-between text-xs">
            <span className="text-[#52555E]">Tax-Deductible Overhead</span>
            <span className="font-mono-num font-semibold text-[#141414]">
              {formatCAD(metrics.deductibleMonthlyOverhead, false)}/mo
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
