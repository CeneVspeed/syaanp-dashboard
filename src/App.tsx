import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomSection, ExpandedSection, FluidRect, SectionItem, SelectedEntity, Task } from './types/workspace';
import type { WorkspaceData } from './storage/schema';
import { DataBanner } from './components/DataBanner';
import { ImportReview } from './components/ImportReview';
import { ConfirmDelete } from './components/ConfirmDelete';
import { UnsavedChangesModal } from './components/UnsavedChangesModal';
import { ShadcnToast } from './components/ShadcnToast';
import { QuickAddNavMenu } from './components/QuickAddNavMenu';
import { TasksPanels, type StatusFilter } from './components/TasksPanels';
import { SectionPanel } from './components/SectionPanel';
import { ExpandedModal } from './components/ExpandedModal';
import { Inspector, type TaskEditDraft } from './components/Inspector';
import { QuickAddModal } from './components/RecordEditor';
import { SectionSchemaModal } from './components/SectionSchemaModal';
import { OnboardingModal } from './components/OnboardingModal';
import { SettingsModal } from './components/SettingsModal';
import {
  EMPTY_ITEM_DRAFT,
  EMPTY_TASK_DRAFT,
  addCustomSection,
  draftToValues,
  newOnboardingDraft,
  newSectionDraft,
  valuesToDraft,
  type ItemDraft,
  type OnboardingDraft,
  type TaskDraft,
} from './data/drafts';
import { computeRows, getRect, getSiblingKey, swapInList } from './data/layout';
import { deleteCustomSection, deleteSectionItem } from './data/deletion';
import { useLayoutInteractions } from './hooks/useLayoutInteractions';
import { useWorkspaceIndexes } from './hooks/useWorkspaceIndexes';
import { useWorkspacePersistence } from './hooks/useWorkspacePersistence';
import { useWorkspaceShortcuts } from './hooks/useWorkspaceShortcuts';
import {
  clone,
  filterSectionItems,
  formatEtaFromHoursMins,
  getDefaultFluidRects,
  getEffectiveShortNote,
  getMainNoteForItem,
  hexToRgba,
  matchesLinkFilter,
  matchesTaskSearch,
  normalizeDateForInput,
  parseEtaToHoursMins,
  resolveSectionColor,
  uid,
} from './data/workspaceHelpers';

type UnsavedContext =
  | { context: 'inspector'; closeEntire: boolean }
  | { context: 'section' }
  | { context: 'quickadd' }
  | { context: 'onboarding' };

const UNSAVED_LABEL: Record<UnsavedContext['context'], string> = {
  inspector: 'the Editor',
  section: 'Section Settings',
  quickadd: 'Quick Add',
  onboarding: 'the Workspace Setup Wizard',
};

type ConfirmState =
  | { kind: 'item'; id: string; sectionId: string; title: string; label: string }
  | { kind: 'section'; id: string; title: string; label: string }
  | { kind: 'task'; id: string; title: string; label: string }
  | { kind: 'reset'; title: string; label: string }
  | { kind: 'discard-corrupt'; title: string; label: string };

/** Excludes pendingCustomColor from dirty-checking when no custom section name has been typed. */
const onboardingDirtySnapshot = (d: OnboardingDraft) => ({
  sectionsList: d.sectionsList,
  selectedIds: d.selectedIds,
  pendingCustomName: d.pendingCustomName.trim(),
  pendingCustomColor: d.pendingCustomName.trim() ? d.pendingCustomColor : '',
  tasksEnabled: d.tasksEnabled,
});

