import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { Bar } from '../../components/ui/ui';
import { DSA_LABS, buildLabTrace, type LabId, type LabStep } from '../../core/learning/dsa-lab';
import { DsaLogo } from './DsaLogo';

const cellStyle = (active: boolean, done: boolean): CSSProperties => ({
  width: 46,
  height: 46,
  display: 'grid',
  placeItems: 'center',
  borderRadius: 10,
  border: `1px solid ${active ? 'var(--amber, #d97706)' : done ? 'var(--green, #16a34a)' : 'var(--line, #d6dbe4)'}`,
  background: active ? 'color-mix(in srgb, var(--amber, #d97706) 18%, transparent)' : done ? 'color-mix(in srgb, var(--green, #16a34a) 14%, transparent)' : 'var(--bg2, #fff)',
  fontWeight: 700,
  fontSize: 15,
  transition: 'background 160ms ease, border-color 160ms ease',
});

function StepView({ step }: { step: LabStep }) {
  if (step.grid) {
    const cols = step.grid[0]?.length ?? 0;
    return (
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 46px)`, gap: 5, width: 'max-content' }}>
          {step.values.map((value, index) => (
            <div key={`h-${index}`} className="small muted" style={{ height: 22, display: 'grid', placeItems: 'center' }}>{value}</div>
          ))}
          {step.grid.flatMap((row, r) => row.map((value, c) => {
            const active = step.gridActive?.some(([ar, ac]) => ar === r && ac === c) ?? false;
            return (
              <div key={`${r}-${c}`} style={cellStyle(active, false)} title={`row ${r}, col ${c}`}>
                {value}
              </div>
            );
          }))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {step.values.map((value, index) => (
          <div key={`${value}-${index}`} style={cellStyle(step.active.includes(index), step.done.includes(index))}>
            {value}
          </div>
        ))}
      </div>
      {(step.pointers?.length ?? 0) > 0 && (
        <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {step.pointers?.map((pointer) => (
            <span key={`${pointer.label}-${pointer.index}`} className="chip">
              {pointer.label} → {step.values[pointer.index] ?? pointer.index}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * /dsa-lab — eight real traces, one player.
 *
 * Every step comes from `buildLabTrace`, which runs the algorithm; the page never fabricates a
 * comparison, visit or table fill. Playback is a local interval, so no data leaves the browser.
 */
export default function DsaLab() {
  const [lab, setLab] = useState<LabId>('reverse');
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const trace = useMemo(() => buildLabTrace(lab), [lab]);
  const step = trace.steps[Math.min(index, trace.steps.length - 1)];
  const pct = trace.steps.length > 1 ? Math.round((Math.min(index, trace.steps.length - 1) / (trace.steps.length - 1)) * 100) : 0;

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [lab]);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current >= trace.steps.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, trace.steps.length]);

  return (
    <div>
      <Link className="small muted" to="/dsa" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
        <ChevronLeft size={13} /> Data Structures & Algorithms
      </Link>

      <div className="card glow fadeup">
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <span className="cc-logo"><DsaLogo size={60} /></span>
          <div style={{ minWidth: 0 }}>
            <div className="chip" style={{ marginBottom: 6 }}><Gauge size={12} /> VISUAL LAB</div>
            <h1 style={{ margin: 0 }}>Eight traces you can step through</h1>
            <p className="muted small" style={{ margin: '6px 0 0', maxWidth: 760 }}>
              The array, search, sort, graph, stack, linked-list and DP algorithms on this page run for real.
              Pause anywhere, scrub the trace and compare the state with the code.
            </p>
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {DSA_LABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={`chip ${lab === entry.id ? 'easy' : ''}`}
            style={{ cursor: 'pointer' }}
            aria-pressed={lab === entry.id}
            onClick={() => setLab(entry.id)}
            title={entry.blurb}
          >
            {entry.title}
          </button>
        ))}
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div>
            <b>{trace.title}</b>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{trace.blurb}</p>
          </div>
          <span className="chip">{trace.complexity}</span>
        </div>

        <div style={{ marginTop: 12, minHeight: 150, padding: 12, border: '1px solid var(--line, #e3e8ef)', borderRadius: 12, background: 'var(--bg2, #fff)' }}>
          <StepView step={step} />
          {(step.secondary?.length ?? 0) > 0 && (
            <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="small muted">Pending:</span>
              {step.secondary?.map((value, i) => <span key={`${value}-${i}`} className="chip">{value}</span>)}
            </div>
          )}
          {(step.stats && Object.keys(step.stats).length > 0) && (
            <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              {Object.entries(step.stats).map(([key, value]) => (
                <span key={key} className="chip">{key} = {value}</span>
              ))}
            </div>
          )}
          <p className="small" style={{ margin: '10px 0 0' }}>{step.note}</p>
        </div>

        <div style={{ marginTop: 10 }}>
          <Bar pct={pct} />
          <div className="row spread" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn small ghost" onClick={() => { setIndex(0); setPlaying(false); }} aria-label="Reset trace">
                <RotateCcw size={13} />
              </button>
              <button type="button" className="btn small" onClick={() => { setPlaying(false); setIndex((current) => Math.max(0, current - 1)); }} aria-label="Previous step">
                <ChevronLeft size={13} />
              </button>
              <button type="button" className="btn small primary" onClick={() => setPlaying((value) => !value)}>
                {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="btn small" onClick={() => { setPlaying(false); setIndex((current) => Math.min(trace.steps.length - 1, current + 1)); }} aria-label="Next step">
                <ChevronRight size={13} />
              </button>
            </div>
            <span className="small muted">step {Math.min(index + 1, trace.steps.length)} / {trace.steps.length}</span>
          </div>
          <input
            type="range"
            min={0}
            max={trace.steps.length - 1}
            value={Math.min(index, trace.steps.length - 1)}
            onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)); }}
            aria-label="Trace position"
            style={{ width: '100%', marginTop: 8 }}
          />
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <b className="small">The algorithm on screen</b>
          <span className="chip">pure Python reference</span>
        </div>
        <pre className="codeblock" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{trace.code}</pre>
      </div>

      <div className="row spread" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <span className="small muted">The trace is computed locally; no result is hardcoded.</span>
        <Link className="btn small" to="/dsa"><ChevronRight size={12} /> Back to the 28 modules</Link>
      </div>
    </div>
  );
}
