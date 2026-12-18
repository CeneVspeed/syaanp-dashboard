import React from 'react';
import type { CustomSection, FieldDefinition, FieldValue, Priority, SectionItem } from '../types/workspace';
import { ETA_HOURS_OPTIONS, ETA_MINS_OPTIONS, getEffectiveShortNote, normalizeDateForInput } from '../data/workspaceHelpers';
import { draftToValues, showPickerOnClick, type DraftValues, type TaskFormValues } from '../data/drafts';

/* ---------------- Cascading Task Linker ---------------- */

interface LinkerProps {
  prefix: 'qa' | 'edit' | 'insp';
  sections: CustomSection[];
  items: SectionItem[];
  links: Record<string, string>;
  selectedSectionId: string;
  onSelectSection: (id: string) => void;
  onSetLink: (sectionId: string, itemId: string) => void;
}

/** 2-step linker: 1. Select Section, then 2. Select [Singular] in [Section]. */
export const CascadingLinker: React.FC<LinkerProps> = ({ prefix, sections, items, links, selectedSectionId, onSelectSection, onSetLink }) => {
  const active = Object.entries(links || {})
    .map(([secId, itId]) => ({ sec: sections.find((s) => s.id === secId), it: items.find((i) => i.id === itId), secId }))
    .filter((x): x is { sec: CustomSection; it: SectionItem; secId: string } => Boolean(x.sec && x.it));
  const chosen = selectedSectionId ? sections.find((s) => s.id === selectedSectionId) || null : null;
  const secItems = chosen ? items.filter((i) => i.sectionId === chosen.id) : [];
  const current = chosen && links && links[chosen.id] ? links[chosen.id] : '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }} data-testid={`${prefix}-cascading-linker`}>
      {active.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} data-testid={`${prefix}-active-links`}>
          {active.map(({ sec, it, secId }) => (
            <span key={secId} className="badge" style={{ padding: '3px 8px', background: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.38)', color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%', minWidth: 0 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }} title={`${sec.title}: ${it.title}`}>
                {sec.title}: <strong>{it.title}</strong>
              </span>
              <button type="button" onClick={() => onSetLink(secId, '')} data-testid={`${prefix}-unlink-${secId}`} aria-label={`Unlink ${sec.title}`} style={{ background: 'transparent', border: 'none', color: '#FCA5A5', cursor: 'pointer', fontSize: 11, padding: '0 2px', flexShrink: 0 }}>✕</button>
            </span>
          ))}
        </div>
      )}
      <div className={chosen ? 'grid-2col' : ''} style={{ gap: 10, alignItems: 'end' }}>
        <div style={{ minWidth: 0 }}>
          <label className="field-label" style={{ color: '#FDE68A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} htmlFor={`${prefix}-link-section-select`}>1. Select Section</label>
          <select id={`${prefix}-link-section-select`} data-testid={`${prefix}-link-section-select`} className="input-ctrl" value={selectedSectionId} onChange={(e) => onSelectSection(e.target.value)}>
            <option value="">— Select a Section —</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
        </div>
        {chosen && (
          <div style={{ minWidth: 0 }}>
            <label className="field-label" style={{ color: '#FDE68A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} htmlFor={`${prefix}-link-item-select`} title={`2. Select ${chosen.singularLabel} in ${chosen.title}`}>
              2. Select {chosen.singularLabel} in {chosen.title}
            </label>
            <select id={`${prefix}-link-item-select`} data-testid={`${prefix}-link-item-select`} className="input-ctrl" value={current} onChange={(e) => onSetLink(chosen.id, e.target.value)}>
              <option value="">— Select {chosen.singularLabel} —</option>
              {secItems.map((i) => (
                <option key={i.id} value={i.id}>{i.title}</option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- Task fields (shared by Add Task and Edit Task) ---------------- */

interface TaskFieldsProps {
  ids: { title: string; notes: string; priority: string; hours: string; mins: string; due: string; picker: string; titleTestId?: string; notesTestId?: string };
  titleLabel?: string;
  values: TaskFormValues;
  onChange: (patch: Partial<TaskFormValues>) => void;
}

export const TaskFields: React.FC<TaskFieldsProps> = ({ ids, values, onChange, titleLabel = 'Task Title (required)' }) => (
  <>
    <div>
      <label className="field-label" style={{ color: '#FDE68A' }} htmlFor={ids.title}>{titleLabel}</label>
      <input type="text" id={ids.title} data-testid={ids.titleTestId || ids.title} className="input-ctrl" value={values.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="e.g. Finish quarterly project report or Buy groceries" />
    </div>
    <div>
      <label className="field-label" htmlFor={ids.notes}>Notes</label>
      <textarea id={ids.notes} data-testid={ids.notesTestId || ids.notes} rows={2} className="input-ctrl" value={values.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Execution context or notes..." />
    </div>
    <div className="grid-3col" style={{ gap: 10 }}>
      <div>
        <label className="field-label" htmlFor={ids.priority}>Priority</label>
        <select id={ids.priority} data-testid={ids.priority} className="input-ctrl" value={values.priority} onChange={(e) => onChange({ priority: e.target.value as Priority })}>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>
      <div>
        <label className="field-label">Estimate / ETA</label>
        <div className="eta-timer-picker" data-testid={ids.picker}>
          <span style={{ color: '#F59E0B', fontSize: 11 }}>⏱</span>
          <select id={ids.hours} data-testid={ids.hours} title="Hours" aria-label="Hours" value={values.etaHours} onChange={(e) => onChange({ etaHours: Number(e.target.value) })}>
            {ETA_HOURS_OPTIONS.map((h) => (
              <option key={h} value={h}>{h}h</option>
            ))}
          </select>
          <span style={{ color: '#B0B0BB' }}>:</span>
          <select id={ids.mins} data-testid={ids.mins} title="Minutes" aria-label="Minutes" value={values.etaMins} onChange={(e) => onChange({ etaMins: Number(e.target.value) })}>
            {ETA_MINS_OPTIONS.map((m) => (
              <option key={m} value={m}>{m}m</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="field-label" style={{ color: '#FDE68A' }} htmlFor={ids.due}>Deadline</label>
        <input type="date" id={ids.due} data-testid={ids.due} className="input-ctrl date-picker-input" value={normalizeDateForInput(values.dueDate)} onClick={showPickerOnClick} onChange={(e) => onChange({ dueDate: e.target.value })} />
      </div>
    </div>
  </>
);

/* ---------------- Item fields (shared by Add Item and Edit Item) ---------------- */

const TYPE_HINT: Record<string, string> = {
  select: 'Dropdown',
  list: 'Bullet List — 1 per line',
  textarea: 'Long Text',
  date: 'Date Picker',
  number: 'Number',
  url: 'URL / Link',
  text: 'Short Text',
};

interface ItemFieldsProps {
  mode: 'qa' | 'edit';
  section: CustomSection;
  values: DraftValues;
  onChange: (key: string, value: FieldValue) => void;
}

export const ItemFields: React.FC<ItemFieldsProps> = ({ mode, section, values, onChange }) => {
  const cls = mode === 'qa' ? 'qa-item-field' : 'edit-item-field';
  const show = mode === 'qa';
  const firstTextareaIdx = section.fields.findIndex((f) => f.type === 'textarea');
  const hint = (f: FieldDefinition, isMainTextarea: boolean) =>
    show && (
      <span className="font-mono" style={{ fontSize: 10, color: '#F59E0B' }}>
        ({isMainTextarea ? 'Main Note / Long Text' : TYPE_HINT[f.type] || 'Text'})
      </span>
    );
  return (
    <>
      {section.fields.map((f, idx) => {
        const val = values[f.key];
        const ph = f.placeholder || (f.type === 'url' ? 'https://example.com' : `Enter ${f.label.toLowerCase()}...`);
        const isMainTextarea = f.type === 'textarea' && idx === firstTextareaIdx;
        if (f.type === 'date') {
          return (
            <div key={f.id}>
              <label className="field-label" style={{ color: '#FDE68A' }}>{f.label} {hint(f, false)}</label>
              <input type="date" className={`input-ctrl ${cls} date-picker-input`} data-field-key={f.key} data-testid={`${mode === 'qa' ? 'qa' : 'edit'}-date-${f.key}`} value={normalizeDateForInput(val)} onClick={showPickerOnClick} onChange={(e) => onChange(f.key, e.target.value)} />
            </div>
          );
        }
        if (f.type === 'select') {
          const opts = f.options && f.options.length ? f.options : ['Active', 'Completed'];
          return (
            <div key={f.id}>
              <label className="field-label">{f.label} {hint(f, false)}</label>
              <select className={`input-ctrl ${cls}`} data-field-key={f.key} value={typeof val === 'string' && val ? val : mode === 'qa' ? opts[0] : ''} onChange={(e) => onChange(f.key, e.target.value)}>
                {mode === 'edit' && !opts.includes(String(val ?? '')) && <option value={String(val ?? '')}>{String(val ?? '') || '—'}</option>}
                {opts.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
          );
        }
        if (f.type === 'textarea' || f.type === 'list') {
          return (
            <div key={f.id}>
              <label className="field-label">
                {f.label}{' '}
                {mode === 'edit'
                  ? f.type === 'list'
                    ? '(one entry per line)'
                    : isMainTextarea
                      ? '(Main Descriptive Note)'
                      : '(Long Text)'
                  : hint(f, isMainTextarea)}
              </label>
              <textarea rows={mode === 'qa' ? 2 : 3} className={`input-ctrl ${cls}`} data-field-key={f.key} data-field-type={f.type} placeholder={mode === 'qa' ? ph : undefined} value={Array.isArray(val) ? val.join('\n') : String(val ?? '')} onChange={(e) => onChange(f.key, e.target.value)} />
            </div>
          );
        }
        return (
          <div key={f.id}>
            <label className="field-label">{f.label} {hint(f, false)}</label>
            <input type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'} className={`input-ctrl ${cls}`} data-field-key={f.key} placeholder={mode === 'qa' || f.type === 'url' ? ph : undefined} value={Array.isArray(val) ? val.join('\n') : String(val ?? '')} onChange={(e) => onChange(f.key, e.target.value)} />
          </div>
        );
      })}
    </>
  );
};

/* ---------------- Short note box ---------------- */

interface ShortNoteProps {
  mode: 'qa' | 'edit';
  section: CustomSection;
  values: DraftValues;
  shortNote: string;
  sync: boolean;
  onShortNote: (v: string) => void;
  onSync: (v: boolean) => void;
}

export const ShortNoteBox: React.FC<ShortNoteProps> = ({ mode, section, values, shortNote, sync, onShortNote, onSync }) => {
  const effective = getEffectiveShortNote(section, { values: draftToValues(section, values), shortNote, syncShortNoteWithMain: sync });
  const p = mode;
  return (
    <div className="short-note-yellow-box" data-testid={`${p}-short-note-container`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <label className="field-label" style={{ color: '#FDE68A', marginBottom: 0 }} htmlFor={`${p}-short-note`}>
          {mode === 'qa' ? 'Hover Short Note (Left Hover Box · Max 150 chars)' : 'Hover Short Note (Max 150 chars)'}
        </label>
        <span className="font-mono" style={{ fontSize: 10, color: '#FCD34D' }} data-testid={`${p}-short-note-counter`}>{effective.length}/150 chars</span>
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: '#F3F3F5', cursor: 'pointer' }}>
        <input type="checkbox" data-testid={`${p}-sync-short-note`} checked={sync} onChange={(e) => onSync(e.target.checked)} />
        <span>{mode === 'qa' ? 'Same as Main Note (auto-sync first 150 chars of Main Note)' : 'Same as Main Note (auto-sync first 150 chars)'}</span>
      </label>
      <textarea
        id={`${p}-short-note`}
        data-testid={mode === 'qa' ? 'qa-short-note' : 'edit-short-note-input'}
        rows={2}
        maxLength={150}
        className="input-ctrl"
        readOnly={sync}
        style={sync ? { opacity: 0.75 } : undefined}
        value={effective}
        onChange={(e) => onShortNote(e.target.value.slice(0, 150))}
        placeholder={mode === 'qa' ? 'Concise hover note (up to 150 chars) shown when hovering over this card...' : 'Short note shown in the left box when hovering over this item (max 150 chars)...'}
      />
    </div>
  );
};
