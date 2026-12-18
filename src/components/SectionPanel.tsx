import React from 'react';
import type { CustomSection, FluidRect, SectionItem, Task } from '../types/workspace';
import { ItemTile } from './ItemTile';
import { TaskRow } from './TaskRow';
import { getSortedTasksForSection, hexToRgba, resolveSectionColor } from '../data/workspaceHelpers';

export const ResizeHandles: React.FC<{ panelKey: string }> = React.memo(({ panelKey }) => (
  <>
    <div className="resize-handle-r" data-fluid-resize="r" data-panel-key={panelKey} title="Drag to resize width (neighbor adjusts)" />
    <div className="resize-handle-b" data-fluid-resize="b" data-panel-key={panelKey} title="Drag to resize height" />
    <div className="resize-handle-br" data-fluid-resize="br" data-panel-key={panelKey} data-testid={`resize-handle-${panelKey}`} title="Drag to resize section">◢</div>
  </>
));

interface SectionPanelProps {
  section: CustomSection;
  items: SectionItem[];
  allItems: SectionItem[];
  allSections: CustomSection[];
  tasks: Task[];
  filteredTasksForSection?: Task[];
  hasSearch?: boolean;
  sectionById?: Map<string, CustomSection>;
  itemById?: Map<string, SectionItem>;
  sortedTasksByItem?: Map<string, Task[]>;
  sortedTasksBySection?: Map<string, Task[]>;
  rect: FluidRect;
  shownPct: number;
  viewMode: 'items' | 'tasks';
  tasksEnabled: boolean;
  focusedSingle: boolean;
  onFlip: (sectionId: string) => void;
  onAdd: (sectionId: string) => void;
  onAddLinkedTask: (sectionId: string) => void;
  onSettings: (sectionId: string) => void;
  onDelete: (sectionId: string) => void;
  onExpand: (sectionId: string) => void;
  onInspectItem: (sectionId: string, itemId: string) => void;
  onInspectTask: (taskId: string) => void;
  onToggleDone: (taskId: string) => void;
  onToggleToday: (taskId: string) => void;
}

