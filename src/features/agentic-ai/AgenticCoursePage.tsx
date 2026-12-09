import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen, ChevronLeft, ChevronRight, FlaskConical, GraduationCap, Play, Search,
  ShieldCheck, Target, Trophy,
} from 'lucide-react';
import { Bar } from '../../components/ui/ui';
import { useAgenticCourse } from '../../core/data/agenticcourse';
import { N_SECTION_LABEL, searchCourse } from '../../core/learning/ncourse';
import {
  A_CAPSTONE_KEY, aIsModuleComplete, aNextPlace, aProgress, aSectionsDone, agenticCertificate,
} from '../../core/learning/agenticcourse';
import { saveAnswer, setState, useStore } from '../../core/storage/store';
import { useAuth } from '../../core/auth/AuthProvider';
import {
  agenticSyncStatus, agenticSyncSummary, collectAgenticProgress, mergeAgenticProgress,
} from '../../core/learning/agentic-sync';
import { loadAgenticProgress, saveAgenticProgress } from '../../core/data/agentic-progress';
import { NModuleWorkspace, type NCourseWorkspace } from '../numpy-mastery/NWorkspace';
import { AgenticLogo } from './AgenticLogo';
import './agentic.css';

const AGENTIC_WORKSPACE: NCourseWorkspace = {
  id: 'agentic-ai',
  pageTitle: 'Agentic AI Engineering',
  route: '/agentic-ai',
  sectionKey: (moduleId, section) => `amod:${moduleId}:${section}`,
  lastKey: 'agent:last',
  xpLabel: 'Agentic AI Engineering',
  logo: <AgenticLogo size={48} />,
  mobileTabs: true,
  split: '55/45',
};

/**
 * /agentic-ai — Agentic AI Engineering: Beginner to Advanced.
 *
 * The same ten-section workspace as NumPy, ML, Deep Learning and LLMs, with its own `amod:`
 * progress family and `agentcap` checklist. Every Learn topic carries adjacent executable code, and
 * the workspace keeps the editor beside it on desktop and in a Learn/Code tab on mobile.
 */
