import React, { useState } from 'react';
import { Car, Plus, Receipt, Star, Trash2 } from 'lucide-react';
import {
  AppState,
  BusinessReceipt,
  ExpenseCategory,
  FrequentRoute,
  MileageTrip,
} from '../types/steward';
import {
  calculateMileageSummary,
  calculateReceiptBreakdown,
  formatCAD,
} from '../utils/calculations';

interface ExpensesScreenProps {
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

export const ExpensesScreen: React.FC<ExpensesScreenProps> = ({
  state,
  onUpdateState,
}) => {
  const mileage = calculateMileageSummary(state);

  // Receipt logger state
  const [rcptDate, setRcptDate] = useState(new Date().toISOString().slice(0, 10));
  const [rcptDesc, setRcptDesc] = useState('');
  const [rcptCatId, setRcptCatId] = useState(state.expenseCategories[0]?.id || 'cat-adv');
  const [rcptAmount, setRcptAmount] = useState('');
  const [rcptHst, setRcptHst] = useState(true);
  const [rcptDedPct, setRcptDedPct] = useState(
    String(state.expenseCategories[0]?.defaultDeductiblePct ?? 100)
  );
  const [filterCatId, setFilterCatId] = useState<string>('all');

  // Custom expense category builder
  const [showCatBuilder, setShowCatBuilder] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDedPct, setNewCatDedPct] = useState('25');

  // Mileage trip logger state
  const [tripDate, setTripDate] = useState(new Date().toISOString().slice(0, 10));
  const [tripNickname, setTripNickname] = useState('');
  const [tripKm, setTripKm] = useState('');
  const [saveFrequent, setSaveFrequent] = useState(false);

  const selectedCategory =
    state.expenseCategories.find((c) => c.id === rcptCatId) || state.expenseCategories[0];

