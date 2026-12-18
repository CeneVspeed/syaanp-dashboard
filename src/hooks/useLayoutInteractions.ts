import { useEffect, useRef } from 'react';
import type { FluidRect } from '../types/workspace';
import { MAX_H, MIN_H, MIN_PCT, MIN_SOLO_PCT, getRect } from '../data/layout';

interface Options {
  rects: Record<string, FluidRect>;
  /** Called once when a resize ends, with the final geometry. */
  onCommitRects: (next: Record<string, FluidRect>) => void;
  /** Resize partner of a panel in the current layout. */
  getSibling: (panelKey: string) => string | null;
  /** Effective widths currently shown for the panel (accounts for row normalisation). */
  getShownPct: (panelKey: string) => number | null;
  onExchange: (sourceId: string, targetId: string) => void;
}

const q = (key: string) => document.querySelector<HTMLElement>(`[data-panel-key="${CSS.escape(key)}"]`);
const clearDragClasses = () =>
  document.querySelectorAll('.panel.dragging-section, .panel.drop-target-active').forEach((el) => {
    el.classList.remove('dragging-section');
    el.classList.remove('drop-target-active');
  });

/**
 * Document-level PointerEvent and HTML5 drag handling for resizing (right /
 * bottom / corner handles with a coupled partner panel) and for exchanging
 * section placement by dragging the ⠿ grip. Supports mouse, touch, and stylus;
 * mutates DOM geometry directly during drag and commits to React state once on up.
 */
