import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen, ChevronLeft, ChevronRight, Cpu, FlaskConical, GraduationCap, Play, Search,
  ShieldCheck, Target, Trophy,
} from 'lucide-react';
import { Bar } from '../../components/ui/ui';
import { useOsCourse } from '../../core/data/oscourse';
import { N_SECTION_LABEL, searchCourse } from '../../core/learning/ncourse';
import {
  OS_CAPSTONE_KEY, osCertificate, osIsModuleComplete, osNextPlace, osProgress, osSectionsDone,
} from '../../core/learning/oscourse';
import { saveAnswer, useStore } from '../../core/storage/store';
import { NModuleWorkspace, type NCourseWorkspace } from '../numpy-mastery/NWorkspace';
import { OsLogo } from './OsLogo';

const OS_WORKSPACE: NCourseWorkspace = {
  id: 'os',
  pageTitle: 'Operating Systems',
  route: '/os',
  sectionKey: (moduleId, section) => `osmod:${moduleId}:${section}`,
  lastKey: 'os:last',
  xpLabel: 'OS',
  logo: <OsLogo size={48} />,
};

/**
 * /os — Operating Systems: hardware to interview.
 *
 * Reuses the ten-section workspace, owns the `osmod:` progress family and `oscap` checklist.
 * Shareable: `?module=os06&section=coding` reopens the exact place after a refresh.
 */
