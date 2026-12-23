import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Code2, Copy, Download, Eye, EyeOff, Play, RotateCcw, Terminal,
} from 'lucide-react';
import { useStore, recordAttempt, useSavedAnswer, saveAnswer, addXp, bumpStreak } from '../../core/storage/store';
import { N_LAST_KEY, N_LEVEL_KEY, N_SECTIONS, N_SECTION_LABEL, decodeTicks, encodeTicks, nSectionKey, nWrittenAnswerKey, nWrittenTicksKey, outputMatches, type NEntry, type NModule, type NSectionKey, N_BANK_CATEGORY_ORDER, N_BANK_CATEGORY_LABEL, bankItems, type NBankFilter } from '../../core/learning/ncourse';
import { completionAward } from '../../core/learning/course-signals';
import { codeSlot } from '../../core/platform/keys';
import { NLogo } from './NLogo';
import { NTools } from './NTools';
import { usePublishTutorScope } from '../../components/shared/tutorScope';
import type { RunResult } from '../coding/runners';

const DIFF_TONE: Record<NEntry['difficulty'], string> = { easy: 'easy', medium: 'medium', hard: 'hard' };

/** The module's completion, drawn as a ring like the Python course's section header. */
function ModuleRing({ pct, label }: { pct: number; label: string }) {
  const size = 64;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size }} title={`${label}: ${pct}%`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line, #e3e8ef)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--blue, #2563eb)" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c - (Math.max(0, Math.min(100, pct)) / 100) * c} strokeLinecap="round"
        />
      </svg>
      <span className="small" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 700 }}>
        {pct}%
      </span>
    </div>
  );
}

/**
 * A short-answer checkpoint.
 *
 * The prompt is a specific question, not "explain this in your own words": the model answer and the
 * three rubric criteria are published with it, the draft and the ticks are stored per entry, and the
 * section can only be recorded once a real answer was written and every criterion checked. Writing
 * nothing and revealing the answer is not a completion.
 */
