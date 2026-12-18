import type { CustomSection, FluidRect, SectionItem, Task } from '../types/workspace';

export interface Collections {
  sections: CustomSection[];
  items: SectionItem[];
  tasks: Task[];
  fluidRects: Record<string, FluidRect>;
  selectedSectionIds: string[];
}

const unlink = (tasks: Task[], sectionId: string, itemId?: string): Task[] =>
  tasks.map((t) => {
    if (!t.links || !t.links[sectionId] || (itemId !== undefined && t.links[sectionId] !== itemId)) return t;
    const links = { ...t.links };
    delete links[sectionId];
    return { ...t, links };
  });

/** Deletes one item and clears only the matching task link. Tasks are never removed. */
export function deleteSectionItem(data: Collections, itemId: string): Collections {
  const item = data.items.find((i) => i.id === itemId);
  if (!item) return data;
  return { ...data, items: data.items.filter((i) => i.id !== itemId), tasks: unlink(data.tasks, item.sectionId, itemId) };
}

/** Deletes a section, its items, its layout entry and every task link to it. Tasks are kept. */
export function deleteCustomSection(data: Collections, sectionId: string): Collections {
  const fluidRects = { ...data.fluidRects };
  delete fluidRects[sectionId];
  return {
    sections: data.sections.filter((s) => s.id !== sectionId),
    items: data.items.filter((i) => i.sectionId !== sectionId),
    tasks: unlink(data.tasks, sectionId),
    fluidRects,
    selectedSectionIds: data.selectedSectionIds.filter((x) => x !== sectionId),
  };
}
