/**
 * Generative AI's pure progress rules.
 *
 * The course reuses the ten-section workspace, but owns a separate progress family:
 * `gmod:<module>:<section>`, `gen:last` and `gencap`. A NumPy, LLM or Agentic record can never
 * complete a Generative AI section.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';

export const G_SECTION_KEY_PREFIX = 'gmod:';
export const G_LAST_KEY = 'gen:last';
/** The five-project capstone rubric self-check is a JSON array of criteria under this key. */
export const G_CAPSTONE_KEY = 'gencap';

export function gSectionKey(moduleId: string, section: NSectionKey): string {
  return `${G_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

export function gIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[gSectionKey(moduleId, section.key)]));
}

export function gSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[gSectionKey(moduleId, section.key)])).length;
}

export interface GProgress {
  modulesDone: number;
  modulesTotal: number;
  pct: number;
  sectionsDone: number;
  sectionsTotal: number;
}

export function generativeCertificate(
  progress: GProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export function gProgress(modules: { id: string }[], attempts: Record<string, unknown>): GProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = gSectionsDone(module.id, attempts);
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
export function gNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[gSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}