export default function AgenticCoursePage() {
  const file = useAgenticCourse();
  const state = useStore();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const modules = file?.modules ?? [];
  const open = modules.find((module) => module.id === params.get('module')) ?? null;
  const progress = useMemo(() => aProgress(modules, state.attempts), [modules, state.attempts]);
  const next = useMemo(() => aNextPlace(modules, state.attempts), [modules, state.attempts]);
  const hits = useMemo(() => searchCourse(modules, query), [modules, query]);

  const capRaw = state.attempts[A_CAPSTONE_KEY]?.answer ?? '';
  const checked = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(capRaw || '[]');
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
    } catch { return []; }
  }, [capRaw]);
  const rubric = file?.capstone?.rubric ?? [];
  const certificate = useMemo(() => agenticCertificate(progress, rubric, checked), [progress, rubric, checked]);
  const toggleCriterion = (criterion: string) => {
    const nextList = checked.includes(criterion) ? checked.filter((item) => item !== criterion) : [...checked, criterion];
    saveAnswer(A_CAPSTONE_KEY, JSON.stringify(nextList));
  };
  const learnerName = (state.profile.name || 'Learner').trim();
  const { user } = useAuth();
  /*
   * Dedicated Agentic sync. Only `amod:` section records, the exact `agentcap` checklist, the exact
   * `agent:last` resume pointer and `code:agentic-ai:` topic code are collected. The other courses'
   * keys never enter this path. Pull once on account arrival, merge local-first, then push a
   * debounced copy after changes.
   */
  const [syncState, setSyncState] = useState<'idle' | 'pulling' | 'synced' | 'local' | 'saving' | 'rejected' | 'migration'>('idle');
  const pushed = useRef('');
  const pulled = useRef(false);
  const syncPayload = useMemo(() => collectAgenticProgress(state.attempts), [state.attempts]);
  const syncSignature = useMemo(() => JSON.stringify(syncPayload), [syncPayload]);

  useEffect(() => { pulled.current = false; setSyncState('idle'); }, [user?.id]);

  useEffect(() => {
    if (!user || pulled.current) return;
    pulled.current = true;
    setSyncState('pulling');
    let alive = true;
    loadAgenticProgress().then((result) => {
      if (!alive) return;
      if (!result.ok) {
        setSyncState(agenticSyncStatus(result.reason));
        return;
      }
      /*
       * Merge against the LATEST store state, not the snapshot this effect closed over. Code typed
       * or a section completed while the request was in flight must not be overwritten by the
       * older response; the functional update sees that newer record and the merge keeps it.
       */
      setState((s) => {
        const merged = mergeAgenticProgress(collectAgenticProgress(s.attempts), result.payload);
        if (!merged.changed.length) return s;
        const patch = Object.fromEntries(merged.changed.map((key) => [key, merged.payload[key]]));
        return { ...s, attempts: { ...s.attempts, ...patch } };
      });
      // The remote copy is the baseline we just observed. If this device has a record the remote
      // does not, the save effect still needs one run to upload the merged payload instead of
      // waiting for the learner to complete another section.
      pushed.current = JSON.stringify(result.payload);
      setSyncState('synced');
    });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    if (!user || !pulled.current) return;
    if (!Object.keys(syncPayload).length || syncSignature === pushed.current) return;
    const timer = window.setTimeout(() => {
      setSyncState('saving');
      saveAgenticProgress(syncPayload).then((result) => {
        if (result.ok) {
          pushed.current = syncSignature;
          setSyncState('synced');
        } else {
          setSyncState(agenticSyncStatus(result.reason));
        }
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [user, syncPayload, syncSignature]);

  const phases = useMemo(() => {
    const grouped = new Map<string, typeof modules>();
    for (const module of modules) {
      const phase = (module as { phase?: string }).phase ?? 'Modules';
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
        course={AGENTIC_WORKSPACE}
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
            <span className="cc-logo"><AgenticLogo size={64} /></span>
            <div style={{ minWidth: 0 }}>
              <div className="chip" style={{ marginBottom: 6 }}><GraduationCap size={12} /> AGENTIC AI ENGINEERING</div>
              <h1 style={{ margin: 0 }}>{course.title}</h1>
              <p className="muted small" style={{ margin: '6px 0 0', maxWidth: 720 }}>{course.tagline}</p>
            </div>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip"><BookOpen size={12} /> {stats.modules} modules</span>
            <span className="chip"><Target size={12} /> {stats.adjacentEditors} topic editors</span>
            <span className="chip"><Trophy size={12} /> {stats.codingLabs} coding labs</span>
            <span className="chip">{course.hours}h total</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {next && (
            <button type="button" className="btn primary" onClick={() => openModule(next.moduleId, next.section)}>
              <Play size={14} /> {progress.sectionsDone ? 'Continue' : 'Start'} learning
            </button>
          )}
          <span className="chip"><Trophy size={12} /> {progress.pct}% complete</span>
          <span className="chip">{progress.modulesDone}/{progress.modulesTotal} modules done</span>
          {next && (
            <span className="small muted">
              Next: {modules.find((module) => module.id === next.moduleId)?.title} · {N_SECTION_LABEL[next.section]}
            </span>
          )}
        </div>
        <div style={{ marginTop: 10, maxWidth: 520 }}><Bar pct={progress.pct} /></div>
      </div>

      <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        <span className="chip"><FlaskConical size={12} /> {stats.projects} guided projects</span>
        <span className="chip"><ShieldCheck size={12} /> 1 portfolio capstone</span>
        <span className="chip">{stats.entries.toLocaleString()} verified records</span>
        <span className="chip">Python · mocks first · secure server-side integrations</span>
      </div>

      <div className="sec-head" style={{ marginTop: 14 }}>
        <h2><BookOpen size={16} color="var(--blue)" /> Modules by phase</h2><span className="line" />
        <span className="small muted">{modules.length} modules · ten sections each</span>
      </div>

      <div className="card" style={{ marginBottom: 10 }}>
        <label className="small muted" htmlFor="agentic-search">Search the course</label>
        <div className="row" style={{ gap: 8, marginTop: 4 }}>
          <Search size={15} className="muted" />
          <input
            id="agentic-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try: tool calling, memory, prompt injection, eval, LangGraph"
            style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', color: 'inherit', outline: 0 }}
          />
        </div>
        {query.trim().length >= 2 && (
          <div style={{ marginTop: 8 }}>
            {hits.length ? (
              <>
                {hits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => openModule(hit.moduleId, hit.section)}
                    style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 0, borderTop: '1px solid var(--line, #e6e8ee)', padding: '6px 0', cursor: 'pointer', color: 'inherit' }}
                  >
                    <span className="small"><b>{hit.title}</b> <span className="muted">· {hit.label} · {hit.moduleTitle}</span></span>
                    <span className="small muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hit.snippet}</span>
                  </button>
                ))}
                <p className="small muted" style={{ margin: '6px 0 0' }}>{hits.length} result{hits.length === 1 ? '' : 's'} shown.</p>
              </>
            ) : <p className="small muted" style={{ margin: '8px 0 0' }}>No record matches “{query.trim()}”. Try a shorter word.</p>}
          </div>
        )}
      </div>

      {phases.map(([phase, list]) => (
        <div key={phase} style={{ marginBottom: 12 }}>
          <div className="row spread" style={{ gap: 8, margin: '0 0 6px' }}>
            <b className="small">{phase}</b>
            <span className="small muted">{list.length} modules</span>
          </div>
          <div className="tile-grid tile-grid-lg">
            {list.map((module) => {
              const done = aIsModuleComplete(module.id, state.attempts);
              const sectionsDone = aSectionsDone(module.id, state.attempts);
              return (
                <Link
                  key={module.id}
                  to={`/agentic-ai?module=${module.id}`}
                  className={`tile tech${done ? ' on' : ''}`}
                  data-agent-action={`agentic-ai:module:${module.id}`}
                  data-agent-label={`Module ${module.no}: ${module.title}`}
                >
                  <span className="ic" style={{ fontWeight: 700, fontSize: 17, color: done ? 'var(--blue, #2563eb)' : 'var(--muted)' }}>
                    {String(module.no).padStart(2, '0')}
                  </span>
                  <span className="t" style={{ flex: 1, minWidth: 0 }}>
                    <b>{module.title}</b>
                    <span>{module.entries} entries · {module.hours}h · {sectionsDone}/10 sections{done ? ' · complete' : ''}</span>
                    <span className="muted" style={{ display: 'block', marginTop: 3, fontSize: 11, lineHeight: 1.4 }}>
                      {module.goal}
                    </span>
                  </span>
                  <ChevronRight size={14} className="muted" />
                </Link>
              );
            })}
          </div>
        </div>
      ))}

      <div className="card" style={{ marginTop: 10 }}>
        <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <b className="small">Course facts — counted, not claimed</b>
          <span className="chip">{stats.adjacentEditors} adjacent editors</span>
        </div>
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          {stats.bySection.Learn} Learn topics each carry their own executable Python cell. The artifact also ships{' '}
          {stats.codingLabs} independent coding labs, {stats.bySection.Debug} debug pairs and{' '}
          {stats.bySection.Checkpoint} checkpoints. Every executable output was produced by running the sample.
        </p>
      </div>

      <p className="small muted" style={{ margin: '8px 0 0' }}>
        <b>Account sync · </b>
        {syncState === 'synced'
          ? `saved to your account (${agenticSyncSummary(syncPayload)})`
          : syncState === 'saving'
            ? `saving ${agenticSyncSummary(syncPayload)}…`
            : syncState === 'pulling'
              ? 'loading this account\u2019s section records and saved topic code…'
              : syncState === 'migration'
                ? 'account sync is awaiting its database migration (missing agentic_per_course / save_my_agentic_progress) — progress stays on this device'
                : syncState === 'rejected'
                  ? 'the account API rejected this payload; progress stays on this device'
                  : syncState === 'local'
                    ? 'no account API on this deployment — progress stays on this device'
                    : 'sign in to sync section records and topic code across devices'}
      </p>

      <details className="card" style={{ marginTop: 10 }}>
        <summary className="small" style={{ cursor: 'pointer' }}><b>About this course</b> — description, standard and prerequisites</summary>
        <p className="small muted" style={{ margin: '8px 0 0', maxWidth: 860 }}>{course.description}</p>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          <span className="chip">{course.standard}</span>
          {course.prerequisites.map((prerequisite) => <span key={prerequisite} className="chip">{prerequisite}</span>)}
          <span className="chip">{course.level}</span>
        </div>
      </details>

      <div className="sec-head"><h2><BookOpen size={16} color="var(--blue)" /> Learning outcomes</h2><span className="line" /></div>
      <div className="card">
        <ol className="small muted" style={{ margin: 0, paddingLeft: 18, columns: 2, columnGap: 24 }}>
          {course.outcomes.map((outcome) => <li key={outcome} style={{ marginBottom: 6 }}>{outcome}</li>)}
        </ol>
      </div>

      {file.capstone && (
        <>
          <div className="sec-head"><h2><FlaskConical size={16} color="var(--blue)" /> Guided projects and capstone</h2><span className="line" /></div>
          <div className="card">
            <h3 style={{ margin: 0 }}>{file.capstone.title}</h3>
            <p className="small" style={{ margin: '6px 0 0' }}>{file.capstone.brief}</p>
            <p className="small muted" style={{ margin: '6px 0 0' }}><b>Corpus · </b>{file.capstone.dataset}</p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginTop: 12 }}>
              {file.capstone.tiers.map((tier) => (
                <div key={tier.name} className="card" style={{ padding: 10 }}>
                  <div className="row spread" style={{ gap: 6 }}>
                    <b className="small">{tier.name}</b>
                    <span className="chip">{tier.requirements.length} requirements</span>
                  </div>
                  <p className="small muted" style={{ margin: '4px 0 6px' }}>{tier.goal}</p>
                  <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                    {tier.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
                  </ul>
                  <p className="small" style={{ margin: '6px 0 0' }}><b>Deliverables · </b>{tier.deliverables.join(' ')}</p>
                  <p className="small muted" style={{ margin: '4px 0 0' }}><b>Stretch · </b>{tier.stretch.join(' ')}</p>
                </div>
              ))}
            </div>

            {file.capstone.finalProject && (
              <div className="card" style={{ marginTop: 12, borderLeft: '3px solid var(--blue, #2563eb)' }}>
                <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <b>{file.capstone.finalProject.name}</b>
                  <span className="chip">4 projects → 1 capstone</span>
                </div>
                <p className="small" style={{ margin: '6px 0 0' }}>{file.capstone.finalProject.goal}</p>
                <ul className="small muted" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {file.capstone.finalProject.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
                </ul>
                <p className="small" style={{ margin: '6px 0 0' }}><b>Deliverables · </b>{file.capstone.finalProject.deliverables.join(' ')}</p>
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              <b className="small">Starter — the evidence gate, executed</b>
              <pre className="codeblock" style={{ margin: '6px 0 0' }}>{file.capstone.starter.code}</pre>
              <pre className="codeblock" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{file.capstone.starter.output}</pre>
            </div>

            <div style={{ marginTop: 12 }}>
              <b className="small">Milestones</b>
              <ol className="small" style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                {file.capstone.milestones.map((milestone) => (
                  <li key={milestone.title} style={{ marginBottom: 4 }}><b>{milestone.title}</b> — <span className="muted">{milestone.detail}</span></li>
                ))}
              </ol>
            </div>

            <div style={{ marginTop: 12 }}>
              <b className="small">Assessment rubric (weights total 100)</b>
              <div className="small" style={{ marginTop: 4 }}>
                {rubric.map((row) => (
                  <div key={row.criterion} className="row" style={{ gap: 8, alignItems: 'flex-start', marginBottom: 3 }}>
                    <span className="chip">{row.weight}</span>
                    <span><b>{row.criterion}</b> — <span className="muted">{row.evidence}</span></span>
                  </div>
                ))}
              </div>
              <p className="small muted" style={{ margin: '6px 0 0' }}>Pass: {file.capstone.assessment.pass} Excellent: {file.capstone.assessment.excellent}</p>
            </div>
          </div>
        </>
      )}

      <div className="sec-head"><h2><ShieldCheck size={16} color="var(--blue)" /> Proof of work</h2><span className="line" /></div>
      <div className="card">
        <div className="row spread" style={{ gap: 10, flexWrap: 'wrap' }}>
          <div>
            <b className="small">Certificate eligibility</b>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              {certificate.reason} Both conditions are measured: all {progress.sectionsTotal} sections recorded and a
              capstone rubric at or above the course&apos;s pass mark.
            </p>
          </div>
          <span className={`chip ${certificate.eligible ? 'easy' : ''}`}>
            {progress.sectionsDone}/{progress.sectionsTotal} sections · rubric {certificate.score}/100
            {certificate.eligible ? ` · ${certificate.grade}` : ''}
          </span>
        </div>

        {rubric.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <b className="small">Evidence checklist — tick only what you can show</b>
            <div style={{ marginTop: 4 }}>
              {rubric.map((row) => (
                <label key={row.criterion} className="row small" style={{ gap: 6, alignItems: 'flex-start', marginBottom: 4, cursor: 'pointer' }}>
                  <input type="checkbox" checked={checked.includes(row.criterion)} onChange={() => toggleCriterion(row.criterion)} style={{ marginTop: 2 }} />
                  <span><b>{row.weight}</b> · {row.criterion} <span className="muted">— {row.evidence}</span></span>
                </label>
              ))}
            </div>
          </div>
        )}

        {certificate.eligible ? (
          <div className="card" style={{ marginTop: 12, padding: 14, border: '1px solid var(--blue, #2563eb)' }}>
            <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
              <b>Certificate of completion — {course.title}</b>
              <span className="chip easy">{certificate.grade}</span>
            </div>
            <p className="small" style={{ margin: '8px 0 0' }}>
              <b>{learnerName}</b> completed all {progress.modulesTotal} modules and {progress.sectionsTotal} sections
              of BroCode&apos;s Agentic AI Engineering course ({stats.entries.toLocaleString()} published items) and
              self-assessed the capstone at <b>{certificate.score}/100</b>.
            </p>
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              Issued {new Date().toLocaleDateString()} · Self-issued proof of work from your own progress records;
              it is not an accredited qualification. Print it or save it as a PDF from your browser.
            </p>
            <button type="button" className="btn small primary" style={{ marginTop: 8 }} onClick={() => window.print()}>
              Print / save as PDF
            </button>
          </div>
        ) : (
          <p className="small muted" style={{ margin: '10px 0 0' }}>
            {next
              ? `Next untouched: ${N_SECTION_LABEL[next.section]} in ${modules.find((module) => module.id === next.moduleId)?.title}.`
              : 'Every section is recorded — finish the capstone evidence checklist to unlock the certificate.'}
          </p>
        )}
      </div>

      <div className="sec-head"><h2><Target size={16} color="var(--blue)" /> Prerequisites and sequence</h2><span className="line" /></div>
      <div className="card">
        <p className="small muted" style={{ margin: 0 }}>
          Start at Module 01 and take the modules in order. Phase 1 covers AI vocabulary, Python, LLM behaviour and the
          agent loop. Phase 2 builds prompts, tools, planning and memory. Phase 3 adds RAG, workflows, framework
          concepts and multi-agent systems. Phase 4 covers approvals, security, evaluation and deployment. Every module
          has Learn, Interview, Coding Lab, Logic, Debug, Practice Solutions, Mini Project, Project Lab, Defense and
          Checkpoint. Hosted-API and framework samples are labelled as reference syntax; deterministic mocks keep the
          beginner labs runnable without a key.
        </p>
      </div>
    </div>
  );
}
