import type { CoverVariant } from '../types/workspace';

/**
 * Legacy (schema v1 / v2) data shapes. They are validated with the original
 * rules and then migrated in memory to schema v3 (see migrateLegacy).
 */
export type LegacyPriority = 'high' | 'medium' | 'low';
export type ProjectStatus = 'Active' | 'Planning' | 'Review';
export type ResearchStatus = 'Exploring' | 'Synthesizing' | 'Archived';

export interface LegacyProject {
  id: string; title: string; subtitle: string; description: string; status: ProjectStatus;
  accentColor: string; coverVariant: CoverVariant; targetDate: string; deliverables: string[];
}
export interface LegacyResearch {
  id: string; title: string; domain: string; summary: string; keyQuestion: string; status: ResearchStatus;
  accentColor: string; coverVariant: CoverVariant; sourcesCount: number; lastUpdated: string; findings: string[];
}
export interface LegacyTask {
  id: string; title: string; notes: string; completed: boolean; isToday: boolean; priority: LegacyPriority;
  estimate: string; dueLabel: string; createdAt: string; projectId?: string; researchId?: string;
}
export interface LegacyOrders { today: string[]; allTasks: string[]; projects: string[]; research: string[] }
export interface LegacyData {
  tasks: LegacyTask[]; projects: LegacyProject[]; researchTopics: LegacyResearch[];
  compactDensity: boolean; orders: LegacyOrders;
}
export type LegacyResult = { ok: true; data: LegacyData } | { ok: false; errors: string[] };

const PRIORITIES: readonly LegacyPriority[] = ['high', 'medium', 'low'];
const PROJECT_STATUSES: readonly ProjectStatus[] = ['Active', 'Planning', 'Review'];
const RESEARCH_STATUSES: readonly ResearchStatus[] = ['Exploring', 'Synthesizing', 'Archived'];
const COVER_VARIANTS: readonly CoverVariant[] = ['orbit', 'topography', 'prism', 'matrix', 'wave', 'bauhaus'];
const EMPTY_ORDERS: LegacyOrders = { today: [], allTasks: [], projects: [], research: [] };
type Rec = Record<string, unknown>;

const isRecord = (v: unknown): v is Rec =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const MAX_ERRORS = 8;

/**
 * Validates an unknown value as WorkspaceData. Checks required fields, types,
 * enum values, unique IDs and that task links point at existing records.
 * Returns a cleaned copy (unknown fields dropped, focus state cleared).
 */
