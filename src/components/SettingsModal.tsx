import React from 'react';
import { Backdrop } from './Backdrop';

interface SettingsModalProps {
  saveStatus: string;
  importError: string | null;
  onExport: () => void;
  onImport: () => void;
  onResetWorkspace: () => void;
  onClose: () => void;
}

/** "Your data" settings dialog for save status, backup export, backup import, and workspace reset. */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  saveStatus,
  importError,
  onExport,
  onImport,
  onResetWorkspace,
  onClose,
}) => (
  <Backdrop className="modal-backdrop" testId="settings-backdrop" onOutsideClick={onClose}>
    <div className="modal-card setup-modal-theme" style={{ maxWidth: 460 }} data-testid="settings-modal" role="dialog" aria-modal="true" aria-label="Workspace settings">
      <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(245,158,11,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: '#FDE68A' }}>Your data</h3>
        <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div style={{ padding: '16px 20px', fontSize: 12.5 }}>
        <p style={{ color: '#B0B0BB' }} data-testid="save-status">{saveStatus}</p>
        <p style={{ marginTop: 6, color: '#B0B0BB' }}>Data stays in this browser profile at this exact address. It isn&apos;t a backup and doesn&apos;t sync. Export a backup regularly.</p>
        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={onExport} data-testid="export-backup-btn">Export backup</button>
          <button type="button" className="btn" onClick={onImport} data-testid="import-backup-btn">Import backup</button>
          <button type="button" className="btn btn-danger" onClick={onResetWorkspace} data-testid="reset-workspace-btn">Reset workspace</button>
        </div>
        {importError && (
          <p role="alert" style={{ marginTop: 10, color: '#FCA5A5' }}>{importError}</p>
        )}
      </div>
      <div style={{ padding: '12px 20px', borderTop: '1px solid rgba(245,158,11,0.2)', display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-amber" onClick={onClose}>Done</button>
      </div>
    </div>
  </Backdrop>
);
