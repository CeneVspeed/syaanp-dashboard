import React from 'react';
import { Backdrop } from './Backdrop';
import { ColorCircles } from './SectionSchemaModal';
import { DEFAULT_SECTION_COLOR, WIZARD_PRESET_SECTIONS } from '../data/initialData';
import { addCustomSection, togglePreset, type OnboardingDraft } from '../data/drafts';
import { hexToRgba, resolveSectionColor } from '../data/workspaceHelpers';

interface Props {
  draft: OnboardingDraft;
  onChange: (next: OnboardingDraft) => void;
  onClose: () => void;
  onApply: () => void;
}

/** Minimalist Studio Chips setup wizard. */
export const OnboardingModal: React.FC<Props> = ({ draft: d, onChange, onClose, onApply }) => {
  const list = d.sectionsList;
  return (
    <Backdrop className="modal-backdrop" testId="onboarding-backdrop" onOutsideClick={onClose}>
      <div className="modal-card setup-modal-theme" style={{ maxWidth: 640 }} data-testid="onboarding-modal" role="dialog" aria-modal="true" aria-label="Workspace Setup Studio">
        <div style={{ padding: '15px 20px', borderBottom: '1px solid rgba(245,158,11,0.24)', background: 'linear-gradient(90deg, rgba(245,158,11,0.12), transparent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <span className="font-mono" style={{ fontSize: 10.5, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>✦ Workspace Setup Studio</span>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: '#FEF3C7', marginTop: 2 }}>Choose or create the sections you want in your workspace</h2>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="modal-body-scroll" style={{ padding: '18px 20px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="wizard-design-studio">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', borderRadius: 11, background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.28)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#F59E0B', fontSize: 14 }}>✦</span>
                <span style={{ fontSize: 12.5, color: '#FDE68A', fontWeight: 500 }}>Clean Empty Setup · 0 template items or tasks</span>
              </div>
              <button type="button" className={`btn ${d.tasksEnabled ? 'btn-amber' : 'btn-amber-soft'}`} style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => onChange({ ...d, tasksEnabled: !d.tasksEnabled })} data-testid="onboarding-tasks-toggle">
                {d.tasksEnabled ? 'Hide Tasks' : 'Show Tasks'}
              </button>
            </div>

            <div style={{ padding: '14px 16px', borderRadius: 12, background: '#070709', border: '1px solid rgba(245,158,11,0.22)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span className="font-mono" style={{ fontSize: 11, color: '#FDE68A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Quick-Add Section Ideas</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {WIZARD_PRESET_SECTIONS.map((preset) => {
                    const already = list.some(
                      (s) => s.title.toLowerCase() === preset.title.toLowerCase() && d.selectedIds.includes(s.id)
                    );
                    return (
                      <button
                        key={preset.title}
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '3px 9px', fontSize: 11, borderRadius: 999, border: `1px solid ${already ? preset.accentColor : 'rgba(255,255,255,0.14)'}`, color: already ? '#FEF3C7' : '#B0B0BB', background: already ? hexToRgba(preset.accentColor, 0.16) : 'transparent' }}
                        onClick={() => onChange(togglePreset(d, preset.title))}
                        data-testid={`onboarding-preset-${preset.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        {already ? '✓ ' : '+ '}{preset.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
                <span className="font-mono" style={{ fontSize: 11, color: '#FDE68A', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: 8 }}>
                  Selected Workspace Sections ({d.selectedIds.length})
                </span>
                {list.length === 0 ? (
                  <div style={{ padding: 16, textAlign: 'center', color: '#B0B0BB', border: '1px dashed rgba(245,158,11,0.25)', borderRadius: 9 }}>
                    No sections selected yet. Click a quick-add idea above or type any custom section name below.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} data-testid="wizard-studio-chips">
                    {list.map((sec) => {
                      const active = d.selectedIds.includes(sec.id);
                      const c = resolveSectionColor(sec);
                      return (
                        <div
                          key={sec.id}
                          data-testid={`onboarding-sec-${sec.id}`}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px 3px 10px', borderRadius: 999, transition: 'all 0.14s ease', border: `1px solid ${active ? c : 'rgba(255,255,255,0.12)'}`, background: active ? hexToRgba(c, 0.16) : '#0C0C0F', boxShadow: active ? `0 0 12px -2px ${hexToRgba(c, 0.35)}` : 'none' }}
                        >
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange({ ...d, selectedIds: active ? d.selectedIds.filter((x) => x !== sec.id) : [...d.selectedIds, sec.id] })}
                            data-testid={`onboarding-toggle-sec-${sec.id}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', padding: '3px 2px', cursor: 'pointer' }}
                          >
                            <span style={{ width: 10, height: 10, borderRadius: 999, background: c }} />
                            <span style={{ fontWeight: 600, fontSize: 12.5, color: active ? '#FEF3C7' : '#B0B0BB' }}>{sec.title}</span>
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '0 4px', color: '#FCA5A5', fontSize: 11 }}
                            onClick={() => {
                              onChange({ ...d, sectionsList: list.filter((s) => s.id !== sec.id), selectedIds: d.selectedIds.filter((x) => x !== sec.id) });
                            }}
                            data-testid={`onboarding-delete-${sec.id}`}
                            title="Remove section"
                            aria-label={`Remove ${sec.title}`}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    id="onboarding-custom-sec-input"
                    data-testid="onboarding-custom-sec-input"
                    className="input-ctrl"
                    value={d.pendingCustomName}
                    onChange={(e) => onChange({ ...d, pendingCustomName: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && d.pendingCustomName.trim()) {
                        e.preventDefault();
                        e.stopPropagation();
                        onChange(addCustomSection(d));
                      }
                    }}
                    placeholder="Add a custom section (e.g. Books Read, PCs Built, Projects) and press Enter..."
                  />
                  <button type="button" className="btn btn-amber" onClick={() => onChange(addCustomSection(d))} data-testid="onboarding-add-custom-btn">+ Add Section</button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <ColorCircles idPrefix="onboarding" size={20} value={d.pendingCustomColor || DEFAULT_SECTION_COLOR} hasCustom={Boolean(d.pendingCustomColor)} onPick={(hex) => onChange({ ...d, pendingCustomColor: hex })} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '13px 20px', borderTop: '1px solid rgba(245,158,11,0.22)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-amber" onClick={onApply} data-testid="apply-onboarding-btn">Apply Workspace Setup</button>
        </div>
      </div>
    </Backdrop>
  );
};
