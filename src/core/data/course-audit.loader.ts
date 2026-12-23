import type { CourseAuditReport } from '../learning/course-audit';
import raw from '../../../artifacts/course-audit-report.json';

/**
 * `artifacts/course-audit-report.json` is the single generated artifact for the course audit
 * report. The generator writes it from the same `build()` the suite asserts against, so the
 * owner content centre reads exactly the same numbers the audit prints.
 *
 * It is intentionally NOT under `public/generated/courses/`: that folder is the courses
 * generator's output tree, and the suite asserts that tree matches a fresh build byte-for-byte.
 * A hand-published artifact there would fail that assertion.
 *
 * The report is imported as JSON at build time. It used to read a `RAW_REPORT` global that no
 * bundler here defines, so loading the owner content page threw a ReferenceError and showed the
 * recovery screen. Regenerate the file with `node scripts/audit-write.cjs`.
 */
const report = raw as unknown as CourseAuditReport;

export const loadCourseAuditReport = (): CourseAuditReport | null => report ?? null;
