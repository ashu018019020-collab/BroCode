import { useMemo, useRef, useState } from 'react';
import {
  BookOpen, CheckCircle2, Code2, Database, GraduationCap, Layers, Play, RotateCcw, ShieldCheck,
} from 'lucide-react';
import { useDbmsMasterclass } from '../../core/data/dbmsmasterclass';
import type { SqlModule } from '../../core/data/sqlmasterclass';
import { masterclassQuestionCount } from '../../core/learning/masterclass';
import { moduleRun, sqliteSchema } from '../../core/learning/sql-setup';
import { runSQL, type SqlRunResult } from '../coding/runners';
import { MasterclassPanel } from '../labs/SqlMasterclass';
import { DbmsLogo } from './DbmsLogo';

type ExampleMode = 'sql' | 'pseudocode' | 'tables' | 'engine';

/** How the generator classified each authored example, shown instead of a misleading Load button. */
const EXAMPLE_MODE_LABEL: Record<ExampleMode, string> = {
  sql: 'Runnable example',
  pseudocode: 'Pseudocode example',
  tables: 'Example needs other tables',
  engine: 'Not runnable in SQLite',
};
const EXAMPLE_MODE_NOTE: Record<ExampleMode, string> = {
  sql: '',
  pseudocode: 'This chapter teaches this idea with pseudocode, so there is no SQL example to load. Use the chapter tables below and write the query yourself.',
  tables: 'The authored example queries tables outside this chapter sandbox, so it is not loaded here. The chapter tables below are ready to query.',
  engine: 'The authored example uses statements or syntax the bundled SQLite engine cannot run. The chapter tables below are ready to query.',
};

/**
 * The DBMS Masterclass.
 *
 * 8 phases, 26 chapters and 416 authored learning sections generated from
 * `content/dbms-mastery/` by `scripts/dbms-masterclass.cjs`. Every chapter is open from the first
 * visit; completion is still recorded chapter by chapter. It is a standalone general-technology
 * course: it does not claim a step in the 36-step AI Engineer roadmap.
 */
