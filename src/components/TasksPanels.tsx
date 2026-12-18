import React from 'react';
import type { CustomSection, FluidRect, SectionItem, Task } from '../types/workspace';
import { CompletionRing } from './Cover';
import { ResizeHandles } from './SectionPanel';
import { TaskRow } from './TaskRow';

export type StatusFilter = 'all' | 'open' | 'done';

interface FilterBarProps {
  prefix: 'today' | 'all';
  sections: CustomSection[];
  linkFilter: string;
  status: StatusFilter;
  onLink: (v: string) => void;
  onStatus: (s: StatusFilter) => void;
  onAddTask: () => void;
  onExpand: () => void;
}

const FilterBar: React.FC<FilterBarProps> = ({ prefix, sections, linkFilter, status, onLink, onStatus, onAddTask, onExpand }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
    <select
      value={linkFilter}
      onChange={(e) => onLink(e.target.value)}
      data-testid={prefix === 'today' ? 'today-task-link-filter' : 'task-link-filter'}
      aria-label="Filter by link"
      style={{ background: '#050506', border: '1px solid rgba(255,255,255,0.1)', color: '#F3F3F5', borderRadius: 6, padding: '3px 7px', fontSize: 11, maxWidth: 165, textOverflow: 'ellipsis' }}
    >
      <option value="all">All Links</option>
      <option value="any">Linked to Anything</option>
      <option value="independent">Independent Only</option>
      {sections.map((s) => (
        <option key={s.id} value={s.id}>Linked: {s.title}</option>
      ))}
    </select>
    <div style={{ display: 'inline-flex', gap: 2, background: '#050506', padding: 2, borderRadius: 6, border: '1px solid rgba(255,255,255,0.07)' }} data-testid={`${prefix}-status-filter-group`}>
      {(['all', 'open', 'done'] as const).map((st) => (
        <button
          key={st}
          type="button"
          onClick={() => onStatus(st)}
          data-testid={`${prefix}-status-${st}`}
          style={{ border: 'none', padding: '2px 7px', borderRadius: 4, fontSize: 11, cursor: 'pointer', textTransform: 'capitalize', background: status === st ? '#151519' : 'transparent', color: status === st ? '#FFF' : '#B0B0BB' }}
        >
          {st}
        </button>
      ))}
    </div>
    <button
      type="button"
      className="btn-ghost"
      style={{ color: '#F3F3F5', fontWeight: 600 }}
      onClick={onAddTask}
      data-testid={`${prefix}-add-task-btn`}
      title={prefix === 'today' ? "Add a task pinned to Today's tasks" : 'Add a new task'}
    >
      + Task
    </button>
    <button type="button" className="btn-ghost" onClick={onExpand} data-testid={`${prefix === 'today' ? 'expand-today' : 'expand-all-tasks'}`}>
      View all ›
    </button>
  </div>
);

interface TasksPanelsProps {
  sections: CustomSection[];
  items: SectionItem[];
  sectionById?: Map<string, CustomSection>;
  itemById?: Map<string, SectionItem>;
  todays: Task[];
  allFiltered: Task[];
  totalTasksCount: number;
  hasSearch: boolean;
  rToday: FluidRect;
  rAll: FluidRect;
  todayLink: string;
  todayStatus: StatusFilter;
  allLink: string;
  allStatus: StatusFilter;
  onTodayLink: (v: string) => void;
  onTodayStatus: (s: StatusFilter) => void;
  onAllLink: (v: string) => void;
  onAllStatus: (s: StatusFilter) => void;
  onAddTask: (pinToday: boolean) => void;
  onExpand: (which: 'today' | 'all-tasks') => void;
  onInspect: (id: string) => void;
  onToggleDone: (id: string) => void;
  onToggleToday: (id: string) => void;
}

