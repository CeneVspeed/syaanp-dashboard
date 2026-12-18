import React from 'react';

interface Props {
  onAddSection: () => void;
  onAddItem: () => void;
  onAddTask: () => void;
}

/**
 * Quick Add split navigation menu. Hovering the menu or clicking/tapping the chevron
 * opens Add Section, Add Item, and Add Task; clicking "+ Quick Add" goes straight to Add Task.
 * Closes cleanly on blur, Escape, or mouse leave.
 */
export const QuickAddNavMenu: React.FC<Props> = ({ onAddSection, onAddItem, onAddTask }) => {
  const [open, setOpen] = React.useState(false);
  const openedByHover = React.useRef(false);
  const close = (fn: () => void) => () => {
    openedByHover.current = false;
    setOpen(false);
    fn();
  };
  return (
    <nav
      className={`shadcn-nav-menu ${open ? 'is-open' : ''}`}
      data-testid="quick-add-nav-menu"
      aria-label="Quick Add Navigation"
      onMouseEnter={() => {
        if (!open) openedByHover.current = true;
        setOpen(true);
      }}
      onMouseLeave={() => {
        openedByHover.current = false;
        setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          openedByHover.current = false;
          setOpen(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          openedByHover.current = false;
          setOpen(false);
        }
      }}
    >
      <div className="shadcn-nav-split">
        <button
          type="button"
          className="shadcn-nav-trigger"
          onClick={close(onAddTask)}
          data-testid="top-quick-add-btn"
          title="Create a new task (or use the menu arrow for Section / Item)"
        >
          <span>+ Quick Add</span>
        </button>
        <button
          type="button"
          className="shadcn-nav-chevron-btn"
          onClick={() => {
            if (openedByHover.current) {
              openedByHover.current = false;
              setOpen(true);
              return;
            }
            setOpen((v) => !v);
          }}
          data-testid="quick-add-menu-toggle"
          aria-label="Open Quick Add menu"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <span className="nav-chevron">▾</span>
        </button>
      </div>
      <div className="shadcn-nav-viewport" data-testid="quick-add-nav-content" role="menu">
        <button type="button" className="shadcn-nav-item" onClick={close(onAddSection)} data-testid="nav-opt-add-section" role="menuitem">
          <span>Add Section</span>
          <span className="shadcn-nav-item-sub">Create a custom collection & fields</span>
        </button>
        <button type="button" className="shadcn-nav-item" onClick={close(onAddItem)} data-testid="nav-opt-add-item" role="menuitem">
          <span>Add Item</span>
          <span className="shadcn-nav-item-sub">Add an entry to a section</span>
        </button>
        <button type="button" className="shadcn-nav-item" onClick={close(onAddTask)} data-testid="nav-opt-add-task" role="menuitem">
          <span>Add Task</span>
          <span className="shadcn-nav-item-sub">Create a task with ETA & deadline</span>
        </button>
      </div>
    </nav>
  );
};
