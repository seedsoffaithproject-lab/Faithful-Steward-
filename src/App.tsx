import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  Compass,
  Download,
  HelpCircle,
  Landmark,
  Receipt,
  Shield,
  WifiOff,
  X,
} from 'lucide-react';
import { ClientReceiptModal } from './components/ClientReceiptModal';
import { ExpensesScreen } from './components/ExpensesScreen';
import { InstallGuideModal } from './components/InstallGuideModal';
import { RunwayScreen } from './components/RunwayScreen';
import { TaxGivingJarScreen } from './components/TaxGivingJarScreen';
import { NavTab, WalkthroughTour } from './components/WalkthroughTour';
import { WaterfallScreen } from './components/WaterfallScreen';
import { usePWAInstall } from './hooks/usePWAInstall';
import { AppState, ReceiptIssuerProfile, SavedDeal } from './types/steward';
import { FREE_PREVIEW_DEAL_LIMIT } from './utils/calculations';
import {
  isTourDismissed,
  loadAppState,
  saveAppState,
  setTourDismissed,
} from './utils/storage';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<NavTab>('waterfall');
  const [tourOpen, setTourOpen] = useState<boolean>(() => !isTourDismissed());
  const [tourStep, setTourStep] = useState<number>(0);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [receiptModalDeal, setReceiptModalDeal] = useState<SavedDeal | null>(null);
  const [activeReceiptSeq, setActiveReceiptSeq] = useState<number>(1);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const { canPromptNative, isInstalled, isIOS, promptNativeInstall } = usePWAInstall();

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const handleSaveDeal = useCallback(
    (status: 'pending' | 'closed'): { ok: boolean; reason?: string } => {
      const existingId = state.draft.id;
      const isEditingExisting = !!existingId && state.deals.some((d) => d.id === existingId);

      if (
        !isEditingExisting &&
        !state.demoUnlocked &&
        state.deals.length >= FREE_PREVIEW_DEAL_LIMIT
      ) {
        return {
          ok: false,
          reason: `Free preview includes up to ${FREE_PREVIEW_DEAL_LIMIT} saved deals. Enable Demo Unlock on Tax & Giving or remove an older deal.`,
        };
      }

      const nowIso = new Date().toISOString();
      const dealRecord: SavedDeal = {
        ...state.draft,
        id: existingId || `deal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nickname: state.draft.nickname.trim() || `Deal File ${state.deals.length + 1}`,
        status,
        createdAt: isEditingExisting
          ? state.deals.find((d) => d.id === existingId)?.createdAt || nowIso
          : nowIso,
        closedAt: status === 'closed' ? nowIso : undefined,
        confidencePct: status === 'closed' ? 100 : state.draft.confidencePct,
      };

      setState((prev) => ({
        ...prev,
        deals: isEditingExisting
          ? prev.deals.map((d) => (d.id === dealRecord.id ? dealRecord : d))
          : [dealRecord, ...prev.deals],
        draft: {
          ...prev.draft,
          id: undefined,
        },
      }));

      return { ok: true };
    },
    [state.deals, state.demoUnlocked, state.draft]
  );

  const handleEditDealInWaterfall = useCallback((deal: SavedDeal) => {
    setState((prev) => ({
      ...prev,
      activeRoleId: deal.roleId,
      draft: {
        ...deal,
      },
    }));
    setActiveTab('waterfall');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDismissTour = useCallback(() => {
    setTourOpen(false);
    setTourDismissed(true);
  }, []);

  const handleOpenTour = useCallback(() => {
    setTourStep(0);
    setTourOpen(true);
    setTourDismissed(false);
  }, []);

  const handleInstallClick = async () => {
    if (canPromptNative) {
      const accepted = await promptNativeInstall();
      if (accepted) return;
    }
    setInstallModalOpen(true);
  };

  const handleOpenClientReceipt = useCallback(
    (deal: SavedDeal) => {
      const seq = state.nextReceiptSeq || 1;
      setActiveReceiptSeq(seq);
      setReceiptModalDeal(deal);
      setState((prev) => ({
        ...prev,
        nextReceiptSeq: (prev.nextReceiptSeq || 1) + 1,
      }));
    },
    [state.nextReceiptSeq]
  );

  const handleUpdateReceiptProfile = useCallback((profile: ReceiptIssuerProfile) => {
    setState((prev) => ({
      ...prev,
      receiptProfile: profile,
    }));
  }, []);

  const navItems: { id: NavTab; label: string; icon: typeof Calculator }[] = [
    { id: 'waterfall', label: 'Waterfall', icon: Calculator },
    { id: 'runway', label: 'Runway', icon: Compass },
    { id: 'expenses', label: 'Expenses', icon: Receipt },
    { id: 'jars', label: 'Tax & Giving', icon: Landmark },
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#141414] pb-24">
      {/* Compact Sticky Rich Matte Black Header */}
      <header className="sticky top-0 z-40 bg-[#141414] text-white border-b-2 border-[#C59B27]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt=""
              className="w-7 h-7 rounded-lg shrink-0 border border-[#C59B27]/50"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-display font-bold leading-tight truncate text-white">
                The Faithful Steward
              </h1>
              <p className="text-[10px] sm:text-[11px] text-[#C5C8D0] leading-tight truncate">
                Commission, Runway &amp; Tax Jar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenTour}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 sm:px-3 text-xs font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>? Tour</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#C59B27] px-2.5 sm:px-3 text-xs font-bold text-[#141414] hover:bg-[#D4AD3B] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Main Workspace */}
      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 space-y-4">
        {/* Privacy-by-Design Banner */}
        {!state.privacyBannerDismissed ? (
          <div className="rounded-2xl bg-white border border-[#D8D9DE] px-3.5 py-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-[#141414] leading-relaxed">
              <Shield className="w-4 h-4 text-[#8A6810] shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">Privacy-by-Design (100% Local):</strong> Enter deal
                nicknames or file codes only—never client SINs, bank account numbers, or sensitive
                personal records. All data stays in your browser.
              </div>
            </div>
            <button
              type="button"
              onClick={() => updateState((prev) => ({ ...prev, privacyBannerDismissed: true }))}
              aria-label="Dismiss privacy reminder"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-[#52555E] px-1">
            <span>Deal nicknames / file codes only · Stored locally on device</span>
            <button
              type="button"
              onClick={() => updateState((prev) => ({ ...prev, privacyBannerDismissed: false }))}
              className="underline hover:text-[#141414]"
            >
              Privacy Note
            </button>
          </div>
        )}

        {/* 5-Step Dismissible Walkthrough Tour */}
        <WalkthroughTour
          isOpen={tourOpen}
          stepIndex={tourStep}
          onChangeStep={setTourStep}
          onSelectTab={setActiveTab}
          onDismiss={handleDismissTour}
        />

        {/* Active Screen */}
        {activeTab === 'waterfall' && (
          <WaterfallScreen
            state={state}
            onUpdateState={updateState}
            onSaveDeal={handleSaveDeal}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'runway' && (
          <RunwayScreen
            state={state}
            onUpdateState={updateState}
            onEditDealInWaterfall={handleEditDealInWaterfall}
            onOpenClientReceipt={handleOpenClientReceipt}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesScreen state={state} onUpdateState={updateState} />
        )}

        {activeTab === 'jars' && (
          <TaxGivingJarScreen
            state={state}
            onUpdateState={updateState}
            onOpenClientReceipt={handleOpenClientReceipt}
          />
        )}
      </main>

      {/* Offline Status Pill (only when offline) */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#141414] border border-[#C59B27] px-3 py-1.5 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5 text-[#C59B27]" />
          <span>Offline Mode — Local data active</span>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#D8D9DE]"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1 px-2 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive
                    ? 'bg-[#141414] text-white border-b-2 border-[#C59B27]'
                    : 'text-[#52555E] hover:text-[#141414] hover:bg-[#ECEEF1]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#C59B27]' : ''}`} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* PWA Install Guide Modal */}
      <InstallGuideModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        canPromptNative={canPromptNative}
        isIOS={isIOS}
        onTriggerNativeInstall={async () => {
          const ok = await promptNativeInstall();
          if (ok) setInstallModalOpen(false);
        }}
      />

      {/* Editable Client Receipt Modal */}
      <ClientReceiptModal
        deal={receiptModalDeal}
        receiptSeq={activeReceiptSeq}
        profile={state.receiptProfile}
        onUpdateProfile={handleUpdateReceiptProfile}
        onClose={() => setReceiptModalDeal(null)}
      />
    </div>
  );
}
