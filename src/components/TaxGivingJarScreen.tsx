import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileText,
  Heart,
  Landmark,
  Lock,
  PiggyBank,
  Trash2,
  Unlock,
} from 'lucide-react';
import { AppState, GivingRecord, SavedDeal } from '../types/steward';
import {
  calculateJarTotals,
  calculateWaterfall,
  formatCAD,
  FREE_PREVIEW_DEAL_LIMIT,
  generateStewardCsv,
  SMALL_SUPPLIER_THRESHOLD,
} from '../utils/calculations';

interface TaxGivingJarScreenProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onOpenClientReceipt: (deal: SavedDeal) => void;
}

export const TaxGivingJarScreen: React.FC<TaxGivingJarScreenProps> = ({
  state,
  onUpdateState,
  onOpenClientReceipt,
}) => {
  const jars = calculateJarTotals(state);
  const closedDeals = state.deals.filter((d) => d.status === 'closed');
  const [showGivingForm, setShowGivingForm] = useState(false);
  const [givingRecipient, setGivingRecipient] = useState('Local Church / Charity');
  const [givingAmount, setGivingAmount] = useState(
    jars.givingRemainingToSend > 0 ? jars.givingRemainingToSend.toFixed(2) : ''
  );
  const [givingDate, setGivingDate] = useState(new Date().toISOString().slice(0, 10));

  const handleMarkGivingSent = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(givingAmount);
    const recipient = givingRecipient.trim();
    if (!recipient || Number.isNaN(amt) || amt <= 0) return;

    const record: GivingRecord = {
      id: `giv-${Date.now()}`,
      date: givingDate,
      recipientNickname: recipient,
      amount: amt,
    };

    onUpdateState((prev) => ({
      ...prev,
      givingRecords: [record, ...prev.givingRecords],
    }));

    setShowGivingForm(false);
    setGivingAmount('');
  };

  const handleQuickMarkAllSent = () => {
    if (jars.givingRemainingToSend <= 0) return;
    const record: GivingRecord = {
      id: `giv-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      recipientNickname: 'Tithe & Generosity Distribution',
      amount: jars.givingRemainingToSend,
    };
    onUpdateState((prev) => ({
      ...prev,
      givingRecords: [record, ...prev.givingRecords],
    }));
  };

  const handleExportCsv = () => {
    const csv = generateStewardCsv(state);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faithful-steward-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top 3 Live Jars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-[#52555E]">
            Closed Revenue ({jars.closedCount} deals)
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold font-mono-num text-[#141414]">
            {formatCAD(jars.closedGrossRevenue)}
          </div>
          <div className="text-xs text-[#52555E]">
            Safe-to-Pay-Yourself Earned:{' '}
            <strong className="font-mono-num text-[#141414]">
              {formatCAD(jars.closedSafeTotal)}
            </strong>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-semibold text-[#52555E] flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-[#141414]" />
            Income Tax + CPP Set-Aside Jar
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold font-mono-num text-[#141414]">
            {formatCAD(jars.closedTaxCppJar)}
          </div>
          <div className="text-xs text-[#52555E]">
            Dedicated for CRA T1 / T2125 &amp; CPP instalments
          </div>
        </div>

        <div className="rounded-2xl bg-[#FBF5E4] border border-[#C59B27] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-bold text-[#8A6810] flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5" />
            Tithing &amp; Generosity Waiting to Send
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold font-mono-num text-[#141414]">
            {formatCAD(jars.givingRemainingToSend)}
          </div>
          <div className="text-xs text-[#8A6810] font-mono-num">
            Accrued {formatCAD(jars.closedGivingAccrued)} · Sent {formatCAD(jars.totalGivingSent)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Tithing & Generosity Tracker + Custom Savings Buckets */}
        <div className="lg:col-span-7 space-y-5">
          {/* Mark Giving Sent Tracker */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#141414]">
                  Tithing &amp; Generosity Distribution Tracker
                </h2>
                <p className="text-xs text-[#52555E]">
                  Track what has already been distributed vs. still waiting in your giving jar.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {jars.givingRemainingToSend > 0 && (
                  <button
                    type="button"
                    onClick={handleQuickMarkAllSent}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#141414] text-white px-3 text-xs font-semibold border-b-2 border-[#C59B27]"
                  >
                    <Check className="w-3.5 h-3.5 text-[#C59B27]" />
                    Mark Remaining Sent ({formatCAD(jars.givingRemainingToSend)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setGivingAmount(
                      jars.givingRemainingToSend > 0 ? jars.givingRemainingToSend.toFixed(2) : ''
                    );
                    setShowGivingForm((v) => !v);
                  }}
                  className="min-h-[40px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-xs font-semibold text-[#141414]"
                >
                  Log Custom Gift
                </button>
              </div>
            </div>

            {showGivingForm && (
              <form
                onSubmit={handleMarkGivingSent}
                className="p-3.5 rounded-xl bg-[#FBF5E4] border border-[#C59B27] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="date"
                    value={givingDate}
                    onChange={(e) => setGivingDate(e.target.value)}
                    required
                    className="min-h-[40px] rounded-lg bg-white border border-[#C59B27] px-2.5 text-xs font-mono-num text-[#141414]"
                  />
                  <input
                    type="text"
                    value={givingRecipient}
                    onChange={(e) => setGivingRecipient(e.target.value)}
                    placeholder="Charity / Church nickname"
                    required
                    className="sm:col-span-2 min-h-[40px] rounded-lg bg-white border border-[#C59B27] px-3 text-sm text-[#141414]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#8A6810]">$</span>
                    <input
                      type="number"
                      min={0.01}
                      step={0.01}
                      value={givingAmount}
                      onChange={(e) => setGivingAmount(e.target.value)}
                      placeholder="Amount CAD"
                      required
                      className="w-32 min-h-[40px] rounded-lg bg-white border border-[#C59B27] px-2.5 text-sm font-mono-num text-[#141414]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                    >
                      Record Sent
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGivingForm(false)}
                      className="min-h-[40px] px-3 rounded-lg bg-white border border-[#C59B27] text-xs text-[#8A6810]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#ECEEF1] border border-[#D8D9DE] rounded-xl overflow-hidden">
              {state.givingRecords.length === 0 ? (
                <div className="p-4 text-xs text-[#52555E] text-center">
                  No giving distributions recorded yet.
                </div>
              ) : (
                state.givingRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 p-3 bg-[#F7F7F5]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#141414] truncate">
                        {rec.recipientNickname}
                      </div>
                      <div className="text-xs text-[#52555E] font-mono-num">{rec.date}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-mono-num font-bold text-[#8A6810]">
                        {formatCAD(rec.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            givingRecords: prev.givingRecords.filter((g) => g.id !== rec.id),
                          }))
                        }
                        aria-label={`Delete giving record ${rec.recipientNickname}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Custom Savings Buckets Accumulated */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-[#C59B27]" />
              Custom Savings Buckets (From Closed Deals)
            </h2>
            {jars.buckets.length === 0 ? (
              <p className="text-xs text-[#52555E]">
                No custom savings buckets accrued on closed deals yet. Create buckets in the Waterfall tab.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {jars.buckets.map((b) => (
                  <div
                    key={b.name}
                    className="rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] p-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium text-[#141414] truncate">{b.name}</span>
                    <span className="text-sm font-mono-num font-bold text-[#141414]">
                      {formatCAD(b.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Closed & Paid Deals — Client Receipt Generator */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#C59B27]" />
                Closed &amp; Paid Deals — Client Receipts
              </h2>
              <p className="text-xs text-[#52555E]">
                Generate an editable &ldquo;PAID IN FULL&rdquo; client receipt from any closed deal.
              </p>
            </div>
            {closedDeals.length === 0 ? (
              <p className="text-xs text-[#52555E]">
                No Closed &amp; Paid deals yet. Save a closed deal in Waterfall or mark one closed in Runway.
              </p>
            ) : (
              <div className="space-y-2.5">
                {closedDeals.map((deal) => {
                  const wf = calculateWaterfall(deal);
                  return (
                    <div
                      key={deal.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FBF5E4] border border-[#C59B27]"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#141414] truncate">
                          {deal.nickname}
                        </div>
                        <div className="text-xs text-[#8A6810] font-mono-num">
                          {(deal.closedAt || deal.createdAt).slice(0, 10)} · Gross {formatCAD(wf.grossCommission)}
                          {deal.hstRegistered ? ` + HST ${formatCAD(wf.hstCollected)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenClientReceipt(deal)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#141414] text-white px-3 text-xs font-semibold hover:bg-[#2A2A2A] border-b-2 border-[#C59B27]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#C59B27]" />
                        Generate Client Receipt
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Ontario HST / Small-Supplier Radar, CSV Export & Membership */}
        <div className="lg:col-span-5 space-y-5">
          {/* Dual-Mode Ontario HST Card */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141414]">
                {state.draft.hstRegistered
                  ? 'Ontario Net HST Owing'
                  : 'Rolling 4-Quarter $30k HST Radar'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    draft: { ...prev.draft, hstRegistered: !prev.draft.hstRegistered },
                  }))
                }
                className="min-h-[36px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-semibold text-[#141414]"
              >
                {state.draft.hstRegistered ? 'HST Registered: ON' : 'HST Registered: OFF'}
              </button>
            </div>

            {state.draft.hstRegistered ? (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] p-3.5">
                  <div className="text-xs text-[#52555E]">Net HST Owing to CRA</div>
                  <div className="text-2xl font-display font-bold font-mono-num text-[#141414]">
                    {formatCAD(jars.netHstOwing)}
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#52555E]">13% HST Collected (Closed Deals)</span>
                    <span className="font-mono-num font-semibold text-[#141414]">
                      {formatCAD(jars.closedHstCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#52555E]">− Deal Expense HST ITCs</span>
                    <span className="font-mono-num text-[#141414]">
                      −{formatCAD(jars.closedDealHstItcs)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#52555E]">− Business Receipt HST ITCs</span>
                    <span className="font-mono-num text-[#141414]">
                      −{formatCAD(jars.receiptsHstItcs)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-display font-bold font-mono-num text-[#141414]">
                    {formatCAD(jars.rolling4QRevenue, false)}
                  </span>
                  <span className="text-xs font-mono-num text-[#52555E]">
                    of {formatCAD(SMALL_SUPPLIER_THRESHOLD, false)} limit
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#ECEEF1] overflow-hidden border border-[#C5C8D0]">
                  <div
                    className={`h-full transition-all ${
                      jars.rolling4QRevenue >= SMALL_SUPPLIER_THRESHOLD
                        ? 'bg-[#141414]'
                        : 'bg-[#C59B27]'
                    }`}
                    style={{ width: `${jars.smallSupplierPct}%` }}
                  />
                </div>
                {jars.rolling4QRevenue >= SMALL_SUPPLIER_THRESHOLD ? (
                  <div className="flex items-start gap-2 rounded-xl bg-[#FBF5E4] border border-[#C59B27] p-2.5 text-xs text-[#8A6810]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      You have reached the $30,000 CRA small-supplier threshold over 4 rolling
                      quarters. Consult your accountant about mandatory HST registration.
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-[#52555E]">
                    {formatCAD(Math.max(0, SMALL_SUPPLIER_THRESHOLD - jars.rolling4QRevenue), false)}{' '}
                    remaining before mandatory GST/HST registration threshold.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* One-Tap CSV Export & Educational Disclaimer */}
          <section className="rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-3">
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full min-h-[48px] rounded-xl bg-[#141414] text-white text-sm font-semibold hover:bg-[#2A2A2A] flex items-center justify-center gap-2 border-b-2 border-[#C59B27]"
            >
              <Download className="w-4 h-4 text-[#C59B27]" />
              Export Full Steward Summary (CSV)
            </button>
            <p className="text-xs text-[#52555E] leading-relaxed">
              Estimates only — confirm CRA rules, charitable receipt rules, and quarterly instalment
              dates with your accountant.
            </p>
          </section>

          {/* Calm Membership Card */}
          <section className="rounded-2xl bg-[#FBF5E4] border border-[#C59B27] p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#141414]">Steward Membership</h3>
                <p className="text-xs text-[#8A6810] mt-0.5 leading-relaxed">
                  Free preview (up to 3 saved deals) — CAD $14.99/month after 14-day free trial,
                  cancel anytime.
                </p>
              </div>
              {state.demoUnlocked ? (
                <Unlock className="w-4 h-4 text-[#8A6810] shrink-0 mt-0.5" />
              ) : (
                <Lock className="w-4 h-4 text-[#8A6810] shrink-0 mt-0.5" />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C59B27]/40">
              <div className="text-xs text-[#8A6810]">
                Saved Deals:{' '}
                <strong className="font-mono-num text-[#141414]">
                  {state.deals.length} / {state.demoUnlocked ? 'Unlimited' : FREE_PREVIEW_DEAL_LIMIT}
                </strong>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.demoUnlocked}
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    demoUnlocked: !prev.demoUnlocked,
                  }))
                }
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  state.demoUnlocked
                    ? 'bg-[#141414] text-white'
                    : 'bg-white text-[#8A6810] border border-[#C59B27]'
                }`}
              >
                {state.demoUnlocked ? 'Demo Unlock: ON' : 'Enable Demo Unlock'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
