/**
 * Deep Learning's pure progress rules.
 *
 * The course reuses the ten-section mastery shape and workspace, but owns a separate progress
 * family: `dmod:<module>:<section>`. Sharing `nmod:` or `mmod:` would make another course's
 * achievement tally count Deep Learning sections, so the family is deliberately distinct.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';

export const D_SECTION_KEY_PREFIX = 'dmod:';
export const D_LAST_KEY = 'dl:last';
/** The capstone rubric self-check is a JSON array of criteria under this key. */
export const D_CAPSTONE_KEY = 'dlcap';

export function dSectionKey(moduleId: string, section: NSectionKey): string {
  return `${D_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

/** A module is complete only when every section has a real record. */
export function dIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[dSectionKey(moduleId, section.key)]));
}

export function dSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[dSectionKey(moduleId, section.key)])).length;
}

export interface DProgress {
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
export function dlCertificate(
  progress: DProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export function dProgress(modules: { id: string }[], attempts: Record<string, unknown>): DProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = dSectionsDone(module.id, attempts);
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
export function dNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[dSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}