export default function DbmsCoursePage() {
  const file = useDbmsMasterclass();
  const [chapterId, setChapterId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  if (!file || !file.modules.length) {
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
  const chapter = modules.find((module) => module.id === chapterId) ?? modules[0];

  const openChapter = (id: string) => {
    setChapterId(id);
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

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
            <span className="chip"><BookOpen size={12} /> {stats.modules} chapters</span>
            <span className="chip"><Database size={12} /> {stats.sections} learning sections</span>
            <span className="chip"><ShieldCheck size={12} /> {bankItems} bank items</span>
            <span className="chip">{course.hours}h</span>
          </div>
        </div>
        <p className="small muted" style={{ margin: '12px 0 0', maxWidth: 900 }}>{course.description}</p>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          Estimated study time: <b>{stats.estimatedMinutes.toLocaleString()} minutes</b> across {stats.topics} authored
          topics, 16 sections per chapter, {stats.bank} bank items and {stats.projects} projects. Every chapter is open;
          work through them in order or jump straight to the one you need. SQL examples run on the bundled SQLite engine,
          and PostgreSQL-only setup lines are labelled instead of silently skipped.
        </p>
      </div>

      <div ref={panelRef}>
        <MasterclassPanel
          file={file}
          label="DBMS MASTERCLASS"
          unit="chapter"
          unlockAll
          moduleId={chapter.id}
          onModuleChange={setChapterId}
        />
      </div>

      <ChapterPractice key={chapter.id} module={chapter} />

      <div className="sec-head" style={{ marginTop: 14 }}>
        <h2><Layers size={16} color="var(--blue, #2563eb)" /> Course map</h2>
        <span className="line" />
        <span className="small muted">{stats.phases} phases · {stats.modules} chapters · all open</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(360px, 100%), 1fr))', gap: 10 }}>
        {phases.map((phase) => (
          <div key={phase.id} className="card" style={{ margin: 0 }}>
            <div className="row spread" style={{ gap: 6, alignItems: 'flex-start' }}>
              <b className="small">Phase {String(phase.no).padStart(2, '0')} — {phase.title}</b>
              <span className="chip">{phase.modules.length} chapters</span>
            </div>
            <p className="small muted" style={{ margin: '5px 0 0' }}>{phase.goal}</p>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
              {phase.modules.map((id) => {
                const module = moduleById.get(id);
                if (!module) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`chip ${module.id === chapter.id ? 'easy' : ''}`}
                    onClick={() => openChapter(module.id)}
                    title={module.title}
                    style={{ cursor: 'pointer', height: 'auto', whiteSpace: 'normal', textAlign: 'left', padding: '4px 8px' }}
                  >
                    {module.id === chapter.id ? <CheckCircle2 size={11} /> : null}
                    {String(module.no).padStart(2, '0')} · {module.title}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <details className="card" style={{ marginTop: 10 }}>
        <summary className="small" style={{ cursor: 'pointer' }}>
          <b>Projects, interview rounds and learning outcomes</b>
        </summary>
        <div style={{ marginTop: 10 }}>
          <b className="small">Projects</b>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))', gap: 8, marginTop: 6 }}>
            {projects.map((project) => (
              <div key={project.tier} className="card" style={{ margin: 0 }}>
                <span className="chip">{project.tier}</span>
                <b className="small" style={{ display: 'block', marginTop: 6 }}>{project.title}</b>
                <p className="small muted" style={{ margin: '4px 0 0' }}>{project.brief}</p>
              </div>
            ))}
          </div>

          <b className="small" style={{ display: 'block', marginTop: 12 }}>Mock interview rounds</b>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {interviewRounds.map((round) => (
              <span key={round.id} className="chip" title={round.modules.map((id) => moduleById.get(id)?.title ?? id).join(', ')}>
                {round.title} · {round.modules.length}
              </span>
            ))}
          </div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Each round maps to authored chapters and uses the same stored learn-bank attempts as the course panel;
            no company-specific interview claims are made.
          </p>

          <b className="small" style={{ display: 'block', marginTop: 12 }}>Learning outcomes</b>
          <ol className="small muted" style={{ margin: '6px 0 0', paddingLeft: 18, columns: 2, columnGap: 24 }}>
            {course.outcomes.map((outcome) => <li key={outcome} style={{ marginBottom: 6 }}>{outcome}</li>)}
          </ol>
          <p className="small muted" style={{ margin: '10px 0 0' }}>{course.standard}</p>
        </div>
      </details>
    </div>
  );
}

/**
 * A chapter's own practice box: its chapter-specific tables and starter query are preloaded, a
 * runnable authored example can be loaded, and Run executes the sandbox plus the query on the same
 * SQLite engine as SQL Lab. Pseudocode and out-of-sandbox examples are labelled instead of loaded.
 * It is deliberately a plain textarea — simpler than the full Lab, and it keeps the chapter on one
 * screen.
 */
function ChapterPractice({ module }: { module: SqlModule }) {
  const [topicId, setTopicId] = useState(module.topics[0]?.id ?? '');
  const topic = module.topics.find((entry) => entry.id === topicId) ?? module.topics[0];
  const setup = module.practice?.setup ?? [];
  const starter = module.practice?.starter ?? 'SELECT 1 AS ready;';
  const [query, setQuery] = useState(starter);
  const [result, setResult] = useState<SqlRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const schema = useMemo(() => sqliteSchema(setup), [module.id]);
  const tables = useMemo(
    () => [...new Set(setup.flatMap((statement) => [
      ...statement.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?"?([a-zA-Z_][\w]*)"?/gi),
    ].map((match) => match[1])))],
    [module.id],
  );
  const exampleMode: ExampleMode = topic?.example.mode ?? 'sql';

  const loadExample = () => {
    if (exampleMode !== 'sql') return;
    setQuery(topic?.example.sql ?? '');
    setResult(null);
    setError(null);
  };

  const reset = () => {
    setQuery(starter);
    setResult(null);
    setError(null);
  };

  const run = async () => {
    if (busy || !query.trim()) return;
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const { sql } = moduleRun(schema, query);
      const next = await runSQL(sql);
      if (next.ok) setResult(next);
      else setError(next.error ?? 'The query did not run.');
    } catch (cause) {
      console.error('[BroCode] The DBMS practice box could not run the query.', cause);
      setError('The SQL engine could not run that query. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="chip"><Code2 size={12} /> PRACTICE CODE BOX</span>
        <span className="small muted">
          Chapter {String(module.no).padStart(2, '0')} · {module.title}
        </span>
      </div>
      <p className="small muted" style={{ margin: '6px 0 0' }}>
        This chapter loads its own tables and starts with a practice query written for them. Everything runs locally on
        the bundled SQLite engine, and authored examples are loaded only when they actually run on these tables.
      </p>
      {tables.length > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          <span className="small muted">Chapter tables:</span>
          {tables.map((table) => <span key={table} className="chip">{table}</span>)}
        </div>
      )}

      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
        <label className="small muted" htmlFor={`dbms-practice-${module.id}`}>Chapter example</label>
        <select
          id={`dbms-practice-${module.id}`}
          value={topicId}
          onChange={(event) => setTopicId(event.target.value)}
          style={{ maxWidth: '100%' }}
        >
          {module.topics.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.title}</option>
          ))}
        </select>
        {exampleMode === 'sql' ? (
          <button type="button" className="btn small" onClick={loadExample}>
            Load example
          </button>
        ) : (
          <span className="chip" title={EXAMPLE_MODE_NOTE[exampleMode]} style={{ cursor: 'help' }}>
            {EXAMPLE_MODE_LABEL[exampleMode]}
          </span>
        )}
        <button type="button" className="btn small primary" onClick={run} disabled={busy} aria-busy={busy}>
          {busy ? 'Running…' : <><Play size={12} /> Run SQL</>}
        </button>
        <button type="button" className="btn small" onClick={reset}>
          <RotateCcw size={12} /> Reset sandbox
        </button>
      </div>

      {exampleMode !== 'sql' && (
        <p className="small muted" style={{ margin: '6px 0 0' }}>{EXAMPLE_MODE_NOTE[exampleMode]}</p>
      )}

      <textarea
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            void run();
          }
        }}
        rows={8}
        spellCheck={false}
        aria-label={`SQL practice for chapter ${module.no}`}
        style={{
          width: '100%',
          marginTop: 8,
          padding: 10,
          borderRadius: 8,
          border: '1px solid var(--line, #e5e7eb)',
          background: 'var(--panel-2, #f8fafc)',
          color: 'inherit',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: 12.5,
          lineHeight: 1.6,
          resize: 'vertical',
        }}
      />

      {error && <pre className="codeblock" style={{ margin: '8px 0 0', color: 'var(--red)' }}>{error}</pre>}
      {result && (
        <div className="tablewrap" style={{ marginTop: 8 }}>
          <div className="small muted" style={{ marginBottom: 4 }}>{result.output} · {result.ms} ms</div>
          {result.rows.length > 0 ? (
            <table className="data">
              <thead><tr>{result.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
              <tbody>
                {result.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>{row.map((value, columnIndex) => <td key={columnIndex}>{value}</td>)}</tr>
                ))}
              </tbody>
            </table>
          ) : <p className="small muted">0 rows returned.</p>}
        </div>
      )}

      {topic && (
        <details style={{ marginTop: 8 }}>
          <summary className="small" style={{ cursor: 'pointer' }}>
            {exampleMode === 'sql' ? `Expected output for “${topic.title}”` : `What “${topic.title}” shows`}
          </summary>
          <pre className="codeblock" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{topic.example.output}</pre>
        </details>
      )}
    </div>
  );
}
