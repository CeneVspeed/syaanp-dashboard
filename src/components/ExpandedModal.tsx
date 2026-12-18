import React, { useMemo, useState } from 'react';
import type { CustomSection, SectionItem, Task } from '../types/workspace';
import { Backdrop } from './Backdrop';
import { ItemTile } from './ItemTile';
import { TaskRow } from './TaskRow';
import { filterSectionItems, matchesTaskSearch, sortTasksByClosestDeadline } from '../data/workspaceHelpers';

interface Props {
  /** 'today', 'all-tasks' or a section id. */
  which: string;
  sections: CustomSection[];
  items: SectionItem[];
  sectionById?: Map<string, CustomSection>;
  itemById?: Map<string, SectionItem>;
  sortedTasksByItem?: Map<string, Task[]>;
  allTasks: Task[];
  todays: Task[];
  allFiltered: Task[];
  sectionItems: SectionItem[];
  tasksEnabled: boolean;
  onClose: () => void;
  onDeleteSection: (id: string) => void;
  onSettings: (id: string) => void;
  onAdd: (target: string) => void;
  onInspectItem: (sectionId: string, itemId: string) => void;
  onInspectTask: (id: string) => void;
  onToggleDone: (id: string) => void;
  onToggleToday: (id: string) => void;
}

