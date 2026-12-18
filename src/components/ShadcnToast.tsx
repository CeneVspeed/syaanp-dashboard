import React, { useEffect } from 'react';

export const TOAST_MS = 3200;
export const UNDO_TOAST_MS = 5500;

interface Props {
  message: string | null;
  /** Changes with every new message so the timer restarts. */
  stamp: number;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

/** Temporary bottom-left toast that dismisses itself after a few seconds (with optional Undo action). */
export const ShadcnToast: React.FC<Props> = ({ message, stamp, actionLabel, onAction, onDismiss }) => {
  useEffect(() => {
    if (!message) return;
    const ms = actionLabel && onAction ? UNDO_TOAST_MS : TOAST_MS;
    const t = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(t);
  }, [message, stamp, actionLabel, onAction, onDismiss]);

  if (!message) return null;
  return (
    <div className="shadcn-toast-viewport" role="region" aria-label="Notifications">
      <div className="shadcn-toast" role="status" data-testid="toast-banner">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
          <span className="font-mono" style={{ fontSize: 10, color: '#10B981', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Workspace Updated</span>
          <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{message}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {actionLabel && onAction && (
            <button
              type="button"
              className="btn btn-amber-soft"
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={onAction}
              data-testid="toast-action-btn"
            >
              {actionLabel}
            </button>
          )}
          <button type="button" className="btn-ghost" style={{ padding: '2px 6px', fontSize: 11, flexShrink: 0 }} onClick={onDismiss} aria-label="Close toast">✕</button>
        </div>
      </div>
    </div>
  );
};
