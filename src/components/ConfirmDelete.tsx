import React, { useEffect, useRef } from 'react';
import { Backdrop } from './Backdrop';

export type ConfirmKind = 'item' | 'section' | 'task' | 'reset' | 'discard-corrupt';

interface Props {
  kind: ConfirmKind;
  /** Display word: the section's singular label for items. */
  label: string;
  title: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmation before deleting an item/section/task or resetting workspace data. */
export const ConfirmDelete: React.FC<Props> = ({ kind, label, title, onCancel, onConfirm }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const isDestructiveReset = kind === 'reset' || kind === 'discard-corrupt';
  const heading =
    kind === 'reset'
      ? 'Reset entire workspace?'
      : kind === 'discard-corrupt'
        ? 'Discard unreadable saved data and start fresh?'
        : `Delete ${label} "${title}"?`;
  const body =
    kind === 'reset'
      ? 'All sections, items, tasks, and custom layouts will be cleared. Export a backup first if you want to keep a copy.'
      : kind === 'discard-corrupt'
        ? 'The unreadable saved data will be replaced with an empty workspace. Download the unreadable data first if you might need it. This cannot be undone.'
        : kind === 'task'
          ? 'This task will be removed. You can undo immediately from the toast.'
          : `Any tasks linked to this ${label} will be kept safe and automatically unlinked.`;
  const confirmLabel =
    kind === 'reset' ? 'Reset workspace' : kind === 'discard-corrupt' ? 'Discard & start fresh' : 'Delete';

  return (
    <Backdrop className="guard-backdrop" testId="confirm-delete-backdrop" onOutsideClick={onCancel}>
      <div className="modal-card setup-modal-theme" style={{ maxWidth: 440 }} data-testid="confirm-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-title">
        <div style={{ padding: '18px 20px' }}>
          <span className="font-mono" style={{ fontSize: 10, color: '#F59E0B', textTransform: 'uppercase' }}>
            {isDestructiveReset ? 'Confirm Reset' : 'Confirm Removal'}
          </span>
          <h3 id="confirm-delete-title" style={{ fontSize: 15, fontWeight: 600, color: '#FEF3C7', marginTop: 3 }}>
            {heading}
          </h3>
          <p style={{ marginTop: 8, fontSize: 12.5, color: '#B0B0BB' }}>{body}</p>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" ref={cancelRef} className="btn" onClick={onCancel}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={onConfirm} data-testid="confirm-delete-btn">{confirmLabel}</button>
          </div>
        </div>
      </div>
    </Backdrop>
  );
};