export function App() {
  // Transient UI state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; stamp: number; canUndo?: boolean } | null>(null);
  const undoSnapshotRef = useRef<WorkspaceData | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const deferredSearch = useDeferredValue(globalSearch);
  const [todayStatus, setTodayStatus] = useState<StatusFilter>('all');
  const [todayLink, setTodayLink] = useState('all');
  const [allStatus, setAllStatus] = useState<StatusFilter>('all');
  const [allLink, setAllLink] = useState('all');
  const [viewModes, setViewModes] = useState<Record<string, 'items' | 'tasks'>>({});
  const [expanded, setExpanded] = useState<ExpandedSection>(null);
  const [selected, setSelected] = useState<SelectedEntity>(null);
  const [inspectorEditing, setInspectorEditing] = useState(false);
  const [taskEditDraft, setTaskEditDraft] = useState<TaskEditDraft | null>(null);
  const [itemEditDraft, setItemEditDraft] = useState<ItemDraft | null>(null);
  const [editInitialJson, setEditInitialJson] = useState('');
  const [editErrors, setEditErrors] = useState<string[]>([]);
  const [viewSelSection, setViewSelSection] = useState('');
  const [quickAdd, setQuickAdd] = useState<{ type: string; task: TaskDraft; initialTask: TaskDraft; item: ItemDraft; error: string } | null>(null);
  const [sectionEditor, setSectionEditor] = useState<{ draft: CustomSection; initialJson: string; isExisting: boolean; error: string } | null>(null);
  const [onboarding, setOnboarding] = useState<{ draft: OnboardingDraft; initialJson: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [unsaved, setUnsaved] = useState<UnsavedContext | null>(null);

  const showToast = useCallback((message: string, canUndo = false) => {
    if (!canUndo) undoSnapshotRef.current = null;
    setToast({ message, stamp: Date.now() + Math.random(), canUndo });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  const resetTransient = useCallback(() => {
    setSelected(null);
    setInspectorEditing(false);
    setTaskEditDraft(null);
    setItemEditDraft(null);
    setEditErrors([]);
    setUnsaved(null);
    setExpanded(null);
    setQuickAdd(null);
    setSectionEditor(null);
    setOnboarding(null);
    setConfirm(null);
  }, []);

  const handleImportSuccess = useCallback(() => {
    setTodayLink('all');
    setAllLink('all');
    setSettingsOpen(false);
    setToast(null);
    undoSnapshotRef.current = null;
  }, []);

  const hasUnsavedChanges = useCallback(() => {
    if (inspectorEditing) {
      const draft = taskEditDraft || itemEditDraft;
      if (draft && JSON.stringify(draft) !== editInitialJson) return true;
    }
    if (sectionEditor && JSON.stringify(sectionEditor.draft) !== sectionEditor.initialJson) return true;
    if (onboarding && JSON.stringify(onboardingDirtySnapshot(onboarding.draft)) !== onboarding.initialJson) return true;
    if (quickAdd) {
      if (quickAdd.type === 'task' && (quickAdd.task.title.trim() || quickAdd.task.notes.trim())) return true;
      if (quickAdd.type !== 'task' && (quickAdd.item.title.trim() || quickAdd.item.shortNote.trim())) return true;
    }
    return false;
  }, [inspectorEditing, taskEditDraft, itemEditDraft, editInitialJson, sectionEditor, onboarding, quickAdd]);

  const persistence = useWorkspacePersistence({
    onResetTransient: resetTransient,
    onImportSuccess: handleImportSuccess,
    hasUnsavedChanges,
  });
  const { ws, wsRef, setWs, patchWs } = persistence;
  const { sections, items, tasks, fluidRects, selectedSectionIds, preferences } = ws;

  // Clear stale toast when a DataBanner notice appears so two notification bars never compete.
  useEffect(() => {
    if (persistence.bannerNotice) setToast(null);
  }, [persistence.bannerNotice]);

  // O(1) lookup & reverse-link indexes
  const indexes = useWorkspaceIndexes(sections, items, tasks);

  /* ---------------------------- Derived data ---------------------------- */

  const cols = Math.max(1, Math.min(4, Number(preferences.gridColumns) || 2));
  const tasksEnabled = preferences.tasksEnabled;
  const isEmptyWorkspace = sections.length === 0;
  const isAllSelected = selectedSectionIds.length === 0;
  const hasSearch = deferredSearch.trim().length > 0;

  const visibleSections = useMemo(() => {
    if (selectedSectionIds.length === 0) return sections;
    const clean = selectedSectionIds.filter((id) => indexes.sectionById.has(id));
    if (clean.length === 0) return sections;
    return sections.filter((s) => clean.includes(s.id));
  }, [sections, selectedSectionIds, indexes.sectionById]);

  const rows = useMemo(() => computeRows(visibleSections, cols, fluidRects), [visibleSections, cols, fluidRects]);

  const tasksPair = useMemo(() => {
    const a = getRect(fluidRects, 'panel-today', true);
    const b = getRect(fluidRects, 'panel-all-tasks', true);
    const sum = (Number(a.pct) || 50) + (Number(b.pct) || 50);
    if (Math.abs(sum - 100) > 1) return { today: { ...a, pct: 50 }, all: { ...b, pct: 50 } };
    return { today: a, all: b };
  }, [fluidRects]);

  const todays = useMemo(
    () =>
      tasks.filter((t) => {
        if (!t.isToday) return false;
        if (todayStatus === 'open' && t.completed) return false;
        if (todayStatus === 'done' && !t.completed) return false;
        if (!matchesLinkFilter(t, todayLink)) return false;
        return matchesTaskSearch(t, deferredSearch, sections, items, indexes.sectionById, indexes.itemById);
      }),
    [tasks, todayStatus, todayLink, deferredSearch, sections, items, indexes.sectionById, indexes.itemById]
  );

  const allFiltered = useMemo(
    () =>
      tasks.filter((t) => {
        if (allStatus === 'open' && t.completed) return false;
        if (allStatus === 'done' && !t.completed) return false;
        if (!matchesLinkFilter(t, allLink)) return false;
        return matchesTaskSearch(t, deferredSearch, sections, items, indexes.sectionById, indexes.itemById);
      }),
    [tasks, allStatus, allLink, deferredSearch, sections, items, indexes.sectionById, indexes.itemById]
  );

  const filteredItemsBySection = useMemo(() => {
    const map = new Map<string, SectionItem[]>();
    for (const s of sections) {
      const list = indexes.itemsBySection.get(s.id) ?? [];
      map.set(s.id, hasSearch ? filterSectionItems(list, s.id, deferredSearch) : list);
    }
    return map;
  }, [sections, indexes.itemsBySection, deferredSearch, hasSearch]);

  const filteredTasksBySection = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const s of sections) {
      const list = indexes.sortedTasksBySection.get(s.id) ?? [];
      map.set(
        s.id,
        hasSearch ? list.filter((t) => matchesTaskSearch(t, deferredSearch, sections, items, indexes.sectionById, indexes.itemById)) : list
      );
    }
    return map;
  }, [sections, indexes.sortedTasksBySection, hasSearch, deferredSearch, items, indexes.sectionById, indexes.itemById]);

  /* ---------------------------- Layout interactions ---------------------------- */

  useLayoutInteractions({
    rects: fluidRects,
    onCommitRects: (next) => patchWs({ fluidRects: next }),
    getSibling: (key) => getSiblingKey(key, visibleSections, cols),
    getShownPct: (key) => {
      if (key === 'panel-today') return tasksPair.today.pct;
      if (key === 'panel-all-tasks') return tasksPair.all.pct;
      for (const r of rows) {
        const i = r.sections.findIndex((s) => s.id === key);
        if (i !== -1) return r.pcts[i];
      }
      return null;
    },
    onExchange: (sourceId, targetId) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      const a = indexes.sectionById.get(sourceId);
      const b = indexes.sectionById.get(targetId);
      if (!a || !b) return;
      const nextIds =
        selectedSectionIds.length > 1 && selectedSectionIds.includes(sourceId) && selectedSectionIds.includes(targetId)
          ? swapInList(selectedSectionIds, sourceId, targetId)
          : selectedSectionIds;
      patchWs({ sections: swapInList(sections, a, b), selectedSectionIds: nextIds });
      showToast(`Exchanged "${a.title}" and "${b.title}" in the grid.`);
    },
  });

  /* ---------------------------- Task & Item actions ---------------------------- */

  const toggleDone = useCallback(
    (id: string) => setWs((w) => ({ ...w, tasks: w.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)) })),
    [setWs]
  );

  const toggleToday = useCallback(
    (id: string) => setWs((w) => ({ ...w, tasks: w.tasks.map((t) => (t.id === id ? { ...t, isToday: !t.isToday } : t)) })),
    [setWs]
  );

  const inspectTask = useCallback(
    (id: string) => {
      const t = wsRef.current.tasks.find((x) => x.id === id);
      setExpanded(null);
      setSelected({ type: 'task', id });
      setViewSelSection((t && Object.keys(t.links || {})[0]) || '');
      setInspectorEditing(false);
      setTaskEditDraft(null);
      setItemEditDraft(null);
      setEditErrors([]);
    },
    [wsRef]
  );

  const inspectItem = useCallback((sectionId: string, itemId: string) => {
    setExpanded(null);
    setSelected({ type: 'item', id: itemId, sectionId });
    setInspectorEditing(false);
    setTaskEditDraft(null);
    setItemEditDraft(null);
    setEditErrors([]);
  }, []);

  const startInspectorEdit = () => {
    if (!selected) return;
    setEditErrors([]);
    if (selected.type === 'task') {
      const t = tasks.find((x) => x.id === selected.id);
      if (!t) return;
      const eta = parseEtaToHoursMins(t.estimate);
      const draft: TaskEditDraft = {
        title: t.title,
        notes: t.notes,
        priority: t.priority,
        etaHours: eta.hours,
        etaMins: eta.mins,
        dueDate: normalizeDateForInput(t.dueDate),
        selectedLinkSectionId: Object.keys(t.links || {})[0] || '',
        links: clone(t.links || {}),
      };
      setTaskEditDraft(draft);
      setItemEditDraft(null);
      setEditInitialJson(JSON.stringify(draft));
    } else {
      const it = indexes.itemById.get(selected.id);
      const sec = indexes.sectionById.get(selected.sectionId);
      if (!it || !sec) return;
      const draft: ItemDraft = {
        title: it.title,
        shortNote: getEffectiveShortNote(sec, it),
        sync: Boolean(it.syncShortNoteWithMain),
        values: valuesToDraft(sec, it.values || {}),
        coverVariant: it.coverVariant,
        icon: it.icon || '',
        accent: it.accentColor,
      };
      setItemEditDraft(draft);
      setTaskEditDraft(null);
      setEditInitialJson(JSON.stringify(draft));
    }
    setInspectorEditing(true);
  };

  const leaveInspectorEdit = (closeEntire: boolean) => {
    setInspectorEditing(false);
    setTaskEditDraft(null);
    setItemEditDraft(null);
    setEditInitialJson('');
    setEditErrors([]);
    if (closeEntire) setSelected(null);
  };

  const inspectorDirty = () => {
    if (!inspectorEditing) return false;
    const draft = taskEditDraft || itemEditDraft;
    return Boolean(draft) && JSON.stringify(draft) !== editInitialJson;
  };

  const requestCloseInspector = (closeEntire: boolean) => {
    if (inspectorDirty()) {
      setUnsaved({ context: 'inspector', closeEntire });
      return;
    }
    leaveInspectorEdit(closeEntire);
  };

  const saveInspectorTask = (): boolean => {
    if (!selected || selected.type !== 'task' || !taskEditDraft) return false;
    const d = taskEditDraft;
    const title = d.title.trim();
    if (!title) {
      setEditErrors(['Task title is required.']);
      return false;
    }
    const dueDate = normalizeDateForInput(d.dueDate);
    patchWs({
      tasks: tasks.map((t) =>
        t.id === selected.id
          ? {
              ...t,
              title,
              notes: d.notes || '',
              priority: d.priority || 'medium',
              estimate: formatEtaFromHoursMins(d.etaHours, d.etaMins),
              dueDate,
              dueLabel: dueDate || 'No deadline',
              links: clone(d.links || {}),
              userCreated: true,
            }
          : t
      ),
    });
    leaveInspectorEdit(true);
    showToast('Task changes saved.');
    return true;
  };

  const saveInspectorItem = (): boolean => {
    if (!selected || selected.type !== 'item' || !itemEditDraft) return false;
    const d = itemEditDraft;
    const sec = indexes.sectionById.get(selected.sectionId);
    const title = d.title.trim();
    if (!title) {
      setEditErrors(['Item title is required.']);
      return false;
    }
    if (!sec) return false;
    patchWs({
      items: items.map((it) => {
        if (it.id !== selected.id) return it;
        const values = { ...(it.values || {}), ...draftToValues(sec, d.values) };
        const shortNote = d.sync ? getMainNoteForItem(sec, { values }).slice(0, 150) : d.shortNote.trim().slice(0, 150);
        return {
          ...it,
          title,
          values,
          coverVariant: d.coverVariant || it.coverVariant,
          icon: d.icon || undefined,
          accentColor: resolveSectionColor(d.accent || sec.accentColor),
          syncShortNoteWithMain: d.sync,
          shortNote,
          userCreated: true,
        };
      }),
    });
    leaveInspectorEdit(true);
    showToast('Item updated.');
    return true;
  };

  const patchTaskEdit = (patch: Partial<TaskEditDraft>) => setTaskEditDraft((d) => (d ? { ...d, ...patch } : d));

  /** Keeps the short note text when "Same as Main Note" is switched off. */
  const withSyncFix = (sec: CustomSection | undefined, prev: ItemDraft, patch: Partial<ItemDraft>): ItemDraft => {
    const next = { ...prev, ...patch };
    if (sec && prev.sync && patch.sync === false) {
      next.shortNote = getEffectiveShortNote(sec, { values: draftToValues(sec, prev.values), shortNote: prev.shortNote, syncShortNoteWithMain: true });
    }
    return next;
  };
  const patchItemEdit = (patch: Partial<ItemDraft>) => {
    const sec = selected && selected.type === 'item' ? indexes.sectionById.get(selected.sectionId) : undefined;
    setItemEditDraft((d) => (d ? withSyncFix(sec, d, patch) : d));
  };

  /* ---------------------------- Quick add ---------------------------- */

  const openQuickAdd = useCallback(
    (type: string, taskOverrides?: Partial<TaskDraft>) => {
      const curSections = wsRef.current.sections;
      const t = type !== 'task' && !curSections.find((s) => s.id === type) ? (curSections[0] ? curSections[0].id : 'item') : type;
      setExpanded(null);
      if (type === 'task') {
        setSelected(null);
        setInspectorEditing(false);
      }
      const initTask: TaskDraft = { ...EMPTY_TASK_DRAFT, links: {}, ...taskOverrides };
      setQuickAdd({
        type: t,
        task: initTask,
        initialTask: { ...initTask, links: { ...initTask.links } },
        item: { ...EMPTY_ITEM_DRAFT, values: {} },
        error: '',
      });
    },
    [wsRef]
  );

  const openAddLinkedTask = useCallback(
    (sectionId: string, itemId?: string) => {
      openQuickAdd('task', {
        selectedLinkSectionId: sectionId,
        links: itemId ? { [sectionId]: itemId } : {},
      });
    },
    [openQuickAdd]
  );

  const openAddTaskWithToday = useCallback(
    (pinToday: boolean) => {
      openQuickAdd('task', { pinToday });
    },
    [openQuickAdd]
  );

  const quickAddDirty = () => {
    if (!quickAdd) return false;
    if (quickAdd.type === 'task') {
      const t = quickAdd.task;
      const init = quickAdd.initialTask;
      const curLinks = t.links || {};
      const initLinks = init.links || {};
      const linksChanged =
        Object.keys(curLinks).length !== Object.keys(initLinks).length ||
        Object.entries(curLinks).some(([k, v]) => initLinks[k] !== v);
      return Boolean(
        t.title.trim() ||
        t.notes.trim() ||
        t.priority !== init.priority ||
        t.etaHours !== init.etaHours ||
        t.etaMins !== init.etaMins ||
        t.dueDate !== init.dueDate ||
        t.pinToday !== init.pinToday ||
        linksChanged
      );
    }
    const it = quickAdd.item;
    if (
      it.title.trim() ||
      it.shortNote.trim() ||
      it.sync !== EMPTY_ITEM_DRAFT.sync ||
      it.coverVariant !== EMPTY_ITEM_DRAFT.coverVariant ||
      it.icon !== EMPTY_ITEM_DRAFT.icon ||
      it.accent.trim() !== ''
    ) {
      return true;
    }
    const sec = indexes.sectionById.get(quickAdd.type);
    if (!sec) return false;
    return sec.fields.some((f) => {
      const v = it.values[f.key];
      if (f.type === 'select') {
        const def = (f.options && f.options[0]) || 'Active';
        return v !== undefined && v !== '' && v !== def;
      }
      return typeof v === 'string' ? v.trim() !== '' : typeof v === 'number';
    });
  };

  const requestCloseQuickAdd = () => {
    if (!quickAdd) return;
    if (quickAddDirty()) setUnsaved({ context: 'quickadd' });
    else setQuickAdd(null);
  };

  const submitQuickAdd = (): boolean => {
    if (!quickAdd) return false;
    if (quickAdd.type === 'task') {
      const d = quickAdd.task;
      const title = d.title.trim();
      if (!title) {
        setQuickAdd({ ...quickAdd, error: 'Please enter a task title before creating.' });
        return false;
      }
      const dueDate = normalizeDateForInput(d.dueDate);
      const task: Task = {
        id: uid('task'),
        title,
        notes: d.notes.trim(),
        completed: false,
        isToday: d.pinToday,
        priority: d.priority || 'medium',
        estimate: formatEtaFromHoursMins(d.etaHours, d.etaMins),
        dueDate,
        dueLabel: dueDate || 'No deadline',
        userCreated: true,
        links: clone(d.links || {}),
      };
      patchWs({ tasks: [task, ...tasks], preferences: { ...preferences, tasksEnabled: true } });
      if (globalSearch && !title.toLowerCase().includes(globalSearch.toLowerCase())) setGlobalSearch('');
      setQuickAdd(null);
      showToast(`Created task "${title}".`);
      return true;
    }
    const sec = indexes.sectionById.get(quickAdd.type) || sections[0];
    const d = quickAdd.item;
    const title = d.title.trim();
    if (!sec || !title) {
      setQuickAdd({ ...quickAdd, error: `Please enter a ${sec ? sec.singularLabel.toLowerCase() : 'item'} title before creating.` });
      return false;
    }
    const values = draftToValues(sec, d.values);
    sec.fields.forEach((f) => {
      if (f.type === 'select' && (values[f.key] === undefined || values[f.key] === '')) values[f.key] = (f.options && f.options[0]) || 'Active';
    });
    const shortNote = d.sync ? getMainNoteForItem(sec, { values }).slice(0, 150) : d.shortNote.trim().slice(0, 150);
    const item: SectionItem = {
      id: uid('item'),
      sectionId: sec.id,
      title,
      coverVariant: d.coverVariant,
      icon: d.icon || undefined,
      accentColor: resolveSectionColor(d.accent || sec.accentColor),
      userCreated: true,
      shortNote,
      syncShortNoteWithMain: d.sync,
      values,
    };
    const nextSelected = selectedSectionIds.length > 0 && !selectedSectionIds.includes(sec.id) ? [...selectedSectionIds, sec.id] : selectedSectionIds;
    patchWs({ items: [item, ...items], selectedSectionIds: nextSelected });
    if (globalSearch && !title.toLowerCase().includes(globalSearch.toLowerCase())) setGlobalSearch('');
    setQuickAdd(null);
    showToast(`Added "${title}" to ${sec.title}.`);
    return true;
  };

  /* ---------------------------- Section editor ---------------------------- */

  const openSectionEditor = useCallback(
    (sectionId?: string) => {
      const existing = sectionId ? wsRef.current.sections.find((s) => s.id === sectionId) : undefined;
      const draft = existing ? clone(existing) : newSectionDraft();
      setExpanded(null);
      setSelected(null);
      setInspectorEditing(false);
      setQuickAdd(null);
      setSectionEditor({ draft, initialJson: JSON.stringify(draft), isExisting: Boolean(existing), error: '' });
    },
    [wsRef]
  );

  const requestCloseSectionEditor = () => {
    if (!sectionEditor) return;
    if (JSON.stringify(sectionEditor.draft) !== sectionEditor.initialJson) setUnsaved({ context: 'section' });
    else setSectionEditor(null);
  };

  const saveSectionEditor = (): boolean => {
    if (!sectionEditor) return false;
    const d = clone(sectionEditor.draft);
    const trimmedTitle = d.title.trim();
    if (!trimmedTitle) {
      setSectionEditor({ ...sectionEditor, error: 'Please enter a section title before saving.' });
      return false;
    }
    const duplicateSec = sections.find((s) => s.id !== d.id && s.title.trim().toLowerCase() === trimmedTitle.toLowerCase());
    if (duplicateSec) {
      setSectionEditor({ ...sectionEditor, error: `A section named "${duplicateSec.title}" already exists. Choose a unique title.` });
      return false;
    }
    const blankField = d.fields.find((f) => !f.label.trim());
    if (blankField) {
      setSectionEditor({ ...sectionEditor, error: 'Every custom field must have a label.' });
      return false;
    }
    const seenLabels = new Set<string>();
    for (const f of d.fields) {
      const normLabel = f.label.trim().toLowerCase();
      if (seenLabels.has(normLabel)) {
        setSectionEditor({ ...sectionEditor, error: `Duplicate field label "${f.label.trim()}". Use unique field labels.` });
        return false;
      }
      seenLabels.add(normLabel);
    }
    d.title = trimmedTitle;
    d.singularLabel = d.singularLabel.trim() || d.title.replace(/s$/i, '') || 'Entry';
    d.accentColor = resolveSectionColor(d.accentColor);
    d.fields = d.fields.map((f) => ({ ...f, label: f.label.trim() }));
    const idx = sections.findIndex((s) => s.id === d.id);
    if (idx >= 0) {
      const validKeys = new Set(d.fields.map((f) => f.key));
      const prunedItems = items.map((it) => {
        if (it.sectionId !== d.id) return it;
        const keys = Object.keys(it.values || {});
        if (keys.every((k) => validKeys.has(k))) return it;
        const nextValues: Record<string, SectionItem['values'][string]> = {};
        for (const k of keys) {
          if (validKeys.has(k)) nextValues[k] = it.values[k];
        }
        return { ...it, values: nextValues };
      });
      patchWs({ sections: sections.map((s) => (s.id === d.id ? d : s)), items: prunedItems });
    } else {
      const nextSelected = selectedSectionIds.length > 0 && !selectedSectionIds.includes(d.id) ? [...selectedSectionIds, d.id] : selectedSectionIds;
      patchWs({ sections: [...sections, d], selectedSectionIds: nextSelected });
    }
    setSectionEditor(null);
    showToast(`Saved section "${d.title}".`);
    return true;
  };

  /* ---------------------------- Onboarding ---------------------------- */

  const openOnboarding = () => {
    setExpanded(null);
    const draft = newOnboardingDraft(sections, tasksEnabled);
    setOnboarding({ draft, initialJson: JSON.stringify(onboardingDirtySnapshot(draft)) });
  };

  const requestCloseOnboarding = () => {
    if (!onboarding) return;
    if (JSON.stringify(onboardingDirtySnapshot(onboarding.draft)) !== onboarding.initialJson) setUnsaved({ context: 'onboarding' });
    else setOnboarding(null);
  };

  const applyOnboarding = (): boolean => {
    if (!onboarding) return false;
    const d = addCustomSection(onboarding.draft);
    const nextSections = d.sectionsList
      .filter((s) => d.selectedIds.includes(s.id))
      .map((s) => ({ ...clone(s), accentColor: resolveSectionColor(s.accentColor) }));
    const active = new Set(nextSections.map((s) => s.id));
    const nextTasks = tasks.map((t) => {
      const keys = Object.keys(t.links || {});
      if (keys.every((k) => active.has(k))) return t;
      const links: Record<string, string> = {};
      keys.forEach((k) => {
        if (active.has(k)) links[k] = t.links[k];
      });
      return { ...t, links };
    });
    const rects = { ...fluidRects };
    Object.keys(rects).forEach((k) => {
      if (k !== 'panel-today' && k !== 'panel-all-tasks' && !active.has(k)) delete rects[k];
    });
    patchWs({
      sections: nextSections,
      items: items.filter((it) => active.has(it.sectionId)),
      tasks: nextTasks,
      fluidRects: rects,
      selectedSectionIds: [],
      preferences: { ...preferences, tasksEnabled: d.tasksEnabled, hasCompletedOnboarding: true },
    });
    if (todayLink !== 'all' && todayLink !== 'any' && todayLink !== 'independent' && !active.has(todayLink)) setTodayLink('all');
    if (allLink !== 'all' && allLink !== 'any' && allLink !== 'independent' && !active.has(allLink)) setAllLink('all');
    setOnboarding(null);
    setViewModes({});
    showToast('Workspace setup applied.');
    return true;
  };

  /* ---------------------------- Deleting & Undo ---------------------------- */

  const undoLastDelete = useCallback(() => {
    const snap = undoSnapshotRef.current;
    if (!snap) return;
    undoSnapshotRef.current = null;
    setWs(snap);
    showToast('Deletion undone.');
  }, [setWs, showToast]);

  const confirmDeleteNow = () => {
    if (!confirm) return;
    if (confirm.kind === 'reset') {
      setConfirm(null);
      setSettingsOpen(false);
      setToast(null);
      undoSnapshotRef.current = null;
      persistence.resetWorkspaceNow();
      return;
    }
    if (confirm.kind === 'discard-corrupt') {
      setConfirm(null);
      setToast(null);
      undoSnapshotRef.current = null;
      persistence.discardSavedAndStartFresh();
      return;
    }

    undoSnapshotRef.current = clone(ws);
    const base = { sections, items, tasks, fluidRects, selectedSectionIds };
    if (confirm.kind === 'task') {
      patchWs({ tasks: tasks.filter((t) => t.id !== confirm.id) });
      setSelected(null);
      setInspectorEditing(false);
      setConfirm(null);
      showToast('Task deleted.', true);
    } else if (confirm.kind === 'item') {
      const next = deleteSectionItem(base, confirm.id);
      patchWs({ items: next.items, tasks: next.tasks });
      setSelected(null);
      setInspectorEditing(false);
      setConfirm(null);
      showToast(`Deleted "${confirm.title}" and unlinked any tasks.`, true);
    } else {
      const next = deleteCustomSection(base, confirm.id);
      patchWs({ sections: next.sections, items: next.items, tasks: next.tasks, fluidRects: next.fluidRects, selectedSectionIds: next.selectedSectionIds });
      setViewModes((m) => {
        const c = { ...m };
        delete c[confirm.id];
        return c;
      });
      if (todayLink === confirm.id) setTodayLink('all');
      if (allLink === confirm.id) setAllLink('all');
      if (expanded === confirm.id) setExpanded(null);
      setSectionEditor(null);
      setSelected(null);
      setInspectorEditing(false);
      setConfirm(null);
      showToast(`Deleted section "${confirm.title}" and unlinked its tasks.`, true);
    }
  };

  const promptDeleteSection = useCallback(
    (id: string) => {
      const sec = wsRef.current.sections.find((s) => s.id === id);
      if (sec) setConfirm({ kind: 'section', id, title: sec.title, label: 'section' });
    },
    [wsRef]
  );

  const promptDeleteItem = useCallback(
    (sectionId: string, itemId: string) => {
      const it = wsRef.current.items.find((x) => x.id === itemId);
      const sec = wsRef.current.sections.find((s) => s.id === sectionId);
      if (it && sec) setConfirm({ kind: 'item', id: itemId, sectionId, title: it.title, label: sec.singularLabel });
    },
    [wsRef]
  );

  const promptDeleteTask = useCallback(
    (taskId: string) => {
      const t = wsRef.current.tasks.find((x) => x.id === taskId);
      if (t) setConfirm({ kind: 'task', id: taskId, title: t.title, label: 'task' });
    },
    [wsRef]
  );

  /* ---------------------------- Unsaved prompt ---------------------------- */

  const unsavedDiscard = () => {
    const u = unsaved;
    setUnsaved(null);
    if (!u) return;
    if (u.context === 'inspector') leaveInspectorEdit(u.closeEntire);
    else if (u.context === 'section') setSectionEditor(null);
    else if (u.context === 'quickadd') setQuickAdd(null);
    else setOnboarding(null);
  };

  const unsavedSave = () => {
    const u = unsaved;
    setUnsaved(null);
    if (!u) return;
    if (u.context === 'inspector') {
      const ok = selected && selected.type === 'task' ? saveInspectorTask() : saveInspectorItem();
      if (ok && u.closeEntire) setSelected(null);
    } else if (u.context === 'section') saveSectionEditor();
    else if (u.context === 'quickadd') submitQuickAdd();
    else applyOnboarding();
  };

  /* ---------------------------- Keyboard shortcuts ---------------------------- */

  const anyModalOpen = Boolean(
    unsaved || confirm || persistence.importReview || sectionEditor || quickAdd || onboarding || settingsOpen || selected || expanded
  );

  useWorkspaceShortcuts({
    onEscape: () => {
      if (unsaved) setUnsaved(null);
      else if (confirm) setConfirm(null);
      else if (persistence.importReview) persistence.dismissImportReview();
      else if (sectionEditor) requestCloseSectionEditor();
      else if (quickAdd) requestCloseQuickAdd();
      else if (onboarding) requestCloseOnboarding();
      else if (settingsOpen) setSettingsOpen(false);
      else if (selected) requestCloseInspector(true);
      else if (expanded) setExpanded(null);
      else return false;
      return true;
    },
    onEnter: (el) => {
      if (unsaved) unsavedSave();
      else if (confirm) confirmDeleteNow();
      else if (onboarding) {
        if (el && el.id === 'onboarding-custom-sec-input') return false;
        applyOnboarding();
      } else if (quickAdd) submitQuickAdd();
      else if (sectionEditor) saveSectionEditor();
      else if (selected && inspectorEditing) {
        if (selected.type === 'task') saveInspectorTask();
        else saveInspectorItem();
      } else return false;
      return true;
    },
    onSearch: () => {
      if (anyModalOpen || !searchInputRef.current) return false;
      searchInputRef.current.focus();
      searchInputRef.current.select();
      return true;
    },
    onNewTask: () => {
      if (anyModalOpen) return false;
      openQuickAdd('task');
      return true;
    },
  });

  /* ---------------------------- Layout actions ---------------------------- */

  const toggleSectionPill = (id: string) => {
    if (id === 'all') patchWs({ selectedSectionIds: [] });
    else patchWs({ selectedSectionIds: selectedSectionIds.includes(id) ? selectedSectionIds.filter((x) => x !== id) : [...selectedSectionIds, id] });
  };

  const setGridColumns = (n: number) => {
    const rects: Record<string, FluidRect> = { ...fluidRects };
    sections.forEach((s) => {
      const r = getRect(fluidRects, s.id);
      rects[s.id] = { ...r, pct: 100 / n, soloPct: 100 };
    });
    patchWs({ fluidRects: rects, preferences: { ...preferences, gridColumns: n } });
  };

  const resetSizes = () => {
    patchWs({ fluidRects: getDefaultFluidRects(sections) });
    showToast('Reset section sizes to default.');
  };

  const flipSection = useCallback((id: string) => {
    setViewModes((m) => ({ ...m, [id]: (m[id] || 'items') === 'items' ? 'tasks' : 'items' }));
  }, []);

  const expandPanel = useCallback((which: ExpandedSection) => setExpanded(which), []);

  /* ---------------------------- Render ---------------------------- */

  const expandedSection = expanded && expanded !== 'today' && expanded !== 'all-tasks' ? indexes.sectionById.get(expanded) ?? null : null;

  return (
    <div className="app-shell" data-testid="app-shell">
      <header className="topbar" data-testid="main-topbar">
        <div className="topbar-brand" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 22, height: 22, borderRadius: 6, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <div style={{ width: 7, height: 7, borderRadius: 999, background: '#F3F3F5' }} />
          </div>
          <span style={{ fontWeight: 600, fontSize: 13.5, letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>CeneBOARD</span>
        </div>

        <div className="search-box">
          <span style={{ color: '#B0B0BB', fontSize: 12 }}>⌕</span>
          <input ref={searchInputRef} type="text" id="global-search-input" data-testid="global-search-input" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Search sections, items, tasks... (/)" aria-label="Search" />
          {globalSearch && (
            <button type="button" className="btn-ghost" onClick={() => setGlobalSearch('')} data-testid="clear-global-search" aria-label="Clear search">✕</button>
          )}
        </div>

        <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className={`btn ${isEmptyWorkspace ? 'setup-wizard-highlight' : 'btn-amber-soft'}`}
            data-highlighted={isEmptyWorkspace ? 'true' : 'false'}
            onClick={openOnboarding}
            data-testid="open-setup-wizard-btn"
          >
            ✦ Setup Wizard {isEmptyWorkspace ? '· Start Here' : ''}
          </button>
          <QuickAddNavMenu onAddSection={() => { setQuickAdd(null); openSectionEditor(); }} onAddItem={() => openQuickAdd(sections[0] ? sections[0].id : 'item')} onAddTask={() => openQuickAdd('task')} />
          <button type="button" className="btn" onClick={() => setSettingsOpen(true)} data-testid="open-settings-btn" title="Your data: export, import, or reset" aria-label="Your data settings">⚙</button>
        </div>
      </header>

      <DataBanner
        mode={persistence.persistMode}
        blockedLoad={persistence.blockedLoad}
        saveError={persistence.saveError}
        notice={persistence.bannerNotice}
        onRetrySave={persistence.retrySave}
        onExport={persistence.exportBackup}
        onLoadLatest={persistence.loadLatestFromStorage}
        onKeepThisTab={persistence.keepThisTabVersion}
        onDownloadRaw={persistence.downloadRawSaved}
        onImport={persistence.chooseImportFile}
        onDiscardAndStartFresh={() => setConfirm({ kind: 'discard-corrupt', title: 'saved data', label: 'saved data' })}
      />
      <input ref={persistence.fileInputRef} type="file" accept="application/json,.json" className="hidden" data-testid="import-file-input" onChange={persistence.onImportFileChosen} style={{ display: 'none' }} />

      <main className="main-area scrollable" data-testid="layout-fluid">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, background: '#0C0C0F', border: '1px solid rgba(255,255,255,0.07)', padding: '6px 10px', borderRadius: 10 }} data-testid="section-shelf-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <button type="button" className={`shelf-pill ${isAllSelected ? 'active' : ''}`} onClick={() => toggleSectionPill('all')} data-testid="hybrid-pill-all" title="Show all sections simultaneously">
              <span>{isAllSelected ? '✓ ' : ''}All Sections</span>
              <span className="font-mono" style={{ fontSize: 11, opacity: 0.75 }}>{sections.length}</span>
            </button>
            {sections.map((s) => {
              const isSel = !isAllSelected && selectedSectionIds.includes(s.id);
              const c = resolveSectionColor(s);
              return (
                <button key={s.id} type="button" className={`shelf-pill ${isSel ? 'active' : ''}`} style={{ borderColor: hexToRgba(c, isSel ? 0.8 : 0.35) }} onClick={() => toggleSectionPill(s.id)} data-testid={`hybrid-pill-${s.id}`} title={`Click to toggle ${s.title} in multi-select view`}>
                  {isSel ? <span style={{ color: '#FCD34D', fontWeight: 800, fontSize: 11 }}>✓</span> : <span style={{ width: 7, height: 7, borderRadius: 999, background: c, boxShadow: `0 0 6px ${c}` }} />}
                  <span>{s.title}</span>
                  <span className="font-mono" style={{ fontSize: 11, opacity: 0.75 }}>{(filteredItemsBySection.get(s.id) ?? []).length}</span>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div className="desktop-only-layout-ctrl" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: '#050506', padding: '2px 5px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.09)' }} data-testid="grid-cols-selector">
              <span className="font-mono" style={{ fontSize: 10, color: '#B0B0BB', marginRight: 3 }}>Cols:</span>
              {[1, 2, 3, 4].map((c) => (
                <button key={c} type="button" onClick={() => setGridColumns(c)} data-testid={`grid-col-btn-${c}`} aria-pressed={cols === c} style={{ border: 'none', padding: '2px 7px', borderRadius: 5, fontSize: 11, fontWeight: cols === c ? 700 : 500, cursor: 'pointer', background: cols === c ? '#1F1F27' : 'transparent', color: cols === c ? '#F3F3F5' : '#B0B0BB' }}>
                  {c}
                </button>
              ))}
            </div>
            <button type="button" className="btn desktop-only-layout-ctrl" onClick={resetSizes} data-testid="reset-fluid-layout-btn" style={{ fontSize: 11.5 }}>↺ Reset Sizes</button>
            <button
              type="button"
              className="btn"
              onClick={() => patchWs({ preferences: { ...preferences, tasksEnabled: !tasksEnabled } })}
              data-testid="toggle-tasks-module-btn"
              style={{ fontSize: 11.5, ...(tasksEnabled ? { borderColor: 'rgba(16,185,129,0.4)', color: '#A7F3D0' } : { color: '#FDE68A', borderColor: 'rgba(245,158,11,0.4)' }) }}
            >
              {tasksEnabled ? 'Hide Tasks' : 'Show Tasks'}
            </button>
          </div>
        </div>

        {tasksEnabled && (
          <TasksPanels
            sections={sections}
            items={items}
            sectionById={indexes.sectionById}
            itemById={indexes.itemById}
            todays={todays}
            allFiltered={allFiltered}
            totalTasksCount={tasks.length}
            hasSearch={hasSearch}
            rToday={tasksPair.today}
            rAll={tasksPair.all}
            todayLink={todayLink}
            todayStatus={todayStatus}
            allLink={allLink}
            allStatus={allStatus}
            onTodayLink={setTodayLink}
            onTodayStatus={setTodayStatus}
            onAllLink={setAllLink}
            onAllStatus={setAllStatus}
            onAddTask={openAddTaskWithToday}
            onExpand={expandPanel}
            onInspect={inspectTask}
            onToggleDone={toggleDone}
            onToggleToday={toggleToday}
          />
        )}

        {isEmptyWorkspace ? (
          <div className="panel" style={{ padding: '36px 20px', textAlign: 'center', alignItems: 'center', gap: 10, borderColor: 'rgba(245,158,11,0.45)', background: 'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.1), #0C0C0F 70%)' }} data-testid="empty-workspace-state">
            <span className="font-mono" style={{ fontSize: 10.5, color: '#F59E0B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {tasks.length > 0 ? '✦ No Custom Sections Yet' : '✦ Empty Workspace Ready'}
            </span>
            <h3 style={{ fontSize: 16, fontWeight: 600, color: '#FEF3C7' }}>
              {tasks.length > 0 ? 'Add custom sections to organize your collections' : 'Welcome to your clean CeneBOARD workspace'}
            </h3>
            <p style={{ fontSize: 12.5, color: '#B0B0BB', maxWidth: 480 }}>
              {tasks.length > 0
                ? 'Your tasks are shown above. Open the Setup Wizard or use + Quick Add to create custom sections and link tasks to items.'
                : <>Start with 0 templates. Click the highlighted <strong>✦ Setup Wizard</strong> button in the top bar (or below) to choose or create your custom sections.</>}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <button type="button" className="btn setup-wizard-highlight" onClick={openOnboarding} data-testid="empty-state-setup-wizard-btn">✦ Open Setup Wizard</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} data-testid="fluid-canvas-stage">
            {rows.map((row) => (
              <div
                key={row.index}
                className="coupled-row"
                data-coupled-row={`sec-row-${row.index}`}
                data-row-cols={row.sections.length}
                style={{ gridTemplateColumns: row.solo ? `minmax(0, ${row.pcts[0].toFixed(1)}%)` : row.pcts.map((p) => `minmax(0, ${p.toFixed(1)}fr)`).join(' ') }}
              >
                {row.sections.map((s, i) => (
                  <SectionPanel
                    key={s.id}
                    section={s}
                    items={filteredItemsBySection.get(s.id) ?? []}
                    allItems={items}
                    allSections={sections}
                    tasks={tasks}
                    filteredTasksForSection={filteredTasksBySection.get(s.id)}
                    hasSearch={hasSearch}
                    sectionById={indexes.sectionById}
                    itemById={indexes.itemById}
                    sortedTasksByItem={indexes.sortedTasksByItem}
                    sortedTasksBySection={indexes.sortedTasksBySection}
                    rect={getRect(fluidRects, s.id)}
                    shownPct={row.pcts[i]}
                    viewMode={viewModes[s.id] || 'items'}
                    tasksEnabled={tasksEnabled}
                    focusedSingle={row.solo}
                    onFlip={flipSection}
                    onAdd={openQuickAdd}
                    onAddLinkedTask={openAddLinkedTask}
                    onSettings={openSectionEditor}
                    onDelete={promptDeleteSection}
                    onExpand={expandPanel}
                    onInspectItem={inspectItem}
                    onInspectTask={inspectTask}
                    onToggleDone={toggleDone}
                    onToggleToday={toggleToday}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </main>

      {expanded && (expanded === 'today' || expanded === 'all-tasks' || expandedSection) && (
        <ExpandedModal
          which={expanded}
          sections={sections}
          items={items}
          sectionById={indexes.sectionById}
          itemById={indexes.itemById}
          sortedTasksByItem={indexes.sortedTasksByItem}
          allTasks={tasks}
          todays={todays}
          allFiltered={allFiltered}
          sectionItems={expandedSection ? filteredItemsBySection.get(expandedSection.id) ?? [] : []}
          tasksEnabled={tasksEnabled}
          onClose={() => setExpanded(null)}
          onDeleteSection={promptDeleteSection}
          onSettings={openSectionEditor}
          onAdd={openQuickAdd}
          onInspectItem={inspectItem}
          onInspectTask={inspectTask}
          onToggleDone={toggleDone}
          onToggleToday={toggleToday}
        />
      )}

      {selected && (
        <Inspector
          selected={selected}
          sections={sections}
          items={items}
          tasks={tasks}
          sectionById={indexes.sectionById}
          itemById={indexes.itemById}
          sortedTasksByItem={indexes.sortedTasksByItem}
          tasksEnabled={tasksEnabled}
          editing={inspectorEditing}
          errors={editErrors}
          taskDraft={taskEditDraft || { title: '', notes: '', priority: 'medium', etaHours: 0, etaMins: 45, dueDate: '', selectedLinkSectionId: '', links: {} }}
          itemDraft={itemEditDraft || EMPTY_ITEM_DRAFT}
          viewSelectedSectionId={viewSelSection}
          onViewSelectSection={setViewSelSection}
          onTaskDraftChange={patchTaskEdit}
          onItemDraftChange={patchItemEdit}
          onClose={() => requestCloseInspector(true)}
          onStartEdit={startInspectorEdit}
          onCancelEdit={() => requestCloseInspector(false)}
          onSaveTask={saveInspectorTask}
          onSaveItem={saveInspectorItem}
          onQuickDueDate={(id, value) => {
            const due = normalizeDateForInput(value);
            patchWs({ tasks: tasks.map((t) => (t.id === id ? { ...t, dueDate: due, dueLabel: due || 'No deadline' } : t)) });
            showToast(due ? 'Updated task deadline.' : 'Cleared task deadline.');
          }}
          onQuickLink={(id, secId, itemId) => {
            patchWs({
              tasks: tasks.map((t) => {
                if (t.id !== id) return t;
                const links = { ...(t.links || {}) };
                if (itemId) links[secId] = itemId;
                else delete links[secId];
                return { ...t, links };
              }),
            });
            showToast('Updated task link.');
          }}
          onAddLinkedTask={openAddLinkedTask}
          onDeleteTask={promptDeleteTask}
          onDeleteItem={promptDeleteItem}
          onOpenSectionSettings={openSectionEditor}
          onInspectTask={inspectTask}
          onToggleDone={toggleDone}
          onToggleToday={toggleToday}
        />
      )}

      {sectionEditor && (
        <SectionSchemaModal
          draft={sectionEditor.draft}
          isExisting={sectionEditor.isExisting}
          error={sectionEditor.error}
          onChange={(next) => setSectionEditor({ ...sectionEditor, draft: next, error: '' })}
          onClose={requestCloseSectionEditor}
          onSave={saveSectionEditor}
          onDelete={() => promptDeleteSection(sectionEditor.draft.id)}
        />
      )}

      {quickAdd && (
        <QuickAddModal
          type={quickAdd.type}
          sections={sections}
          items={items}
          taskDraft={quickAdd.task}
          itemDraft={quickAdd.item}
          error={quickAdd.error}
          onTaskChange={(patch) => setQuickAdd((q) => (q ? { ...q, task: { ...q.task, ...patch } } : q))}
          onItemChange={(patch) =>
            setQuickAdd((q) => {
              if (!q) return q;
              const sec = indexes.sectionById.get(q.type);
              return { ...q, item: withSyncFix(sec, q.item, patch) };
            })
          }
          onSectionChange={(id) => setQuickAdd((q) => (q ? { ...q, type: id, item: { ...q.item, values: {}, accent: '' } } : q))}
          onClose={requestCloseQuickAdd}
          onSubmit={submitQuickAdd}
          onAddSectionNow={() => openSectionEditor()}
        />
      )}

      {onboarding && <OnboardingModal draft={onboarding.draft} onChange={(draft) => setOnboarding({ ...onboarding, draft })} onClose={requestCloseOnboarding} onApply={applyOnboarding} />}

      {settingsOpen && (
        <SettingsModal
          saveStatus={persistence.saveStatus}
          importError={persistence.importError}
          onExport={persistence.exportBackup}
          onImport={persistence.chooseImportFile}
          onResetWorkspace={() => setConfirm({ kind: 'reset', title: 'workspace', label: 'workspace' })}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {confirm && <ConfirmDelete kind={confirm.kind} label={confirm.label} title={confirm.title} onCancel={() => setConfirm(null)} onConfirm={confirmDeleteNow} />}

      {unsaved && <UnsavedChangesModal contextLabel={UNSAVED_LABEL[unsaved.context]} onKeepEditing={() => setUnsaved(null)} onDiscard={unsavedDiscard} onSave={unsavedSave} />}

      {persistence.importReview && (
        <ImportReview
          fileName={persistence.importReview.fileName}
          result={persistence.importReview.result}
          current={{ tasks: tasks.length, sections: sections.length, items: items.length }}
          error={persistence.importError}
          onExportCurrent={persistence.exportBackup}
          onConfirm={persistence.confirmImport}
          onCancel={persistence.dismissImportReview}
        />
      )}

      <ShadcnToast
        message={toast ? toast.message : null}
        stamp={toast ? toast.stamp : 0}
        actionLabel={toast?.canUndo ? 'Undo' : undefined}
        onAction={toast?.canUndo ? undoLastDelete : undefined}
        onDismiss={dismissToast}
      />
    </div>
  );
}

export default App;
