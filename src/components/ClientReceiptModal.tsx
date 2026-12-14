import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Plus,
  Printer,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClientReceiptLineItem,
  PaymentMethod,
  ReceiptIssuerProfile,
  SavedDeal,
} from '../types/steward';
import {
  calculateWaterfall,
  formatCAD,
  ONTARIO_HST_RATE,
  round2,
} from '../utils/calculations';

interface ClientReceiptModalProps {
  deal: SavedDeal | null;
  receiptSeq: number;
  profile: ReceiptIssuerProfile;
  onUpdateProfile: (next: ReceiptIssuerProfile) => void;
  onClose: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Interac e-Transfer',
  'PayPal',
  'Cash',
  'Cheque',
  'Other',
];

export const ClientReceiptModal: React.FC<ClientReceiptModalProps> = ({
  deal,
  receiptSeq,
  profile,
  onUpdateProfile,
  onClose,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Interac e-Transfer');
  const [hstEnabled, setHstEnabled] = useState(true);
  const [lineItems, setLineItems] = useState<ClientReceiptLineItem[]>([]);
  const [footerNote, setFooterNote] = useState('Thank you for your business — Paid in Full');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!deal) return;
    const wf = calculateWaterfall(deal);
    const year = new Date().getFullYear();
    const padded = String(receiptSeq).padStart(3, '0');

    setClientName('');
    setClientContact('');
    setReceiptNumber(`TFS-${year}-${padded}`);
    setPaymentDate((deal.closedAt || new Date().toISOString()).slice(0, 10));
    setPaymentMethod('Interac e-Transfer');
    setHstEnabled(!!deal.hstRegistered);
    setLineItems([
      {
        id: `line-${deal.id}`,
        description: `${deal.nickname} — Professional Service / Commission`,
        amount: wf.grossCommission,
      },
    ]);
    setFooterNote('Thank you for your business — Paid in Full');
    setCopied(false);
  }, [deal, receiptSeq]);

  if (!deal) return null;

  const subtotal = round2(
    lineItems.reduce((sum, item) => sum + Math.max(0, item.amount || 0), 0)
  );
  const hstAmount = hstEnabled ? round2(subtotal * ONTARIO_HST_RATE) : 0;
  const totalPaid = round2(subtotal + hstAmount);

  const handleAddLine = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        description: 'Additional Professional Service',
        amount: 0,
      },
    ]);
  };

  const handleCopySummary = async () => {
    const itemLines = lineItems
      .map((l) => `• ${l.description}: ${formatCAD(l.amount)}`)
      .join('\n');
    const summary = [
      `RECEIPT — PAID IN FULL`,
      `Receipt #: ${receiptNumber}`,
      `Date: ${paymentDate}`,
      `From: ${profile.businessName}${profile.contactInfo ? ` (${profile.contactInfo})` : ''}`,
      hstEnabled && profile.hstNumber ? `HST #: ${profile.hstNumber}` : null,
      `To: ${clientName.trim() || 'Client'}`,
      clientContact.trim() ? `Contact/Address: ${clientContact.trim()}` : null,
      `Payment Method: ${paymentMethod}`,
      ``,
      `Services:`,
      itemLines,
      `Subtotal: ${formatCAD(subtotal)}`,
      hstEnabled ? `Ontario HST (13%): ${formatCAD(hstAmount)}` : null,
      `Total Paid: ${formatCAD(totalPaid)} CAD`,
      ``,
      footerNote,
    ]
      .filter((line) => line !== null)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy if clipboard permission restricted
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 overflow-y-auto receipt-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-receipt-modal-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-[#D8D9DE] shadow-2xl receipt-modal-shell">
        {/* Modal Toolbar (hidden in print) */}
        <div className="no-print sticky top-0 z-10 bg-[#141414] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 border-b-2 border-[#C59B27]">
          <div className="min-w-0">
            <h2
              id="client-receipt-modal-title"
              className="text-sm sm:text-base font-display font-bold truncate"
            >
              Client Receipt Generator
            </h2>
            <p className="text-[11px] text-[#C5C8D0] truncate">
              Pre-filled from {deal.nickname} · Edit fields before copying or printing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt generator"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Document */}
        <div id="printable-receipt-sheet" className="p-4 sm:p-6 space-y-5 bg-white">
          {/* Privacy Reminder (hidden when printing) */}
          <div className="no-print rounded-xl bg-[#FBF5E4] border border-[#C59B27] px-3 py-2.5 flex items-start gap-2 text-xs text-[#8A6810]">
            <Shield className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Enter client name only for receipt output; do not store SINs or sensitive personal
              records. Client fields stay temporary and are never saved to storage.
            </span>
          </div>

          {/* Receipt Header + PAID IN FULL Stamp */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#D8D9DE]">
            <div className="space-y-1.5 flex-1 min-w-[220px]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52555E]">
                From (Business / Professional)
              </div>
              <input
                type="text"
                value={profile.businessName}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, businessName: e.target.value })
                }
                placeholder="Your Business / Professional Name"
                className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-sm font-bold text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
              />
              <input
                type="text"
                value={profile.contactInfo}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, contactInfo: e.target.value })
                }
                placeholder="Phone / Email"
                className="w-full min-h-[36px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs text-[#52555E] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
              />
              {hstEnabled && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-semibold text-[#52555E] whitespace-nowrap">
                    HST #:
                  </span>
                  <input
                    type="text"
                    value={profile.hstNumber}
                    onChange={(e) =>
                      onUpdateProfile({ ...profile, hstNumber: e.target.value })
                    }
                    placeholder="Optional (e.g., 12345 6789 RT0001)"
                    className="flex-1 min-h-[34px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-mono-num text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
                  />
                </div>
              )}
            </div>

            {/* Gold-and-Black PAID IN FULL Stamp Badge */}
            <div className="flex flex-col items-end gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] text-[#C59B27] border-2 border-[#C59B27] px-3.5 py-2 shadow-xs">
                <span className="text-xs font-bold tracking-widest uppercase">
                  PAID IN FULL
                </span>
              </div>
              <div className="text-right text-xs text-[#52555E]">
                Official Client Receipt
              </div>
            </div>
          </div>

          {/* Client & Receipt Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52555E]">
                Bill To (Client — Not Stored)
              </div>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client Name (optional)"
                className="w-full min-h-[40px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-sm font-medium text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
              />
              <input
                type="text"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="Client Email / City or Address (optional)"
                className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs text-[#52555E] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                  Receipt Number
                </label>
                <input
                  type="text"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-mono-num font-semibold text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2 text-xs font-mono-num text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-[#52555E] mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-semibold text-[#141414] print:bg-transparent print:border-0 print:px-0 print:min-h-0 print:appearance-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Service Line Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#52555E]">
                Service Line Items
              </span>
              <button
                type="button"
                onClick={handleAddLine}
                className="no-print min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-2.5 text-xs font-semibold text-[#141414] hover:bg-[#E2E5E9]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add / Edit Line
              </button>
            </div>

            <div className="rounded-xl border border-[#D8D9DE] overflow-hidden divide-y divide-[#ECEEF1]">
              <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-[#ECEEF1] text-[11px] font-semibold text-[#52555E]">
                <div className="col-span-8">Description</div>
                <div className="col-span-4 text-right">Amount (CAD)</div>
              </div>

              {lineItems.map((line) => (
                <div
                  key={line.id}
                  className="grid grid-cols-12 gap-2 items-center px-3 py-2 bg-[#F7F7F5] print:bg-white"
                >
                  <div className="col-span-7 sm:col-span-8">
                    <input
                      type="text"
                      value={line.description}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, description: e.target.value } : l
                          )
                        )
                      }
                      className="w-full min-h-[36px] rounded-lg bg-white border border-[#C5C8D0] px-2.5 text-xs sm:text-sm text-[#141414] print:border-0 print:px-0 print:min-h-0"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-4 flex items-center justify-end gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={line.amount}
                      onChange={(e) =>
                        setLineItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id
                              ? { ...l, amount: Math.max(0, parseFloat(e.target.value) || 0) }
                              : l
                          )
                        )
                      }
                      className="w-24 sm:w-28 min-h-[36px] rounded-lg bg-white border border-[#C5C8D0] px-2 text-xs sm:text-sm font-mono-num text-right text-[#141414] print:border-0 print:px-0 print:min-h-0"
                    />
                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLineItems((prev) => prev.filter((l) => l.id !== line.id))
                        }
                        aria-label="Remove line item"
                        className="no-print min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#52555E] hover:text-[#141414]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Subtotal, 13% ON HST Toggle, and Total Paid */}
          <div className="rounded-xl bg-[#FBF5E4] border border-[#C59B27] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#141414]">
              <span>Subtotal</span>
              <span className="font-mono-num font-semibold">{formatCAD(subtotal)}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-[#141414]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hstEnabled}
                  onChange={(e) => setHstEnabled(e.target.checked)}
                  className="no-print w-4 h-4 accent-[#141414]"
                />
                <span>13% Ontario HST</span>
              </label>
              <span className="font-mono-num font-semibold">
                {hstEnabled ? formatCAD(hstAmount) : '$0.00'}
              </span>
            </div>

            <div className="pt-2 border-t border-[#C59B27]/40 flex items-center justify-between">
              <span className="text-sm font-bold text-[#141414]">Total Paid (CAD)</span>
              <span className="text-xl font-display font-bold font-mono-num text-[#8A6810]">
                {formatCAD(totalPaid)}
              </span>
            </div>
          </div>

          {/* Editable Footer Note */}
          <div>
            <label className="no-print block text-[11px] font-medium text-[#52555E] mb-1">
              Footer Note
            </label>
            <input
              type="text"
              value={footerNote}
              onChange={(e) => setFooterNote(e.target.value)}
              className="w-full min-h-[38px] rounded-lg bg-[#ECEEF1] border border-[#C5C8D0] px-3 text-xs text-center font-medium text-[#52555E] print:bg-transparent print:border-0 print:px-0"
            />
          </div>

          {/* Action Buttons (hidden in print) */}
          <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[46px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] text-[#141414] text-xs font-semibold hover:bg-[#E2E5E9] flex items-center justify-center gap-2"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#8A6810]" />
                  <span>Copied Receipt Summary!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Receipt Summary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[46px] rounded-xl bg-[#141414] text-white text-xs font-semibold hover:bg-[#2A2A2A] flex items-center justify-center gap-2 border-b-2 border-[#C59B27]"
            >
              <Printer className="w-4 h-4 text-[#C59B27]" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
