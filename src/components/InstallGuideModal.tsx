import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  canPromptNative: boolean;
  isIOS: boolean;
  onTriggerNativeInstall: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  isOpen,
  onClose,
  canPromptNative,
  isIOS,
  onTriggerNativeInstall,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-[#D8D9DE] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="install-modal-title" className="text-lg font-display font-bold text-[#141414]">
              Install The Faithful Steward
            </h2>
            <p className="text-xs text-[#52555E] mt-0.5">
              Works offline on your phone home screen with all data stored locally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#ECEEF1] text-[#141414]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canPromptNative && (
          <button
            type="button"
            onClick={onTriggerNativeInstall}
            className="w-full min-h-[48px] rounded-xl bg-[#141414] text-white text-sm font-semibold flex items-center justify-center gap-2 border-b-2 border-[#C59B27]"
          >
            <Download className="w-4 h-4 text-[#C59B27]" />
            Install Now (Browser Prompt)
          </button>
        )}

        <div className="space-y-3">
          {/* iPhone Safari 2-Step */}
          <div
            className={`rounded-xl p-3.5 border ${
              isIOS
                ? 'bg-[#FBF5E4] border-[#C59B27]'
                : 'bg-[#F7F7F5] border-[#D8D9DE]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#141414] mb-2">
              <Share className="w-4 h-4 text-[#8A6810]" />
              iPhone / iPad (Safari) — 2 Steps
            </div>
            <ol className="text-xs text-[#141414] space-y-1.5 list-decimal list-inside">
              <li>
                Tap the <strong>Share</strong> button (square with upward arrow) in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </li>
            </ol>
          </div>

          {/* Android Chrome 2-Step */}
          <div
            className={`rounded-xl p-3.5 border ${
              !isIOS
                ? 'bg-[#FBF5E4] border-[#C59B27]'
                : 'bg-[#F7F7F5] border-[#D8D9DE]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#141414] mb-2">
              <Smartphone className="w-4 h-4 text-[#8A6810]" />
              Android (Chrome) — 2 Steps
            </div>
            <ol className="text-xs text-[#141414] space-y-1.5 list-decimal list-inside">
              <li>
                Tap the <strong>Menu (⋮)</strong> icon in the top-right corner of Chrome.
              </li>
              <li>
                Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> to confirm.
              </li>
            </ol>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#ECEEF1] border border-[#C5C8D0] text-xs font-semibold text-[#141414]"
        >
          Done
        </button>
      </div>
    </div>
  );
};
