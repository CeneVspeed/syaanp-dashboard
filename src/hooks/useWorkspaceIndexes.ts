import { useMemo } from 'react';
import type { CustomSection, SectionItem, Task } from '../types/workspace';
import { sortTasksByClosestDeadline } from '../data/workspaceHelpers';

export interface WorkspaceIndexes {
  sectionById: Map<string, CustomSection>;
  itemById: Map<string, SectionItem>;
  itemsBySection: Map<string, SectionItem[]>;
  sortedTasksByItem: Map<string, Task[]>;
  sortedTasksBySection: Map<string, Task[]>;
}

/**
 * Memoized O(1) entity and reverse-link indexes built once per data change.
 * Eliminates O(I * T) and O(T * (S + I)) linear scans across tiles, rows, and search.
 */
export function useWorkspaceIndexes(
  sections: CustomSection[],
  items: SectionItem[],
  tasks: Task[]
): WorkspaceIndexes {
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const { itemById, itemsBySection } = useMemo(() => {
    const byId = new Map<string, SectionItem>();
    const bySec = new Map<string, SectionItem[]>();
    for (const it of items) {
      byId.set(it.id, it);
      let arr = bySec.get(it.sectionId);
      if (!arr) {
        arr = [];
        bySec.set(it.sectionId, arr);
      }
      arr.push(it);
    }
    return { itemById: byId, itemsBySection: bySec };
  }, [items]);

  const { sortedTasksByItem, sortedTasksBySection } = useMemo(() => {
    const byItem = new Map<string, Task[]>();
    const bySec = new Map<string, Task[]>();
    for (const t of tasks) {
      const links = t.links;
      if (!links) continue;
      for (const [secId, itemId] of Object.entries(links)) {
        if (!itemId) continue;
        const itemKey = `${secId}:${itemId}`;
        let itemList = byItem.get(itemKey);
        if (!itemList) {
          itemList = [];
          byItem.set(itemKey, itemList);
        }
        itemList.push(t);

        let secList = bySec.get(secId);
        if (!secList) {
          secList = [];
          bySec.set(secId, secList);
        }
        secList.push(t);
      }
    }
    for (const [k, list] of byItem) byItem.set(k, sortTasksByClosestDeadline(list));
    for (const [k, list] of bySec) bySec.set(k, sortTasksByClosestDeadline(list));
    return { sortedTasksByItem: byItem, sortedTasksBySection: bySec };
  }, [tasks]);

  return useMemo(
    () => ({ sectionById, itemById, itemsBySection, sortedTasksByItem, sortedTasksBySection }),
    [sectionById, itemById, itemsBySection, sortedTasksByItem, sortedTasksBySection]
  );
}
