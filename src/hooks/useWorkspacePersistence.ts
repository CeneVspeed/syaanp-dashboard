import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_WORKSPACE, type WorkspaceData } from '../storage/schema';
import {
  STORAGE_KEY,
  backupFilename,
  buildBackup,
  downloadText,
  loadSaved,
  overwriteData,
  parseBackup,
  readRaw,
  saveData,
  type BackupParseResult,
  type LoadResult,
  type PersistMode,
} from '../storage/storage';

interface InitialLoad {
  result: LoadResult;
  data: WorkspaceData;
  mode: PersistMode;
  revision: number;
}

/** Reads saved data once, before any automatic writes are allowed. */
function readInitialState(): InitialLoad {
  const result = loadSaved();
  switch (result.kind) {
    case 'loaded':
      return { result, data: result.data, mode: 'active', revision: result.revision };
    case 'none':
      return { result, data: EMPTY_WORKSPACE, mode: 'active', revision: 0 };
    case 'unavailable':
      return { result, data: EMPTY_WORKSPACE, mode: 'unavailable', revision: 0 };
    default:
      return { result, data: EMPTY_WORKSPACE, mode: 'blocked', revision: 0 };
  }
}

interface Options {
  onResetTransient: () => void;
  onImportSuccess?: () => void;
  hasUnsavedChanges?: () => boolean;
}

/**
 * Owns workspace state, synchronous boot validation, automatic localStorage
 * persistence, cross-tab conflict detection, and backup export/import flows.
 */
