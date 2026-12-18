import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CustomSection, SectionItem, Task } from '../types/workspace';
import { ItemIconBadge } from './ItemIconBadge';
import { getStatusPillStyle } from '../data/itemIcons';
import { getEffectiveShortNote, getSortedTasksForItem, hexToRgba, isTaskOverdue, resolveSectionColor } from '../data/workspaceHelpers';

interface ItemTileProps {
  section: CustomSection;
  item: SectionItem;
  tasks?: Task[];
  linkedTasks?: Task[];
  tasksEnabled: boolean;
  tall?: boolean;
  onInspect: (sectionId: string, itemId: string) => void;
}

interface PopoverPos {
  top: number;
  left: number;
  width: number;
  minHeight: number;
}

const fmtValue = (v: unknown, type?: string): string => {
  const s = Array.isArray(v) ? v.join(', ') : String(v ?? '');
  if (type === 'url') return s.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  return s;
};

export const ItemTile: React.FC<ItemTileProps> = React.memo(({ section, item, tasks, linkedTasks, tasksEnabled, tall = false, onInspect }) => {
  const [hovered, setHovered] = useState(false);
  const [pos, setPos] = useState<PopoverPos | null>(null);
  const tileRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const sorted = linkedTasks ?? getSortedTasksForItem(tasks ?? [], section.id, item.id);
  const done = sorted.filter((t) => t.completed).length;
  const pct = sorted.length > 0 ? Math.round((done / sorted.length) * 100) : 0;
  const cardFields = (section.fields || []).filter((f) => f.showOnCard && f.type !== 'list');
  const secColor = resolveSectionColor(section);
  const accent = resolveSectionColor(item.accentColor || secColor);
  const shortNote = getEffectiveShortNote(section, item);

  // Promote the Status select field (if shown on card and non-empty) into a sleek header pill.
  const statusField = cardFields.find(
    (f) => f.type === 'select' && (f.key.toLowerCase() === 'status' || /status/i.test(f.label))
  );
  const rawStatus = statusField && item.values ? item.values[statusField.key] : undefined;
  const statusText = typeof rawStatus === 'string' && rawStatus.trim() !== '' ? rawStatus.trim() : '';

  const computePos = useCallback((): PopoverPos | null => {
    const el = tileRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const pad = 16;
    const width = Math.min(356, Math.max(240, window.innerWidth - pad * 2));
    const left = Math.max(pad, Math.min(rect.left, window.innerWidth - width - pad));
    const minHeight = Math.max(110, Math.round(rect.height));
    const top = Math.max(pad, Math.min(rect.top, window.innerHeight - minHeight - pad));
    return { top, left, width, minHeight };
  }, []);

  const showHover = useCallback(() => {
    const next = computePos();
    if (next) setPos(next);
    setHovered(true);
  }, [computePos]);

  const hideHover = useCallback(() => {
    setHovered(false);
  }, []);

  // Clamp bottom edge against actual rendered popover height so long task lists never clip off-screen.
  useLayoutEffect(() => {
    if (!hovered || !popoverRef.current || !pos) return;
    const h = popoverRef.current.getBoundingClientRect().height;
    const pad = 16;
    if (pos.top + h > window.innerHeight - pad) {
      const clampedTop = Math.max(pad, window.innerHeight - h - pad);
      if (Math.abs(clampedTop - pos.top) > 1) {
        setPos((prev) => (prev ? { ...prev, top: clampedTop } : prev));
      }
    }
  }, [hovered, pos, sorted.length]);

  // Dismiss floating portal if the page or any panel scrolls or resizes.
  useEffect(() => {
    if (!hovered) return;
    const dismiss = () => setHovered(false);
    window.addEventListener('scroll', dismiss, { capture: true, passive: true });
    window.addEventListener('resize', dismiss, { passive: true });
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [hovered]);

  const metaRows = cardFields
    .filter((f) => !(statusText && statusField && f.id === statusField.id))
    .slice(0, 3)
    .map((f) => {
      const val = item.values ? item.values[f.key] : undefined;
      if (val === undefined || val === '') return null;
      return (
        <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11, color: '#B0B0BB', marginTop: 3 }} data-testid={`card-field-${item.id}-${f.key}`}>
          <span style={{ color: 'rgba(176,176,187,0.72)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.label}</span>
          <span style={{ color: f.type === 'url' ? '#93C5FD' : '#F3F3F5', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '68%' }}>{fmtValue(val, f.type)}</span>
        </div>
      );
    })
    .filter(Boolean);

  return (
    <div
      ref={tileRef}
      className="item-tile"
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${item.title}`}
      onClick={() => {
        setHovered(false);
        onInspect(section.id, item.id);
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setHovered(false);
          onInspect(section.id, item.id);
        }
      }}
      onMouseEnter={showHover}
      onMouseLeave={hideHover}
      onFocus={showHover}
      onBlur={hideHover}
      data-testid={`item-tile-${item.id}`}
      style={{
        borderColor: hexToRgba(secColor, 0.24),
        background: section.showCover
          ? `linear-gradient(180deg, ${hexToRgba(accent, 0.08)} 0%, #0C0C0F 44%)`
          : undefined,
      }}
    >
      {section.showCover && (
        <div
          className="item-tile-accent-bar"
          aria-hidden="true"
          style={{
            background: `linear-gradient(90deg, ${accent}, ${hexToRgba(accent, 0.72)})`,
            boxShadow: `0 0 12px ${hexToRgba(accent, 0.65)}`,
          }}
        />
      )}

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            {section.showCover && <ItemIconBadge item={item} section={section} accent={accent} size={tall ? 34 : 30} />}
            <h3 style={{ fontSize: 13, fontWeight: 600, color: '#F3F3F5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }} title={item.title}>
              {item.title}
            </h3>
          </div>
          {statusText ? (
            <span
              className="item-status-pill"
              data-testid={`card-status-pill-${item.id}`}
              style={getStatusPillStyle(statusText, accent)}
              title={`Status: ${statusText}`}
            >
              {statusText}
            </span>
          ) : (
            <span style={{ width: 7, height: 7, borderRadius: 999, background: accent, flexShrink: 0 }} />
          )}
        </div>
        <div style={{ marginTop: 8 }}>
          {metaRows.length > 0 ? metaRows : <p style={{ fontSize: 11, color: 'rgba(176,176,187,0.55)', marginTop: 2 }}>Click to view or edit details</p>}
        </div>
      </div>

      {tasksEnabled && (
        <div style={{ marginTop: 10 }}>
          <div
            className="item-task-progress-track"
            data-testid={`card-progress-bar-${item.id}`}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${done} of ${sorted.length} linked tasks done`}
            style={{ background: hexToRgba(accent, 0.16) }}
          >
            <div
              className="item-task-progress-fill"
              style={{
                width: `${pct}%`,
                background: `linear-gradient(90deg, ${accent}, #60A5FA)`,
                boxShadow: pct > 0 ? `0 0 8px ${hexToRgba(accent, 0.65)}` : 'none',
              }}
            />
          </div>
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10.5, color: '#B0B0BB' }}>
            <span>{sorted.length} linked {sorted.length === 1 ? 'task' : 'tasks'}</span>
            <span className="font-mono" style={{ color: '#F3F3F5' }}>{done}/{sorted.length} done</span>
          </div>
        </div>
      )}

      {/* Dual hover boxes portaled to document.body on top layer with viewport clamping */}
      {hovered &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            className="item-hover-split"
            data-testid={`item-hover-boxes-${item.id}`}
            style={{ top: pos.top, left: pos.left, width: pos.width, minHeight: pos.minHeight }}
          >
            <div className="hover-box hover-box-left" data-testid={`hover-left-note-${item.id}`}>
              <div className="hover-box-header">
                <span className="font-mono" style={{ color: '#FDE68A', fontWeight: 600, whiteSpace: 'nowrap' }}>Short Note</span>
                <span className="font-mono" style={{ fontSize: 9, color: '#B0B0BB', whiteSpace: 'nowrap', flexShrink: 0 }} data-testid={`hover-note-mode-${item.id}`}>
                  {item.syncShortNoteWithMain ? 'Synced' : 'Hover'} · {shortNote.length}/150
                </span>
              </div>
              <p className="hover-note-text" data-testid={`hover-note-text-${item.id}`}>
                {shortNote || 'No hover short note yet. Click to add a ≤150 char note.'}
              </p>
            </div>
            <div className="hover-box hover-box-right" data-testid={`hover-right-tasks-${item.id}`}>
              <div className="hover-box-header">
                <span className="font-mono" style={{ color: '#A7F3D0', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Tasks ({sorted.length})</span>
                <span className="font-mono" style={{ fontSize: 9, color: '#B0B0BB', whiteSpace: 'nowrap', flexShrink: 0 }}>Due ↑</span>
              </div>
              {sorted.length === 0 ? (
                <p style={{ fontSize: 10.5, color: 'rgba(176,176,187,0.65)', marginTop: 2 }}>No tasks linked to this item.</p>
              ) : (
                <div className="hover-task-list">
                  {sorted.map((t, idx) => {
                    const overdue = isTaskOverdue(t.dueDate, t.completed);
                    return (
                      <div key={t.id} className="hover-task-item" data-testid={`hover-task-row-${item.id}-${idx}`} data-task-id={t.id}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1, ...(t.completed ? { textDecoration: 'line-through', opacity: 0.6 } : {}) }}>{t.title}</span>
                        <span className="font-mono" style={{ fontSize: 9.5, color: overdue ? '#FCA5A5' : t.dueDate ? '#A7F3D0' : '#B0B0BB', flexShrink: 0 }} data-testid={`hover-task-deadline-${item.id}-${idx}`}>
                          {overdue ? `Overdue · ${t.dueDate}` : t.dueDate || 'No deadline'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
});
