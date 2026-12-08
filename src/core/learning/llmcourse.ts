/**
 * Large Language Models' pure progress rules.
 *
 * The course reuses the ten-section mastery shape and workspace, but owns a separate progress
 * family: `lmod:<module>:<section>`. Sharing `nmod:`, `mmod:` or `dmod:` would make another
 * course's achievement tally count LLM sections, so the family is deliberately distinct.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';

export const L_SECTION_KEY_PREFIX = 'lmod:';
export const L_LAST_KEY = 'llm:last';
/** The capstone rubric self-check is a JSON array of criteria under this key. */
export const L_CAPSTONE_KEY = 'llmcap';

export function lSectionKey(moduleId: string, section: NSectionKey): string {
  return `${L_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

/** A module is complete only when every section has a real record. */
export function lIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[lSectionKey(moduleId, section.key)]));
}

export function lSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[lSectionKey(moduleId, section.key)])).length;
}

export interface LProgress {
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
export function llmCertificate(
  progress: LProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export function lProgress(modules: { id: string }[], attempts: Record<string, unknown>): LProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = lSectionsDone(module.id, attempts);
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
export function lNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[lSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}
