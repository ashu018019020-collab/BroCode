import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Gauge, Pause, Play, RotateCcw, Terminal } from 'lucide-react';
import { Bar } from '../../components/ui/ui';
import { OS_LABS, labById, runOsLab, type OsLabSpec, type OsStep, type OsTrace } from '../../core/learning/os-lab';
import { OsLogo } from './OsLogo';

const cell: CSSProperties = {
  minWidth: 42, height: 40, padding: '0 8px', display: 'grid', placeItems: 'center',
  borderRadius: 9, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)',
  fontWeight: 700, fontSize: 13,
};

function StepView({ step }: { step: OsStep }) {
  return (
    <div>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <b className="small" style={{ color: step.bad ? 'var(--red, #dc2626)' : undefined }}>{step.title}</b>
        {step.valuesLabel && <span className="chip">{step.valuesLabel}</span>}
      </div>
      <p className="small muted" style={{ margin: '6px 0 10px' }}>{step.detail}</p>

      {(step.values?.length ?? 0) > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {step.values?.map((value, index) => (
            <div
              key={`${index}-${value}`}
              style={{
                ...cell,
                borderColor: step.active?.includes(index) ? 'var(--amber, #d97706)' : undefined,
                background: step.active?.includes(index) ? 'color-mix(in srgb, var(--amber, #d97706) 16%, transparent)' : undefined,
              }}
            >
              {value}
            </div>
          ))}
        </div>
      )}

      {step.gantt && step.gantt.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 2, overflowX: 'auto', paddingBottom: 4 }}>
            {step.gantt.map((block, index) => {
              const span = block.end - block.start;
              return (
                <div
                  key={`${block.label}-${index}`}
                  style={{
                    flex: `0 0 ${Math.max(40, span * 34)}px`, height: 44, display: 'grid', placeItems: 'center',
                    borderRadius: 8, border: '1px solid color-mix(in srgb, var(--cyan, #06b6d4) 55%, transparent)',
                    background: 'color-mix(in srgb, var(--cyan, #06b6d4) 12%, transparent)', fontSize: 12,
                  }}
                  title={`${block.label}: ${block.start}–${block.end}`}
                >
                  <span>{block.label}</span>
                  <span className="muted" style={{ fontSize: 10 }}>{block.start}–{block.end}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step.grid && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 12, width: 'max-content', minWidth: '100%' }}>
            <thead>
              <tr>
                {step.grid.head.map((heading) => (
                  <th key={heading} style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid var(--line, #e3e8ef)' }} className="muted">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {step.grid.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((value, c) => (
                    <td key={c} style={{ padding: '5px 10px', borderBottom: '1px solid var(--line, #eef2f7)', fontVariantNumeric: 'tabular-nums' }}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function LabRunner({ spec }: { spec: OsLabSpec }) {
  const [algorithm, setAlgorithm] = useState(spec.algorithms?.[0] ?? '');
  const [sample, setSample] = useState(spec.sample);
  const [frames, setFrames] = useState(spec.frames ?? 3);
  const [quantum, setQuantum] = useState(2);
  const [error, setError] = useState('');
  const [trace, setTrace] = useState<OsTrace | null>(() => {
    try { return runOsLab(spec.id, { algorithm: spec.algorithms?.[0], sample: spec.sample, frames: spec.frames ?? 3, quantum: 2 }); }
    catch { return null; }
  });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const steps = trace?.steps ?? [];
  const safeIndex = Math.min(index, Math.max(0, steps.length - 1));
  const step = steps[safeIndex];
  const pct = steps.length > 1 ? Math.round((safeIndex / (steps.length - 1)) * 100) : 0;

  const run = () => {
    try {
      const next = runOsLab(spec.id, { algorithm, sample, frames, quantum });
      setTrace(next);
      setIndex(0);
      setPlaying(false);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setPlaying(false);
    }
  };
  const reset = () => {
    setAlgorithm(spec.algorithms?.[0] ?? '');
    setSample(spec.sample);
    setFrames(spec.frames ?? 3);
    setQuantum(2);
    setError('');
    setIndex(0);
    setPlaying(false);
    try { setTrace(runOsLab(spec.id, { algorithm: spec.algorithms?.[0], sample: spec.sample, frames: spec.frames ?? 3, quantum: 2 })); }
    catch { setTrace(null); }
  };

  // Playback is advanced by the step control below; a timer keeps it hands-free.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => {
      setIndex((current) => {
        if (current >= steps.length - 1) { setPlaying(false); return current; }
        return current + 1;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [playing, index, steps.length]);

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div>
          <b className="small">{spec.title}</b>
          <p className="small muted" style={{ margin: '4px 0 0', maxWidth: 720 }}>{spec.blurb}</p>
        </div>
        <span className="chip"><Terminal size={12} /> module {spec.module}</span>
      </div>

      {spec.algorithms && (
        <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {spec.algorithms.map((name) => (
            <button
              key={name}
              type="button"
              className={`chip ${algorithm === name ? 'easy' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setAlgorithm(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <label className="small muted" style={{ display: 'block', marginTop: 10 }}>
        {spec.sampleLabel}
        <textarea
          value={sample}
          onChange={(event) => setSample(event.target.value)}
          rows={spec.sample.split('\n').length + 1}
          spellCheck={false}
          style={{ width: '100%', marginTop: 4, padding: 10, borderRadius: 10, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
        />
      </label>

      {(spec.frames !== undefined || spec.id === 'vm' || spec.id === 'pagereplace') && (
        <label className="small muted" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
          Frames
          <input
            type="number" min={1} max={8} value={frames}
            onChange={(event) => setFrames(Math.max(1, Math.floor(Number(event.target.value) || 1)))}
            style={{ width: 68, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit' }}
          />
        </label>
      )}
      {spec.id === 'cpu' && algorithm === 'rr' && (
        <label className="small muted" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', marginTop: 8, marginLeft: 12 }}>
          Quantum
          <input
            type="number" min={1} max={20} value={quantum}
            onChange={(event) => setQuantum(Math.max(1, Math.floor(Number(event.target.value) || 1)))}
            style={{ width: 68, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line, #d6dbe4)', background: 'var(--bg2, #fff)', color: 'inherit' }}
          />
        </label>
      )}

      <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" onClick={run}><Play size={14} /> Run</button>
        <button type="button" className="btn small" onClick={reset}><RotateCcw size={13} /> Reset</button>
        <button type="button" className="btn small" disabled={safeIndex <= 0} onClick={() => setIndex((value) => Math.max(0, value - 1))}>
          <ChevronLeft size={13} /> Previous
        </button>
        <button type="button" className="btn small" disabled={safeIndex >= steps.length - 1 && !playing} onClick={() => setPlaying((value) => !value)}>
          {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn small" disabled={safeIndex >= steps.length - 1} onClick={() => setIndex((value) => Math.min(steps.length - 1, value + 1))}>
          Next <ChevronRight size={13} />
        </button>
      </div>

      {error && <p className="small" style={{ color: 'var(--red, #dc2626)', margin: '10px 0 0' }}>Input error: {error}</p>}

      {trace && step && (
        <div style={{ marginTop: 14 }}>
          <div className="row spread" style={{ gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className="chip">step {safeIndex + 1} / {steps.length}</span>
            <span className="small muted">{trace.title}</span>
          </div>
          <Bar pct={pct} />
          <div style={{ marginTop: 12, border: '1px solid var(--line, #e3e8ef)', borderRadius: 12, padding: 12, minHeight: 140 }}>
            <StepView step={step} />
          </div>
          <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            {trace.summary.map((item) => <span key={item.label} className="chip">{item.label}: <b style={{ marginLeft: 4 }}>{item.value}</b></span>)}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * /os-lab — twelve real OS simulators, one player.
 *
 * Every step comes from `runOsLab`, which runs the algorithm; the page never invents a dispatch,
 * eviction or head move. The Linux lab is an in-memory virtual file system: no host command runs.
 */
export default function OsLab() {
  const [id, setId] = useState(OS_LABS[0].id);
  const spec = labById(id);
  return (
    <div>
      <Link className="small muted" to="/os" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
        <ChevronLeft size={13} /> Operating Systems
      </Link>

      <div className="card glow fadeup">
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <span className="cc-logo"><OsLogo size={60} /></span>
          <div style={{ minWidth: 0 }}>
            <div className="chip" style={{ marginBottom: 6 }}><Gauge size={12} /> OS LAB</div>
            <h1 style={{ margin: 0 }}>Twelve simulators you can step through</h1>
            <p className="muted small" style={{ margin: '6px 0 0', maxWidth: 780 }}>
              Scheduling, allocation, paging, replacement, disk movement, file layout and a safe virtual
              shell. Every number on this page is computed from the input you see; edit it and run again.
            </p>
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {OS_LABS.map((lab) => (
          <button
            key={lab.id}
            type="button"
            className={`chip ${lab.id === id ? 'easy' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setId(lab.id)}
          >
            {lab.title}
          </button>
        ))}
      </div>

      <LabRunner key={spec.id} spec={spec} />

      <div className="card" style={{ marginTop: 12 }}>
        <b className="small">What these simulators do not do</b>
        <p className="small muted" style={{ margin: '6px 0 0', maxWidth: 900 }}>
          They model the algorithms, not a kernel. They do not execute fork, POSIX threads, interrupts
          or privileged instructions, and the Linux lab never touches this machine's shell. The C and
          Bash samples in the course are reference material: read them, then run the equivalent Python
          model or a clearly labelled local exercise.
        </p>
      </div>
    </div>
  );
}
