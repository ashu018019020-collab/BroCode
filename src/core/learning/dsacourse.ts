/**
 * DSA course's pure progress rules.
 *
 * The course reuses the ten-section mastery workspace but owns a separate progress family:
 * `dsamod:<module>:<section>`. Sharing `nmod:` or `nlpmod:` would make another course's tally count
 * DSA sections, so the family is deliberately distinct. No React, no store, no fetch.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';

export const DSA_SECTION_KEY_PREFIX = 'dsamod:';
export const DSA_LAST_KEY = 'dsa:last';
/** The capstone rubric self-check is a JSON array of criteria under this key. */
export const DSA_CAPSTONE_KEY = 'dsacap';

export function dsaSectionKey(moduleId: string, section: NSectionKey): string {
  return `${DSA_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

/** A module is complete only when every section has a real record. */
export function dsaIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[dsaSectionKey(moduleId, section.key)]));
}

export function dsaSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[dsaSectionKey(moduleId, section.key)])).length;
}

export interface DsaProgress {
  modulesDone: number;
  modulesTotal: number;
  pct: number;
  sectionsDone: number;
  sectionsTotal: number;
}

export function dsaCertificate(
  progress: DsaProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export function dsaProgress(modules: { id: string }[], attempts: Record<string, unknown>): DsaProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = dsaSectionsDone(module.id, attempts);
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
export function dsaNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[dsaSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}
