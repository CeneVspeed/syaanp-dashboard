import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { LoadResult, PersistMode } from '../storage/storage';

interface DataBannerProps {
  mode: PersistMode;
  blockedLoad: LoadResult | null;
  saveError: string | null;
  notice: string | null;
  onRetrySave: () => void;
  onExport: () => void;
  onLoadLatest: () => void;
  onKeepThisTab: () => void;
  onDownloadRaw: () => void;
  onImport: () => void;
  onDiscardAndStartFresh: () => void;
}

const btn =
  'px-2.5 py-1 rounded-md border border-white/15 bg-[#0C0C0F] text-[11.5px] text-[#F3F3F5] hover:border-white/30 transition-colors whitespace-nowrap';

/** Slim status strip below the top bar. Renders nothing when all is well. */
export const DataBanner: React.FC<DataBannerProps> = ({
  mode,
  blockedLoad,
  saveError,
  notice,
  onRetrySave,
  onExport,
  onLoadLatest,
  onKeepThisTab,
  onDownloadRaw,
  onImport,
  onDiscardAndStartFresh,
}) => {
  let message: React.ReactNode = null;
  let actions: React.ReactNode = null;

  if (mode === 'blocked' && blockedLoad) {
    const detail =
      blockedLoad.kind === 'unsupported'
        ? `It was saved by a newer version of the app (schema ${String(blockedLoad.version)}). Update the app to open it.`
        : blockedLoad.kind === 'corrupt'
        ? blockedLoad.reasons.slice(0, 2).join(' ')
        : '';
    message = (
      <>
        <strong className="font-semibold">Saved data couldn&apos;t be opened.</strong> {detail} Saving is paused so
        it isn&apos;t overwritten, and changes made now won&apos;t be kept.
      </>
    );
    actions = (
      <>
        <button type="button" className={btn} onClick={onDownloadRaw}>
          Download saved data
        </button>
        <button type="button" className={btn} onClick={onImport}>
          Import backup
        </button>
        <button type="button" className={btn} onClick={onDiscardAndStartFresh}>
          Discard and start fresh
        </button>
      </>
    );
  } else if (mode === 'unavailable') {
    message = (
      <>
        <strong className="font-semibold">Saving isn&apos;t available in this browser.</strong> Changes will be lost
        when the page closes. Check that site data / cookies are allowed for this address.
      </>
    );
    actions = (
      <button type="button" className={btn} onClick={onExport}>
        Export backup
      </button>
    );
  } else if (mode === 'conflict') {
    message = (
      <>
        <strong className="font-semibold">The dashboard was changed in another tab.</strong> Saving is paused here so
        nothing is overwritten.
      </>
    );
    actions = (
      <>
        <button type="button" className={btn} onClick={onLoadLatest}>
          Load latest
        </button>
        <button type="button" className={btn} onClick={onKeepThisTab}>
          Keep this tab&apos;s version
        </button>
      </>
    );
  } else if (saveError) {
    message = (
      <>
        <strong className="font-semibold">Your latest changes couldn&apos;t be saved.</strong> {saveError} They exist
        only in this tab until saving works again.
      </>
    );
    actions = (
      <>
        <button type="button" className={btn} onClick={onRetrySave}>
          Retry
        </button>
        <button type="button" className={btn} onClick={onExport}>
          Export backup
        </button>
      </>
    );
  }

  if (message) {
    return (
      <div
        role="alert"
        data-testid="data-banner"
        className="sticky top-0 z-[85] shrink-0 px-4 lg:px-6 py-2 border-b border-[#FF5A36]/30 bg-[#1A0D0A] text-[12px] text-[#F3F3F5] flex flex-wrap items-center gap-x-4 gap-y-2 shadow-lg"
      >
        <p className="flex-1 min-w-[240px] inline-flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#FF5A36]" />
          <span>{message}</span>
        </p>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
    );
  }

  if (notice) {
    return (
      <div
        role="status"
        data-testid="data-notice"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-3 py-2 rounded-lg border border-white/10 bg-[#151519] text-[12px] text-[#F3F3F5] shadow-2xl inline-flex items-center gap-2"
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
        {notice}
      </div>
    );
  }

  return null;
};
