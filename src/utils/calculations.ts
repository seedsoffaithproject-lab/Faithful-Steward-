import {
  AppState,
  BusinessReceipt,
  DealDraft,
  SavedDeal,
  WaterfallResult,
} from '../types/steward';

export const ONTARIO_HST_RATE = 0.13;
export const SMALL_SUPPLIER_THRESHOLD = 30000;
export const FREE_PREVIEW_DEAL_LIMIT = 3;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatCAD(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function calculateWaterfall(draft: DealDraft): WaterfallResult {
  const coopFactor = Math.max(0, Math.min(200, draft.coopSplitPct || 0)) / 100;
  let grossCommission = 0;

  if (draft.compMode === 'percent') {
    grossCommission = Math.max(0, draft.dealValue || 0) * (Math.max(0, draft.commissionRatePct || 0) / 100) * coopFactor;
  } else if (draft.compMode === 'flat') {
    grossCommission = Math.max(0, draft.flatFee || 0) * coopFactor;
  } else {
    // Hybrid: Base Fee + % Split on Deal Value
    const basePart = Math.max(0, draft.flatFee || 0);
    const variablePart = Math.max(0, draft.dealValue || 0) * (Math.max(0, draft.commissionRatePct || 0) / 100) * coopFactor;
    grossCommission = basePart + variablePart;
  }

  grossCommission = round2(grossCommission);
  const hstCollected = draft.hstRegistered ? round2(grossCommission * ONTARIO_HST_RATE) : 0;

  // Before-split deductions
  const referralAmount = round2(grossCommission * (Math.max(0, draft.referralPct || 0) / 100));
  const beforeSplitCustomDetails = draft.customDeductions
    .filter((d) => d.timing === 'before_split')
    .map((d) => ({
      id: d.id,
      label: d.label || 'Custom Deduction',
      amount: round2(d.type === 'percent' ? grossCommission * (Math.max(0, d.value || 0) / 100) : Math.max(0, d.value || 0)),
    }));

  const beforeSplitCustomTotal = beforeSplitCustomDetails.reduce((sum, d) => sum + d.amount, 0);
  const afterBeforeSplit = round2(Math.max(0, grossCommission - referralAmount - beforeSplitCustomTotal));

  // Brokerage Split
  const keepPct = Math.max(0, Math.min(100, draft.brokerageSplitPct ?? 100));
  const brokerageFee = round2(afterBeforeSplit * ((100 - keepPct) / 100));
  const afterBrokerageSplit = round2(Math.max(0, afterBeforeSplit - brokerageFee));

  // After-split deductions
  const transactionFee = round2(Math.max(0, draft.transactionFee || 0));
  const afterSplitCustomDetails = draft.customDeductions
    .filter((d) => d.timing === 'after_split')
    .map((d) => ({
      id: d.id,
      label: d.label || 'Custom Fee',
      amount: round2(d.type === 'percent' ? grossCommission * (Math.max(0, d.value || 0) / 100) : Math.max(0, d.value || 0)),
    }));

  const afterSplitCustomTotal = afterSplitCustomDetails.reduce((sum, d) => sum + d.amount, 0);
  const agentGrossAfterSplits = round2(Math.max(0, afterBrokerageSplit - transactionFee - afterSplitCustomTotal));

  // Deal expenses & Ontario 13% HST ITCs
  let dealExpensesCash = 0;
  let dealExpensesItc = 0;
  for (const exp of draft.dealExpenses) {
    const amt = Math.max(0, exp.amount || 0);
    dealExpensesCash += amt;
    if (draft.hstRegistered && exp.hstIncluded) {
      const preHst = amt / (1 + ONTARIO_HST_RATE);
      dealExpensesItc += amt - preHst;
    }
  }
  dealExpensesCash = round2(dealExpensesCash);
  dealExpensesItc = round2(dealExpensesItc);
  const dealExpensesNetCost = round2(dealExpensesCash - dealExpensesItc);

  const netTakeHomeBeforeTax = round2(agentGrossAfterSplits - dealExpensesNetCost);
  const positiveBase = Math.max(0, netTakeHomeBeforeTax);

  // Tax + CPP Set-Aside
  const taxSetAside = round2(positiveBase * (Math.max(0, draft.taxSetAsidePct || 0) / 100));

  // Tithing & Generosity
  let titheAmount = 0;
  let extraGenerosityAmount = 0;
  if (draft.giving.enabled) {
    const givingBase = draft.giving.basis === 'gross' ? grossCommission : positiveBase;
    titheAmount = round2(givingBase * (Math.max(0, draft.giving.tithePct || 0) / 100));
    extraGenerosityAmount = round2(givingBase * (Math.max(0, draft.giving.extraGenerosityPct || 0) / 100));
  }
  const totalGiving = round2(titheAmount + extraGenerosityAmount);

  // Custom Savings Buckets
  const bucketDetails = draft.savingsBuckets
    .filter((b) => b.enabled)
    .map((b) => ({
      id: b.id,
      name: b.name || 'Savings Bucket',
      pct: Math.max(0, b.pct || 0),
      amount: round2(positiveBase * (Math.max(0, b.pct || 0) / 100)),
    }));
  const totalBuckets = round2(bucketDetails.reduce((sum, b) => sum + b.amount, 0));

  const safeToPayYourself = round2(netTakeHomeBeforeTax - taxSetAside - totalGiving - totalBuckets);
  const hours = Math.max(0, draft.hoursWorked || 0);
  const effectiveHourlyRate = hours > 0 ? round2(safeToPayYourself / hours) : 0;

  return {
    grossCommission,
    hstCollected,
    referralAmount,
    beforeSplitCustomDetails,
    afterBeforeSplit,
    brokerageFee,
    afterBrokerageSplit,
    transactionFee,
    afterSplitCustomDetails,
    agentGrossAfterSplits,
    dealExpensesCash,
    dealExpensesItc,
    dealExpensesNetCost,
    netTakeHomeBeforeTax,
    taxSetAside,
    titheAmount,
    extraGenerosityAmount,
    totalGiving,
    bucketDetails,
    totalBuckets,
    safeToPayYourself,
    effectiveHourlyRate,
  };
}

export function calculateReceiptBreakdown(receipt: BusinessReceipt, hstRegistered: boolean) {
  const total = Math.max(0, receipt.totalAmount || 0);
  const hstItc = receipt.hstIncluded && hstRegistered ? round2(total - total / (1 + ONTARIO_HST_RATE)) : 0;
  const preTaxOrFull = round2(total - hstItc);
  const deductiblePct = Math.max(0, Math.min(100, receipt.deductiblePct ?? 100));
  const deductibleAmount = round2(preTaxOrFull * (deductiblePct / 100));

  return {
    total,
    hstItc,
    preTaxOrFull,
    deductibleAmount,
  };
}

export function calculateMileageSummary(state: AppState) {
  const totalBusinessKm = round2(
    state.mileageTrips.reduce((sum, trip) => sum + Math.max(0, trip.roundTripKm || 0), 0)
  );
  const odometerSpan = Math.max(0, (state.ytdOdometerCurrent || 0) - (state.ytdOdometerStart || 0));
  const effectiveTotalKm = Math.max(odometerSpan, totalBusinessKm);
  const businessUsePct = effectiveTotalKm > 0 ? Math.min(100, round2((totalBusinessKm / effectiveTotalKm) * 100)) : 0;

  const firstTierKm = Math.min(totalBusinessKm, 5000);
  const secondTierKm = Math.max(0, totalBusinessKm - 5000);
  const quotingEstimate = round2(
    firstTierKm * (state.kmRateFirst5000 ?? 0.73) + secondTierKm * (state.kmRateAfter5000 ?? 0.67)
  );

  return {
    totalBusinessKm,
    odometerSpan,
    effectiveTotalKm,
    businessUsePct,
    quotingEstimate,
  };
}

export function calculateRunwayMetrics(state: AppState) {
  const monthlyOverhead = round2(
    state.overheadItems.reduce((sum, item) => sum + Math.max(0, item.monthlyAmount || 0), 0)
  );
  const deductibleMonthlyOverhead = round2(
    state.overheadItems
      .filter((i) => i.taxDeductible)
      .reduce((sum, item) => sum + Math.max(0, item.monthlyAmount || 0), 0)
  );

  const closedDeals = state.deals.filter((d) => d.status === 'closed');
  const pendingDeals = state.deals.filter((d) => d.status === 'pending');

  const closedSafeCash = round2(
    closedDeals.reduce((sum, d) => sum + Math.max(0, calculateWaterfall(d).safeToPayYourself), 0)
  );

  const weightedPendingNet = round2(
    pendingDeals.reduce((sum, d) => {
      const wf = calculateWaterfall(d);
      const weight = Math.max(0, Math.min(100, d.confidencePct ?? 100)) / 100;
      return sum + Math.max(0, wf.safeToPayYourself) * weight;
    }, 0)
  );

  const totalCashReserve = round2(closedSafeCash + Math.max(0, state.cashBufferBalance || 0));
  const totalWithWeightedPipeline = round2(totalCashReserve + weightedPendingNet);

  const monthsClosedOnly = monthlyOverhead > 0 ? round2(totalCashReserve / monthlyOverhead) : 0;
  const monthsCoveredTotal = monthlyOverhead > 0 ? round2(totalWithWeightedPipeline / monthlyOverhead) : 0;

  return {
    monthlyOverhead,
    deductibleMonthlyOverhead,
    closedDeals,
    pendingDeals,
    closedSafeCash,
    weightedPendingNet,
    totalCashReserve,
    totalWithWeightedPipeline,
    monthsClosedOnly,
    monthsCoveredTotal,
  };
}

export function calculateMonthlyProfitTracker(state: AppState) {
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthLabel = now.toLocaleDateString('en-CA', {
    month: 'short',
    year: 'numeric',
  });

  const monthlyOverhead = round2(
    state.overheadItems.reduce((sum, item) => sum + Math.max(0, item.monthlyAmount || 0), 0)
  );
  const personalDraw = round2(Math.max(0, state.targetMonthlyPersonalDraw || 0));
  const totalMonthlyNeed = round2(monthlyOverhead + personalDraw);

  const closedDeals = state.deals.filter((d) => d.status === 'closed');
  const currentMonthClosedDeals = closedDeals.filter((d) => {
    const ym = d.closedAt ? d.closedAt.slice(0, 7) : d.closingMonth;
    return ym === currentYearMonth;
  });

  const currentMonthClosedSafeNet = round2(
    currentMonthClosedDeals.reduce(
      (sum, d) => sum + calculateWaterfall(d).safeToPayYourself,
      0
    )
  );

  const currentMonthReceipts = state.receipts.filter(
    (r) => r.date && r.date.slice(0, 7) === currentYearMonth
  );
  const currentMonthReceiptsNet = round2(
    currentMonthReceipts.reduce(
      (sum, r) => sum + calculateReceiptBreakdown(r, state.draft.hstRegistered).preTaxOrFull,
      0
    )
  );

  const trueSafeToSpendNet = round2(currentMonthClosedSafeNet - currentMonthReceiptsNet);
  const surplusOrDeficit = round2(trueSafeToSpendNet - totalMonthlyNeed);

  // Average net payout per deal: use closed deals if available, else all saved deals, else current draft
  const payoutSourceDeals =
    closedDeals.length > 0 ? closedDeals : state.deals.length > 0 ? state.deals : [state.draft];
  const totalSampleNet = payoutSourceDeals.reduce(
    (sum, d) => sum + Math.max(0, calculateWaterfall(d).safeToPayYourself),
    0
  );
  const averageNetPayout =
    payoutSourceDeals.length > 0 ? round2(totalSampleNet / payoutSourceDeals.length) : 0;

  const breakEvenDealsPerMonth =
    averageNetPayout > 0 ? round2(totalMonthlyNeed / averageNetPayout) : 0;

  return {
    currentYearMonth,
    currentMonthLabel,
    monthlyOverhead,
    personalDraw,
    totalMonthlyNeed,
    currentMonthClosedCount: currentMonthClosedDeals.length,
    currentMonthClosedSafeNet,
    currentMonthReceiptsCount: currentMonthReceipts.length,
    currentMonthReceiptsNet,
    trueSafeToSpendNet,
    surplusOrDeficit,
    averageNetPayout,
    breakEvenDealsPerMonth,
  };
}

export function calculateJarTotals(state: AppState) {
  const closedDeals = state.deals.filter((d) => d.status === 'closed');

  let closedGrossRevenue = 0;
  let closedTaxCppJar = 0;
  let closedGivingAccrued = 0;
  let closedHstCollected = 0;
  let closedDealHstItcs = 0;
  let closedSafeTotal = 0;

  const bucketTotalsMap = new Map<string, { name: string; total: number }>();

  for (const deal of closedDeals) {
    const wf = calculateWaterfall(deal);
    closedGrossRevenue += wf.grossCommission;
    closedTaxCppJar += wf.taxSetAside;
    closedGivingAccrued += wf.totalGiving;
    closedHstCollected += wf.hstCollected;
    closedDealHstItcs += wf.dealExpensesItc;
    closedSafeTotal += wf.safeToPayYourself;

    for (const b of wf.bucketDetails) {
      const existing = bucketTotalsMap.get(b.name);
      if (existing) {
        existing.total = round2(existing.total + b.amount);
      } else {
        bucketTotalsMap.set(b.name, { name: b.name, total: b.amount });
      }
    }
  }

  let receiptsTotal = 0;
  let receiptsDeductibleTotal = 0;
  let receiptsHstItcs = 0;
  const hstRegistered = state.draft.hstRegistered;

  for (const receipt of state.receipts) {
    const bd = calculateReceiptBreakdown(receipt, hstRegistered);
    receiptsTotal += bd.total;
    receiptsDeductibleTotal += bd.deductibleAmount;
    receiptsHstItcs += bd.hstItc;
  }

  const totalGivingSent = round2(
    state.givingRecords.reduce((sum, g) => sum + Math.max(0, g.amount || 0), 0)
  );
  const givingRemainingToSend = round2(Math.max(0, closedGivingAccrued - totalGivingSent));

  const totalHstItcs = round2(closedDealHstItcs + receiptsHstItcs);
  const netHstOwing = round2(closedHstCollected - totalHstItcs);

  // Rolling 4-Quarter ($30,000) Small-Supplier Radar
  // Counts closed deals whose closedAt (or createdAt) falls within the last 365 days
  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const rolling4QRevenue = round2(
    closedDeals.reduce((sum, deal: SavedDeal) => {
      const dateStr = deal.closedAt || deal.createdAt;
      const d = new Date(dateStr);
      if (!Number.isNaN(d.getTime()) && d >= oneYearAgo) {
        return sum + calculateWaterfall(deal).grossCommission;
      }
      return sum;
    }, 0)
  );

  const smallSupplierPct = Math.min(100, round2((rolling4QRevenue / SMALL_SUPPLIER_THRESHOLD) * 100));

  return {
    closedCount: closedDeals.length,
    closedGrossRevenue: round2(closedGrossRevenue),
    closedTaxCppJar: round2(closedTaxCppJar),
    closedGivingAccrued: round2(closedGivingAccrued),
    totalGivingSent,
    givingRemainingToSend,
    closedHstCollected: round2(closedHstCollected),
    closedDealHstItcs: round2(closedDealHstItcs),
    receiptsHstItcs: round2(receiptsHstItcs),
    totalHstItcs,
    netHstOwing,
    closedSafeTotal: round2(closedSafeTotal),
    buckets: Array.from(bucketTotalsMap.values()),
    receiptsTotal: round2(receiptsTotal),
    receiptsDeductibleTotal: round2(receiptsDeductibleTotal),
    rolling4QRevenue,
    smallSupplierPct,
  };
}

function escapeCsv(val: string | number | boolean | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateStewardCsv(state: AppState): string {
  const lines: string[] = [];
  const jars = calculateJarTotals(state);
  const mileage = calculateMileageSummary(state);

  lines.push('THE FAITHFUL STEWARD - ONTARIO SUMMARY EXPORT');
  lines.push(`Export Date,${new Date().toISOString().slice(0, 10)}`);
  lines.push(`Active Role,${escapeCsv(state.activeRoleId)}`);
  lines.push(`HST Registered,${state.draft.hstRegistered ? 'Yes (13% ON)' : 'No (Small Supplier Radar)'}`);
  lines.push('');

  lines.push('JAR SUMMARY (CLOSED DEALS)');
  lines.push('Metric,Amount (CAD)');
  lines.push(`Closed Gross Revenue,${jars.closedGrossRevenue.toFixed(2)}`);
  lines.push(`Income Tax + CPP Set-Aside,${jars.closedTaxCppJar.toFixed(2)}`);
  lines.push(`Tithing & Generosity Accrued,${jars.closedGivingAccrued.toFixed(2)}`);
  lines.push(`Giving Already Sent,${jars.totalGivingSent.toFixed(2)}`);
  lines.push(`Giving Waiting to Send,${jars.givingRemainingToSend.toFixed(2)}`);
  lines.push(`HST Collected (Closed),${jars.closedHstCollected.toFixed(2)}`);
  lines.push(`HST Paid ITCs (Deal + Receipts),${jars.totalHstItcs.toFixed(2)}`);
  lines.push(`Net HST Owing,${jars.netHstOwing.toFixed(2)}`);
  lines.push(`Rolling 4-Quarter Revenue,${jars.rolling4QRevenue.toFixed(2)}`);
  lines.push('');

  lines.push('CUSTOM SAVINGS BUCKETS (CLOSED DEALS)');
  lines.push('Bucket Name,Accumulated (CAD)');
  if (jars.buckets.length === 0) {
    lines.push('None,0.00');
  } else {
    for (const b of jars.buckets) {
      lines.push(`${escapeCsv(b.name)},${b.total.toFixed(2)}`);
    }
  }
  lines.push('');

  lines.push('DEALS (CLOSED & PENDING PIPELINE)');
  lines.push('Nickname/Code,Status,Comp Mode,Closing Month,Confidence %,Gross Commission,Brokerage+Split Deductions,Deal Expenses,Tax+CPP Jar,Giving Jar,Buckets Total,Safe-to-Pay-Yourself,Effective Hourly Rate');
  for (const deal of state.deals) {
    const wf = calculateWaterfall(deal);
    const totalSplitDeductions = round2(wf.grossCommission - wf.agentGrossAfterSplits);
    lines.push([
      escapeCsv(deal.nickname),
      deal.status,
      deal.compMode,
      deal.closingMonth,
      deal.confidencePct,
      wf.grossCommission.toFixed(2),
      totalSplitDeductions.toFixed(2),
      wf.dealExpensesCash.toFixed(2),
      wf.taxSetAside.toFixed(2),
      wf.totalGiving.toFixed(2),
      wf.totalBuckets.toFixed(2),
      wf.safeToPayYourself.toFixed(2),
      wf.effectiveHourlyRate.toFixed(2),
    ].join(','));
  }
  lines.push('');

  lines.push('MONTHLY OVERHEAD LEDGER');
  lines.push('Item,Monthly CAD,Tax Deductible');
  for (const item of state.overheadItems) {
    lines.push(`${escapeCsv(item.name)},${item.monthlyAmount.toFixed(2)},${item.taxDeductible ? 'Yes' : 'No'}`);
  }
  lines.push('');

  lines.push('EXPENSE RECEIPTS (CRA T2125 CATEGORIES)');
  lines.push('Date,Description,Category,Total Paid (CAD),HST Included,HST ITC,Deductible %,Deductible Amount (CAD)');
  for (const r of state.receipts) {
    const bd = calculateReceiptBreakdown(r, state.draft.hstRegistered);
    lines.push([
      r.date,
      escapeCsv(r.description),
      escapeCsv(r.categoryName),
      bd.total.toFixed(2),
      r.hstIncluded ? 'Yes' : 'No',
      bd.hstItc.toFixed(2),
      `${r.deductiblePct}%`,
      bd.deductibleAmount.toFixed(2),
    ].join(','));
  }
  lines.push('');

  lines.push('VEHICLE LOGBOOK');
  lines.push(`YTD Odometer Start (km),${state.ytdOdometerStart}`);
  lines.push(`YTD Odometer Current (km),${state.ytdOdometerCurrent}`);
  lines.push(`Total Business km Logged,${mileage.totalBusinessKm}`);
  lines.push(`Business-Use %,${mileage.businessUsePct.toFixed(2)}%`);
  lines.push(`Internal Quoting Yardstick Estimate ($${state.kmRateFirst5000}/km first 5k; $${state.kmRateAfter5000}/km after),${mileage.quotingEstimate.toFixed(2)}`);
  lines.push('Date,Trip Nickname,Round-Trip km');
  for (const t of state.mileageTrips) {
    lines.push(`${t.date},${escapeCsv(t.nickname)},${t.roundTripKm}`);
  }
  lines.push('');

  lines.push('GIVING RECORDS (SENT)');
  lines.push('Date,Recipient Nickname,Amount (CAD),Note');
  for (const g of state.givingRecords) {
    lines.push(`${g.date},${escapeCsv(g.recipientNickname)},${g.amount.toFixed(2)},${escapeCsv(g.note || '')}`);
  }

  return lines.join('\n');
}
