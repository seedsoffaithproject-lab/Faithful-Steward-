import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react';

export type NavTab = 'waterfall' | 'runway' | 'expenses' | 'jars';

interface TourStep {
  tab: NavTab;
  tabLabel: string;
  title: string;
  body: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    tab: 'waterfall',
    tabLabel: 'Waterfall',
    title: '1. Privacy-First Ontario Presets',
    body: 'Choose Real Estate Agent, Independent Tax Preparer, Financial Advisor, or save your own Custom Role. Use deal nicknames or file codes only—everything stays on your device.',
  },
  {
    tab: 'waterfall',
    tabLabel: 'Waterfall',
    title: '2. True Net, Tithing & Buckets',
    body: 'Model % commissions, flat fees, or hybrid deals with custom pre/post-split deductions, deal expense chips, Income Tax + CPP, Tithing & Generosity, and custom savings buckets.',
  },
  {
    tab: 'runway',
    tabLabel: 'Runway',
    title: '3. Months of Overhead Covered',
    body: 'Track your customizable monthly overhead ledger alongside pending pipeline deals with closing months and probability sliders. Mark deals Closed & Paid with one tap.',
  },
  {
    tab: 'expenses',
    tabLabel: 'Expenses',
    title: '4. CRA T2125 Receipts & Vehicle Log',
    body: 'Log receipts across CRA T2125 categories (with automatic 50% Meals & custom deductible %), track YTD odometer business-use %, and tap Frequent Routes in one click.',
  },
  {
    tab: 'jars',
    tabLabel: 'Tax & Giving',
    title: '5. Ontario Jars, HST Radar & CSV',
    body: 'Monitor Income Tax + CPP, Tithing waiting to be sent, Net HST Owing or the $30,000 Small-Supplier Radar, and export your full ledger to CSV anytime.',
  },
];

interface WalkthroughTourProps {
  isOpen: boolean;
  stepIndex: number;
  onChangeStep: (index: number) => void;
  onSelectTab: (tab: NavTab) => void;
  onDismiss: () => void;
}

export const WalkthroughTour: React.FC<WalkthroughTourProps> = ({
  isOpen,
  stepIndex,
  onChangeStep,
  onSelectTab,
  onDismiss,
}) => {
  const safeIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIndex));
  const current = TOUR_STEPS[safeIndex];

  useEffect(() => {
    if (isOpen && current) {
      onSelectTab(current.tab);
    }
  }, [isOpen, safeIndex, current, onSelectTab]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="rounded-2xl bg-[#141414] text-white border border-[#C59B27] p-4 sm:p-5 space-y-3"
          role="region"
          aria-label="5-step walkthrough tour"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C59B27]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Quick Tour · Step {safeIndex + 1} of {TOUR_STEPS.length} ({current.tabLabel})
              </span>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss walkthrough tour"
              className="min-h-[36px] min-w-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-lg text-[#C5C8D0] hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <motion.div
            key={safeIndex}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.16 }}
            className="space-y-1"
          >
            <h3 className="text-base font-display font-bold text-white">{current.title}</h3>
            <p className="text-xs sm:text-sm text-[#D8D9DE] leading-relaxed">{current.body}</p>
          </motion.div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {/* Step Progress Dots */}
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => onChangeStep(idx)}
                  aria-label={`Go to tour step ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === safeIndex ? 'w-6 bg-[#C59B27]' : 'w-2 bg-white/30 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[38px] px-2.5 text-xs font-medium text-[#C5C8D0] hover:text-white"
              >
                Skip
              </button>
              {safeIndex > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeStep(safeIndex - 1)}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              {safeIndex < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => onChangeStep(safeIndex + 1)}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#C59B27] px-3.5 text-xs font-bold text-[#141414] hover:bg-[#D4AD3B]"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="min-h-[38px] rounded-lg bg-[#C59B27] px-3.5 text-xs font-bold text-[#141414] hover:bg-[#D4AD3B]"
                >
                  Finish Tour
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
