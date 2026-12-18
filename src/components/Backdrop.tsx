import React, { useEffect, useRef } from 'react';

interface Props {
  className: string;
  testId?: string;
  /** Called only for a click that both started and ended on the backdrop itself. */
  onOutsideClick?: () => void;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const getVisibleFocusables = (el: HTMLElement): HTMLElement[] =>
  Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (node) => node.offsetParent !== null || node.getClientRects().length > 0
  );

/**
 * Overlay that ignores drags which start inside a dialog (for example text selection)
 * and end outside, moves initial focus inside on mount, restores focus on unmount,
 * and traps keyboard Tab focus inside the topmost active modal.
 */
export const Backdrop: React.FC<Props> = ({ className, testId, onOutsideClick, children }) => {
  const downOnSelf = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    // Move focus into the dialog on mount if a child effect didn't already focus inside it.
    const activeNow = document.activeElement as HTMLElement | null;
    if (!activeNow || !el.contains(activeNow)) {
      const focusables = getVisibleFocusables(el);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      // Only the topmost mounted focus-trap backdrop handles Tab cycling.
      const traps = document.querySelectorAll('[data-focus-trap="true"]');
      if (traps.length > 0 && traps[traps.length - 1] !== el) return;

      const focusables = getVisibleFocusables(el);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !el.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={className}
      data-testid={testId}
      data-focus-trap="true"
      onMouseDown={(e) => {
        downOnSelf.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && downOnSelf.current) onOutsideClick?.();
        downOnSelf.current = false;
      }}
    >
      {children}
    </div>
  );
};
