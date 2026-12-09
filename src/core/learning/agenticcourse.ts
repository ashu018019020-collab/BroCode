/**
 * Agentic AI Engineering's pure progress rules.
 *
 * The course reuses the ten-section mastery shape and workspace, but owns a separate progress
 * family: `amod:<module>:<section>`, `agent:last` and `agentcap`. Sharing another family would make
 * the wrong course's achievement tally count these sections.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';

export const A_SECTION_KEY_PREFIX = 'amod:';
export const A_LAST_KEY = 'agent:last';
/** The capstone rubric self-check is a JSON array of criteria under this key. */
export const A_CAPSTONE_KEY = 'agentcap';

export function aSectionKey(moduleId: string, section: NSectionKey): string {
  return `${A_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

/** A module is complete only when every section has a real record. */
export function aIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[aSectionKey(moduleId, section.key)]));
}

export function aSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[aSectionKey(moduleId, section.key)])).length;
}

export interface AProgress {
  modulesDone: number;
  modulesTotal: number;
  pct: number;
  sectionsDone: number;
  sectionsTotal: number;
}

/**
 * The certificate uses the shared derived rule: every section recorded AND the capstone rubric at
 * the published pass mark. A module count or a checkpoint score alone is never enough.
 */
export function agenticCertificate(
  progress: AProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export function aProgress(modules: { id: string }[], attempts: Record<string, unknown>): AProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = aSectionsDone(module.id, attempts);
    sectionsDone += done;
    if (done === N_SECTIONS.length) modulesDone += 1;
  }
  return {
    modulesDone,
    modulesTotal: modules.length,
    pct: total > 0 ? Math.round((sectionsDone / total) * 100) : 0,
    sectionsDone,
    sectionsTotal: total,
  };
}

/** The first section of the first unfinished module, in course order. */
export function aNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[aSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}
