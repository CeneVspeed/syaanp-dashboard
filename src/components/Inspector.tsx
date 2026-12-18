import React from 'react';
import type { CustomSection, SectionItem, SelectedEntity, Task } from '../types/workspace';
import { Backdrop } from './Backdrop';
import { ItemIconBadge } from './ItemIconBadge';
import { ITEM_ICON_OPTIONS } from '../data/itemIcons';
import { TaskRow } from './TaskRow';
import { CascadingLinker, ItemFields, ShortNoteBox, TaskFields } from './formParts';
import { showPickerOnClick, type ItemDraft, type TaskFormValues } from '../data/drafts';
import { getEffectiveShortNote, getSortedTasksForItem, normalizeDateForInput, resolveSectionColor, toSafeHref } from '../data/workspaceHelpers';

export interface TaskEditDraft extends TaskFormValues {
  selectedLinkSectionId: string;
  links: Record<string, string>;
}

interface Props {
  selected: NonNullable<SelectedEntity>;
  sections: CustomSection[];
  items: SectionItem[];
  tasks: Task[];
  sectionById?: Map<string, CustomSection>;
  itemById?: Map<string, SectionItem>;
  sortedTasksByItem?: Map<string, Task[]>;
  tasksEnabled: boolean;
  editing: boolean;
  errors: string[];
  taskDraft: TaskEditDraft;
  itemDraft: ItemDraft;
  viewSelectedSectionId: string;
  onViewSelectSection: (id: string) => void;
  onTaskDraftChange: (patch: Partial<TaskEditDraft>) => void;
  onItemDraftChange: (patch: Partial<ItemDraft>) => void;
  onClose: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveTask: () => void;
  onSaveItem: () => void;
  onQuickDueDate: (taskId: string, value: string) => void;
  onQuickLink: (taskId: string, sectionId: string, itemId: string) => void;
  onAddLinkedTask: (sectionId: string, itemId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onDeleteItem: (sectionId: string, itemId: string) => void;
  onOpenSectionSettings: (sectionId: string) => void;
  onInspectTask: (taskId: string) => void;
  onToggleDone: (taskId: string) => void;
  onToggleToday: (taskId: string) => void;
}

const ErrorBox: React.FC<{ errors: string[] }> = ({ errors }) =>
  errors.length === 0 ? null : (
    <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#FCA5A5', fontSize: 12 }} role="alert" data-testid="inspector-error">
      {errors.map((e, i) => (
        <div key={i}>{e}</div>
      ))}
    </div>
  );

export const Inspector: React.FC<Props> = (p) => {
  const sel = p.selected;

  if (sel.type === 'task') {
    const task = p.tasks.find((t) => t.id === sel.id);
    if (!task) return null;
    if (p.editing) {
      const d = p.taskDraft;
      return (
        <Backdrop className="drawer-backdrop" testId="inspector-backdrop" onOutsideClick={p.onClose}>
          <div className="drawer-panel setup-modal-theme" data-testid="inspector-drawer" role="dialog" aria-modal="true" aria-label={`Edit task: ${task.title}`}>
            <div className="drawer-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 12, borderBottom: '1px solid rgba(245,158,11,0.22)', flexShrink: 0 }}>
              <span className="font-mono" style={{ fontSize: 11, color: '#F59E0B', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>✦ Editing Task</span>
              <button type="button" className="btn-ghost" style={{ flexShrink: 0 }} onClick={p.onClose} aria-label="Close">✕</button>
            </div>
            <div className="drawer-body modal-body-scroll">
              <ErrorBox errors={p.errors} />
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <TaskFields
                  ids={{ title: 'edit-task-title-input', notes: 'edit-task-notes-input', priority: 'edit-task-prio-input', hours: 'edit-task-eta-hours', mins: 'edit-task-eta-mins', due: 'edit-task-duedate-input', picker: 'edit-task-eta-picker' }}
                  values={d}
                  onChange={(patch) => p.onTaskDraftChange(patch)}
                />
                <div style={{ paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                  <span className="font-mono" style={{ fontSize: 11, color: '#FDE68A', textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Link Task to a Section Item</span>
                  <CascadingLinker
                    prefix="edit"
                    sections={p.sections}
                    items={p.items}
                    links={d.links}
                    selectedSectionId={d.selectedLinkSectionId}
                    onSelectSection={(id) => p.onTaskDraftChange({ selectedLinkSectionId: id })}
                    onSetLink={(secId, itemId) => {
                      const links = { ...d.links };
                      if (itemId) links[secId] = itemId;
                      else delete links[secId];
                      p.onTaskDraftChange({ links });
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="drawer-footer" style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'flex-end', gap: 8, flexShrink: 0 }}>
              <button type="button" className="btn" onClick={p.onCancelEdit}>Cancel</button>
              <button type="button" className="btn btn-amber" onClick={p.onSaveTask} data-testid="save-task-edit-btn">Save changes</button>
            </div>
          </div>
        </Backdrop>
      );
    }

    return (
      <Backdrop className="drawer-backdrop" testId="inspector-backdrop" onOutsideClick={p.onClose}>
        <div className="drawer-panel" data-testid="inspector-drawer" role="dialog" aria-modal="true" aria-label={`Task inspector: ${task.title}`}>
          <div className="drawer-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
            <span className="font-mono" style={{ fontSize: 11, color: '#B0B0BB', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>Task Inspector</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button type="button" className="btn-ghost" style={{ color: '#FDE68A', whiteSpace: 'nowrap', flexShrink: 0 }} onClick={p.onStartEdit} data-testid="inspector-edit-btn">✎ Edit task</button>
              <button type="button" className="btn-ghost" style={{ flexShrink: 0 }} onClick={p.onClose} aria-label="Close">✕</button>
            </div>
          </div>
          <div className="drawer-body modal-body-scroll">
            <div style={{ marginTop: 14 }}>
              <h3 style={{ fontSize: 16, fontWeight: 600 }}>{task.title}</h3>
              {task.notes && <p style={{ marginTop: 10, fontSize: 13, color: '#B0B0BB', whiteSpace: 'pre-wrap' }}>{task.notes}</p>}
              <div style={{ marginTop: 12 }}>
                <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="inspector-task-duedate">Deadline</label>
                <input type="date" id="inspector-task-duedate" data-testid="inspector-task-duedate" className="input-ctrl date-picker-input" value={normalizeDateForInput(task.dueDate)} onClick={showPickerOnClick} onChange={(e) => p.onQuickDueDate(task.id, e.target.value)} />
              </div>
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <h4 className="font-mono" style={{ fontSize: 11, color: '#B0B0BB', textTransform: 'uppercase', marginBottom: 10 }}>Link Task to a Section Item</h4>
                <CascadingLinker
                  prefix="insp"
                  sections={p.sections}
                  items={p.items}
                  links={task.links || {}}
                  selectedSectionId={p.viewSelectedSectionId || Object.keys(task.links || {})[0] || ''}
                  onSelectSection={p.onViewSelectSection}
                  onSetLink={(secId, itemId) => p.onQuickLink(task.id, secId, itemId)}
                />
              </div>
            </div>
          </div>
          <div className="drawer-footer" style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', flexShrink: 0 }}>
            <button type="button" className="btn btn-danger" onClick={() => p.onDeleteTask(task.id)} data-testid="inspector-delete-task-btn">Delete task</button>
            <button type="button" className="btn" onClick={p.onClose}>Done</button>
          </div>
        </div>
      </Backdrop>
    );
  }

  const section = p.sectionById ? p.sectionById.get(sel.sectionId) : p.sections.find((s) => s.id === sel.sectionId);
  const item = p.itemById ? p.itemById.get(sel.id) : p.items.find((i) => i.id === sel.id);
  if (!section || !item) return null;

  if (p.editing) {
    const d = p.itemDraft;
    return (
      <Backdrop className="drawer-backdrop" testId="inspector-backdrop" onOutsideClick={p.onClose}>
        <div className="drawer-panel setup-modal-theme" data-testid="inspector-drawer" role="dialog" aria-modal="true" aria-label={`Edit ${section.singularLabel}: ${item.title}`}>
          <div className="drawer-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 12, borderBottom: '1px solid rgba(245,158,11,0.22)', flexShrink: 0 }}>
            <span className="font-mono" style={{ fontSize: 11, color: '#F59E0B', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>Editing {section.singularLabel}</span>
            <button type="button" className="btn-ghost" style={{ flexShrink: 0 }} onClick={p.onClose} aria-label="Close">✕</button>
          </div>
          <div className="drawer-body modal-body-scroll">
            <ErrorBox errors={p.errors} />
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label" style={{ color: '#FDE68A' }} htmlFor="edit-item-title-input">{section.singularLabel} Title (required)</label>
                <input type="text" id="edit-item-title-input" data-testid="edit-item-title-input" className="input-ctrl" value={d.title} onChange={(e) => p.onItemDraftChange({ title: e.target.value })} />
              </div>
              <ShortNoteBox mode="edit" section={section} values={d.values} shortNote={d.shortNote} sync={d.sync} onShortNote={(v) => p.onItemDraftChange({ shortNote: v })} onSync={(v) => p.onItemDraftChange({ sync: v })} />
              <ItemFields mode="edit" section={section} values={d.values} onChange={(key, value) => p.onItemDraftChange({ values: { ...d.values, [key]: value } })} />
              <div className="grid-2col" style={{ gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="edit-item-icon">Card Icon</label>
                  <select id="edit-item-icon" data-testid="edit-item-icon" className="input-ctrl" value={d.icon} onChange={(e) => p.onItemDraftChange({ icon: e.target.value })}>
                    {ITEM_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value || 'auto'} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-item-accent">Accent Color</label>
                  <input
                    type="text"
                    id="edit-item-accent"
                    data-testid="edit-item-accent"
                    className="input-ctrl font-mono"
                    value={d.accent}
                    placeholder={resolveSectionColor(section)}
                    onChange={(e) => p.onItemDraftChange({ accent: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="drawer-footer" style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'flex-end', gap: 8, flexShrink: 0 }}>
            <button type="button" className="btn" onClick={p.onCancelEdit}>Cancel</button>
            <button type="button" className="btn btn-amber" onClick={p.onSaveItem} data-testid="save-item-edit-btn">Save changes</button>
          </div>
        </div>
      </Backdrop>
    );
  }

  const linked = p.sortedTasksByItem
    ? p.sortedTasksByItem.get(`${section.id}:${item.id}`) ?? []
    : getSortedTasksForItem(p.tasks, section.id, item.id);
  const effShort = getEffectiveShortNote(section, item);
  const accent = item.accentColor || resolveSectionColor(section);
  return (
    <Backdrop className="drawer-backdrop" testId="inspector-backdrop" onOutsideClick={p.onClose}>
      <div className="drawer-panel" data-testid="inspector-drawer" role="dialog" aria-modal="true" aria-label={`${section.singularLabel} inspector: ${item.title}`}>
        <div className="drawer-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
          <span className="font-mono" style={{ fontSize: 11, color: '#B0B0BB', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1 }} title={`${section.title} · ${section.singularLabel}`}>
            {section.title} · {section.singularLabel}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button type="button" className="btn-ghost" style={{ color: '#FDE68A', whiteSpace: 'nowrap', flexShrink: 0 }} onClick={() => p.onOpenSectionSettings(section.id)} data-testid="inspector-section-settings-btn">⚙ Settings</button>
            <button type="button" className="btn-ghost" style={{ color: '#FCD34D', border: '1px solid rgba(245,158,11,0.45)', background: 'rgba(245,158,11,0.14)', whiteSpace: 'nowrap', flexShrink: 0 }} onClick={p.onStartEdit} data-testid="inspector-edit-btn">✎ Edit</button>
            <button type="button" className="btn-ghost" style={{ flexShrink: 0 }} onClick={p.onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className="drawer-body modal-body-scroll">
          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              {section.showCover && <ItemIconBadge item={item} section={section} accent={accent} size={36} />}
              <h3 style={{ fontSize: 18, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</h3>
            </div>

            <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#070709', border: '1px solid rgba(245,158,11,0.24)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10.5, color: '#FDE68A' }}>
                <span className="font-mono">HOVER SHORT NOTE ({item.syncShortNoteWithMain ? 'Synced with Main Note' : 'Separate Hover Note'})</span>
                <span className="font-mono">{effShort.length}/150</span>
              </div>
              <p style={{ marginTop: 4, fontSize: 12, color: '#F3F3F5' }}>{effShort || 'None set'}</p>
            </div>

            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {section.fields.length === 0 ? (
                <p style={{ fontSize: 12, color: '#B0B0BB' }}>All custom fields have been removed from this section.</p>
              ) : (
                section.fields.map((f) => {
                  const val = item.values ? item.values[f.key] : undefined;
                  if (val === undefined || val === '') return null;
                  if (f.type === 'list' && Array.isArray(val)) {
                    return (
                      <div key={f.id} data-testid={`inspector-field-${f.key}`}>
                        <span className="font-mono" style={{ fontSize: 10.5, color: '#B0B0BB', textTransform: 'uppercase', display: 'block', marginBottom: 5 }}>{f.label}</span>
                        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5, padding: 0, margin: 0 }}>
                          {val.map((entry, i) => (
                            <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12.5, color: '#B0B0BB' }}>
                              <span style={{ width: 6, height: 6, borderRadius: 999, background: accent, marginTop: 6, flexShrink: 0 }} />
                              <span>{entry}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  }
                  if (f.type === 'url') {
                    const href = toSafeHref(val);
                    return (
                      <div key={f.id} data-testid={`inspector-field-${f.key}`}>
                        <span className="font-mono" style={{ fontSize: 10.5, color: '#B0B0BB', textTransform: 'uppercase', display: 'block' }}>{f.label}</span>
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" style={{ marginTop: 2, display: 'inline-block', fontSize: 13, color: '#93C5FD', textDecoration: 'underline', overflowWrap: 'anywhere' }}>
                            {String(val)} ↗
                          </a>
                        ) : (
                          <p style={{ marginTop: 2, fontSize: 13, color: '#F3F3F5' }}>{String(val)}</p>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div key={f.id} data-testid={`inspector-field-${f.key}`}>
                      <span className="font-mono" style={{ fontSize: 10.5, color: '#B0B0BB', textTransform: 'uppercase', display: 'block' }}>{f.label}</span>
                      <p style={{ marginTop: 2, fontSize: 13, color: '#F3F3F5', whiteSpace: 'pre-wrap' }}>{Array.isArray(val) ? val.join(', ') : String(val)}</p>
                    </div>
                  );
                })
              )}
            </div>

            {p.tasksEnabled && (
              <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.07)' }} data-testid="inspector-linked-tasks">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <h4 className="font-mono" style={{ fontSize: 11, color: '#B0B0BB', textTransform: 'uppercase' }}>
                    Linked Tasks ({linked.length})
                  </h4>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: '#FDE68A', fontWeight: 600, fontSize: 11, padding: '2px 7px', border: '1px solid rgba(245,158,11,0.35)', background: 'rgba(245,158,11,0.1)', whiteSpace: 'nowrap', flexShrink: 0 }}
                    onClick={() => p.onAddLinkedTask(section.id, item.id)}
                    data-testid="inspector-add-linked-task-btn"
                  >
                    + Add Linked Task
                  </button>
                </div>
                {linked.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'rgba(176,176,187,0.6)' }}>No tasks linked yet. Click + Add Linked Task above.</p>
                ) : (
                  linked.map((t) => (
                    <TaskRow key={t.id} task={t} sections={p.sections} items={p.items} sectionById={p.sectionById} itemById={p.itemById} onInspect={p.onInspectTask} onToggleDone={p.onToggleDone} onToggleToday={p.onToggleToday} />
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="drawer-footer" style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', flexShrink: 0 }}>
          <button type="button" className="btn btn-danger" onClick={() => p.onDeleteItem(section.id, item.id)} data-testid="inspector-delete-item-btn">Delete {section.singularLabel}</button>
          <button type="button" className="btn" onClick={p.onClose}>Close</button>
        </div>
      </div>
    </Backdrop>
  );
};