  const handleCategoryChange = (catId: string) => {
    setRcptCatId(catId);
    const cat = state.expenseCategories.find((c) => c.id === catId);
    if (cat) {
      setRcptDedPct(String(cat.defaultDeductiblePct));
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    const pct = Math.min(100, Math.max(1, parseFloat(newCatDedPct) || 100));
    if (!name) return;

    const newCat: ExpenseCategory = {
      id: `cat-custom-${Date.now()}`,
      name,
      defaultDeductiblePct: pct,
      note: `Custom category (${pct}% deductible)`,
      isCustom: true,
    };

    onUpdateState((prev) => ({
      ...prev,
      expenseCategories: [...prev.expenseCategories, newCat],
    }));

    setRcptCatId(newCat.id);
    setRcptDedPct(String(pct));
    setNewCatName('');
    setShowCatBuilder(false);
  };

  const handleAddReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = rcptDesc.trim();
    const totalAmount = parseFloat(rcptAmount);
    if (!desc || Number.isNaN(totalAmount) || totalAmount <= 0 || !selectedCategory) return;

    const receipt: BusinessReceipt = {
      id: `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: rcptDate,
      description: desc,
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      totalAmount,
      hstIncluded: rcptHst,
      deductiblePct: Math.min(100, Math.max(0, parseFloat(rcptDedPct) || 100)),
    };

    onUpdateState((prev) => ({
      ...prev,
      receipts: [receipt, ...prev.receipts],
    }));

    setRcptDesc('');
    setRcptAmount('');
  };

  const handleAddTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const nickname = tripNickname.trim();
    const km = parseFloat(tripKm);
    if (!nickname || Number.isNaN(km) || km <= 0) return;

    const trip: MileageTrip = {
      id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: tripDate,
      nickname,
      roundTripKm: km,
    };

    onUpdateState((prev) => {
      const nextRoutes =
        saveFrequent && !prev.frequentRoutes.some((r) => r.nickname === nickname)
          ? [
              ...prev.frequentRoutes,
              {
                id: `rt-${Date.now()}`,
                nickname,
                roundTripKm: km,
              },
            ]
          : prev.frequentRoutes;

      return {
        ...prev,
        mileageTrips: [trip, ...prev.mileageTrips],
        frequentRoutes: nextRoutes,
      };
    });

    setTripNickname('');
    setTripKm('');
    setSaveFrequent(false);
  };

  const handleTapFrequentRoute = (route: FrequentRoute) => {
    const trip: MileageTrip = {
      id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: new Date().toISOString().slice(0, 10),
      nickname: route.nickname,
      roundTripKm: route.roundTripKm,
    };
    onUpdateState((prev) => ({
      ...prev,
      mileageTrips: [trip, ...prev.mileageTrips],
    }));
  };

  const filteredReceipts =
    filterCatId === 'all'
      ? state.receipts
      : state.receipts.filter((r) => r.categoryId === filterCatId);

  const totalReceiptSpend = filteredReceipts.reduce((s, r) => s + r.totalAmount, 0);
  const totalDeductible = filteredReceipts.reduce(
    (s, r) => s + calculateReceiptBreakdown(r, state.draft.hstRegistered).deductibleAmount,
    0
  );
  const totalItcs = filteredReceipts.reduce(
    (s, r) => s + calculateReceiptBreakdown(r, state.draft.hstRegistered).hstItc,
    0
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Quick Receipt Logger & T2125 Categories */}
      <section className="lg:col-span-7 rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#C59B27]" />
              Quick Receipt Logger (CRA T2125)
            </h2>
            <p className="text-xs text-[#52555E]">
              Track deductible expenses &amp; Ontario 13% HST Input Tax Credits without client PII.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCatBuilder((v) => !v)}
            className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-xs font-semibold text-[#141414]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Custom Category
          </button>
        </div>

        {showCatBuilder && (
          <form
            onSubmit={handleAddCategory}
            className="p-3.5 rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] space-y-2.5"
          >
            <div className="text-xs font-semibold text-[#141414]">
              New Custom Expense Category (e.g., Home Office 25%, Cell Phone 60%)
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name"
                required
                className="flex-1 min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newCatDedPct}
                  onChange={(e) => setNewCatDedPct(e.target.value)}
                  className="w-20 min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
                />
                <span className="text-xs text-[#52555E]">% ded.</span>
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#141414] text-white text-xs font-semibold"
                >
                  Create
                </button>
              </div>
            </div>
          </form>
        )}

        {/* New Receipt Form */}
        <form
          onSubmit={handleAddReceipt}
          className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">Date</label>
              <input
                type="date"
                value={rcptDate}
                onChange={(e) => setRcptDate(e.target.value)}
                required
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs font-mono-num text-[#141414]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                Merchant / Expense Note (no client names/SINs)
              </label>
              <input
                type="text"
                value={rcptDesc}
                onChange={(e) => setRcptDesc(e.target.value)}
                placeholder="e.g., Staples Toner, Client Lunch, Canva Pro"
                required
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                CRA T2125 Category
              </label>
              <select
                value={rcptCatId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs font-medium text-[#141414]"
              >
                {state.expenseCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                Total Receipt (CAD)
              </label>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={rcptAmount}
                onChange={(e) => setRcptAmount(e.target.value)}
                placeholder="0.00"
                required
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm font-mono-num text-[#141414]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                Deductible %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={rcptDedPct}
                onChange={(e) => setRcptDedPct(e.target.value)}
                className="w-full min-h-[42px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm font-mono-num text-[#141414]"
              />
            </div>
          </div>

          {selectedCategory?.note && (
            <p className="text-[11px] text-[#8A6810] bg-[#FBF5E4] border border-[#C59B27]/50 rounded-lg px-2.5 py-1.5">
              {selectedCategory.t2125Line ? `${selectedCategory.t2125Line} · ` : ''}
              {selectedCategory.note}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414] cursor-pointer min-h-[38px]">
              <input
                type="checkbox"
                checked={rcptHst}
                onChange={(e) => setRcptHst(e.target.checked)}
                className="w-4 h-4 accent-[#141414]"
              />
              13% Ontario HST included in total
            </label>
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-[#141414] text-white text-xs font-semibold hover:bg-[#2A2A2A] border-b-2 border-[#C59B27]"
            >
              Log Receipt
            </button>
          </div>
        </form>

        {/* Receipt Summary Bar & Category Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[#52555E]">
              Total: <strong className="font-mono-num text-[#141414]">{formatCAD(totalReceiptSpend)}</strong>
            </span>
            <span className="text-[#52555E]">
              · Deductible:{' '}
              <strong className="font-mono-num text-[#141414]">{formatCAD(totalDeductible)}</strong>
            </span>
            {state.draft.hstRegistered && (
              <span className="text-[#8A6810]">
                · HST ITCs:{' '}
                <strong className="font-mono-num">{formatCAD(totalItcs)}</strong>
              </span>
            )}
          </div>
          <select
            value={filterCatId}
            onChange={(e) => setFilterCatId(e.target.value)}
            aria-label="Filter receipts by category"
            className="min-h-[36px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-medium text-[#141414]"
          >
            <option value="all">All Categories ({state.receipts.length})</option>
            {state.expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Receipt List */}
        <div className="divide-y divide-[#ECEEF1] border border-[#D8D9DE] rounded-xl overflow-hidden">
          {filteredReceipts.length === 0 ? (
            <div className="p-4 text-xs text-[#52555E] text-center">No receipts logged in this view.</div>
          ) : (
            filteredReceipts.map((r) => {
              const bd = calculateReceiptBreakdown(r, state.draft.hstRegistered);
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 p-3 bg-[#F7F7F5]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#141414] truncate">
                      {r.description}
                    </div>
                    <div className="text-xs text-[#52555E]">
                      {r.date} · {r.categoryName} · {r.deductiblePct}% ded.
                      {r.hstIncluded && state.draft.hstRegistered
                        ? ` · ITC ${formatCAD(bd.hstItc)}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-mono-num font-semibold text-[#141414]">
                        {formatCAD(bd.total)}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#52555E]">
                        Ded. {formatCAD(bd.deductibleAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          receipts: prev.receipts.filter((item) => item.id !== r.id),
                        }))
                      }
                      aria-label={`Delete receipt ${r.description}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Vehicle Logbook & Saved Trips */}
      <section className="lg:col-span-5 rounded-2xl bg-white border border-[#D8D9DE] p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#141414] flex items-center gap-2">
            <Car className="w-4 h-4 text-[#C59B27]" />
            Vehicle Logbook &amp; Saved Trips
          </h2>
          <p className="text-xs text-[#52555E]">
            Track business km vs. YTD odometer for exact T2125 business-use proration.
          </p>
        </div>

        {/* YTD Odometer & Business-Use % Card */}
        <div className="rounded-xl bg-[#FBF5E4] border border-[#C59B27] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#8A6810]">YTD Business-Use %</div>
              <div className="text-2xl font-display font-bold font-mono-num text-[#141414]">
                {mileage.businessUsePct.toFixed(1)}%
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#8A6810]">Business / Total km</div>
              <div className="text-sm font-mono-num font-bold text-[#141414]">
                {mileage.totalBusinessKm.toLocaleString()} / {mileage.effectiveTotalKm.toLocaleString()} km
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#8A6810] mb-1">
                YTD Odometer Start (km)
              </label>
              <input
                type="number"
                min={0}
                value={state.ytdOdometerStart}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    ytdOdometerStart: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                className="w-full min-h-[40px] rounded-lg bg-white border border-[#C59B27] px-2.5 text-xs font-mono-num text-[#141414]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#8A6810] mb-1">
                YTD Odometer Current (km)
              </label>
              <input
                type="number"
                min={0}
                value={state.ytdOdometerCurrent}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    ytdOdometerCurrent: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                className="w-full min-h-[40px] rounded-lg bg-white border border-[#C59B27] px-2.5 text-xs font-mono-num text-[#141414]"
              />
            </div>
          </div>
        </div>

        {/* Frequent Routes One-Tap Buttons */}
        {state.frequentRoutes.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#141414] flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-[#C59B27]" />
              One-Tap Frequent Routes
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.frequentRoutes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => handleTapFrequentRoute(route)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 py-1 text-xs font-medium text-[#141414] hover:bg-[#E2E5E9] active:scale-[0.98]"
                >
                  <Plus className="w-3 h-3 text-[#8A6810]" />
                  <span>{route.nickname}</span>
                  <span className="font-mono-num text-[#52555E]">({route.roundTripKm} km)</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Log Trip Form */}
        <form
          onSubmit={handleAddTrip}
          className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#D8D9DE] space-y-2.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">Date</label>
              <input
                type="date"
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                required
                className="w-full min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2 text-xs font-mono-num text-[#141414]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                Round-Trip km
              </label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={tripKm}
                onChange={(e) => setTripKm(e.target.value)}
                placeholder="34"
                required
                className="w-full min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-sm font-mono-num text-[#141414]"
              />
            </div>
          </div>
          <input
            type="text"
            value={tripNickname}
            onChange={(e) => setTripNickname(e.target.value)}
            placeholder="Trip nickname (e.g., Oakwood Staging Pickup)"
            required
            className="w-full min-h-[40px] rounded-lg bg-white border border-[#C5C8D0] px-3 text-sm text-[#141414]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141414] cursor-pointer">
              <input
                type="checkbox"
                checked={saveFrequent}
                onChange={(e) => setSaveFrequent(e.target.checked)}
                className="w-4 h-4 accent-[#141414]"
              />
              Save Frequent Route
            </label>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#141414] text-white text-xs font-semibold"
            >
              Log Trip
            </button>
          </div>
        </form>

        {/* Internal Per-Km Quoting Yardstick */}
        <div className="rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#141414]">
              Internal Quoting Yardstick (Estimate)
            </span>
            <span className="text-sm font-mono-num font-bold text-[#141414]">
              {formatCAD(mileage.quotingEstimate)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-[#52555E]">First 5,000 km ($/km)</label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={state.kmRateFirst5000}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    kmRateFirst5000: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                className="w-full min-h-[36px] rounded-lg bg-white border border-[#C5C8D0] px-2 text-xs font-mono-num text-[#141414]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#52555E]">After 5,000 km ($/km)</label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={state.kmRateAfter5000}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    kmRateAfter5000: Math.max(0, parseFloat(e.target.value) || 0),
                  }))
                }
                className="w-full min-h-[36px] rounded-lg bg-white border border-[#C5C8D0] px-2 text-xs font-mono-num text-[#141414]"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#52555E]">
            Internal quoting estimate only; self-employed professionals claim actual prorated vehicle
            expenses (fuel, insurance, maintenance, lease/CCA) on CRA Form T2125.
          </p>
        </div>

        {/* Logged Trips List */}
        <div className="divide-y divide-[#ECEEF1] border border-[#D8D9DE] rounded-xl overflow-hidden">
          {state.mileageTrips.length === 0 ? (
            <div className="p-4 text-xs text-[#52555E] text-center">No trips logged yet.</div>
          ) : (
            state.mileageTrips.map((trip) => (
              <div
                key={trip.id}
                className="flex items-center justify-between gap-2 p-2.5 bg-[#F7F7F5]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141414] truncate">
                    {trip.nickname}
                  </div>
                  <div className="text-[11px] text-[#52555E] font-mono-num">
                    {trip.date} · {trip.roundTripKm} km
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      mileageTrips: prev.mileageTrips.filter((t) => t.id !== trip.id),
                    }))
                  }
                  aria-label={`Delete trip ${trip.nickname}`}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
