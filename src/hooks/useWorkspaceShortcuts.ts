import { useEffect, useRef } from 'react';

interface ShortcutHandlers {
  onEscape: () => boolean;
  onEnter: (el: HTMLElement | null) => boolean;
  onSearch?: () => boolean;
  onNewTask?: () => boolean;
}

const isEditableTarget = (el: HTMLElement | null): boolean => {
  if (!el) return false;
  const tag = el.tagName ? el.tagName.toLowerCase() : '';
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
};

/**
 * Registers a single document-level keyboard shortcut listener (Escape, Enter,
 * `/` for global search, and `n` for Quick Add Task) while keeping handler
 * closures fresh via ref (zero re-subscriptions on render).
 */
export function useWorkspaceShortcuts(handlers: ShortcutHandlers): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === 'Escape') {
        if (ref.current.onEscape()) e.preventDefault();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !isEditableTarget(el)) {
        if (e.key === '/' && ref.current.onSearch?.()) {
          e.preventDefault();
          return;
        }
        if ((e.key === 'n' || e.key === 'N') && ref.current.onNewTask?.()) {
          e.preventDefault();
          return;
        }
      }
      if (e.key !== 'Enter') return;
      const tag = el && el.tagName ? el.tagName.toLowerCase() : '';
      if (tag === 'textarea' && !e.ctrlKey && !e.metaKey) return;
      if (tag === 'button' || tag === 'a') return;
      if (el && el.getAttribute('data-no-enter-submit') === 'true') return;
      if (ref.current.onEnter(el)) e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