export function validateLegacyData(input: unknown, version: number): LegacyResult {
  const errors: string[] = [];
  const err = (msg: string) => {
    if (errors.length < MAX_ERRORS) errors.push(msg);
  };

  if (!isRecord(input)) {
    return { ok: false, errors: ['Data must be an object.'] };
  }

  const str = (r: Rec, key: string, where: string): string => {
    const v = r[key];
    if (typeof v !== 'string') {
      err(`${where}: "${key}" must be text.`);
      return '';
    }
    return v;
  };
  const bool = (r: Rec, key: string, where: string): boolean => {
    const v = r[key];
    if (typeof v !== 'boolean') {
      err(`${where}: "${key}" must be true or false.`);
      return false;
    }
    return v;
  };
  const oneOf = <T extends string>(r: Rec, key: string, allowed: readonly T[], where: string): T => {
    const v = r[key];
    if (typeof v !== 'string' || !allowed.includes(v as T)) {
      err(`${where}: "${key}" must be one of ${allowed.join(', ')}.`);
      return allowed[0];
    }
    return v as T;
  };
  const strArray = (r: Rec, key: string, where: string): string[] => {
    const v = r[key];
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
      err(`${where}: "${key}" must be a list of text values.`);
      return [];
    }
    return [...v] as string[];
  };
  const id = (r: Rec, where: string, seen: Set<string>): string => {
    const v = r.id;
    if (typeof v !== 'string' || v.trim() === '') {
      err(`${where}: "id" must be non-empty text.`);
      return '';
    }
    if (seen.has(v)) err(`${where}: duplicate id "${v}".`);
    seen.add(v);
    return v;
  };
  const list = (key: string): unknown[] => {
    const v = input[key];
    if (!Array.isArray(v)) {
      err(`"${key}" must be a list.`);
      return [];
    }
    return v;
  };

  const projectIds = new Set<string>();
  const projects: LegacyProject[] = list('projects').map((raw, i) => {
    const where = `Project #${i + 1}`;
    if (!isRecord(raw)) {
      err(`${where} must be an object.`);
      return null;
    }
    return {
      id: id(raw, where, projectIds),
      title: str(raw, 'title', where),
      subtitle: str(raw, 'subtitle', where),
      description: str(raw, 'description', where),
      status: oneOf(raw, 'status', PROJECT_STATUSES, where),
      accentColor: str(raw, 'accentColor', where),
      coverVariant: oneOf(raw, 'coverVariant', COVER_VARIANTS, where),
      targetDate: str(raw, 'targetDate', where),
      deliverables: strArray(raw, 'deliverables', where),
    };
  }).filter((p): p is LegacyProject => p !== null);

  const researchIds = new Set<string>();
  const researchTopics: LegacyResearch[] = list('researchTopics').map((raw, i) => {
    const where = `Research topic #${i + 1}`;
    if (!isRecord(raw)) {
      err(`${where} must be an object.`);
      return null;
    }
    const sources = raw.sourcesCount;
    if (typeof sources !== 'number' || !Number.isInteger(sources) || sources < 0) {
      err(`${where}: "sourcesCount" must be a whole number of 0 or more.`);
    }
    return {
      id: id(raw, where, researchIds),
      title: str(raw, 'title', where),
      domain: str(raw, 'domain', where),
      summary: str(raw, 'summary', where),
      keyQuestion: str(raw, 'keyQuestion', where),
      status: oneOf(raw, 'status', RESEARCH_STATUSES, where),
      accentColor: str(raw, 'accentColor', where),
      coverVariant: oneOf(raw, 'coverVariant', COVER_VARIANTS, where),
      sourcesCount: typeof sources === 'number' ? sources : 0,
      lastUpdated: str(raw, 'lastUpdated', where),
      findings: strArray(raw, 'findings', where),
    };
  }).filter((r): r is LegacyResearch => r !== null);

  const taskIds = new Set<string>();
  const tasks: LegacyTask[] = list('tasks').map((raw, i) => {
    const where = `Task #${i + 1}`;
    if (!isRecord(raw)) {
      err(`${where} must be an object.`);
      return null;
    }
    const optionalRef = (key: 'projectId' | 'researchId', known: Set<string>, label: string) => {
      const v = raw[key];
      if (v === undefined || v === null || v === '') return undefined;
      if (typeof v !== 'string') {
        err(`${where}: "${key}" must be text when present.`);
        return undefined;
      }
      if (!known.has(v)) err(`${where}: links to ${label} "${v}", which does not exist.`);
      return v;
    };
    const task: LegacyTask = {
      id: id(raw, where, taskIds),
      title: str(raw, 'title', where),
      notes: str(raw, 'notes', where),
      completed: bool(raw, 'completed', where),
      isToday: bool(raw, 'isToday', where),
      priority: oneOf(raw, 'priority', PRIORITIES, where),
      estimate: str(raw, 'estimate', where),
      dueLabel: str(raw, 'dueLabel', where),
      createdAt: str(raw, 'createdAt', where),
    };
    const projectId = optionalRef('projectId', projectIds, 'project');
    const researchId = optionalRef('researchId', researchIds, 'research topic');
    if (projectId) task.projectId = projectId;
    if (researchId) task.researchId = researchId;
    // isActiveFocus is transient UI state and is intentionally not restored.
    return task;
  }).filter((t): t is LegacyTask => t !== null);

  let compactDensity = true;
  if (input.preferences !== undefined) {
    if (!isRecord(input.preferences)) {
      err('"preferences" must be an object.');
    } else if (input.preferences.compactDensity !== undefined) {
      if (typeof input.preferences.compactDensity !== 'boolean') {
        err('preferences: "compactDensity" must be true or false.');
      } else {
        compactDensity = input.preferences.compactDensity;
      }
    }
  }

  let orders: LegacyOrders;
  if (version < 2) {
    // Migration from version 1: there was no manual order, so the current list order becomes the order.
    orders = migrateV1Orders(tasks, projects, researchTopics);
  } else {
    orders = { ...EMPTY_ORDERS };
    if (!isRecord(input.orders)) {
      err('"orders" must be an object.');
    } else {
      const o = input.orders;
      (Object.keys(EMPTY_ORDERS) as (keyof LegacyOrders)[]).forEach((k) => {
        const v = o[k];
        if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
          err(`orders: "${k}" must be a list of IDs.`);
        } else {
          orders[k] = [...v] as string[];
        }
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  const data: LegacyData = { tasks, projects, researchTopics, compactDensity, orders };
  // Unknown or duplicate IDs in an order are ignored, never treated as records.
  return { ok: true, data: { ...data, orders: normalizeOrders(data) } };
}

/** Version 1 → 2: the order records were stored in becomes the explicit order. */
function migrateV1Orders(
  tasks: LegacyTask[],
  projects: LegacyProject[],
  researchTopics: LegacyResearch[]
): LegacyOrders {
  return {
    today: tasks.filter((t) => t.isToday).map((t) => t.id),
    allTasks: tasks.map((t) => t.id),
    projects: projects.map((p) => p.id),
    research: researchTopics.map((r) => r.id),
  };
}

/**
 * Removes stale and duplicate IDs from the section orders: IDs of deleted
 * records, and IDs of tasks that are no longer pinned to Today.
 */
function normalizeOrders(data: LegacyData): LegacyOrders {
  const clean = (ids: string[], valid: Set<string>) => {
    const seen = new Set<string>();
    return ids.filter((id) => {
      if (!valid.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  };
  return {
    today: clean(data.orders.today, new Set(data.tasks.filter((t) => t.isToday).map((t) => t.id))),
    allTasks: clean(data.orders.allTasks, new Set(data.tasks.map((t) => t.id))),
    projects: clean(data.orders.projects, new Set(data.projects.map((p) => p.id))),
    research: clean(data.orders.research, new Set(data.researchTopics.map((r) => r.id))),
  };
}

