/**
 * "Where is this taught?" — the one rule behind the links a wrong answer offers.
 *
 * A bank item already carries everything needed to answer that: its `sectionId` (the section whose
 * lesson teaches the topic), the `pb:<chapter>` tag the playbook import wrote (the source chapter
 * that contributed it) and `pdfPage` (the page of the bundled book it was extracted from). Nothing
 * here invents a destination: every target is a route the app really serves —
 *
 *   · `/lesson/<section>/learn`  — the concept stage of the section that teaches the item;
 *   · `/course/<slug>/<step>`     — the COURSE STEP that owns the item's section (the `chapter` tag);
 *   · `/pdf/<page>`               — the guide page it came from (guide.pdf);
 *   · `/pdf/playbook/<page>`      — the playbook page, for items carrying the `playbook` tag;
 *   · `/playbook#<chapter>`       — the playbook chapter that contributed a `pb:NN` item.
 *
 * Pure on purpose (no React, no store, no data loaders) so `scripts/tests/teaches.test.mjs` can drive
 * it directly, and so the Question Bank row and the in-lesson stage panel call the SAME function
 * instead of each spelling a route of its own.
 */

export interface TeachingTarget {
  kind: 'concept' | 'course' | 'reference' | 'chapter';
  /** A real in-app route. */
  to: string;
  /** What the link opens, in the item's own terms. */
  label: string;
}

export interface TeachingSection {
  no?: number | null;
  title?: string | null;
}

/**
 * The course and step that own the item's section — the generated pack's `course` and `chapter`
 * tags, resolved by the caller from `courseOfSection()` against the published course index (a
 * section→step map), so no course FILE (python.json alone is 1.5 MB) has to be downloaded to link
 * a single answer.
 */
export interface TeachingCourse {
  slug: string;
  title: string;
  step: number;
}

/** The subset of a bank record the rule reads. */
export interface TeachableRecord {
  sectionId: string;
  tags?: readonly string[];
  pdfPage?: number;
}

/**
 * The targets for one item, in reading order: the concept first (the thing that teaches it), then
 * the course step that owns it, then the source page, then the playbook chapter it came from.
 *
 * An item whose page is missing, zero, fractional or not a number contributes no reference target —
 * a link to `/pdf/0` would be a promise the reader cannot keep.
 */
export function teachingTargets(
  record: TeachableRecord,
  section?: TeachingSection,
  course?: TeachingCourse,
): TeachingTarget[] {
  const tags = record.tags ?? [];
  const targets: TeachingTarget[] = [];

  const conceptLabel = section?.title
    ? `${section.no != null ? `s${String(section.no).padStart(2, '0')} · ` : ''}${section.title}`
    : record.sectionId;
  targets.push({
    kind: 'concept',
    to: `/lesson/${record.sectionId}/learn`,
    label: `Concept · ${conceptLabel}`,
  });

  // The chapter tag: the course step that owns this section. Absent when no course claims the
  // section (or while the index is still loading), so the row degrades to concept + reference.
  if (course && Number.isInteger(course.step) && course.step > 0) {
    targets.push({
      kind: 'course',
      to: `/course/${course.slug}/${course.step}`,
      label: `${course.title} · step ${course.step}`,
    });
  }

  const page = Number(record.pdfPage);
  if (Number.isInteger(page) && page > 0) {
    const playbook = tags.includes('playbook');
    targets.push({
      kind: 'reference',
      to: playbook ? `/pdf/playbook/${page}` : `/pdf/${page}`,
      label: `${playbook ? 'Playbook' : 'Guide'} p.${page}`,
    });
  }

  // `pb:18` → `'18'`. The import's own tag, never guessed from the text.
  const chapter = tags.find((tag) => /^pb:\d{2}$/.test(tag))?.slice(3);
  if (chapter) {
    targets.push({
      kind: 'chapter',
      to: `/playbook#${chapter}`,
      label: `Playbook ch.${chapter}`,
    });
  }

  return targets;
}
