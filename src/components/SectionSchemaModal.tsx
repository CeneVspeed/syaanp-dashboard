import React from 'react';
import type { CustomSection, FieldDefinition, FieldType } from '../types/workspace';
import { Backdrop } from './Backdrop';
import { DEFAULT_SECTION_COLOR, SECTION_COLOR_SWATCHES } from '../data/initialData';
import { resolveSectionColor, uid } from '../data/workspaceHelpers';

interface ColorCirclesProps {
  value: string;
  size?: number;
  idPrefix: 'sec' | 'onboarding';
  hasCustom: boolean;
  onPick: (hex: string) => void;
}

/** 12 vivid preset circles + 1 custom colour-wheel circle (no hex box, no "Default"/"Presets" labels). */
export const ColorCircles: React.FC<ColorCirclesProps> = ({ value, size, idPrefix, hasCustom, onPick }) => {
  const current = resolveSectionColor(value);
  const isPreset = SECTION_COLOR_SWATCHES.some((sw) => sw.hex.toLowerCase() === current.toLowerCase());
  const dim = size ? { width: size, height: size } : undefined;
  return (
    <>
      {SECTION_COLOR_SWATCHES.map((sw) => (
        <button
          key={sw.hex}
          type="button"
          className={`color-swatch-btn ${current.toLowerCase() === sw.hex.toLowerCase() ? 'active' : ''}`}
          onClick={() => onPick(sw.hex)}
          data-testid={`${idPrefix}-swatch-${sw.hex.replace('#', '')}`}
          style={{ background: sw.hex, ...dim }}
          title={sw.label}
          aria-label={sw.label}
        />
      ))}
      <label className={`custom-color-wheel-circle ${!isPreset && hasCustom ? 'active' : ''}`} style={dim} data-testid={idPrefix === 'sec' ? 'custom-color-wheel-circle' : 'onboarding-color-wheel-circle'} title="Choose custom color from color wheel">
        <input type="color" id={idPrefix === 'sec' ? 'sec-custom-wheel-input' : 'onboarding-custom-sec-color'} data-testid={idPrefix === 'sec' ? 'sec-custom-wheel-input' : 'onboarding-custom-sec-color'} value={current} onChange={(e) => onPick(e.target.value)} aria-label="Custom color" />
      </label>
    </>
  );
};

interface Props {
  draft: CustomSection;
  isExisting: boolean;
  error?: string;
  onChange: (next: CustomSection) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}