function ShortAnswerCard({ entry, done, onPass }: { entry: NEntry; done: boolean; onPass: () => void }) {
  const rubric = entry.rubric ?? [];
  const [text, setText] = useSavedAnswer(nWrittenAnswerKey(entry.id));
  const [rawTicks, setRawTicks] = useSavedAnswer(nWrittenTicksKey(entry.id));
  const ticks = useMemo(() => decodeTicks(rawTicks, rubric.length), [rawTicks, rubric.length]);
  const [revealed, setRevealed] = useState(false);
  const enough = text.trim().length >= 40;
  const allTicked = rubric.length > 0 && ticks.every(Boolean);
  const toggle = (i: number, on: boolean) => setRawTicks(encodeTicks(ticks.map((value, j) => (j === i ? on : value))));

  return (
    <div className="card" style={{ margin: 0, padding: '12px 14px' }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${DIFF_TONE[entry.difficulty]}`}>{entry.difficulty}</span>
        <span className="row" style={{ gap: 6 }}>
          {done && <span className="chip easy"><Check size={11} /> done</span>}
          <span className="chip">short answer · rubric</span>
        </span>
      </div>
      <strong className="small" style={{ display: 'block', margin: '8px 0 4px' }}>{entry.q}</strong>
      {entry.code && <pre className="codeblock" style={{ margin: '6px 0' }}>{entry.code}</pre>}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Answer in two or three sentences, using the terms the rubric asks for."
        aria-label={`Your answer for ${entry.id}`}
        style={{
          width: '100%', minHeight: 96, padding: 10, borderRadius: 10, resize: 'vertical',
          border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit',
          fontSize: 13, lineHeight: 1.45,
        }}
      />
      <p className="small muted" style={{ margin: '6px 0 0' }}>
        {enough ? 'Check your answer against the criteria, then record it.' : 'Write at least a full sentence before revealing the model answer.'}
        {text.trim() && !done ? ' · draft saved' : ''}
      </p>
      <ol className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
        {rubric.map((line, i) => (
          <li key={line} style={{ marginBottom: 4 }}>
            <label className="row" style={{ gap: 6, alignItems: 'flex-start', cursor: enough ? 'pointer' : 'default' }}>
              <input type="checkbox" checked={ticks[i] ?? false} disabled={!enough} onChange={(e) => toggle(i, e.target.checked)} />
              <span className="muted">{line}</span>
            </label>
          </li>
        ))}
      </ol>
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn small ghost" disabled={!enough} onClick={() => setRevealed((v) => !v)}>
          {revealed ? 'Hide model answer' : 'Show model answer'}
        </button>
        <button type="button" className="btn small primary" disabled={!enough || !allTicked || done} onClick={onPass}>
          <Check size={12} /> {done ? 'Recorded' : 'Mark section done'}
        </button>
      </div>
      {revealed && (
        <p className="small" style={{ margin: '8px 0 0' }}>
          <b>Model answer: </b><span className="muted" style={{ whiteSpace: 'pre-wrap' }}>{entry.answer}</span>
        </p>
      )}
      {revealed && entry.why && (
        <p className="small muted" style={{ margin: '4px 0 0' }}><b>Why: </b>{entry.why}</p>
      )}
    </div>
  );
}

/**
 * A fill-in-the-blank checkpoint: the code carries one `___`, the learner types the missing token, and
 * the answer is the literal the generator removed from a sample whose output is already verified.
 */
function BlankCard({ entry, done, onPass }: { entry: NEntry; done: boolean; onPass: () => void }) {
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const answer = (entry.answer ?? '').trim();
  const right = typed.trim() === answer;
  return (
    <div className="card" style={{ margin: 0, padding: '12px 14px' }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${DIFF_TONE[entry.difficulty]}`}>{entry.difficulty}</span>
        <span className="row" style={{ gap: 6 }}>
          {done && <span className="chip easy"><Check size={11} /> done</span>}
          <span className="chip">fill in the blank</span>
        </span>
      </div>
      <strong className="small" style={{ display: 'block', margin: '8px 0 4px' }}>{entry.q}</strong>
      {entry.code && <pre className="codeblock" style={{ margin: '6px 0' }}>{entry.code}</pre>}
      {entry.expected && <pre className="codeblock" style={{ margin: '0 0 6px' }}>{entry.expected}</pre>}
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <input
          value={typed}
          onChange={(e) => { setTyped(e.target.value); setChecked(false); }}
          aria-label={`Fill the blank for ${entry.id}`}
          placeholder="missing token"
          style={{ flex: '1 1 120px', minWidth: 0, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--line, #d6dbe4)', fontFamily: 'ui-monospace, monospace' }}
        />
        <button type="button" className="btn small primary" onClick={() => { setChecked(true); if (typed.trim() === answer) onPass(); }}>
          Check
        </button>
        <button type="button" className="btn small ghost" onClick={() => setRevealed((v) => !v)}>
          {revealed ? 'Hide answer' : 'Show answer'}
        </button>
      </div>
      {checked && (
        <p className="small" style={{ margin: '8px 0 0', color: right ? 'var(--green, #177245)' : 'var(--red, #b42318)' }}>
          {right ? 'Correct — this section is recorded.' : 'Not the missing token — try again, then check the code on the left.'}
        </p>
      )}
      {(revealed || (checked && right)) && entry.why && (
        <p className="small muted" style={{ margin: '4px 0 0' }}><b>Why: </b>{entry.why}</p>
      )}
      {revealed && <pre className="codeblock" style={{ margin: '6px 0 0' }}>{answer}</pre>}
    </div>
  );
}

/**
 * A code-output checkpoint: the learner types exactly what the executed sample prints, then compares
 * the result and reads the authored explanation. The code is visible; the answer is not.
 */
function OutputCard({ entry, done, onPass }: { entry: NEntry; done: boolean; onPass: () => void }) {
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const answer = (entry.answer ?? '').trim();
  const right = typed.trim() === answer;
  return (
    <div className="card" style={{ margin: 0, padding: '12px 14px' }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${DIFF_TONE[entry.difficulty]}`}>{entry.difficulty}</span>
        <span className="row" style={{ gap: 6 }}>
          {done && <span className="chip easy"><Check size={11} /> done</span>}
          <span className="chip">code output</span>
        </span>
      </div>
      <strong className="small" style={{ display: 'block', margin: '8px 0 4px' }}>{entry.q}</strong>
      {entry.code && <pre className="codeblock" style={{ margin: '6px 0' }}>{entry.code}</pre>}
      <textarea
        value={typed}
        onChange={(e) => { setTyped(e.target.value); setChecked(false); }}
        aria-label={`Exact output for ${entry.id}`}
        placeholder="Type the exact printed output"
        spellCheck={false}
        style={{
          width: '100%', minHeight: 58, padding: 8, borderRadius: 8, resize: 'vertical',
          border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13,
        }}
      />
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn small primary" onClick={() => { setChecked(true); if (typed.trim() === answer) onPass(); }}>
          Check output
        </button>
        <button type="button" className="btn small ghost" onClick={() => setRevealed((v) => !v)}>
          {revealed ? 'Hide answer' : 'Show answer'}
        </button>
      </div>
      {checked && (
        <p className="small" style={{ margin: '8px 0 0', color: right ? 'var(--green, #177245)' : 'var(--red, #b42318)' }}>
          {right ? 'Correct — this section is recorded.' : 'That output differs from the verified result; compare it line by line.'}
        </p>
      )}
      {(revealed || (checked && right)) && entry.why && (
        <p className="small muted" style={{ margin: '4px 0 0' }}><b>Why: </b>{entry.why}</p>
      )}
      {revealed && <pre className="codeblock" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{answer}</pre>}
    </div>
  );
}

/** A multiple-choice checkpoint: three real executed outputs, one of which the code prints. */
function QuizCard({ entry, done, onPass }: { entry: NEntry; done: boolean; onPass: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const answer = entry.answer ?? '';
  const right = picked === answer;
  return (
    <div className="card" style={{ margin: 0, padding: '12px 14px' }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${DIFF_TONE[entry.difficulty]}`}>{entry.difficulty}</span>
        <span className="row" style={{ gap: 6 }}>
          {done && <span className="chip easy"><Check size={11} /> done</span>}
          <span className="chip">{entry.format === 'truefalse' ? 'true / false' : 'quiz · 3 options'}</span>
        </span>
      </div>
      <strong className="small" style={{ display: 'block', margin: '8px 0 4px' }}>{entry.q}</strong>
      {entry.code && <pre className="codeblock" style={{ margin: '6px 0' }}>{entry.code}</pre>}
      {entry.claim && <pre className="codeblock" style={{ margin: '0 0 6px' }}>{entry.claim}</pre>}
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {entry.options?.map((option) => {
          const tone = picked === null ? '' : option === answer ? ' easy' : option === picked ? ' hard' : '';
          return (
            <button
              key={option}
              type="button"
              className={`chip${tone}`}
              style={{ cursor: 'pointer', whiteSpace: 'pre-wrap', textAlign: 'left', fontFamily: 'ui-monospace, monospace' }}
              onClick={() => { setPicked(option); if (option === answer) onPass(); }}
              aria-pressed={picked === option}
            >{option}</button>
          );
        })}
      </div>
      {picked !== null && (
        <p className="small" style={{ margin: '8px 0 0', color: right ? 'var(--green, #177245)' : 'var(--red, #b42318)' }}>
          {right ? 'Correct — this section is recorded.' : 'Not this one — try another option.'}
        </p>
      )}
      {picked !== null && entry.why && (
        <p className="small muted" style={{ margin: '4px 0 0' }}>{entry.why}</p>
      )}
      {picked !== null && !right && (
        <button type="button" className="btn small ghost" style={{ marginTop: 6 }} onClick={() => setRevealed((v) => !v)}>
          {revealed ? 'Hide answer' : 'Show answer'}
        </button>
      )}
      {revealed && <pre className="codeblock" style={{ margin: '6px 0 0' }}>{answer}</pre>}
    </div>
  );
}

/**
 * The right-hand Code Bro panel: one cell at a time, with the notebook actions the learner expects.
 *
 * Run executes the cell in a fresh kernel for the entry, "Try this code" reloads the published sample
 * and runs it, and a learning sample is compared with its verified output while an independent task is
 * graded by its hidden check. Program input is passed as stdin, the same contract Code Bro uses.
 */
function CodePanel({
  entry, cells, index, onMove, scope, done, onDone, persist = false,
}: {
  entry: NEntry | undefined; cells: NEntry[]; index: number;
  onMove: (i: number) => void; scope: string; done: boolean; onDone: () => void;
  persist?: boolean;
}) {
  const source = entry ? (entry.code ?? entry.starter ?? extraOf(entry).solution ?? '') : '';
  const expected = entry ? (entry.kind === 'task' ? (entry.expected ?? '') : (entry.output ?? entry.expected ?? '')) : '';
  const agenticStore = useStore();
  // `code:` is a persisted family owned by keys.ts. A lesson code slot is per module and entry, so
  // each Agentic topic keeps its own working copy instead of sharing one editor buffer.
  const codeKey = persist ? codeSlot.lesson(scope.split(':')[0], scope.split(':')[1], scope.split(':').slice(2).join(':') || 'cell') : '';
  const savedCode = persist ? (agenticStore.attempts[codeKey]?.answer ?? '') : '';
  const saveTimer = useRef<number | undefined>(undefined);
  const [code, setCode] = useState(savedCode || source);
  const [stdin, setStdin] = useState('');
  const [out, setOut] = useState<{ run: RunResult; graded: 'pass' | 'fail' | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showExpected, setShowExpected] = useState(false);
  /** Tracks the last STORED copy and whether the editor has unsaved keystrokes. */
  const lastStoredCode = useRef(savedCode);
  const codeDirty = useRef(false);
  const latest = useRef({ codeKey, code, persist, stored: savedCode });
  latest.current = { codeKey, code, persist, stored: savedCode };

  useEffect(() => {
    setCode(savedCode || (entry ? (entry.code ?? entry.starter ?? extraOf(entry).solution ?? '') : ''));
    setOut(null);
    setShowExpected(false);
    lastStoredCode.current = savedCode;
    codeDirty.current = false;
    // The saved record for the newly opened cell is read from this render's store snapshot.
    // Deliberately not keyed on `savedCode`: a debounced save must not reset the live editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, entry?.id]);

  /*
   * Adopt code restored from the account AFTER the panel mounted (the Agentic sync pull is async).
   * Only a clean editor is replaced: if the learner has typed, the remote copy must never erase
   * the local draft they are still working on.
   */
  useEffect(() => {
    if (!persist) return;
    if (savedCode !== lastStoredCode.current) {
      lastStoredCode.current = savedCode;
      if (!codeDirty.current) setCode(savedCode || source);
    }
    if (savedCode === code) codeDirty.current = false;
  }, [savedCode, code, source, persist]);

  const editCode = (value: string) => {
    setCode(value);
    codeDirty.current = true;
    if (!persist) return;
    if (saveTimer.current !== undefined) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => saveAnswer(codeKey, value), 400);
  };

  useEffect(() => () => {
    if (saveTimer.current !== undefined) window.clearTimeout(saveTimer.current);
    // A last-moment edit must not be lost when the learner moves to another topic before the
    // 400 ms debounce fires. Only a real unsaved change is written.
    const pending = latest.current;
    if (pending.persist && codeDirty.current && pending.code !== pending.stored) {
      saveAnswer(pending.codeKey, pending.code);
    }
  }, []);

  async function run(text: string) {
    if (!entry || !text.trim()) return;
    setBusy(true);
    setOut(null);
    try {
      const { runPython, resetKernel } = await import('../coding/runners');
      resetKernel(scope);
      const r = await runPython(text, stdin, scope);
      let graded: 'pass' | 'fail' | null = null;
      if (r.ok && entry.kind === 'task' && entry.check) {
        const check = await runPython(entry.check, '', scope);
        graded = check.ok ? 'pass' : 'fail';
        if (!check.ok) r.error = check.error ?? 'the hidden check did not pass';
      } else if (r.ok && expected) {
        graded = outputMatches(expected, r.output) ? 'pass' : 'fail';
      }
      setOut({ run: r, graded });
      if (graded === 'pass') onDone();
    } catch (error) {
      console.error('[BroCode] The Python runtime could not start.', error);
      setOut({ run: { ok: false, output: '', error: 'The Python runtime could not start. Reload the page and try again.', ms: 0 }, graded: null });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ margin: 0, padding: 12 }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <b className="small"><Terminal size={13} /> CODE BRO <span className="muted" style={{ fontWeight: 400 }}>· cells run in the same session</span></b>
        <span className="small muted">{index + 1}/{cells.length} cells</span>
      </div>
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn small primary" disabled={busy || !entry} onClick={() => void run(code)}>
          <Play size={12} /> {busy ? 'Running…' : 'Run all'}
        </button>
        <button type="button" className="btn small ghost" disabled={!entry} onClick={() => { editCode(source); setOut(null); }}>
          <RotateCcw size={12} /> Reset cell
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={async () => { try { await navigator.clipboard.writeText(code); } catch { /* clipboard blocked */ } }}
        >
          <Copy size={12} /> Copy
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => {
            const panel = document.querySelector('.agentic-pane-code > .card');
            if (panel instanceof HTMLElement) void panel.requestFullscreen?.();
          }}
          title="Open the code panel in fullscreen"
        >Fullscreen</button>
        {entry?.code && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => { editCode(entry.code!); void run(entry.code!); }}>
            <Play size={12} /> Try this code
          </button>
        )}
        {expected && (
          <button type="button" className="btn small ghost" onClick={() => setShowExpected((v) => !v)}>
            {showExpected ? <EyeOff size={12} /> : <Eye size={12} />} Expected
          </button>
        )}
      </div>

      {entry ? (
        <>
          <div className="row spread small" style={{ margin: '10px 0 4px', gap: 6, flexWrap: 'wrap' }}>
            <span><span style={{ opacity: 0.6 }}>{String(index + 1).padStart(2, '0')}</span> {entry.title ?? entry.q}</span>
            <span className="chip">{entry.kind === 'task' ? 'task' : 'sample'}</span>
          </div>
          <textarea
            value={code}
            onChange={(e) => editCode(e.target.value)}
            onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); void run(code); } }}
            spellCheck={false}
            aria-label={`Code cell for ${entry.title ?? entry.id}`}
            style={{
              width: '100%', minHeight: 230, padding: 12, borderRadius: 10, resize: 'vertical',
              border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, lineHeight: 1.5,
            }}
          />
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Ctrl/Cmd + Enter runs this cell · Python loads once, then runs locally.
            {persist ? ' Your edits are saved to this cell as you type.' : ''}
          </p>
          {entry.hint && (
            <p className="small" style={{ margin: '6px 0 0' }}><b>Hint · </b><span className="muted">{entry.hint}</span></p>
          )}
          {entry.kind === 'task' && entry.solution && (
            <details style={{ marginTop: 6 }}>
              <summary className="small muted" style={{ cursor: 'pointer' }}>Show solution after you try</summary>
              <pre className="codeblock" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{entry.solution}</pre>
            </details>
          )}
          <details style={{ marginTop: 8 }}>
            <summary className="small muted" style={{ cursor: 'pointer' }}>Program input — one value per line, for input()</summary>
            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              rows={3}
              aria-label="Program input"
              style={{ width: '100%', marginTop: 6, padding: 8, borderRadius: 8, fontFamily: 'ui-monospace, monospace', fontSize: 12, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit' }}
            />
          </details>
          <div className="row spread" style={{ gap: 8, marginTop: 8 }}>
            <button type="button" className="btn small ghost" disabled={index === 0} onClick={() => onMove(index - 1)}>
              <ChevronLeft size={12} /> Previous cell
            </button>
            <button type="button" className="btn small ghost" disabled={index >= cells.length - 1} onClick={() => onMove(index + 1)}>
              Next cell <ChevronRight size={12} />
            </button>
          </div>
        </>
      ) : (
        <p className="small muted" style={{ margin: '10px 0 0' }}>
          This record is answered in the panel on the left — there is no code cell for it.
        </p>
      )}

      {showExpected && expected && (
        <div style={{ marginTop: 8 }}>
          <span className="small muted">Verified output</span>
          <pre className="codeblock" style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{expected}</pre>
        </div>
      )}

      {out && (
        <div
          className="card"
          style={{ margin: '10px 0 0', padding: 10, borderColor: out.graded === 'pass' ? 'var(--green, #177245)' : out.graded === 'fail' || !out.run.ok ? 'var(--red, #b42318)' : undefined }}
        >
          <div className="row spread" style={{ gap: 8 }}>
            <b className="small" style={{ color: out.graded === 'pass' ? 'var(--green, #177245)' : out.graded === 'fail' || !out.run.ok ? 'var(--red, #b42318)' : undefined }}>
              {out.run.ok
                ? out.graded === 'pass' ? 'Passed — recorded' : out.graded === 'fail' ? 'Not graded — output differs' : 'Ran successfully'
                : 'Raised an error'}
            </b>
            <span className="small muted">{out.run.ms} ms</span>
          </div>
          {out.run.output.trim() && <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{out.run.output}</pre>}
          {out.run.error && <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', color: 'var(--red)' }}>{out.run.error}</pre>}
          {out.graded === 'fail' && expected && (
            <>
              <span className="small muted">Expected</span>
              <pre className="codeblock" style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{expected}</pre>
            </>
          )}
        </div>
      )}
      {!out && <p className="small muted" style={{ margin: '8px 0 0' }}>Not run yet — press Run or Ctrl/Cmd + Enter.</p>}
    </div>
  );
}