export default function OsCoursePage() {
  const file = useOsCourse();
  const state = useStore();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const modules = file?.modules ?? [];
  const open = modules.find((module) => module.id === params.get('module')) ?? null;
  const progress = useMemo(() => osProgress(modules, state.attempts), [modules, state.attempts]);
  const next = useMemo(() => osNextPlace(modules, state.attempts), [modules, state.attempts]);
  const hits = useMemo(() => searchCourse(modules, query), [modules, query]);

  const capRaw = state.attempts[OS_CAPSTONE_KEY]?.answer ?? '';
  const checked = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(capRaw || '[]');
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
    } catch { return []; }
  }, [capRaw]);
  const rubric = file?.capstone?.rubric ?? [];
  const certificate = useMemo(() => osCertificate(progress, rubric, checked), [progress, rubric, checked]);
  const toggleCriterion = (criterion: string) => {
    const nextList = checked.includes(criterion) ? checked.filter((item) => item !== criterion) : [...checked, criterion];
    saveAnswer(OS_CAPSTONE_KEY, JSON.stringify(nextList));
  };

  const phases = useMemo(() => {
    const grouped = new Map<string, typeof modules>();
    for (const module of modules) {
      const phase = module.phase ?? 'Modules';
      const list = grouped.get(phase) ?? [];
      list.push(module);
      grouped.set(phase, list);
    }
    return [...grouped.entries()];
  }, [modules]);

  const openModule = (moduleId: string, section?: string) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set('module', moduleId);
    if (section) nextParams.set('section', section);
    else nextParams.delete('section');
    setParams(nextParams);
  };

  if (!file) {
    return (
      <div className="card" aria-busy="true">
        <div className="skeleton" style={{ height: 90 }} />
        <div className="skeleton" style={{ height: 320, marginTop: 12 }} />
      </div>
    );
  }

  const { course, stats } = file;

  if (open) {
    return (
      <NModuleWorkspace
        course={OS_WORKSPACE}
        courseTitle={course.title}
        module={open}
        modules={modules}
        bank={stats.bank.modules[open.id]}
        initialSection={params.get('section')}
        onOpen={openModule}
        onBack={() => {
          const nextParams = new URLSearchParams(params);
          nextParams.delete('module');
          nextParams.delete('section');
          setParams(nextParams);
        }}
      />
    );
  }

  return (
    <div>
      <Link className="small muted" to="/courses" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
        <ChevronLeft size={13} /> All courses
      </Link>

      <div className="card glow fadeup">
        <div className="row spread" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="row" style={{ gap: 12, minWidth: 'min(260px, 100%)' }}>
            <span className="cc-logo"><OsLogo size={64} /></span>
            <div style={{ minWidth: 0 }}>
              <div className="chip" style={{ marginBottom: 6 }}><Cpu size={12} /> OPERATING SYSTEMS</div>
              <h1 style={{ margin: 0 }}>{course.title}</h1>
              <p className="muted small" style={{ margin: '6px 0 0', maxWidth: 780 }}>{course.tagline}</p>
            </div>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip"><BookOpen size={12} /> {stats.modules} modules</span>
            <span className="chip"><Target size={12} /> {stats.entries.toLocaleString()} records</span>
            <span className="chip">{course.hours}h total</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {next && (
            <button type="button" className="btn primary" onClick={() => openModule(next.moduleId, next.section)}>
              <Play size={14} /> {progress.sectionsDone ? 'Continue' : 'Start'} learning
            </button>
          )}
          <Link className="btn small" to="/os-lab"><FlaskConical size={13} /> Open the 12 simulators</Link>
          <span className="chip"><ShieldCheck size={12} /> {stats.bySection.Interview} interview records</span>
          <span className="chip"><Trophy size={12} /> {progress.pct}% complete</span>
        </div>
        <div style={{ marginTop: 10 }}>
          <Bar pct={progress.pct} />
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            {progress.sectionsDone} / {progress.sectionsTotal} section records · {progress.modulesDone} / {progress.modulesTotal} modules complete
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <b className="small">Course outcomes</b>
          <span className="chip">{course.level}</span>
          <span className="chip">{stats.bySection['Coding Lab']} executable tasks</span>
        </div>
        <ul className="small muted" style={{ margin: '8px 0 0', paddingLeft: 18, columns: '2 300px' }}>
          {course.outcomes.map((outcome) => <li key={outcome} style={{ marginBottom: 4 }}>{outcome}</li>)}
        </ul>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <b className="small">Find a lesson</b>
          <span className="chip">{hits.length} matches</span>
        </div>
        <label className="row" style={{ gap: 8, marginTop: 8, alignItems: 'center' }}>
          <Search size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search scheduling, deadlock, paging, inode, RAID, containers…"
            aria-label="Search the Operating Systems course"
            style={{ flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit' }}
          />
        </label>
        {query.trim() && (
          <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            {hits.slice(0, 12).map((hit) => (
              <button
                key={`${hit.moduleId}:${hit.section}:${hit.title}`}
                type="button"
                className="chip"
                style={{ cursor: 'pointer', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                onClick={() => openModule(hit.moduleId, hit.section)}
                title={`${hit.moduleTitle} · ${N_SECTION_LABEL[hit.section]} · ${hit.title}`}
              >
                {hit.title}<span className="muted"> · {hit.moduleId} · {N_SECTION_LABEL[hit.section]}</span>
              </button>
            ))}
            {!hits.length && <span className="small muted">No record matches that query.</span>}
          </div>
        )}
      </div>

      {phases.map(([phase, list]) => (
        <section key={phase} style={{ marginTop: 16 }}>
          <div className="row spread" style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <b className="small">{phase}</b>
            <span className="chip">{list.length} modules</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
            {list.map((module) => {
              const done = osIsModuleComplete(module.id, state.attempts);
              const sections = osSectionsDone(module.id, state.attempts);
              return (
                <button
                  key={module.id}
                  type="button"
                  className="card"
                  style={{ textAlign: 'left', cursor: 'pointer', margin: 0, borderColor: done ? 'var(--green, #16a34a)' : undefined }}
                  onClick={() => openModule(module.id)}
                >
                  <div className="row spread" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <span className="chip">{String(module.no).padStart(2, '0')}</span>
                    <span className="chip">{module.level}</span>
                  </div>
                  <b className="small" style={{ display: 'block', marginTop: 8 }}>{module.title}</b>
                  <p className="small muted" style={{ margin: '6px 0 0' }}>{module.goal}</p>
                  <div className="row spread" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    <span className="small muted">{module.hours}h · {module.entries} records</span>
                    <span className="chip">{done ? '✓ complete' : `${sections}/10 sections`}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {file.capstone && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div>
              <div className="chip" style={{ marginBottom: 6 }}><Trophy size={12} /> CAPSTONE</div>
              <b>{file.capstone.title}</b>
            </div>
            <span className={`chip ${certificate.eligible ? 'easy' : ''}`}>
              {certificate.eligible ? 'certificate ready' : `${certificate.score}/100 rubric`}
            </span>
          </div>
          <p className="small muted" style={{ margin: '8px 0 0', maxWidth: 900 }}>{file.capstone.brief}</p>
          <p className="small muted" style={{ margin: '4px 0 0' }}><b>Input: </b>{file.capstone.dataset}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8, marginTop: 10 }}>
            {file.capstone.projects.map((project) => (
              <div key={project.name} style={{ border: '1px solid var(--line, #e3e8ef)', borderRadius: 12, padding: 10 }}>
                <div className="row spread" style={{ gap: 6 }}>
                  <b className="small">{project.name}</b>
                  <span className="chip">{project.level}</span>
                </div>
                <p className="small muted" style={{ margin: '4px 0 0' }}>{project.goal}</p>
                <ul className="small muted" style={{ margin: '6px 0 0', paddingLeft: 16 }}>
                  {project.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <div className="row spread" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <b className="small">Capstone rubric</b>
            <span className="small muted">{certificate.reason}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8, marginTop: 8 }}>
            {rubric.map((row) => (
              <label key={row.criterion} className="row" style={{ gap: 8, alignItems: 'flex-start', border: '1px solid var(--line, #e3e8ef)', borderRadius: 10, padding: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={checked.includes(row.criterion)}
                  onChange={() => toggleCriterion(row.criterion)}
                />
                <span className="small">
                  <b>{row.criterion}</b> · {row.weight}
                  <span className="muted" style={{ display: 'block' }}>{row.evidence}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Pass: {file.capstone.assessment.pass} Excellent: {file.capstone.assessment.excellent}
          </p>
        </div>
      )}

      <div className="card" style={{ marginTop: 12 }}>
        <b className="small">Next after this course</b>
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          Operating Systems is the base for distributed systems, databases and systems design. The natural
          next step is to take these primitives — scheduling, memory, concurrency, storage — and reason
          about them across machines: replication, consistency, partitioning and failure.
        </p>
        <Link className="btn small" to="/courses" style={{ marginTop: 8 }}>
          <ChevronRight size={12} /> Back to all courses
        </Link>
      </div>
    </div>
  );
}