export const SectionSchemaModal: React.FC<Props> = ({ draft: d, isExisting, error, onChange, onClose, onSave, onDelete }) => {
  const dragFrom = React.useRef<number | null>(null);
  const setField = (idx: number, patch: Partial<FieldDefinition>) => onChange({ ...d, fields: d.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)) });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= d.fields.length || from === to) return;
    const fields = d.fields.slice();
    const [m] = fields.splice(from, 1);
    fields.splice(to, 0, m);
    onChange({ ...d, fields });
  };
  const onCardCount = d.fields.filter((f) => f.showOnCard && f.type !== 'list').length;
  const addField = () => {
    const stamp = uid('field');
    onChange({
      ...d,
      fields: [
        ...d.fields,
        { id: stamp, key: stamp.replace(/-/g, '_'), label: `New Field ${d.fields.length + 1}`, type: 'text', showOnCard: onCardCount < 3 },
      ],
    });
  };
  const hasCustomColor = Boolean(d.accentColor) && d.accentColor !== DEFAULT_SECTION_COLOR;
  const heading = isExisting ? `Section Settings: ${d.title}` : 'Create New Section';

  return (
    <Backdrop className="modal-backdrop" testId="section-editor-backdrop" onOutsideClick={onClose}>
      <div className="modal-card setup-modal-theme" data-testid="section-editor-modal" role="dialog" aria-modal="true" aria-label={heading}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(245,158,11,0.22)', background: 'linear-gradient(90deg, rgba(245,158,11,0.1), transparent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <span className="font-mono" style={{ fontSize: 10.5, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: '0.04em' }} data-testid="section-modal-subtitle">✦ Section Settings</span>
            <h3 style={{ fontSize: 15.5, fontWeight: 600, color: '#FDE68A', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} data-testid="section-modal-header">
              {heading}
            </h3>
          </div>
          <button type="button" className="btn-ghost" style={{ flexShrink: 0 }} onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="modal-body-scroll" style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid-2col" style={{ gap: 10 }}>
            <div>
              <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="sec-edit-title">Section Title</label>
              <input type="text" id="sec-edit-title" data-testid="sec-edit-title" className="input-ctrl" value={d.title} onChange={(e) => onChange({ ...d, title: e.target.value })} placeholder="e.g. Books Read, PCs Built" />
            </div>
            <div>
              <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="sec-edit-singular">Singular Item Name</label>
              <input type="text" id="sec-edit-singular" data-testid="sec-edit-singular" className="input-ctrl" value={d.singularLabel} onChange={(e) => onChange({ ...d, singularLabel: e.target.value })} placeholder="e.g. Book, PC Build" />
            </div>
          </div>

          <div style={{ padding: '11px 13px', borderRadius: 10, background: '#050506', border: '1px solid rgba(245,158,11,0.24)', display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="section-color-circles-box">
            <label className="field-label" style={{ color: '#FDE68A', marginBottom: 0 }}>Section Accent & Glow Color</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }} data-testid="section-color-swatches-row">
              <ColorCircles idPrefix="sec" value={d.accentColor} hasCustom={hasCustomColor} onPick={(hex) => onChange({ ...d, accentColor: hex })} />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 12, color: '#F3F3F5' }}>
              <input type="checkbox" id="sec-edit-cover" checked={d.showCover} onChange={(e) => onChange({ ...d, showCover: e.target.checked })} />
              <span>Show icon badge &amp; top accent bar on tiles</span>
            </label>
          </div>

          <div style={{ paddingTop: 12, borderTop: '1px solid rgba(245,158,11,0.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h4 style={{ fontSize: 13, fontWeight: 600, color: '#FDE68A' }}>Custom Item Fields ({d.fields.length})</h4>
                  <span
                    className="badge font-mono"
                    style={{
                      fontSize: 10,
                      color: onCardCount > 3 ? '#FCA5A5' : '#A7F3D0',
                      borderColor: onCardCount > 3 ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.35)',
                    }}
                    data-testid="on-card-count-badge"
                  >
                    {Math.min(onCardCount, 3)}/3 shown on card{onCardCount > 3 ? ` (${onCardCount} checked — first 3 shown)` : ''}
                  </span>
                </div>
                <p style={{ fontSize: 11, color: '#B0B0BB', marginTop: 2 }}>Use ↑ / ↓ (or drag ⠿) to rearrange field order, add new fields, or remove unwanted fields.</p>
              </div>
              <button type="button" className="btn btn-amber-soft" onClick={addField} data-testid="add-custom-field-btn">+ Add Field</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="custom-fields-list">
              {d.fields.length === 0 ? (
                <div style={{ padding: 18, textAlign: 'center', color: '#FDE68A', background: 'rgba(245,158,11,0.06)', borderRadius: 10, border: '1px dashed rgba(245,158,11,0.35)' }}>
                  All optional fields removed. Items in this section will use Title + Cover + Hover Short Note only.
                </div>
              ) : (
                d.fields.map((f, idx) => (
                  <div
                    key={f.id}
                    className="custom-field-row"
                    draggable
                    data-field-row-idx={idx}
                    data-testid={`field-row-${f.key}`}
                    onDragStart={() => {
                      dragFrom.current = idx;
                    }}
                    onDragOver={(e) => {
                      if (dragFrom.current !== null) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (dragFrom.current !== null) {
                        e.preventDefault();
                        move(dragFrom.current, idx);
                      }
                      dragFrom.current = null;
                    }}
                    style={{ padding: 10, borderRadius: 10, background: '#050506', border: '1px solid rgba(245,158,11,0.2)', display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <div className="schema-field-grid" style={{ display: 'grid', gridTemplateColumns: 'auto 4fr 3.5fr auto auto', gap: 8, alignItems: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ cursor: 'grab', color: '#B0B0BB', fontSize: 12, padding: '0 3px' }} title="Drag to reorder field">⠿</span>
                        <button type="button" className="btn-ghost" style={{ padding: '3px 6px', fontSize: 11, ...(idx === 0 ? { opacity: 0.3, pointerEvents: 'none' } : { color: '#FDE68A' }) }} onClick={() => move(idx, idx - 1)} data-testid={`move-field-up-${idx}`} title="Move field up" aria-label={`Move ${f.label || 'field'} up`}>↑</button>
                        <button type="button" className="btn-ghost" style={{ padding: '3px 6px', fontSize: 11, ...(idx === d.fields.length - 1 ? { opacity: 0.3, pointerEvents: 'none' } : { color: '#FDE68A' }) }} onClick={() => move(idx, idx + 1)} data-testid={`move-field-down-${idx}`} title="Move field down" aria-label={`Move ${f.label || 'field'} down`}>↓</button>
                      </div>
                      <input type="text" className="input-ctrl" data-testid={`field-label-${idx}`} data-no-enter-submit="true" value={f.label} onChange={(e) => setField(idx, { label: e.target.value })} placeholder="Field Label" aria-label="Field label" />
                      <select className="input-ctrl" data-testid={`field-type-${idx}`} value={f.type} onChange={(e) => setField(idx, { type: e.target.value as FieldType })} aria-label="Field type">
                        <option value="text">Short Text</option>
                        <option value="textarea">Long Text / Notes</option>
                        <option value="select">Status / Dropdown</option>
                        <option value="date">Date Picker</option>
                        <option value="number">Number / Metric</option>
                        <option value="url">URL / Link</option>
                        <option value="list">Bullet List</option>
                      </select>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#FDE68A', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={f.showOnCard} onChange={(e) => setField(idx, { showOnCard: e.target.checked })} />
                        On card
                      </label>
                      <button type="button" className="btn-danger" style={{ padding: '4px 8px', borderRadius: 6, cursor: 'pointer' }} onClick={() => onChange({ ...d, fields: d.fields.filter((_, i) => i !== idx) })} data-testid={`remove-field-${idx}`} title="Remove this field" aria-label={`Remove ${f.label || 'field'}`}>✕</button>
                    </div>
                    {f.type === 'select' && (
                      <div>
                        <OptionsInput value={(f.options || ['Active', 'Completed']).join(', ')} onCommit={(options) => setField(idx, { options })} testId={`field-options-${idx}`} />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {error && (
          <div style={{ padding: '8px 20px', flexShrink: 0, borderTop: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.14)', color: '#FCA5A5', fontSize: 12 }} data-testid="section-editor-error" role="alert">
            {error}
          </div>
        )}

        <div style={{ padding: '14px 20px', borderTop: '1px solid rgba(245,158,11,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {isExisting ? (
            <button type="button" className="btn btn-danger" onClick={onDelete} data-testid="delete-section-btn">Delete Section</button>
          ) : (
            <span />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-amber" onClick={onSave} data-testid="save-section-btn">Save Section</button>
          </div>
        </div>
      </div>
    </Backdrop>
  );
};

/** Comma-separated options editor that keeps what is typed (including trailing commas) until blur. */
const OptionsInput: React.FC<{ value: string; onCommit: (options: string[]) => void; testId: string }> = ({ value, onCommit, testId }) => {
  const [text, setText] = React.useState(value);
  const parse = (t: string) => t.split(',').map((s) => s.trim()).filter(Boolean);
  // Only adopt outside changes; never rewrite what is being typed (e.g. a trailing comma).
  React.useEffect(() => {
    setText((cur) => (parse(cur).join(', ') === value ? cur : value));
  }, [value]);
  const commit = (t: string) => onCommit(parse(t));
  return (
    <input
      type="text"
      className="input-ctrl font-mono"
      data-testid={testId}
      data-no-enter-submit="true"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        commit(e.target.value);
      }}
      placeholder="Comma-separated options, e.g. 5/5 ★, 4/5 ★, Reading"
      aria-label="Dropdown options"
    />
  );
};
