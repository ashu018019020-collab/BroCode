/**
 * Operating Systems' pure progress rules.
 *
 * A separate family (`osmod:<module>:<section>`) so no other course's tally can count OS work.
 * The capstone rubric self-check lives under `oscap`. No React, no store, no fetch.
 */
import { N_SECTIONS, courseCertificate, type NCertificate, type NSectionKey } from './ncourse';
import type { NCourseFile } from './ncourse';

export const OS_SECTION_KEY_PREFIX = 'osmod:';
export const OS_LAST_KEY = 'os:last';
export const OS_CAPSTONE_KEY = 'oscap';

export function osSectionKey(moduleId: string, section: NSectionKey): string {
  return `${OS_SECTION_KEY_PREFIX}${moduleId}:${section}`;
}

export function osIsModuleComplete(moduleId: string, attempts: Record<string, unknown>): boolean {
  return N_SECTIONS.every((section) => Boolean(attempts[osSectionKey(moduleId, section.key)]));
}

export function osSectionsDone(moduleId: string, attempts: Record<string, unknown>): number {
  return N_SECTIONS.filter((section) => Boolean(attempts[osSectionKey(moduleId, section.key)])).length;
}

export interface OsProgress {
  modulesDone: number;
  modulesTotal: number;
  pct: number;
  sectionsDone: number;
  sectionsTotal: number;
}

export function osProgress(modules: { id: string }[], attempts: Record<string, unknown>): OsProgress {
  const total = modules.length * N_SECTIONS.length;
  let sectionsDone = 0;
  let modulesDone = 0;
  for (const module of modules) {
    const done = osSectionsDone(module.id, attempts);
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
export function osNextPlace(
  modules: { id: string }[],
  attempts: Record<string, unknown>,
): { moduleId: string; section: NSectionKey } | null {
  for (const module of modules) {
    for (const section of N_SECTIONS) {
      if (!attempts[osSectionKey(module.id, section.key)]) return { moduleId: module.id, section: section.key };
    }
  }
  return null;
}

export function osCertificate(
  progress: OsProgress,
  rubric: { criterion: string; weight: number }[],
  checked: string[],
): NCertificate {
  return courseCertificate(progress, rubric, checked);
}

export interface OsCapstoneProject {
  name: string;
  level: string;
  goal: string;
  requirements: string[];
  deliverables: string[];
  stretch: string[];
}

export interface OsCapstone {
  title: string;
  brief: string;
  dataset: string;
  projects: OsCapstoneProject[];
  milestones: string[];
  rubric: { criterion: string; weight: number; evidence: string }[];
  assessment: { pass: string; excellent: string };
}

/** The published artifact, with this course's five-project capstone shape. */
export type OsCourseFile = Omit<NCourseFile, 'capstone'> & { capstone?: OsCapstone };
