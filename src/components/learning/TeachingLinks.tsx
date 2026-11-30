import { Link } from 'react-router-dom';
import { BookOpen, Compass, FileText, Route } from 'lucide-react';
import {
  teachingTargets, type TeachableRecord, type TeachingCourse, type TeachingSection,
} from '../../core/learning/teaches';

const ICON = { concept: Compass, course: Route, reference: FileText, chapter: BookOpen } as const;
const TITLE = {
  concept: 'Open the lesson stage that teaches this topic',
  course: 'Open the course step that owns this item',
  reference: 'Open the page this item was extracted from',
  chapter: 'Open the playbook chapter this item came from',
} as const;

/**
 * The "where this is taught" row shown beside a wrong answer.
 *
 * Both surfaces that grade a bank item (the Question Bank's `QuestionCard` and the in-lesson
 * `StageQnA` panel) render THIS component, so the two can never offer different destinations for
 * the same item — the rule itself lives in the pure `core/learning/teaches.ts`.
 */
export function TeachingLinks({
  question, section, course, wrong = false,
}: {
  question: TeachableRecord;
  section?: TeachingSection;
  /** The course step that owns the item's section — the pack's `course`/`chapter` tags. */
  course?: TeachingCourse;
  /** The learner graded this answer wrong: the row is the follow-up, not decoration. */
  wrong?: boolean;
}) {
  // The concept target is unconditional, so the row is never empty.
  const targets = teachingTargets(question, section, course);
  return (
    <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
      <span className="small muted">{wrong ? 'Galat — yahan se seekho:' : 'Where this is taught:'}</span>
      {targets.map((target) => {
        const Icon = ICON[target.kind];
        return (
          <Link
            key={target.to}
            className="chip"
            to={target.to}
            title={TITLE[target.kind]}
          >
            <Icon size={11} /> {target.label}
          </Link>
        );
      })}
    </div>
  );
}
