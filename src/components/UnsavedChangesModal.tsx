import React, { useEffect, useRef } from 'react';
import { Backdrop } from './Backdrop';

interface Props {
  contextLabel: string;
  onKeepEditing: () => void;
  onDiscard: () => void;
  onSave: () => void;
}

/** Guard shown when closing an editor with unsaved edits. Escape keeps editing; Enter saves. */
export const UnsavedChangesModal: React.FC<Props> = ({ contextLabel, onKeepEditing, onDiscard, onSave }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);
  return (
    <Backdrop className="guard-backdrop" testId="unsaved-changes-backdrop">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal-card setup-modal-theme"
        style={{ maxWidth: 460, outline: 'none' }}
        data-testid="unsaved-changes-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-title"
      >
        <div style={{ padding: '20px 22px' }}>
          <span className="font-mono" style={{ fontSize: 10.5, color: '#F59E0B', textTransform: 'uppercase' }}>✦ Unsaved Changes Guard</span>
          <h3 id="unsaved-title" style={{ fontSize: 15.5, fontWeight: 600, color: '#FEF3C7', marginTop: 4 }}>Save changes in {contextLabel} before closing?</h3>
          <p style={{ marginTop: 8, fontSize: 12.5, color: '#B0B0BB' }}>
            You have unsaved edits in {contextLabel}. Choose whether to save your work, discard the changes, or keep editing.
          </p>
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid rgba(245,158,11,0.2)', display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={onKeepEditing} data-testid="unsaved-keep-btn">Keep editing</button>
            <button type="button" className="btn btn-danger" onClick={onDiscard} data-testid="unsaved-discard-btn">Discard changes</button>
            <button type="button" className="btn btn-amber" onClick={onSave} data-testid="unsaved-save-btn">Save &amp; close</button>
          </div>
        </div>
      </div>
    </Backdrop>
  );
};