export function useWorkspacePersistence({ onResetTransient, onImportSuccess, hasUnsavedChanges }: Options) {
  const [initial] = useState<InitialLoad>(readInitialState);
  const [ws, setWs] = useState<WorkspaceData>(initial.data);
  const [persistMode, setPersistMode] = useState<PersistMode>(initial.mode);
  const [blockedLoad, setBlockedLoad] = useState<LoadResult | null>(
    initial.mode === 'blocked' || initial.mode === 'unavailable' ? initial.result : null
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [importReview, setImportReview] = useState<{ fileName: string; result: BackupParseResult } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const lastSavedAtRef = useRef<string | null>(initial.result.kind === 'loaded' ? initial.result.savedAt : null);
  const revisionRef = useRef(initial.revision);
  const lastSavedWsRef = useRef<WorkspaceData | null>(initial.result.kind === 'loaded' ? initial.data : null);
  const wsRef = useRef(ws);
  wsRef.current = ws;
  const persistModeRef = useRef(persistMode);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasUnsavedRef = useRef(hasUnsavedChanges);
  hasUnsavedRef.current = hasUnsavedChanges;

  const patchWs = useCallback((patch: Partial<WorkspaceData>) => setWs((w) => ({ ...w, ...patch })), []);

  useEffect(() => {
    persistModeRef.current = persistMode;
  }, [persistMode]);

  const applyData = useCallback(
    (d: WorkspaceData) => {
      setWs(d);
      onResetTransient();
    },
    [onResetTransient]
  );

  const markSaved = useCallback((d: WorkspaceData, revision: number, savedAt: string) => {
    revisionRef.current = revision;
    lastSavedWsRef.current = d;
    lastSavedAtRef.current = savedAt;
    setSaveError(null);
  }, []);

  // Automatic saving. Runs only after the saved state has been read and validated.
  useEffect(() => {
    if (persistMode !== 'active') return;
    if (ws === lastSavedWsRef.current) return;
    if (lastSavedWsRef.current === null && ws === EMPTY_WORKSPACE) return;
    const r = saveData(ws, revisionRef.current);
    if (r.ok) {
      revisionRef.current = r.revision;
      lastSavedWsRef.current = ws;
      lastSavedAtRef.current = r.savedAt;
      setSaveError((prev) => (prev === null ? prev : null));
    } else if (r.kind === 'conflict') {
      setPersistMode('conflict');
    } else {
      setSaveError(r.message);
    }
  }, [ws, persistMode]);

  // Cross-tab storage listener: preserve open unsaved edits by raising conflict instead of wiping the form.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      if (persistModeRef.current !== 'active') return;
      const latest = loadSaved();
      if (latest.kind === 'loaded' && latest.revision === revisionRef.current) return;
      const hasOpenUnsaved = Boolean(hasUnsavedRef.current?.());
      const clean =
        !hasOpenUnsaved &&
        (wsRef.current === lastSavedWsRef.current ||
          (lastSavedWsRef.current === null && wsRef.current === EMPTY_WORKSPACE));
      if (clean && latest.kind === 'loaded') {
        applyData(latest.data);
        markSaved(latest.data, latest.revision, latest.savedAt);
        setBannerNotice('Updated with changes made in another tab.');
        return;
      }
      setPersistMode('conflict');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [applyData, markSaved]);

  useEffect(() => {
    if (!bannerNotice) return;
    const t = window.setTimeout(() => setBannerNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [bannerNotice]);

  const keepThisTabVersion = useCallback(() => {
    const cur = wsRef.current;
    const r = overwriteData(cur);
    if (r.ok) {
      markSaved(cur, r.revision, r.savedAt);
      setPersistMode('active');
      setBannerNotice("Saved this tab's version.");
    } else {
      setSaveError(r.message);
    }
  }, [markSaved]);

  const loadLatestFromStorage = useCallback(() => {
    const latest = loadSaved();
    if (latest.kind === 'loaded') {
      applyData(latest.data);
      markSaved(latest.data, latest.revision, latest.savedAt);
      setPersistMode('active');
      setBannerNotice('Loaded the latest saved data.');
    } else if (latest.kind === 'none') {
      keepThisTabVersion();
    } else {
      setBlockedLoad(latest);
      setPersistMode(latest.kind === 'unavailable' ? 'unavailable' : 'blocked');
    }
  }, [applyData, keepThisTabVersion, markSaved]);

  const retrySave = useCallback(() => {
    const cur = wsRef.current;
    const r = saveData(cur, revisionRef.current);
    if (r.ok) markSaved(cur, r.revision, r.savedAt);
    else if (r.kind === 'conflict') setPersistMode('conflict');
    else setSaveError(r.message);
  }, [markSaved]);

  const exportBackup = useCallback(() => {
    downloadText(backupFilename(), buildBackup(wsRef.current));
    setBannerNotice('Backup downloaded.');
  }, []);

  const downloadRawSaved = useCallback(() => {
    const raw = blockedLoad && 'raw' in blockedLoad ? blockedLoad.raw : readRaw();
    if (raw === null) return;
    downloadText(backupFilename().replace('-backup-', '-unreadable-saved-data-'), raw);
  }, [blockedLoad]);

  /** Overwrites storage with EMPTY_WORKSPACE (confirmation is handled via ConfirmDelete dialog). */
  const discardSavedAndStartFresh = useCallback(() => {
    const r = overwriteData(EMPTY_WORKSPACE);
    if (r.ok) {
      applyData(EMPTY_WORKSPACE);
      markSaved(EMPTY_WORKSPACE, r.revision, r.savedAt);
      setBlockedLoad(null);
      setPersistMode('active');
      setBannerNotice('Started fresh with an empty workspace.');
    } else {
      setSaveError(r.message);
    }
  }, [applyData, markSaved]);

  const resetWorkspaceNow = useCallback(() => {
    const r = overwriteData(EMPTY_WORKSPACE);
    if (r.ok) {
      applyData(EMPTY_WORKSPACE);
      markSaved(EMPTY_WORKSPACE, r.revision, r.savedAt);
      setBlockedLoad(null);
      setPersistMode('active');
      setBannerNotice('Workspace reset to empty.');
    } else {
      setSaveError(r.message);
    }
  }, [applyData, markSaved]);

  const chooseImportFile = useCallback(() => {
    setImportError(null);
    fileInputRef.current?.click();
  }, []);

  const onImportFileChosen = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportReview({ fileName: file.name, result: { ok: false, errors: ['The file could not be read.'] } });
      return;
    }
    setImportReview({ fileName: file.name, result: parseBackup(text) });
  }, []);

  const confirmImport = useCallback(
    (d: WorkspaceData) => {
      const r = overwriteData(d);
      if (!r.ok) {
        setImportError(`Import cancelled: the backup could not be saved (${r.message}). Your current data is unchanged.`);
        return;
      }
      applyData(d);
      markSaved(d, r.revision, r.savedAt);
      setBlockedLoad(null);
      setPersistMode('active');
      setImportReview(null);
      onImportSuccess?.();
      setBannerNotice('Backup imported and saved.');
    },
    [applyData, markSaved, onImportSuccess]
  );

  const dismissImportReview = useCallback(() => {
    setImportReview(null);
    setImportError(null);
  }, []);

  const lastSavedAt = lastSavedAtRef.current;
  const saveStatus =
    persistMode === 'active' && !saveError
      ? `Saved automatically in this browser${lastSavedAt ? ` · last saved ${new Date(lastSavedAt).toLocaleTimeString()}` : ''}.`
      : persistMode === 'unavailable'
        ? 'Saving is unavailable in this browser. Changes are lost on reload.'
        : persistMode === 'blocked'
          ? 'Saving is paused because the saved data could not be read.'
          : persistMode === 'conflict'
            ? 'Saving is paused because another tab changed the data.'
            : `Saving failed: ${saveError}`;

  return {
    ws,
    wsRef,
    setWs,
    patchWs,
    persistMode,
    blockedLoad,
    saveError,
    saveStatus,
    bannerNotice,
    importReview,
    importError,
    fileInputRef,
    keepThisTabVersion,
    loadLatestFromStorage,
    retrySave,
    exportBackup,
    downloadRawSaved,
    discardSavedAndStartFresh,
    resetWorkspaceNow,
    chooseImportFile,
    onImportFileChosen,
    confirmImport,
    dismissImportReview,
  };
}
