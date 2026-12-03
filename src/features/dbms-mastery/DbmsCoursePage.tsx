import { BookOpen, Database, GraduationCap, Layers, ShieldCheck } from 'lucide-react';
import { useDbmsMasterclass } from '../../core/data/dbmsmasterclass';
import { masterclassQuestionCount } from '../../core/learning/masterclass';
import { MasterclassPanel } from '../labs/SqlMasterclass';
import { DbmsLogo } from './DbmsLogo';

/**
 * The DBMS Masterclass.
 *
 * 8 phases, 26 modules and 416 authored learning sections generated from
 * `content/dbms-mastery/` by `scripts/dbms-masterclass.cjs`. It is a standalone
 * general-technology course: it does not claim a step in the 36-step AI Engineer roadmap.
 */
export default function DbmsCoursePage() {
  const file = useDbmsMasterclass();

  if (!file) {
    return (
      <div className="card">
        <div className="skeleton" style={{ height: 90 }} />
        <div className="skeleton" style={{ height: 320, marginTop: 12 }} />
      </div>
    );
  }

  const { course, stats, phases, projects, interviewRounds, modules } = file;
  const bankItems = masterclassQuestionCount(stats);
  const moduleById = new Map(modules.map((module) => [module.id, module] as const));

  return (
    <div>
      <div className="card glow fadeup">
        <div className="row spread" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="row" style={{ gap: 12, minWidth: 'min(260px, 100%)' }}>
            <span className="cc-logo"><DbmsLogo size={64} /></span>
            <div style={{ minWidth: 0 }}>
              <div className="chip" style={{ marginBottom: 6 }}>
                <GraduationCap size={12} /> DBMS MASTERCLASS
              </div>
              <h1 style={{ margin: 0 }}>{course.title}</h1>
              <p className="muted small" style={{ margin: '6px 0 0', maxWidth: 680 }}>{course.tagline}</p>
            </div>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip"><Layers size={12} /> {stats.phases} phases</span>
            <span className="chip"><BookOpen size={12} /> {stats.modules} modules</span>
            <span className="chip"><Database size={12} /> {stats.sections} learning sections</span>
            <span className="chip"><ShieldCheck size={12} /> {bankItems} bank items</span>
            <span className="chip">{course.hours}h</span>
          </div>
        </div>
        <p className="small muted" style={{ margin: '12px 0 0', maxWidth: 900 }}>{course.description}</p>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          Estimated study time: <b>{stats.estimatedMinutes.toLocaleString()} minutes</b> across {stats.topics} authored
          topics, 16 sections per module, {stats.bank} bank items and {stats.projects} projects. SQL examples are
          engine-neutral unless marked; the bundled in-browser runtime is SQLite, not every production engine.
        </p>
      </div>

      <MasterclassPanel file={file} label="DBMS MASTERCLASS" />

      <div className="sec-head" style={{ marginTop: 14 }}>
        <h2><Layers size={16} color="var(--blue, #2563eb)" /> 8 phases · 26 modules</h2><span className="line" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(360px, 100%), 1fr))', gap: 10 }}>
        {phases.map((phase) => (
          <div key={phase.id} className="card" style={{ margin: 0 }}>
            <div className="row spread" style={{ gap: 6, alignItems: 'flex-start' }}>
              <b className="small">Phase {String(phase.no).padStart(2, '0')} — {phase.title}</b>
              <span className="chip">{phase.modules.length} modules</span>
            </div>
            <p className="small muted" style={{ margin: '5px 0 0' }}>{phase.goal}</p>
            <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {phase.modules.map((id) => {
                const module = moduleById.get(id);
                return module ? <li key={id}>{String(module.no).padStart(2, '0')} · {module.title}</li> : null;
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="sec-head" style={{ marginTop: 14 }}>
        <h2><BookOpen size={16} color="var(--blue, #2563eb)" /> Projects and interview defence</h2><span className="line" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(360px, 100%), 1fr))', gap: 10 }}>
        {projects.map((project) => (
          <div key={project.tier} className="card" style={{ margin: 0 }}>
            <span className="chip">{project.tier}</span>
            <b className="small" style={{ display: 'block', marginTop: 6 }}>{project.title}</b>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{project.brief}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 10 }}>
        <b className="small">Mock interview rounds</b>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {interviewRounds.map((round) => (
            <span key={round.id} className="chip" title={round.modules.map((id) => moduleById.get(id)?.title ?? id).join(', ')}>
              {round.title} · {round.modules.length}
            </span>
          ))}
        </div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          Each round maps to authored modules and uses the same stored learn-bank attempts as the course panel;
          no company-specific interview claims are made.
        </p>
      </div>

      <div className="sec-head" style={{ marginTop: 14 }}>
        <h2><BookOpen size={16} color="var(--blue, #2563eb)" /> Learning outcomes</h2><span className="line" />
      </div>
      <div className="card">
        <ol className="small muted" style={{ margin: 0, paddingLeft: 18, columns: 2, columnGap: 24 }}>
          {course.outcomes.map((outcome) => <li key={outcome} style={{ marginBottom: 6 }}>{outcome}</li>)}
        </ol>
        <p className="small muted" style={{ margin: '10px 0 0' }}>{course.standard}</p>
      </div>
    </div>
  );
}