export const SectionPanel: React.FC<SectionPanelProps> = React.memo((p) => {
  const { section, items, tasks, rect, viewMode, hasSearch = false } = p;
  const secTasks = p.filteredTasksForSection
    ? p.filteredTasksForSection
    : p.sortedTasksBySection
      ? p.sortedTasksBySection.get(section.id) ?? []
      : getSortedTasksForSection(tasks, section.id);
  const secColor = resolveSectionColor(section);
  const tasksView = viewMode === 'tasks';
  const lower = section.title.toLowerCase();

  return (
    <section
      className="panel fluid-panel"
      data-panel-key={section.id}
      data-drop-section={section.id}
      data-section-color={secColor}
      data-width-pct={Math.round(p.shownPct)}
      data-testid={`section-panel-${section.id}`}
      style={{
        height: Math.round(rect.h),
        borderColor: hexToRgba(secColor, 0.46),
        boxShadow: `0 0 24px -4px ${hexToRgba(secColor, 0.26)}, inset 0 1px 0 0 ${hexToRgba(secColor, 0.35)}`,
      }}
    >
      <div
        className="panel-header"
        style={{ background: `linear-gradient(90deg, ${hexToRgba(secColor, 0.15)} 0%, transparent 75%)`, margin: '-8px -10px 0 -10px', padding: '8px 10px 6px 10px', borderTopLeftRadius: 9, borderTopRightRadius: 9 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: '1 1 120px' }}>
          <span className="section-drag-grip" draggable data-drag-section={section.id} data-testid={`drag-section-${section.id}`} title="Drag and drop onto another section to exchange grid placement">⠿</span>
          <span style={{ width: 9, height: 9, borderRadius: 999, background: secColor, boxShadow: `0 0 8px ${secColor}`, flexShrink: 0 }} data-testid={`section-color-dot-${section.id}`} />
          <h2 style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, color: '#F3F3F5' }} title={section.title}>{section.title}</h2>
          <span className="font-mono" style={{ fontSize: 11, color: '#B0B0BB', flexShrink: 0 }} data-testid={`section-item-count-${section.id}`}>{items.length}</span>
          <span className="badge font-mono transient-size-badge" style={{ fontSize: 10 }} data-size-badge={section.id} data-testid={`size-badge-${section.id}`}>
            {`↔ ${Math.round(p.shownPct)}% · ↕ ${Math.round(rect.h)}px`}
          </span>
        </div>
        <div className="panel-header-actions" style={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            type="button"
            className="btn-ghost"
            style={{
              fontSize: 11, padding: '3px 7px',
              border: `1px solid ${tasksView ? '#F59E0B' : 'rgba(255,255,255,0.12)'}`,
              background: tasksView ? 'rgba(245,158,11,0.16)' : 'rgba(255,255,255,0.03)',
              color: tasksView ? '#FDE68A' : '#B0B0BB',
            }}
            onClick={() => p.onFlip(section.id)}
            data-testid={`flip-section-tasks-${section.id}`}
            title={`Flip between ${section.title} items and all tasks linked to ${section.title}`}
          >
            {tasksView ? `▦ Items (${items.length})` : `☑ Tasks (${secTasks.length})`}
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ color: '#F3F3F5', fontWeight: 600, maxWidth: 140, minWidth: 0 }}
            onClick={() => p.onAdd(section.id)}
            data-testid={`add-item-${section.id}`}
            title={`Add ${section.singularLabel}`}
          >
            <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
              + Add {section.singularLabel}
            </span>
          </button>
          <button type="button" className="btn-ghost" style={{ color: '#FDE68A' }} onClick={() => p.onSettings(section.id)} data-testid={`customize-section-${section.id}`} title="Open Section Settings" aria-label={`Settings for ${section.title}`}>
            ⚙ Settings
          </button>
          <button type="button" className="btn-ghost" style={{ color: '#FCA5A5' }} onClick={() => p.onDelete(section.id)} data-testid={`panel-delete-section-${section.id}`} title="Delete this section" aria-label={`Delete ${section.title}`}>
            🗑
          </button>
          <button type="button" className="btn-ghost" onClick={() => p.onExpand(section.id)} data-testid={`expand-section-${section.id}`} title="Open complete view" aria-label={`Expand ${section.title}`}>
            ⤢
          </button>
        </div>
      </div>
      <div className="panel-body panel-scroll" style={{ maxHeight: '100%' }}>
        {tasksView ? (
          <div data-testid={`section-tasks-view-${section.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, padding: '3px 6px 6px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 10.5, color: '#FDE68A' }}>
              <span className="font-mono">ALL TASKS LINKED TO {section.title.toUpperCase()} ({secTasks.length})</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="font-mono" style={{ color: '#A7F3D0' }}>Sorted by Closest Deadline ↑</span>
                <button type="button" className="btn-ghost" style={{ color: '#F3F3F5', fontWeight: 600, padding: '2px 6px', fontSize: 11 }} onClick={() => p.onAddLinkedTask(section.id)} data-testid={`add-linked-task-${section.id}`}>
                  + Add Task
                </button>
              </div>
            </div>
            {secTasks.length === 0 ? (
              <div style={{ padding: '22px 12px', textAlign: 'center', color: '#B0B0BB' }}>
                <p>{hasSearch ? `No matching tasks linked to ${section.title}.` : `No tasks linked to any item in ${section.title} yet.`}</p>
              </div>
            ) : (
              secTasks.map((t) => (
                <TaskRow key={t.id} task={t} sections={p.allSections} items={p.allItems} sectionById={p.sectionById} itemById={p.itemById} onInspect={p.onInspectTask} onToggleDone={p.onToggleDone} onToggleToday={p.onToggleToday} />
              ))
            )}
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: '26px 12px', textAlign: 'center', color: '#B0B0BB' }}>
            <p>{hasSearch ? `No matching ${lower} found.` : `No ${lower} added yet.`}</p>
            {!hasSearch && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn-ghost" style={{ color: '#F3F3F5' }} onClick={() => p.onAdd(section.id)}>
                  + Add {section.singularLabel}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className={p.focusedSingle ? 'tile-grid cols-3' : 'tile-grid'}>
            {items.map((it) => (
              <ItemTile
                key={it.id}
                section={section}
                item={it}
                linkedTasks={p.sortedTasksByItem ? p.sortedTasksByItem.get(`${section.id}:${it.id}`) ?? [] : undefined}
                tasks={tasks}
                tasksEnabled={p.tasksEnabled}
                tall={p.focusedSingle}
                onInspect={p.onInspectItem}
              />
            ))}
          </div>
        )}
      </div>
      <ResizeHandles panelKey={section.id} />
    </section>
  );
});
