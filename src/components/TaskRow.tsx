import React from 'react';
import type { CustomSection, SectionItem, Task } from '../types/workspace';
import { isTaskOverdue, normalizeDateForInput, resolveSectionColor } from '../data/workspaceHelpers';

interface TaskRowProps {
  task: Task;
  sections: CustomSection[];
  items: SectionItem[];
  sectionById?: Map<string, CustomSection>;
  itemById?: Map<string, SectionItem>;
  onInspect: (taskId: string) => void;
  onToggleDone: (taskId: string) => void;
  onToggleToday: (taskId: string) => void;
}

const PRIO_COLOR: Record<string, string> = { urgent: '#EF4444', high: '#FF5A36', medium: '#F59E0B', low: '#10B981' };

export const TaskRow: React.FC<TaskRowProps> = React.memo(({ task, sections, items, sectionById, itemById, onInspect, onToggleDone, onToggleToday }) => {
  const badges = Object.entries(task.links || {})
    .map(([secId, itId]) => {
      const sec = sectionById ? sectionById.get(secId) : sections.find((s) => s.id === secId);
      const it = itemById ? itemById.get(itId) : items.find((x) => x.id === itId);
      if (!sec || !it) return null;
      return { key: `${secId}:${itId}`, sec, it };
    })
    .filter((x): x is { key: string; sec: CustomSection; it: SectionItem } => x !== null);

  const cls = ['task-row', task.priority === 'urgent' ? 'urgent-prio' : task.priority === 'high' ? 'high-prio' : ''].filter(Boolean).join(' ');
  const deadline = normalizeDateForInput(task.dueDate);
  const overdue = isTaskOverdue(deadline, task.completed);
  const hot = task.priority === 'urgent' || task.priority === 'high';

  return (
    <div
      className={cls}
      role="button"
      tabIndex={0}
      aria-label={`Inspect task ${task.title}`}
      onClick={() => onInspect(task.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onInspect(task.id);
        }
      }}
      data-testid={`task-row-${task.id}`}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
        <button
          type="button"
          className="task-check-btn"
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone(task.id);
          }}
          data-testid={`toggle-task-${task.id}`}
          title={task.completed ? 'Mark incomplete' : 'Mark complete'}
          aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
          aria-pressed={task.completed}
          style={{
            background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}
        >
          <span
            className="task-check-box"
            style={{
              width: 18, height: 18, borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              border: task.completed ? 'none' : '1px solid rgba(255,255,255,0.28)', background: task.completed ? '#10B981' : 'transparent', color: '#050506', fontSize: 10, fontWeight: 900,
            }}
          >
            {task.completed ? '✓' : ''}
          </span>
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <p
              style={{
                fontSize: 12.5, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                ...(task.completed ? { textDecoration: 'line-through', color: 'rgba(176,176,187,0.55)' } : { color: '#F3F3F5' }),
              }}
            >
              {task.title}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginTop: 2, fontSize: 11, color: '#B0B0BB' }} data-testid={`task-meta-fields-${task.id}`}>
            {badges.length > 0 ? (
              badges.map((b, i) => (
                <React.Fragment key={b.key}>
                  {i > 0 && <span style={{ opacity: 0.35 }}>•</span>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: 210, minWidth: 0 }} data-testid="task-link-chip" title={`${b.sec.title}: ${b.it.title}`}>
                    <span style={{ width: 6, height: 6, borderRadius: 999, background: resolveSectionColor(b.it.accentColor || b.sec.accentColor), flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                      <span style={{ color: '#B0B0BB' }}>{b.sec.title}: </span>
                      <span style={{ color: '#F3F3F5', fontWeight: 500 }}>{b.it.title}</span>
                    </span>
                  </span>
                </React.Fragment>
              ))
            ) : (
              <span style={{ color: 'rgba(176,176,187,0.55)' }}>Independent</span>
            )}
            <span style={{ opacity: 0.3 }}>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textTransform: 'capitalize', ...(hot ? { color: '#FCA5A5', fontWeight: 600 } : {}) }} data-testid={`task-prio-${task.id}`}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: PRIO_COLOR[task.priority] }} />
              {task.priority}
            </span>
            <span style={{ opacity: 0.3 }}>•</span>
            <span className="font-mono" data-testid={`task-eta-${task.id}`}>{task.estimate}</span>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }} data-testid={`task-star-deadline-cluster-${task.id}`}>
        <span
          className="font-mono"
          style={{
            fontSize: 11,
            color: overdue ? '#FCA5A5' : deadline ? '#A7F3D0' : 'rgba(176,176,187,0.5)',
            fontWeight: overdue ? 600 : 400,
          }}
          data-testid={`task-duedate-${task.id}`}
          data-overdue={overdue ? 'true' : 'false'}
          title={overdue ? 'Overdue deadline' : undefined}
        >
          {overdue ? `Overdue · ${deadline}` : deadline || 'No deadline'}
        </span>
        <button
          type="button"
          className="task-star-btn"
          onClick={(e) => {
            e.stopPropagation();
            onToggleToday(task.id);
          }}
          data-testid={`star-task-${task.id}`}
          title={task.isToday ? 'Remove from Today' : 'Pin to Today'}
          aria-label={task.isToday ? `Remove "${task.title}" from Today` : `Pin "${task.title}" to Today`}
          aria-pressed={task.isToday}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 14, color: task.isToday ? '#F59E0B' : 'rgba(176,176,187,0.4)' }}
        >
          ★
        </button>
      </div>
    </div>
  );
});
