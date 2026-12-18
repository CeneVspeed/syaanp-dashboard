import React from 'react';
import { AlertTriangle, Download, X } from 'lucide-react';
import { Backdrop } from './Backdrop';
import type { BackupParseResult } from '../storage/storage';
import type { WorkspaceData } from '../storage/schema';

interface ImportReviewProps {
  fileName: string;
  result: BackupParseResult;
  current: { tasks: number; sections: number; items: number };
  error: string | null;
  onExportCurrent: () => void;
  onConfirm: (data: WorkspaceData) => void;
  onCancel: () => void;
}

/** Shows what an imported backup contains and asks for confirmation before replacing data. */
export const ImportReview: React.FC<ImportReviewProps> = ({
  fileName,
  result,
  current,
  error,
  onExportCurrent,
  onConfirm,
  onCancel,
}) => {
  return (
    <Backdrop className="modal-backdrop" testId="import-review-backdrop" onOutsideClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-review-title"
        className="modal-card setup-modal-theme"
        style={{ maxWidth: 460, padding: 20, fontSize: 13, color: '#F3F3F5' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, borderBottom: '1px solid rgba(245,158,11,0.22)' }}>
          <h3 id="import-review-title" style={{ fontSize: 15, fontWeight: 600, color: '#FDE68A' }}>
            {result.ok ? 'Replace your data with this backup?' : "This backup can't be imported"}
          </h3>
          <button type="button" onClick={onCancel} aria-label="Close" className="btn-ghost">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-[11.5px] text-[#B0B0BB] break-all font-mono">{fileName}</p>

        {result.ok ? (
          <>
            <table className="mt-3 w-full text-[12px]">
              <thead>
                <tr className="text-[#B0B0BB] text-left">
                  <th className="font-normal py-1" />
                  <th className="font-normal py-1 text-right">Current</th>
                  <th className="font-normal py-1 text-right">Backup</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                <tr className="border-t border-white/[0.05]">
                  <td className="py-1.5 font-sans">Tasks</td>
                  <td className="py-1.5 text-right">{current.tasks}</td>
                  <td className="py-1.5 text-right">
                    {result.summary.tasks}
                    <span className="text-[#B0B0BB]">
                      {' '}
                      ({result.summary.todayTasks} today, {result.summary.completedTasks} done)
                    </span>
                  </td>
                </tr>
                <tr className="border-t border-white/[0.05]">
                  <td className="py-1.5 font-sans">Sections</td>
                  <td className="py-1.5 text-right">{current.sections}</td>
                  <td className="py-1.5 text-right">{result.summary.sections}</td>
                </tr>
                <tr className="border-t border-white/[0.05]">
                  <td className="py-1.5 font-sans">Items</td>
                  <td className="py-1.5 text-right">{current.items}</td>
                  <td className="py-1.5 text-right">{result.summary.items}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-[11.5px] text-[#B0B0BB]">
              {result.summary.exportedAt
                ? `Exported ${new Date(result.summary.exportedAt).toLocaleString()}. `
                : ''}
              Importing replaces everything currently in the dashboard. It does not merge.
            </p>
            {result.summary.schemaVersion < 3 && (
              <p className="mt-2 text-[11.5px] text-[#B0B0BB]" data-testid="import-migration-note">
                This backup is from an older version (format {result.summary.schemaVersion}). It will be
                converted: projects and research topics become the sections "Projects" and "Research",
                and task links are kept.
              </p>
            )}
          </>
        ) : (
          <ul className="mt-3 space-y-1.5 text-[12px]" role="alert">
            {result.errors.map((e) => (
              <li key={e} className="flex items-start gap-2 text-[#FCA5A5]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{e}</span>
              </li>
            ))}
            <li className="pt-1 text-[#B0B0BB]">Nothing was changed.</li>
          </ul>
        )}

        {error && (
          <p role="alert" className="mt-3 text-[12px] text-[#FCA5A5]">
            {error}
          </p>
        )}

        <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid rgba(245,158,11,0.2)', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
          {result.ok ? (
            <>
              <button type="button" onClick={onExportCurrent} className="btn" style={{ marginRight: 'auto' }}>
                <Download className="w-3.5 h-3.5" />
                Export current data first
              </button>
              <button type="button" onClick={onCancel} className="btn">
                Cancel
              </button>
              <button type="button" onClick={() => onConfirm(result.data)} className="btn btn-amber">
                Replace data
              </button>
            </>
          ) : (
            <button type="button" onClick={onCancel} className="btn btn-amber">
              Close
            </button>
          )}
        </div>
      </div>
    </Backdrop>
  );
};
