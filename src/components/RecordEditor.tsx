import React from 'react';
import type { CustomSection, SectionItem } from '../types/workspace';
import { ITEM_ICON_OPTIONS } from '../data/itemIcons';
import { Backdrop } from './Backdrop';
import { CascadingLinker, ItemFields, ShortNoteBox, TaskFields } from './formParts';
import type { ItemDraft, TaskDraft } from '../data/drafts';
import { resolveSectionColor } from '../data/workspaceHelpers';

interface Props {
  /** 'task' or the id of the section an item is being added to ('item' when no section exists). */
  type: string;
  sections: CustomSection[];
  items: SectionItem[];
  taskDraft: TaskDraft;
  itemDraft: ItemDraft;
  error: string;
  onTaskChange: (patch: Partial<TaskDraft>) => void;
  onItemChange: (patch: Partial<ItemDraft>) => void;
  onSectionChange: (sectionId: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  onAddSectionNow: () => void;
}

/** Add New Task / Add Item modal. There is no mode switcher: the entry point decides which form opens. */
export const QuickAddModal: React.FC<Props> = (p) => {
  const isTask = p.type === 'task';
  const active = !isTask ? p.sections.find((s) => s.id === p.type) || p.sections[0] || null : null;
  const title = isTask ? 'Add New Task' : active ? `Add ${active.singularLabel} to ${active.title}` : 'Add New Item';
  const d = p.taskDraft;

  return (
    <Backdrop className="modal-backdrop" testId="quick-add-backdrop" onOutsideClick={p.onClose}>
      <div className="modal-card setup-modal-theme" data-testid="quick-add-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(245,158,11,0.22)', background: 'linear-gradient(90deg, rgba(245,158,11,0.09), transparent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <span className="font-mono" style={{ fontSize: 10.5, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>✦ {isTask ? 'Task Creator' : 'Item Creator'}</span>
            <h3 style={{ fontSize: 15.5, fontWeight: 600, color: '#FDE68A', marginTop: 2 }} data-testid="quick-add-modal-header">{title}</h3>
          </div>
          <button type="button" className="btn-ghost" onClick={p.onClose} aria-label="Close">✕</button>
        </div>

        <div className="modal-body-scroll" style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {p.error && (
            <div style={{ padding: '8px 10px', borderRadius: 8, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#FCA5A5', fontSize: 12 }} data-testid="quick-add-error" role="alert">
              {p.error}
            </div>
          )}
          {isTask ? (
            <>
              <TaskFields
                ids={{ title: 'qa-task-title', notes: 'qa-task-notes', priority: 'qa-task-priority', hours: 'qa-task-eta-hours', mins: 'qa-task-eta-mins', due: 'qa-task-duedate', picker: 'qa-task-eta-picker' }}
                values={d}
                onChange={(patch) => p.onTaskChange(patch)}
              />
              <div style={{ display: 'flex', alignItems: 'center', paddingTop: 2 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#FDE68A' }}>
                  <input type="checkbox" id="qa-task-today" data-testid="qa-task-today" checked={d.pinToday} onChange={(e) => p.onTaskChange({ pinToday: e.target.checked })} />
                  <span>Pin to Today's Tasks</span>
                </label>
              </div>
              <div style={{ paddingTop: 10, borderTop: '1px solid rgba(245,158,11,0.18)' }}>
                <span className="font-mono" style={{ fontSize: 11, color: '#FDE68A', textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Link Task to a Section Item (Optional)</span>
                {p.sections.length === 0 ? (
                  <p style={{ fontSize: 11.5, color: '#B0B0BB' }}>No sections created yet. Add a section first to link tasks to section items.</p>
                ) : (
                  <CascadingLinker
                    prefix="qa"
                    sections={p.sections}
                    items={p.items}
                    links={d.links}
                    selectedSectionId={d.selectedLinkSectionId}
                    onSelectSection={(id) => p.onTaskChange({ selectedLinkSectionId: id })}
                    onSetLink={(secId, itemId) => {
                      const links = { ...d.links };
                      if (itemId) links[secId] = itemId;
                      else delete links[secId];
                      p.onTaskChange({ links });
                    }}
                  />
                )}
              </div>
            </>
          ) : !active ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#B0B0BB', border: '1px dashed rgba(245,158,11,0.35)', borderRadius: 10 }}>
              <p style={{ color: '#FDE68A', fontWeight: 600, marginBottom: 6 }}>No Sections Exist Yet</p>
              <p style={{ fontSize: 12, marginBottom: 12 }}>Create a section first before adding items.</p>
              <button type="button" className="btn btn-amber" onClick={p.onAddSectionNow}>+ Add Section Now</button>
            </div>
          ) : (
            <>
              {p.sections.length > 1 && (
                <div>
                  <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="qa-item-section-select">Section</label>
                  <select id="qa-item-section-select" data-testid="qa-item-section-select" className="input-ctrl" value={active.id} onChange={(e) => p.onSectionChange(e.target.value)}>
                    {p.sections.map((s) => (
                      <option key={s.id} value={s.id}>{s.title} ({s.singularLabel})</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="qa-item-title">{active.singularLabel} Title (required)</label>
                <input type="text" id="qa-item-title" data-testid="qa-item-title" className="input-ctrl" value={p.itemDraft.title} onChange={(e) => p.onItemChange({ title: e.target.value })} placeholder={`Enter ${active.singularLabel.toLowerCase()} title...`} />
              </div>
              <ShortNoteBox mode="qa" section={active} values={p.itemDraft.values} shortNote={p.itemDraft.shortNote} sync={p.itemDraft.sync} onShortNote={(v) => p.onItemChange({ shortNote: v })} onSync={(v) => p.onItemChange({ sync: v })} />
              <ItemFields mode="qa" section={active} values={p.itemDraft.values} onChange={(key, value) => p.onItemChange({ values: { ...p.itemDraft.values, [key]: value } })} />
              <div className="grid-2col" style={{ gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="qa-item-icon">Card Icon</label>
                  <select id="qa-item-icon" data-testid="qa-item-icon" className="input-ctrl" value={p.itemDraft.icon} onChange={(e) => p.onItemChange({ icon: e.target.value })}>
                    {ITEM_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value || 'auto'} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="qa-item-accent">Accent Color</label>
                  <input
                    type="text"
                    id="qa-item-accent"
                    data-testid="qa-item-accent"
                    className="input-ctrl font-mono"
                    value={p.itemDraft.accent}
                    placeholder={resolveSectionColor(active)}
                    onChange={(e) => p.onItemChange({ accent: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div style={{ padding: '14px 20px', borderTop: '1px solid rgba(245,158,11,0.2)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={p.onClose}>Cancel</button>
          {(isTask || active) && (
            <button type="button" className="btn btn-amber" onClick={p.onSubmit} data-testid="submit-quick-add-btn">
              Create {isTask ? 'Task' : active ? active.singularLabel : 'Item'}
            </button>
          )}
        </div>
      </div>
    </Backdrop>
  );
};