export const TasksPanels: React.FC<TasksPanelsProps> = (p) => {
  const todayDone = p.todays.filter((t) => t.completed).length;
  const badge = (r: FluidRect) => `↔ ${Math.round(r.pct)}% · ↕ ${Math.round(r.h)}px`;
  const row = (t: Task) => (
    <TaskRow key={t.id} task={t} sections={p.sections} items={p.items} sectionById={p.sectionById} itemById={p.itemById} onInspect={p.onInspect} onToggleDone={p.onToggleDone} onToggleToday={p.onToggleToday} />
  );
  const todayEmptyText = p.hasSearch
    ? 'No matching tasks for this search.'
    : p.todayLink !== 'all' || p.todayStatus !== 'all'
      ? 'No Today tasks match the current filter.'
      : 'No tasks pinned for today.';
  const allEmptyText = p.hasSearch
    ? 'No matching tasks for this search.'
    : p.totalTasksCount === 0
      ? 'No tasks added yet.'
      : 'No tasks match the current filter.';

  return (
    <div className="coupled-row" data-coupled-row="tasks" data-testid="tasks-panels-container" style={{ gridTemplateColumns: `minmax(0, ${p.rToday.pct.toFixed(1)}fr) minmax(0, ${p.rAll.pct.toFixed(1)}fr)` }}>
      <section className="panel fluid-panel" data-panel-key="panel-today" data-width-pct={Math.round(p.rToday.pct)} style={{ height: Math.round(p.rToday.h) }} data-testid="panel-today-tasks">
        <div className="panel-header" style={{ paddingBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontSize: 13.5, fontWeight: 600 }}>Today's tasks</h2>
            <span className="font-mono" style={{ fontSize: 11.5, color: '#B0B0BB' }} data-testid="today-count">{p.todays.length}</span>
            <CompletionRing completed={todayDone} total={p.todays.length} />
            <span className="badge font-mono transient-size-badge" style={{ fontSize: 10 }} data-size-badge="panel-today" data-testid="size-badge-panel-today">{badge(p.rToday)}</span>
          </div>
          <FilterBar prefix="today" sections={p.sections} linkFilter={p.todayLink} status={p.todayStatus} onLink={p.onTodayLink} onStatus={p.onTodayStatus} onAddTask={() => p.onAddTask(true)} onExpand={() => p.onExpand('today')} />
        </div>
        <div className="panel-body panel-scroll">
          {p.todays.length === 0 ? <div style={{ padding: 20, textAlign: 'center', color: '#B0B0BB' }}>{todayEmptyText}</div> : p.todays.map(row)}
        </div>
        <ResizeHandles panelKey="panel-today" />
      </section>

      <section className="panel fluid-panel" data-panel-key="panel-all-tasks" data-width-pct={Math.round(p.rAll.pct)} style={{ height: Math.round(p.rAll.h) }} data-testid="panel-all-tasks">
        <div className="panel-header" style={{ paddingBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontSize: 13.5, fontWeight: 600 }}>All tasks</h2>
            <span className="font-mono" style={{ fontSize: 11.5, color: '#B0B0BB' }} data-testid="all-count">{p.allFiltered.length}</span>
            <span className="badge font-mono transient-size-badge" style={{ fontSize: 10 }} data-size-badge="panel-all-tasks" data-testid="size-badge-panel-all-tasks">{badge(p.rAll)}</span>
          </div>
          <FilterBar prefix="all" sections={p.sections} linkFilter={p.allLink} status={p.allStatus} onLink={p.onAllLink} onStatus={p.onAllStatus} onAddTask={() => p.onAddTask(false)} onExpand={() => p.onExpand('all-tasks')} />
        </div>
        <div className="panel-body panel-scroll">
          {p.allFiltered.length === 0 ? <div style={{ padding: 28, textAlign: 'center', color: '#B0B0BB' }}>{allEmptyText}</div> : p.allFiltered.map(row)}
        </div>
        <ResizeHandles panelKey="panel-all-tasks" />
      </section>
    </div>
  );
};