/**
 * The interview answer is a starting point, so an authored scenario carries follow-ups that an
 * interviewer would actually ask next. Each one reveals its own answer, keeping the learner's first
 * attempt honest instead of printing every reply at once.
 */
function FollowUps({ items }: { items: { q: string; answer: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div style={{ marginTop: 10 }}>
      <b className="small">Then the interviewer asks</b>
      <ol className="small" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
        {items.map((item, i) => (
          <li key={item.q} style={{ marginBottom: 6 }}>
            {item.q}{' '}
            <button
              type="button"
              className="btn small ghost"
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
            >
              {open === i ? 'Hide answer' : 'Show answer'}
            </button>
            {open === i && (
              <span className="muted" style={{ display: 'block', marginTop: 4, whiteSpace: 'pre-wrap' }}>{item.answer}</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Fields some authored records carry instead of `statement`/`code`/`output`. */
type AnyEntry = NEntry & { body?: string; task?: string; solution?: string };
const extraOf = (entry: NEntry) => entry as AnyEntry;

/**
 * A non-interactive record: the brief, its code, and whatever must stay behind a reveal.
 *
 * Practice ships `task`/`solution`/`expected`, projects ship `body`/`steps`, logic ships `answer`,
 * and debug ships `error`/`fix` — this card reads all of them, so no section renders an empty panel.
 */
function TopicCard({ entry, level }: { entry: NEntry; level: 'simple' | 'pro' }) {
  const e = extraOf(entry);
  const [reveal, setReveal] = useState<'answer' | 'fix' | 'solution' | 'hint' | null>(null);
  const brief = entry.statement ?? e.body ?? e.task ?? '';
  const solution = e.solution ?? '';
  const leveled = Boolean(entry.simple && entry.pro);
  const explanation = leveled ? (level === 'pro' ? entry.pro : entry.simple) : brief;
  return (
    <div className="card" style={{ margin: 0, padding: '12px 14px' }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${DIFF_TONE[entry.difficulty]}`}>{entry.difficulty}</span>
        <span className="chip">
          {entry.kind === 'task' ? 'independent task · hidden check' : entry.error ? 'broken code' : 'verified sample'}
        </span>
      </div>
      <strong className="small" style={{ display: 'block', margin: '8px 0 4px', fontSize: '0.95rem' }}>{entry.title ?? entry.q}</strong>
      {explanation && (
        <p
          className="small"
          style={{
            margin: '0 0 8px', paddingLeft: 12, lineHeight: 1.6,
            borderLeft: leveled ? '3px solid var(--blue, #2563eb)' : undefined,
          }}
        >
          {leveled && (
            <span className="chip" style={{ marginRight: 6 }}>{level === 'pro' ? 'professional' : 'simple · Hinglish'}</span>
          )}
          {explanation}
        </p>
      )}
      {leveled && (
        <p className="small muted" style={{ margin: '0 0 8px' }}>
          Switch level in the module header. The rest of this entry is the same at both levels.
        </p>
      )}
      {entry.syntax && (
        <p className="small" style={{ margin: '0 0 6px', fontFamily: 'ui-monospace, monospace' }}>
          <span className="muted">Syntax · </span>{entry.syntax}
        </p>
      )}
      {entry.visual && (
        <pre className="codeblock" style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{entry.visual}</pre>
      )}
      {entry.steps?.length ? (
        <ol className="small muted" style={{ margin: '0 0 8px', paddingLeft: 18 }}>
          {entry.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      ) : null}
      {entry.code && <pre className="codeblock" style={{ margin: 0 }}>{entry.code}</pre>}
      {entry.torch && (
        <div style={{ marginTop: 8 }}>
          <b className="small">Framework code — run in Colab or a local environment</b>
          <pre className="codeblock" style={{ margin: '4px 0 0' }}>{entry.torch}</pre>
        </div>
      )}
      {entry.realWorld && (
        <p className="small" style={{ margin: '8px 0 0' }}>
          <b>Where it is used · </b><span className="muted">{entry.realWorld}</span>
        </p>
      )}
      {entry.error && (
        <p className="small" style={{ margin: '8px 0 0', color: 'var(--red)', fontFamily: 'ui-monospace, monospace' }}>
          <b>Raises:</b> {entry.error}
        </p>
      )}
      {entry.mistakes?.length ? (
        <div style={{ marginTop: 8 }}>
          <b className="small">Common mistakes</b>
          <ul className="small muted" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
            {entry.mistakes.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      ) : null}
      {entry.revision?.length ? (
        <div style={{ marginTop: 8 }}>
          <b className="small">Quick revision</b>
          <ul className="small muted" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
            {entry.revision.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      ) : null}
      {(entry.mistakes?.length || entry.revision?.length) && (
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          Then rebuild it in <b>Practice Solutions</b> and prove it in <b>Checkpoint</b> — those two
          sections of this module are the practice and mastery steps of the lesson.
        </p>
      )}
      <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {entry.hint && (
          <button type="button" className="btn small ghost" onClick={() => setReveal(reveal === 'hint' ? null : 'hint')}>
            {reveal === 'hint' ? 'Hide hint' : 'Hint'}
          </button>
        )}
        {entry.answer && (
          <button type="button" className="btn small ghost" onClick={() => setReveal(reveal === 'answer' ? null : 'answer')}>
            {reveal === 'answer' ? 'Hide answer' : 'Reveal answer'}
          </button>
        )}
        {entry.fix && (
          <button type="button" className="btn small ghost" onClick={() => setReveal(reveal === 'fix' ? null : 'fix')}>
            {reveal === 'fix' ? 'Hide the fix' : 'Show the fix'}
          </button>
        )}
        {solution && (
          <button type="button" className="btn small ghost" onClick={() => setReveal(reveal === 'solution' ? null : 'solution')}>
            {reveal === 'solution' ? 'Hide the solution' : 'Show the solution'}
          </button>
        )}
      </div>
      {reveal === 'hint' && entry.hint && (
        <p className="small" style={{ margin: '8px 0 0', fontStyle: 'italic' }}>
          <b>Hint · </b>{entry.hint}
        </p>
      )}
      {reveal === 'answer' && entry.answer && (
        <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{entry.answer}</pre>
      )}
      {reveal === 'answer' && entry.followUps?.length ? <FollowUps items={entry.followUps} /> : null}
      {reveal === 'fix' && entry.fix && (
        <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{entry.fix}</pre>
      )}
      {reveal === 'solution' && solution && (
        <>
          <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{solution}</pre>
          {entry.expected && (
            <pre className="codeblock" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{entry.expected}</pre>
          )}
        </>
      )}
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        Run the cell on the right. Predict the result first, then compare it with the verified output.
      </p>
    </div>
  );
}

/**
 * One module: a header with a completion ring and ten section cards, then a 50/50 workspace.
 *
 * The left half is the topic itself (what it teaches, its code and the project questions), the right
 * half is the Code Bro cell that runs it. Both halves are 50% of the row, and on a phone they stack
 * instead of overflowing.
 */
/** One module's question-bank counts, as the course artifact publishes them. */
export interface NBankBreakdown {
  total: number;
  categories: Record<string, number>;
  difficulty: Record<string, number>;
}

/** Everything that differs between the courses sharing this workspace. */
export interface NCourseWorkspace {
  id: 'numpy' | 'ml' | 'deep-learning' | 'nlp' | 'dsa' | 'os' | 'llms' | 'agentic-ai' | 'generative-ai';
  pageTitle: string;
  route: string;
  sectionKey: (moduleId: string, section: NSectionKey) => string;
  lastKey: string;
  xpLabel: string;
  logo: ReactNode;
  /** `null` hides the tool shelf for a course that has no tools yet. */
  tools?: ReactNode;
  /** On phones, show one pane at a time with Learn/Code tabs instead of stacking both. */
  mobileTabs?: boolean;
  /** Desktop reading/code split: the lesson and the notebook take equal 50/50 halves. */
  split?: '50/50';
  /** The explanation shown before the learner chooses a language. */
  defaultLevel?: 'simple' | 'pro';
}

const NUMPY_WORKSPACE: NCourseWorkspace = {
  id: 'numpy',
  pageTitle: 'NumPy Mastery',
  route: '/numpy',
  sectionKey: nSectionKey,
  lastKey: N_LAST_KEY,
  xpLabel: 'NumPy',
  logo: <NLogo size={48} />,
  tools: <NTools />,
};

export function NModuleWorkspace({
  module, modules = [], bank, initialSection, onOpen, onBack,
  course = NUMPY_WORKSPACE,
  courseTitle = 'NumPy Mastery',
}: {
  module: NModule; modules?: NModule[]; bank?: NBankBreakdown; initialSection?: string | null;
  onOpen?: (id: string) => void; onBack: () => void;
  course?: NCourseWorkspace;
  courseTitle?: string;
}) {
  const { id, pageTitle, route, sectionKey, lastKey, xpLabel, logo, tools, mobileTabs, split, defaultLevel } = course;
  const state = useStore();
  const [mobilePane, setMobilePane] = useState<'learn' | 'code'>('learn');
  const [section, setSection] = useState<NSectionKey>(() => (
    N_SECTIONS.some((s) => s.key === initialSection) ? (initialSection as NSectionKey) : 'learn'
  ));
  const entries = module.sections[section] ?? [];
  const [index, setIndex] = useState(0);
  const [bankFilter, setBankFilter] = useState<NBankFilter>({ category: null, difficulty: null });
  const filterActive = Boolean(bankFilter.category || bankFilter.difficulty);
  const matches = useMemo(() => bankItems(module, bankFilter), [module, bankFilter]);
  const toggleCategory = (key: string) => setBankFilter((f) => ({ ...f, category: f.category === key ? null : key }));
  const toggleDifficulty = (key: NEntry['difficulty']) => setBankFilter((f) => ({ ...f, difficulty: f.difficulty === key ? null : key }));
  const clearFilter = () => setBankFilter({ category: null, difficulty: null });
  const openMatch = (match: (typeof matches)[number]) => {
    setSection(match.section);
    setIndex(match.index);
  };
  const safe = Math.min(index, Math.max(0, entries.length - 1));
  const entry = entries[safe];
  const done = Boolean(state.attempts[sectionKey(module.id, section)]);
  const recorded = N_SECTIONS.filter((s) => Boolean(state.attempts[sectionKey(module.id, s.key)])).length;
  const complete = recorded === N_SECTIONS.length;
  const progressPct = Math.round((recorded / N_SECTIONS.length) * 100);
  /**
   * Recording a section feeds the SAME learner signals as every other course: a one-time XP award
   * (plus the module bonus on the tenth section for NumPy), today's streak, and the achievement
   * panel. `done` is checked first, so a second click cannot farm XP.
   */
  const onDone = () => {
    if (done) return;
    const award = completionAward(id, false, recorded === N_SECTIONS.length - 1);
    recordAttempt(sectionKey(module.id, section), { done: true, tries: 1 });
    addXp(award, 'course', `${xpLabel} · ${module.title} · ${N_SECTION_LABEL[section]}`);
    bumpStreak();
  };
  const [levelRaw, setLevelRaw] = useSavedAnswer(N_LEVEL_KEY);
  /* "Resume" needs a real place: every section change records it, so the course page can jump back. */
  const [, saveLast] = useSavedAnswer(lastKey);
  useEffect(() => { saveLast(`${module.id}:${section}`); }, [module.id, section, saveLast]);
  const level: 'simple' | 'pro' = levelRaw === 'pro' || levelRaw === 'simple' ? levelRaw : (defaultLevel ?? 'simple');
  /*
   * The module publishes the SAME scoped tutor the step pages publish, so the footer assistant already
   * knows the module, the section and the exact record on screen — no second chat system, no repeated
   * briefing. Untouched sections are named, which is what "what should I revise?" needs.
   */
  const untouched = N_SECTIONS.filter((s) => !state.attempts[sectionKey(module.id, s.key)]).map((s) => s.label);
  usePublishTutorScope({
    kind: 'module',
    title: `${module.title} · ${N_SECTION_LABEL[section]}`,
    context: {
      route,
      pageTitle,
      courseTitle,
      chapterTitle: module.title,
      topic: entry?.title ?? entry?.q,
      learningLevel: module.level,
      where: `${courseTitle} · ${module.title} · ${N_SECTION_LABEL[section]}`,
      code: entry ? (entry.code ?? entry.starter ?? extraOf(entry).solution) : undefined,
      progressSummary: `${N_SECTIONS.length - untouched.length}/${N_SECTIONS.length} sections recorded${untouched.length ? ` · untouched: ${untouched.join(', ')}` : ''}`,
    },
    prompts: [
      `Explain ${entry?.title ?? 'this topic'} like I am a beginner.`,
      'Line by line, what does the code on this screen do?',
      `Give me one hint for this ${N_SECTION_LABEL[section]} item without the answer.`,
      `What should I revise next in ${module.title}?`,
    ],
    briefing: `${courseTitle} · ${module.title}: ${module.goal} You are in ${N_SECTION_LABEL[section]}${entry ? ` on "${entry.title ?? entry.q}"` : ''}.`,
  });
  const cells = useMemo(() => entries.filter((e) => e.format !== 'blank' && e.format !== 'output'
    && (e.code || e.starter || extraOf(e).solution)), [entries]);
  const cellIndex = Math.max(0, cells.findIndex((c) => c.id === entry?.id));

  useEffect(() => { setIndex(0); setMobilePane('learn'); }, [module.id, section]);

  return (
    <div>
      <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn small ghost" onClick={onBack}><ArrowLeft size={13} /> All modules</button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => window.dispatchEvent(new CustomEvent('bi:open-ai'))}
          title="Opens the same AI assistant with this module, section and record as context"
        >Ask the AI tutor</button>
        <Link className="btn small ghost" to="/notebooks"><BookOpen size={13} /> Code Bro</Link>
      </div>

      <div className="card" style={{ marginBottom: 10 }}>
        <div className="row spread" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div className="row" style={{ gap: 12, minWidth: 0 }}>
            <span className="cc-logo">{logo}</span>
            <div style={{ minWidth: 0 }}>
              <span className="chip">MODULE {String(module.no).padStart(2, '0')}</span>
              <h1 style={{ margin: '6px 0 0' }}>{module.title}</h1>
              <p className="muted small" style={{ margin: '4px 0 0', maxWidth: 620 }}>{module.goal}</p>
              <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <span className="chip">{module.level}</span>
                <span className="chip">{module.hours}h</span>
                <span className="chip">{module.entries} records</span>
                <span className={`chip${complete ? ' easy' : ''}`}>
                  {complete ? 'module complete' : `${recorded}/10 sections`}
                </span>
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="row" style={{ gap: 4 }} role="group" aria-label="Teaching level">
              <button
                type="button"
                className={`chip${level === 'simple' ? ' easy' : ''}`}
                style={{ cursor: 'pointer' }}
                aria-pressed={level === 'simple'}
                onClick={() => setLevelRaw('simple')}
              >Simple · Hinglish</button>
              <button
                type="button"
                className={`chip${level === 'pro' ? ' easy' : ''}`}
                style={{ cursor: 'pointer' }}
                aria-pressed={level === 'pro'}
                onClick={() => setLevelRaw('pro')}
              >Professional</button>
            </div>
            <ModuleRing pct={progressPct} label="Module progress" />
          </div>
        </div>
      </div>

      {module.colab && (
        <div className="card" style={{ marginBottom: 10, borderLeft: '3px solid var(--blue, #2563eb)' }}>
          <div className="row spread" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ minWidth: 0 }}>
              <b className="small">Run this module in Colab</b>
              <p className="small muted" style={{ margin: '4px 0 0', maxWidth: 720 }}>{module.colab.description}</p>
              <p className="small muted" style={{ margin: '4px 0 0', fontSize: 10 }}>{module.colab.requirements.join(' · ')}</p>
            </div>
            <a
              className="btn small primary"
              href={`${import.meta.env.BASE_URL ?? '/'}colab-dl/${module.colab.file}`}
              download
            >
              <Download size={13} /> Download .ipynb
            </a>
          </div>
        </div>
      )}

      {bank && (
        <div className="card" style={{ marginBottom: 10 }}>
          <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
            <b className="small">This module's question bank</b>
            <span className="chip">{bank.total} unique items</span>
          </div>
          <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }} role="group" aria-label="Filter by category">
            {[...N_BANK_CATEGORY_ORDER, ...Object.keys(bank.categories).filter((k) => !N_BANK_CATEGORY_ORDER.includes(k))].map((key) => (
              <button
                key={key}
                type="button"
                className={`chip${bankFilter.category === key ? ' easy' : ''}`}
                style={{ cursor: 'pointer' }}
                aria-pressed={bankFilter.category === key}
                onClick={() => toggleCategory(key)}
              >
                {N_BANK_CATEGORY_LABEL[key] ?? key} · {bank.categories[key] ?? 0}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }} role="group" aria-label="Filter by difficulty">
            {(['easy', 'medium', 'hard'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`chip ${DIFF_TONE[key]}${bankFilter.difficulty === key ? ' on' : ''}`}
                style={{ cursor: 'pointer', outline: bankFilter.difficulty === key ? '2px solid currentColor' : undefined }}
                aria-pressed={bankFilter.difficulty === key}
                onClick={() => toggleDifficulty(key)}
              >
                {key} · {bank.difficulty[key] ?? 0}
              </button>
            ))}
          </div>
          {filterActive && (
            <div style={{ marginTop: 8, borderTop: '1px solid var(--line, #e3e8ef)', paddingTop: 8 }}>
              <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span className="small muted">
                  {matches.length} matching item{matches.length === 1 ? '' : 's'} in this module
                  {bankFilter.category ? ` · ${N_BANK_CATEGORY_LABEL[bankFilter.category] ?? bankFilter.category}` : ''}
                  {bankFilter.difficulty ? ` · ${bankFilter.difficulty}` : ''}
                </span>
                <button type="button" className="btn small ghost" onClick={clearFilter}>Clear filter</button>
              </div>
              {matches.length ? (
                <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  {matches.slice(0, 10).map((match) => (
                    <button
                      key={match.entry.id}
                      type="button"
                      className="chip"
                      style={{ cursor: 'pointer', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      onClick={() => openMatch(match)}
                      title={`${match.entry.title ?? match.entry.q ?? match.entry.id} · ${N_SECTION_LABEL[match.section]} · ${match.entry.difficulty}`}
                    >
                      {match.entry.title ?? match.entry.q ?? match.entry.id}
                      <span className="muted"> · {N_SECTION_LABEL[match.section]} · {match.entry.difficulty}</span>
                    </button>
                  ))}
                  {matches.length > 10 && <span className="chip">+{matches.length - 10} more</span>}
                </div>
              ) : (
                <p className="small muted" style={{ margin: '6px 0 0' }}>No item matches both chips. Clear one of them.</p>
              )}
            </div>
          )}
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Counted from this module's own items — the same per-module manifest the course page totals. Category
            counts can overlap (an output question can also be a scenario); difficulty counts every item once.
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginBottom: 10 }}>
        {N_SECTIONS.map((s) => {
          const on = s.key === section;
          const recorded = Boolean(state.attempts[sectionKey(module.id, s.key)]);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => { setSection(s.key); setIndex(0); }}
              aria-pressed={on}
              className={`tile tech${recorded ? ' on' : ''}`}
              style={{ cursor: 'pointer', textAlign: 'left', borderColor: on ? 'var(--blue, #2563eb)' : undefined }}
            >
              <span className="t" style={{ flex: 1, minWidth: 0 }}>
                <b>{recorded ? '✓ ' : ''}{s.label}</b>
                <span>{module.sections[s.key]?.length ?? 0} records</span>
              </span>
            </button>
          );
        })}
      </div>

      {module.id === 'n04' && section === 'learn' && (
        <div className="card" style={{ marginBottom: 10, borderLeft: '3px solid var(--blue, #2563eb)' }}>
          <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="small">
              <b>Dates &amp; strings explorer</b> — practise <code>datetime64</code> arithmetic, day/week/hour/minute
              conversions and fixed-width string rules on the live tools below.
            </span>
            <Link className="btn small" to="/numpy?module=n04&section=learn&tool=datetime">
              Open Dates &amp; strings explorer
            </Link>
          </div>
        </div>
      )}

      {mobileTabs && (
        <div className="agentic-tabs" role="tablist" aria-label="Lesson and code panes">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'learn'}
            className={`btn small ${mobilePane === 'learn' ? 'primary' : 'ghost'}`}
            onClick={() => setMobilePane('learn')}
          ><BookOpen size={13} /> Learn</button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'code'}
            className={`btn small ${mobilePane === 'code' ? 'primary' : 'ghost'}`}
            onClick={() => setMobilePane('code')}
          ><Code2 size={13} /> Code</button>
        </div>
      )}

      <div className={split ? 'agentic-split' : ''} style={split ? undefined : { display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div
          className={`${split ? 'agentic-pane agentic-pane-learn' : ''}${mobileTabs && mobilePane !== 'learn' ? ' mobile-pane-hidden' : ''}`}
          style={split ? undefined : { flex: '1 1 0', minWidth: 'min(320px, 100%)' }}
        >
          <div className="row spread" style={{ gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <b className="small">{N_SECTION_LABEL[section]}</b>
            <button type="button" className="btn small primary" onClick={onDone} disabled={done}>
              <Check size={12} /> {done ? 'Section recorded' : 'Mark section done'}
            </button>
          </div>
          {entry && (entry.format === 'blank'
            ? <BlankCard key={entry.id} entry={entry} done={done} onPass={onDone} />
            : entry.format === 'output'
            ? <OutputCard key={entry.id} entry={entry} done={done} onPass={onDone} />
            : entry.options?.length
            ? <QuizCard key={entry.id} entry={entry} done={done} onPass={onDone} />
            : entry.rubric?.length
              ? <ShortAnswerCard key={entry.id} entry={entry} done={done} onPass={onDone} />
              : <TopicCard key={entry.id} entry={entry} level={level} />)}
        </div>
        <div
          className={`${split ? 'agentic-pane agentic-pane-code' : ''}${mobileTabs && mobilePane !== 'code' ? ' mobile-pane-hidden' : ''}`}
          style={split ? undefined : { flex: '1 1 0', minWidth: 'min(320px, 100%)' }}
        >
          <CodePanel
            entry={cells.length ? (entry && cells.some((c) => c.id === entry.id) ? entry : cells[0]) : undefined}
            cells={cells}
            index={cellIndex}
            onMove={(i) => {
              const target = cells[i];
              const at = entries.findIndex((e) => e.id === target?.id);
              if (at >= 0) setIndex(at);
            }}
            scope={`${id}:${module.id}:${entry?.id ?? 'cell'}`}
            done={done}
            onDone={onDone}
            persist={id === 'agentic-ai' || id === 'generative-ai'}
          />
          {mobileTabs && (
            <button type="button" className="btn small ghost agentic-back-to-learn" onClick={() => setMobilePane('learn')}>
              Back to lesson <ChevronRight size={12} />
            </button>
          )}
        </div>
      </div>

      {tools}

      {(() => {
        const at = modules.findIndex((m) => m.id === module.id);
        const prev = at > 0 ? modules[at - 1] : null;
        const next = at >= 0 && at < modules.length - 1 ? modules[at + 1] : null;
        if (!onOpen || (!prev && !next)) return null;
        return (
          <div className="row spread" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn small ghost"
              disabled={!prev}
              onClick={() => prev && onOpen(prev.id)}
              title={prev ? prev.title : 'First module'}
            >
              <ChevronLeft size={12} /> {prev ? `${String(prev.no).padStart(2, '0')} · ${prev.title}` : 'First module'}
            </button>
            <button
              type="button"
              className="btn small primary"
              disabled={!next}
              onClick={() => next && onOpen(next.id)}
              title={next ? next.title : 'Last module'}
            >
              {next ? `${String(next.no).padStart(2, '0')} · ${next.title}` : 'Last module'} <ChevronRight size={12} />
            </button>
          </div>
        );
      })()}
    </div>
  );
}