const PRIO_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export const ExpandedModal: React.FC<Props> = (p) => {
  const [localSearch, setLocalSearch] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title-asc' | 'title-desc' | 'priority'>('default');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');

  const isTaskView = p.which === 'today' || p.which === 'all-tasks';
  const sec = !isTaskView ? (p.sectionById ? p.sectionById.get(p.which) : p.sections.find((s) => s.id === p.which)) || null : null;
  const heading = p.which === 'today' ? "Today's tasks — Complete View" : p.which === 'all-tasks' ? 'All tasks — Complete Directory' : `${sec ? sec.title : ''} — Complete Collection`;

  const visibleTasks = useMemo(() => {
    if (!isTaskView) return [];
    const base = p.which === 'today' ? p.todays : p.allFiltered;
    const filtered = base.filter((t) => {
      if (statusFilter === 'open' && t.completed) return false;
      if (statusFilter === 'done' && !t.completed) return false;
      return matchesTaskSearch(t, localSearch, p.sections, p.items, p.sectionById, p.itemById);
    });
    if (sortBy === 'title-asc') return filtered.slice().sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'title-desc') return filtered.slice().sort((a, b) => b.title.localeCompare(a.title));
    if (sortBy === 'priority') return filtered.slice().sort((a, b) => (PRIO_RANK[a.priority] ?? 9) - (PRIO_RANK[b.priority] ?? 9));
    return sortTasksByClosestDeadline(filtered);
  }, [isTaskView, p.which, p.todays, p.allFiltered, statusFilter, localSearch, p.sections, p.items, p.sectionById, p.itemById, sortBy]);

  const visibleItems = useMemo(() => {
    if (!sec) return [];
    const filtered = localSearch.trim() ? filterSectionItems(p.sectionItems, sec.id, localSearch) : p.sectionItems;
    if (sortBy === 'title-asc') return filtered.slice().sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'title-desc') return filtered.slice().sort((a, b) => b.title.localeCompare(a.title));
    return filtered;
  }, [sec, p.sectionItems, localSearch, sortBy]);

  return (
    <Backdrop className="expanded-backdrop" testId="expanded-backdrop" onOutsideClick={p.onClose}>
      <div className="modal-card wide" data-testid="expanded-modal" role="dialog" aria-modal="true" aria-label={heading}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{heading}</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {sec ? (
              <>
                <button type="button" className="btn btn-danger" onClick={() => p.onDeleteSection(sec.id)} data-testid="expanded-delete-section-btn">🗑 Delete Section</button>
                <button type="button" className="btn btn-amber-soft" onClick={() => p.onSettings(sec.id)} data-testid="expanded-customize-fields-btn">⚙ Settings</button>
                <button type="button" className="btn" style={{ background: '#F3F3F5', color: '#050506', fontWeight: 600 }} onClick={() => p.onAdd(sec.id)} data-testid="expanded-add-item-btn">+ Add {sec.singularLabel}</button>
              </>
            ) : (
              <button type="button" className="btn" style={{ background: '#F3F3F5', color: '#050506', fontWeight: 600 }} onClick={() => p.onAdd('task')} data-testid="expanded-add-task-btn">+ Add Task</button>
            )}
            <button type="button" className="btn" onClick={p.onClose} data-testid="close-expanded-btn">✕ Close</button>
          </div>
        </div>

        <div style={{ padding: '10px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: '#08080B' }}>
          <div className="search-box" style={{ maxWidth: 320, flex: '1 1 200px' }}>
            <span style={{ color: '#B0B0BB', fontSize: 12 }}>⌕</span>
            <input
              type="text"
              data-testid="expanded-search-input"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={isTaskView ? 'Filter tasks...' : `Filter ${sec ? sec.title.toLowerCase() : 'items'}...`}
              aria-label="Filter expanded view"
            />
            {localSearch && (
              <button type="button" className="btn-ghost" onClick={() => setLocalSearch('')} aria-label="Clear filter">✕</button>
            )}
          </div>
          {isTaskView && (
            <div style={{ display: 'inline-flex', gap: 2, background: '#050506', padding: 2, borderRadius: 6, border: '1px solid rgba(255,255,255,0.07)' }}>
              {(['all', 'open', 'done'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  style={{ border: 'none', padding: '3px 8px', borderRadius: 4, fontSize: 11, cursor: 'pointer', textTransform: 'capitalize', background: statusFilter === st ? '#151519' : 'transparent', color: statusFilter === st ? '#FFF' : '#B0B0BB' }}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
          <select
            className="input-ctrl"
            style={{ width: 'auto', maxWidth: 180, padding: '5px 8px', fontSize: 11.5 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            data-testid="expanded-sort-select"
            aria-label="Sort items"
          >
            <option value="default">{isTaskView ? 'Sort: Closest Deadline' : 'Sort: Default Order'}</option>
            {isTaskView && <option value="priority">Sort: Priority</option>}
            <option value="title-asc">Sort: Title A → Z</option>
            <option value="title-desc">Sort: Title Z → A</option>
          </select>
        </div>

        <div style={{ padding: 20, overflowY: 'auto', flex: 1 }}>
          {isTaskView ? (
            visibleTasks.length === 0 ? (
              <p style={{ color: '#B0B0BB', fontSize: 12.5 }}>{localSearch.trim() ? 'No matching tasks found.' : 'No tasks to show.'}</p>
            ) : (
              visibleTasks.map((t) => <TaskRow key={t.id} task={t} sections={p.sections} items={p.items} sectionById={p.sectionById} itemById={p.itemById} onInspect={p.onInspectTask} onToggleDone={p.onToggleDone} onToggleToday={p.onToggleToday} />)
            )
          ) : sec ? (
            visibleItems.length === 0 ? (
              <p style={{ color: '#B0B0BB', fontSize: 12.5 }}>{localSearch.trim() ? `No matching ${sec.title.toLowerCase()} found.` : `No ${sec.title.toLowerCase()} yet.`}</p>
            ) : (
              <div className="tile-grid cols-3">
                {visibleItems.map((it) => (
                  <ItemTile
                    key={it.id}
                    section={sec}
                    item={it}
                    linkedTasks={p.sortedTasksByItem ? p.sortedTasksByItem.get(`${sec.id}:${it.id}`) ?? [] : undefined}
                    tasks={p.allTasks}
                    tasksEnabled={p.tasksEnabled}
                    tall
                    onInspect={p.onInspectItem}
                  />
                ))}
              </div>
            )
          ) : null}
        </div>
      </div>
    </Backdrop>
  );
};