export function useLayoutInteractions(options: Options): void {
  const opts = useRef(options);
  opts.current = options;

  useEffect(() => {
    let nativeDragId: string | null = null;
    let pointerDragId: string | null = null;
    let pointerDropId: string | null = null;
    let activePointerId: number | null = null;
    let resize: {
      mode: string;
      key: string;
      rowEl: HTMLElement | null;
      rowWidth: number;
      startX: number;
      startY: number;
      geometry: Record<string, FluidRect>;
      origPct: number;
      origSiblingPct: number;
      sibling: string | null;
      origH: number;
    } | null = null;

    const onDragStart = (e: DragEvent) => {
      const grip = (e.target as HTMLElement | null)?.closest?.('[data-drag-section]');
      if (!grip) return;
      const id = grip.getAttribute('data-drag-section');
      if (!id) return;
      nativeDragId = id;
      pointerDragId = null; // native drag-and-drop took over from the pointer fallback
      pointerDropId = null;
      activePointerId = null;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try {
          e.dataTransfer.setData('text/plain', id);
        } catch {
          /* ignore */
        }
      }
      q(id)?.classList.add('dragging-section');
    };
    const onDragOver = (e: DragEvent) => {
      if (!nativeDragId) return;
      const panel = (e.target as HTMLElement | null)?.closest?.('[data-drop-section]');
      if (!panel) return;
      const target = panel.getAttribute('data-drop-section');
      if (target && target !== nativeDragId) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        document.querySelectorAll('.panel.drop-target-active').forEach((el) => el !== panel && el.classList.remove('drop-target-active'));
        panel.classList.add('drop-target-active');
      }
    };
    const onDragLeave = (e: DragEvent) => {
      const panel = (e.target as HTMLElement | null)?.closest?.('[data-drop-section]');
      if (panel && !panel.contains(e.relatedTarget as Node | null)) panel.classList.remove('drop-target-active');
    };
    const onDrop = (e: DragEvent) => {
      if (!nativeDragId) return;
      const panel = (e.target as HTMLElement | null)?.closest?.('[data-drop-section]');
      const target = panel ? panel.getAttribute('data-drop-section') : null;
      const source = nativeDragId;
      nativeDragId = null;
      clearDragClasses();
      if (source && target && source !== target) {
        e.preventDefault();
        opts.current.onExchange(source, target);
      }
    };
    const onDragEnd = () => {
      nativeDragId = null;
      clearDragClasses();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const el = e.target as HTMLElement | null;
      const grip = el?.closest?.('[data-drag-section]');
      if (grip) {
        const id = grip.getAttribute('data-drag-section');
        if (id) {
          pointerDragId = id;
          pointerDropId = null;
          activePointerId = e.pointerId;
          q(id)?.classList.add('dragging-section');
        }
        return;
      }
      const handle = el?.closest?.('[data-fluid-resize]');
      if (!handle) return;
      e.preventDefault();
      e.stopPropagation();
      activePointerId = e.pointerId;
      const key = handle.getAttribute('data-panel-key') || '';
      const isTask = key === 'panel-today' || key === 'panel-all-tasks';
      const panelEl = q(key);
      const rowEl = panelEl ? (panelEl.closest('.coupled-row') as HTMLElement | null) : null;
      const sibling = opts.current.getSibling(key);
      const geometry: Record<string, FluidRect> = {};
      const keys = rowEl
        ? Array.from(rowEl.querySelectorAll(':scope > section.panel')).map((c) => c.getAttribute('data-panel-key') || '')
        : [key];
      keys.forEach((k) => {
        const base = getRect(opts.current.rects, k, k === 'panel-today' || k === 'panel-all-tasks');
        const shown = opts.current.getShownPct(k);
        geometry[k] = { ...base, pct: shown ?? base.pct };
      });
      if (!geometry[key]) geometry[key] = { ...getRect(opts.current.rects, key, isTask) };
      panelEl?.classList.add('active-manip', 'is-resizing');
      if (sibling) q(sibling)?.classList.add('is-resizing');
      resize = {
        mode: handle.getAttribute('data-fluid-resize') || 'br',
        key,
        rowEl,
        rowWidth: rowEl && rowEl.clientWidth > 200 ? rowEl.clientWidth : 1380,
        startX: e.clientX,
        startY: e.clientY,
        geometry,
        origPct: geometry[key].pct,
        origSiblingPct: sibling && geometry[sibling] ? geometry[sibling].pct : 100 - geometry[key].pct,
        sibling,
        origH: geometry[key].h,
      };
    };

    const paint = (r: NonNullable<typeof resize>) => {
      const keys = Object.keys(r.geometry);
      if (r.rowEl && r.mode !== 'b') {
        const kids = Array.from(r.rowEl.querySelectorAll(':scope > section.panel'));
        if (kids.length >= 2) {
          r.rowEl.style.gridTemplateColumns = kids
            .map((c) => `minmax(0, ${(r.geometry[c.getAttribute('data-panel-key') || '']?.pct ?? 100 / kids.length).toFixed(1)}fr)`)
            .join(' ');
        } else if (kids.length === 1) {
          r.rowEl.style.gridTemplateColumns = `minmax(0, ${r.geometry[r.key].pct.toFixed(1)}%)`;
        }
      }
      keys.forEach((k) => {
        const g = r.geometry[k];
        const p = q(k);
        if (!p || !g) return;
        p.style.height = `${Math.round(g.h)}px`;
        p.setAttribute('data-width-pct', String(Math.round(g.pct)));
        const badge = p.querySelector(`[data-size-badge="${CSS.escape(k)}"]`);
        if (badge) badge.textContent = `↔ ${Math.round(g.pct)}% · ↕ ${Math.round(g.h)}px`;
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      if (pointerDragId) {
        const under = document.elementFromPoint(e.clientX, e.clientY);
        const panel = under ? under.closest('[data-drop-section]') : null;
        const target = panel ? panel.getAttribute('data-drop-section') : null;
        document.querySelectorAll('.panel.drop-target-active').forEach((el) => el.classList.remove('drop-target-active'));
        if (target && target !== pointerDragId && panel) {
          panel.classList.add('drop-target-active');
          pointerDropId = target;
        } else pointerDropId = null;
        return;
      }
      if (!resize) return;
      const r = resize;
      const g = r.geometry[r.key];
      const dx = e.clientX - r.startX;
      const dy = e.clientY - r.startY;
      if (r.mode === 'r' || r.mode === 'br') {
        const delta = (dx / r.rowWidth) * 100;
        if (r.sibling && r.geometry[r.sibling]) {
          const total = r.origPct + r.origSiblingPct;
          const next = Math.max(MIN_PCT, Math.min(Math.max(MIN_PCT, total - MIN_PCT), r.origPct + delta));
          g.pct = next;
          r.geometry[r.sibling].pct = total - next;
        } else {
          const next = Math.max(MIN_SOLO_PCT, Math.min(100, r.origPct + delta));
          g.pct = next;
          g.soloPct = next;
        }
      }
      if (r.mode === 'b' || r.mode === 'br') {
        const h = Math.max(MIN_H, Math.min(MAX_H, r.origH + dy));
        Object.values(r.geometry).forEach((x) => {
          x.h = h;
        });
      }
      paint(r);
    };

    const finishPointer = (e: PointerEvent, commit: boolean) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      activePointerId = null;
      if (pointerDragId) {
        const src = pointerDragId;
        const dst = pointerDropId;
        pointerDragId = null;
        pointerDropId = null;
        clearDragClasses();
        if (commit && src && dst && src !== dst) opts.current.onExchange(src, dst);
        return;
      }
      if (!resize) return;
      const r = resize;
      resize = null;
      document.querySelectorAll('.panel.is-resizing, .panel.active-manip').forEach((el) => el.classList.remove('is-resizing', 'active-manip'));
      if (commit) opts.current.onCommitRects({ ...opts.current.rects, ...r.geometry });
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, true);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, false);

    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    document.addEventListener('dragend', onDragEnd);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
    return () => {
      document.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('dragleave', onDragLeave);
      document.removeEventListener('drop', onDrop);
      document.removeEventListener('dragend', onDragEnd);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);
}
