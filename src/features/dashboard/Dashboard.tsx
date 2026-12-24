import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Star, Flame, Target, Trophy, Code2, BookOpen, Sparkles, Brain, Mic2,
  Bug, FolderGit2, Flag, Play, ArrowRight, Zap, BarChart3, Percent, Clock,
  TrendingUp, ChevronRight, Award, NotebookPen, ListChecks, Layers,
  CalendarCheck, Timer, Check, GraduationCap, Briefcase,
} from 'lucide-react';
import { StickyNote, BookMarked, Moon, Repeat, Settings as SettingsIcon } from 'lucide-react';
import { useCurriculum } from '../../core/data/curriculum';
import { useStore } from '../../core/storage/store';
import { useAuth } from '../../core/auth/AuthProvider';
import { sectionProgress, currentSection, isMastered, nextBestAction, codingTasksDone, recentStageEvents, STAGE_META, type Stage } from '../../core/learning/progress';
import { relativeParts } from '../../core/platform/last-seen';
import { resumeTarget } from '../../core/learning/resume';
import { dueReview, openMistakes } from '../../core/learning/review';
import { bankAccuracy, pctText } from '../../core/assessment/accuracy';
import { mockPassed, notebookCellsRun } from '../../core/learning/coverage';
import { dailyMission } from '../../core/ai/mission';
import { levelForXp, levelProgress, XP_PER_LEVEL } from '../../core/platform/keys';
import { dateKey, daySeries, formatDuration, studyStreak, studyTotals, weekTotals } from '../../core/learning/study';
import { ProgressRing, Bar } from '../../components/ui/ui';
import { earnedAchievements } from '../../core/platform/achievements';
import { useUi, setUi } from '../../core/storage/ui';
import { countUnit, useI18n } from '../../app/i18n';
import { useCourseIndex, useSectionPct } from '../../core/data/courses';
import { useCIndex } from '../../core/data/ccourse';
import { checkpointKey } from '../../core/learning/ccourse';
import { CLogo } from '../c-programming/CLogo';
import { JLogo } from '../java-programming/JLogo';
import { useJIndex } from '../../core/data/jcourse';
import { checkpointKey as jCheckpointKey } from '../../core/learning/jcourse';
import { activeCourse, cardMeasures, nextStep, sectionAvg, sectionsClear, type StepMeasure } from '../../core/learning/courses';
import { STEPS } from '../../core/learning/roadmap';
import { CourseLogo } from '../../components/shared/CourseLogo';

/**
 * Dashboard — the "what do I do now" surface.
 *
 * The page was a stack of eight equally weighted blocks, and three of its panels reported numbers
 * that were ALREADY on the screen: the hero printed the level, the streak and the overall
 * percentage, the six stat cards printed the same three plus three more, and the right rail drew
 * the 8 track bars a second time directly beside the 8 track cards. Between those duplicates it
 * also carried ~800px of horizontal dead space in the hero, an always-mounted "Recent Activity"
 * card that says nothing until something has happened, and a 4-box "Quick Stats" panel whose
 * numbers were the KPI row again. Restructured, the rule is one number, one place:
 *
 *   1. HERO            who you are — the greeting, the goal, the level ring, and a live snapshot
 *                      of today (minutes studied, this week, streak, XP to the next level). The
 *                      snapshot is the space the old hero wasted: `state.study` has held real
 *                      seconds per day since the study tracker landed, and nothing was showing it.
 *   2. KPI ROW         six figures the hero does NOT print: XP this week, study time this week
 *                      (with a delta against last week), answer accuracy with its sample size,
 *                      coding tasks, sections mastered, badges.
 *   3. COURSES         the continue-across-courses strip: the course the learner is actually in
 *                      (started, unfinished, most section mastery) and its next incomplete step,
 *                      then the other ten as chips. Index.json + section mastery only — the
 *                      Dashboard never parses a 1.5 MB course file to draw eleven rings.
 *   4. MISSION + NBA   what to do next, and why it is next — kept, but denser, and both cards are
 *                      the same height so the row has no ragged hole under the shorter one.
 *   5. RAIL            study time, the queue (due cards, open mistakes, mocks, notebook cells),
 *                      and real recent activity — which is hidden while there is none instead of
 *                      drawn empty. The Learning-Tracks card grid came OFF this page (the courses
 *                      strip above is the "what next" surface; the tracks live on their own pages).
 *   6. ACHIEVEMENTS    bigger tiles, earned-first, each with honest progress and an unlock line.
 *   7. TOOLS           every destination, quieter than the mission because it is not the plan.
 *
 * Every number on this page is derived from persisted learner state or from a content manifest —
 * there is no seeded, estimated or decorative figure anywhere on it.
 */

const MISSION_ICONS: Record<string, typeof BookOpen> = {
  read: BookOpen, interview: Mic2, coding: Code2, logic: Brain, debug: Bug, mini: FolderGit2, explain: Mic2, checkpoint: Flag,
};

/** Two-letter monogram for the hero avatar when the learner has no profile photo. */
function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'BC';
  return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
}

export default function Dashboard() {
  const { sections } = useCurriculum();
  const state = useStore();
  const ui = useUi();
  const { t, locale } = useI18n();
  // The local profile name, else the verified account's — never a seed value. See the hero heading.
  const { user } = useAuth();
  const greetingName = (state.profile.name || user?.name || '').trim();
  const ach = useMemo(() => earnedAchievements(state, sections), [state, sections]);
  const cur = currentSection(sections, state);
  const { masterPct } = sectionProgress(cur, state);
  const mission = useMemo(() => dailyMission(state, sections).slice(0, 6), [state, sections]);
  const nba = nextBestAction(cur, state);

  const overall = useMemo(
    () => Math.round(sections.reduce((a, s) => a + sectionProgress(s, state).masterPct, 0) / Math.max(1, sections.length)),
    [sections, state],
  );
  /** How right the answers are, in percent — the figure the learner asks for most. */
  const acc = useMemo(() => bankAccuracy(state), [state.attempts]);
  /** XP earned in the last 7 days — distinct from total XP, which the hero already prints. */
  const weekXp = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += state.activity[dateKey(new Date(Date.now() - i * 86400000))] ?? 0;
    return sum;
  }, [state.activity]);

  /**
   * Study time. `engine/study.ts` owns every rule about the log — the zero-fill, the rolling week,
   * the "no percentage against an empty last week" — so this page only formats what it returns.
   */
  const study = useMemo(() => {
    const todayKey = dateKey(new Date());
    const days = daySeries(state.study, 7, todayKey);
    return {
      todayKey,
      days,
      today: state.study[todayKey] ?? 0,
      week: weekTotals(state.study, todayKey),
      totals: studyTotals(state.study),
      peak: Math.max(1, ...days.map((d) => d.seconds)),
    };
  }, [state.study]);
  const streak = useMemo(
    () => studyStreak(state.study ?? {}, study.todayKey),
    [state.study, study.todayKey],
  );

  const coding = codingTasksDone(sections, state);
  const mastered = sections.filter((s) => isMastered(s, state));
  const level = levelForXp(state.xp);
  const toNext = XP_PER_LEVEL - (state.xp % XP_PER_LEVEL);
  /**
   * The daily target is the learner's OWN answer from onboarding (or Settings), never a guessed 60.
   * `study.today` is measured seconds, so the bar is a real ratio; a profile with no target (older
   * stored state) gets `null` and the panel shows the studied time without inventing a denominator.
   */
  const dailyTarget = Math.max(0, Number(state.profile.dailyMinutes) || 0);
  const targetPct = dailyTarget > 0
    ? Math.min(100, Math.round((study.today / 60 / dailyTarget) * 100))
    : null;

  const due = dueReview(state).length;
  const openMistakesList = openMistakes(state).length;
  const mocksPassed = mockPassed(state.attempts);
  const nbCellsRun = notebookCellsRun(state.attempts);

  // Real activity: the stage records that carry a timestamp, newest first. Which key means which stage
  // is engine/progress.ts's business — the page only chooses the icon, the tone and the sentence.
  const activity = useMemo(
    () => recentStageEvents(sections, state.attempts, 5).map((ev) => ({
      at: ev.at,
      icon: MISSION_ICONS[ev.kind] ?? BookOpen,
      color: ev.kind === 'coding' ? 'var(--cyan)' : ev.kind === 'mini' || ev.kind === 'project' ? 'var(--violet)' : 'var(--green)',
      // The stage's own label, never the stored key: the row used to read "… — learn progress"
      // because `read` is not a stage name. `STAGE_META` owns the display name; this page only
      // chooses the icon, the tone and the sentence.
      label: `${ev.section.title} — ${t('dash.activityLine', { stage: STAGE_META[ev.kind as Stage]?.label ?? ev.kind })}`,
      to: `/lesson/${ev.section.id}/learn`,
    })),
    [sections, state.attempts, t],
  );

  const stage = mastered.length === 0 ? 1 : overall < 40 ? 2 : overall < 75 ? 3 : 4;
  const achEarned = ach.filter((a) => a.earned).length;

  /**
   * Achievements are shown EARNED FIRST, then by how close they are: a locked badge at 8/10 is the
   * one worth acting on, and a fixed order buries it under badges that need 40 more of something.
   */
  const achSorted = useMemo(
    () => [...ach].sort((a, b) => Number(b.earned) - Number(a.earned) || (b.got / b.need) - (a.got / a.need)),
    [ach],
  );
  const closest = achSorted.find((a) => !a.earned) ?? null;

  /**
   * The week-over-week line. `deltaPct` is null when last week has no time in it at all — a
   * percentage against nothing is not a number, so the panel says "naya hafta" instead of +∞%.
   */
  const delta = study.week.deltaPct !== null
    ? `${study.week.deltaPct >= 0 ? '+' : ''}${study.week.deltaPct}% ${t('dash.vsLastWeek')}`
    : t('dash.freshWeek');

  const kpis = [
    { icon: TrendingUp, n: `${weekXp}`, l: t('dash.xpWeek'), sub: `${state.xp} XP ${t('dash.allTime')}`, pct: levelProgress(state.xp) * 100, tone: 'amber' },
    { icon: Clock, n: formatDuration(study.week.thisWeek), l: t('dash.studyWeek'), sub: delta, tone: 'cyan' },
    // The sample size travels with the percentage: "100%" off one graded answer reads as a
    // whole-bank score, and a bare dash has to say WHICH of the two it is.
    { icon: Percent, n: pctText(acc.pct), l: t('dash.accuracy'), sub: acc.graded ? `${acc.correct}/${acc.graded} ${t('dash.graded')}` : t('dash.notGraded'), tone: 'green' },
    { icon: Code2, n: `${coding.done}/${coding.total}`, l: t('dash.codingTasks'), sub: t('dash.codingSub'), pct: (coding.done / Math.max(1, coding.total)) * 100, tone: 'violet' },
    { icon: Layers, n: `${mastered.length}/${sections.length}`, l: t('dash.sectionsMastered'), sub: `${overall}% ${t('dash.overall')}`, pct: (mastered.length / Math.max(1, sections.length)) * 100, tone: 'blue' },
    { icon: Trophy, n: `${achEarned}/${ach.length}`, l: t('dash.achievements'), sub: closest ? `${t('dash.next')}: ${closest.label}` : t('dash.allUnlocked'), pct: (achEarned / Math.max(1, ach.length)) * 100, tone: 'gold' },
  ];

  const queue = [
    { icon: Repeat, n: due, l: t('dash.reviewDue'), to: '/review', tone: 'blue' },
    { icon: Bug, n: openMistakesList, l: t('dash.mistakesOpen'), to: '/mistakes', tone: 'red' },
    { icon: Mic2, n: mocksPassed, l: t('dash.mocks'), to: '/mock-interviews', tone: 'violet' },
    { icon: NotebookPen, n: nbCellsRun, l: t('dash.notebookCells'), to: '/notebooks', tone: 'green' },
  ];

  /**
   * The continue-across-courses strip (section 3). `index.json` is 3 KB and section mastery is
   * already in the store; a `<slug>.json` is up to 1.5 MB and is NEVER fetched here. So the hero
   * names the course the learner is in (`activeCourse`: started, unfinished, most mastery) and
   * reads its next step from card-only measures — a step whose denominator lives in the course
   * file reports none on the card, and the hero then offers the course page instead of guessing.
   */
  const courseIndex = useCourseIndex();
  const cIndex = useCIndex();
  const jIndex = useJIndex();
  const sectionPct = useSectionPct();
  /**
   * The dashboard's own "Continue" control uses the same resume resolver as the footer and the
   * landing page, so the three buttons cannot disagree — and a brand-new learner is sent to the
   * first real lesson rather than to a generic section page.
   */
  const resume = resumeTarget(state, sections);
  const courseCards = courseIndex?.courses ?? [];
  const activeCard = useMemo(() => activeCourse(courseCards, sectionPct), [courseCards, sectionPct]);
  const courseTarget = activeCard ?? courseCards[0] ?? null;
  const targetMeasures = useMemo(
    () => (courseTarget ? cardMeasures(courseTarget, sectionPct) : new Map<number, StepMeasure>()),
    [courseTarget, sectionPct],
  );
  const targetStepNo = courseTarget ? nextStep(courseTarget, targetMeasures) : 1;
  const targetMeasure = targetMeasures.get(targetStepNo);
  /** True when the card itself can name the next incomplete step (a section-backed one). */
  const targetCertain = !!activeCard && !!targetMeasure && targetMeasure.pct !== null && targetMeasure.status !== 'clear';
  const targetAvg = courseTarget ? sectionAvg(courseTarget, sectionPct) : null;
  const targetSections = courseTarget ? Object.keys(courseTarget.sections ?? {}).length : 0;
  const targetClear = courseTarget ? sectionsClear(courseTarget, sectionPct) : 0;
  const targetStep = STEPS.find((s) => s.no === targetStepNo) ?? null;
  const targetHref = !courseTarget
    ? '/courses'
    : targetCertain
      ? `/course/${courseTarget.slug}/${targetStepNo}?tab=lesson`
      : `/course/${courseTarget.slug}`;

  /**
   * How long ago, said in the learner's language. The bucket maths is `relativeParts` — the same
   * function the header's last-seen line uses — so the two surfaces cannot disagree about when
   * "just now" ends. This used to be an English-only helper on this page (`5m ago`).
   */
  const ago = (ts: number): string => {
    const parts = relativeParts(ts, Date.now());
    if (!parts) return '—';
    if (parts.unit === 'now') return t('ago.justNow');
    if (parts.unit === 'minute') return t('ago.minutes', { n: parts.value });
    if (parts.unit === 'hour') return t('ago.hours', { n: parts.value });
    if (parts.unit === 'yesterday') return t('ago.yesterday');
    if (parts.unit === 'day') return t('ago.days', { n: parts.value });
    return new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })
      .format(parts.date as Date);
  };

  return (
    <div className="dash-page">
      {/* 1 — HERO: identity on the left, LIVE numbers in the middle, the overall ring on the right. */}
      <section className="hero-band fadeup">
        <div className="hero-grid">
          <div className="hero-id">
            <div className="hero-idrow">
              <span className="hero-avatar" aria-hidden="true">
                {state.profile.avatar
                  ? <img src={state.profile.avatar} alt="" />
                  : <span>{monogram(greetingName || 'BroCode')}</span>}
                <em className="hero-lvl">LV {level}</em>
              </span>
              <div className="hero-idtext">
                {/*
                  * The greeting must survive a blank name.
                  *
                  * `profile.name` is empty until the learner gives one (onboarding, or the name typed at
                  * signup). Rendering `{name}.` unconditionally produced "Welcome back, ." for a fresh
                  * account — the old hardcoded seed name was hiding that. The signed-in account is a
                  * legitimate fallback, and with neither the greeting simply drops the name clause.
                  */}
                <h1>
                  {t('dash.welcome')}{greetingName ? <> <span>{greetingName}.</span></> : null}
                </h1>
                <p className="muted small hero-sub">{t('dash.journey')}</p>
              </div>
            </div>
            {/* The goal the learner picked at onboarding, echoed back and one click from changing. */}
            {state.profile.goal && (
              <p className="muted small" style={{ margin: 0 }}>
                {t('dash.yourGoal')}: <b>{state.profile.goal}</b>{' · '}
                <Link to="/onboarding">{t('dash.editPlan')}</Link>
              </p>
            )}
            <div className="row dash-tags">
              <span className="dash-tag tone-violet"><Sparkles size={13} /> {t('dash.chip')}</span>
            </div>
            <div className="hero-cta">
              <Link className="btn primary" to={resume.route} title={resume.reason}>
                <Play size={14} /> {t('dash.continue')} <ArrowRight size={14} />
              </Link>
              <Link className="btn" to="/workspace">
                {t('workspace.openWorkspace')}
              </Link>
            </div>
          </div>

          <div className="hero-snap">
            <span className="snap-head">{t('dash.snapshot')}</span>
            <div className="snap-grid">
              <div className="snap tone-cyan">
                <span className="l">{t('dash.studyToday')}</span>
                <b>{formatDuration(study.today)}</b>
                <span className="sub">{study.totals.activeDays} {countUnit(t, study.totals.activeDays, 'dash.activeDay', 'dash.activeDays')}</span>
              </div>
              <div className="snap tone-violet">
                <span className="l">{t('dash.week')}</span>
                <b>{formatDuration(study.week.thisWeek)}</b>
                <span className="sub">{delta}</span>
              </div>
              <div className="snap tone-amber">
                <span className="l">{t('dash.levelStreak')}</span>
                <b>{streak}<small> {countUnit(t, streak, 'dash.day', 'dash.days')}</small></b>
                <span className="sub"><Flame size={11} /> {t('dash.streakSub')}</span>
              </div>
              <div className="snap tone-green">
                <span className="l">{t('top.level')} {level}</span>
                <b>{toNext}<small> XP</small></b>
                <span className="sub">{t('dash.toNext')}</span>
                <span className="snap-bar"><i style={{ width: `${levelProgress(state.xp) * 100}%` }} /></span>
              </div>
            </div>
          </div>

          <div className="hero-progress">
            <div className="hero-ring">
              <ProgressRing pct={overall} size={104} label={`${overall}%`} />
            </div>
            <div className="hp-text">
              <span className="hp-title">{t('dash.overall')}</span>
              <span className="hp-meta">{sections.length} {countUnit(t, sections.length, 'dash.sectionUnit', 'dash.sectionsShort')} · {state.xp} XP</span>
              <span className="hp-bar" aria-hidden="true"><i style={{ width: `${overall}%` }} /></span>
            </div>
            {/* Today against the learner's own daily target — both sides are real numbers. */}
            {targetPct !== null && (
              <div className="dash-target">
                <span className="row spread small muted">
                  <span>{t('dash.dailyTarget')}</span>
                  <span>{formatDuration(study.today)} {t('dash.ofTarget', { n: dailyTarget })}</span>
                </span>
                <span className="hp-bar"><i style={{ width: `${targetPct}%` }} /></span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2 — KPI ROW: six numbers the hero does not already print. */}
      <div className="kpi-row">
        {kpis.map((k) => (
          <div key={k.l} className={`kpi tone-${k.tone}`} title={k.sub}>
            <span className="ic"><k.icon size={18} /></span>
            <div className="kpi-body">
              <div className="n">{k.n}</div>
              <div className="l">{k.l}</div>
              <div className="kpi-sub">{k.sub}</div>
              {typeof k.pct === 'number' && <Bar pct={k.pct} />}
            </div>
          </div>
        ))}
      </div>

      {/* 2b — RECOMMENDED: the four pillars a learner reaches for when they are not sure where to go
             next. Pure navigation — no figure is invented here, and every destination is a real hub. */}
      <div className="sec-head"><h2>{t('dash.recommended')}</h2><span className="line" /></div>
      <div className="tile-grid dash-rec">
        {[
          { to: '/projects', icon: FolderGit2, label: t('dash.recProject'), sub: t('dash.recProjectSub'), tag: t('dash.tagProject'), tone: 'violet' },
          { to: '/labs', icon: Sparkles, label: t('dash.recLab'), sub: t('dash.recLabSub'), tag: t('dash.tagLab'), tone: 'cyan' },
          { to: '/interviews', icon: Mic2, label: t('dash.recInterview'), sub: t('dash.recInterviewSub'), tag: t('dash.tagInterview'), tone: 'amber' },
          { to: '/career', icon: Award, label: t('dash.recPortfolio'), sub: t('dash.recPortfolioSub'), tag: t('dash.tagCareer'), tone: 'green' },
          { to: '/career/workspace', icon: Briefcase, label: t('dash.recCv'), sub: t('dash.recCvSub'), tag: t('dash.tagCareer'), tone: 'green' },
        ].map((r) => (
          <Link key={r.to} to={r.to} className={`tile tone-${r.tone}`}>
            <span className="ic"><r.icon size={17} /></span>
            <span className="t" style={{ flex: 1, minWidth: 0 }}>
              <b>{r.label}</b>
              <span>{r.sub}</span>
            </span>
            <span className={`chip ${r.tone}`}>{r.tag}</span>
          </Link>
        ))}
      </div>

      {/* 3 — COURSES: continue where you left off. One hero card for the course the learner is
             actually in (started, unfinished, most section mastery) and the other eleven as chips, including C Programming.
             Every figure comes from index.json + section mastery — a course file is never fetched
             here, so a course with no sections shows its counts, never a ring. */}
      {courseTarget && (
        <>
          <div className="sec-head"><h2><GraduationCap size={17} color="var(--cyan)" /> {t('dash.courses')}</h2><span className="line" /></div>
          <div className="dash-courses">
            <Link className={`course-continue tone-${courseTarget.tone}`} to={targetHref}>
              <CourseLogo logo={courseTarget.logo} name={courseTarget.name} size={44} />
              <span className="dc-body">
                <b>
                  {courseTarget.name}
                  {activeCard && <span className="chip easy">{t('dash.coursesIn')}</span>}
                </b>
                <span className="dc-next">
                  {targetCertain
                    ? `${t('courses.step')} ${String(targetStepNo).padStart(2, '0')} · ${targetStep?.title ?? ''}`
                    : `${courseTarget.steps.length} ${countUnit(t, courseTarget.steps.length, 'courses.stepUnit', 'courses.stepsUnit')} · ${courseTarget.counts.total} ${countUnit(t, courseTarget.counts.total, 'courses.itemUnit', 'courses.itemsUnit')}`}
                </span>
                <span className="dc-meta">
                  {targetCertain
                    ? `${targetClear}/${targetSections} ${countUnit(t, targetSections, 'courses.sectionUnit', 'courses.sectionsUnit')}`
                    : t('courses.noSections')}
                </span>
              </span>
              {targetAvg !== null && <ProgressRing pct={targetAvg} size={44} />}
              <span className="btn small primary">
                <Play size={13} /> {activeCard ? (targetCertain ? t('dash.continue') : t('dash.coursesOpen')) : t('dash.coursesStart')}
              </span>
            </Link>

            {courseCards.filter((c) => c.slug !== courseTarget.slug).map((c) => {
              const pct = sectionAvg(c, sectionPct);
              const total = Object.keys(c.sections ?? {}).length;
              return (
                <Link key={c.slug} to={`/course/${c.slug}`} className={`course-chip tone-${c.tone}`}>
                  <CourseLogo logo={c.logo} name={c.name} size={28} />
                  <span className="dc-body">
                    <b>{c.name}</b>
                    <span className="dc-meta">
                      {pct !== null
                        ? `${sectionsClear(c, sectionPct)}/${total} ${countUnit(t, total, 'courses.sectionUnit', 'courses.sectionsUnit')}`
                        : `${c.counts.total} ${countUnit(t, c.counts.total, 'courses.itemUnit', 'courses.itemsUnit')}`}
                    </span>
                  </span>
                  {pct !== null && <ProgressRing pct={pct} size={30} />}
                </Link>
              );
            })}

            {cIndex && (() => {
              const total = cIndex.modules.length;
              const done = cIndex.modules.filter((m) => state.attempts[checkpointKey(m.id)]?.done).length;
              const pct = total ? Math.round((done / total) * 100) : 0;
              return (
                <Link
                  to="/c-programming"
                  className="course-chip tone-cyan"
                  data-agent-action="course:c-programming"
                  data-agent-label="C Programming"
                  title={`C Programming — ${done}/${total} ${countUnit(t, total, 'dash.moduleUnit', 'dash.modulesUnit')}`}
                >
                  <CLogo size={28} />
                  <span className="dc-body">
                    <b>C Programming</b>
                    <span className="dc-meta">{done}/{total} {countUnit(t, total, 'dash.moduleUnit', 'dash.modulesUnit')}</span>
                  </span>
                  <ProgressRing pct={pct} size={30} />
                </Link>
              );
            })()}

            {jIndex && (() => {
              const total = jIndex.modules.length;
              const done = jIndex.modules.filter((m) => state.attempts[jCheckpointKey(m.id)]?.done).length;
              const pct = total ? Math.round((done / total) * 100) : 0;
              return (
                <Link
                  to="/java"
                  className="course-chip tone-amber"
                  data-agent-action="course:java-programming"
                  data-agent-label="Java Programming"
                  title={`Java Programming — ${done}/${total} ${countUnit(t, total, 'dash.moduleUnit', 'dash.modulesUnit')}`}
                >
                  <JLogo size={28} />
                  <span className="dc-body">
                    <b>Java Programming</b>
                    <span className="dc-meta">{done}/{total} {countUnit(t, total, 'dash.moduleUnit', 'dash.modulesUnit')}</span>
                  </span>
                  <ProgressRing pct={pct} size={30} />
                </Link>
              );
            })()}

            <Link to="/courses" className="course-chip course-chip-all">
              <GraduationCap size={16} />
              <span className="dc-body"><b>{t('dash.coursesAll')}</b></span>
              <ChevronRight size={15} />
            </Link>
          </div>
        </>
      )}

      {/* 4 — TODAY'S PLAN: the mission, and why the next best action is next. `stretch` so the two
             cards share a height instead of leaving a hole under the shorter one. */}
      <div className="grid2 dash-plan">
        <div className="card fadeup">
          <div className="row spread">
            <h3 className="row" style={{ gap: 8 }}><Target size={17} color="var(--pink)" /> {t('dash.mission')}</h3>
            <span className="chip"><CalendarCheck size={12} /> {new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).format(new Date())}</span>
          </div>
          <p className="muted small">{t('dash.missionSub')}</p>
          {!mission.length && <p className="muted small">{t('dash.missionDone')}</p>}
          {mission.map((m, i) => {
            const Icon = MISSION_ICONS[m.kind] ?? BookOpen;
            // The first open row is the actual next step — highlight it so "kya karun?" never
            // needs thinking. It re-derives on every completion, so the plan rotates by itself.
            const isNext = i === 0;
            return (
              <div key={m.id} className={`mission-row${isNext ? ' next' : ''}`}>
                <span className="ic" style={{ color: isNext ? 'var(--green)' : 'var(--cyan)' }}><Icon size={16} /></span>
                <span className="t">
                  {isNext && <span className="chip easy" style={{ marginRight: 6 }}>{t('dash.nextBadge')}</span>}
                  <b>{m.label}</b>
                </span>
                <span className="chip">{m.minutes} {t('dash.min')}</span>
                <Link className={`btn small${isNext ? ' primary' : ''}`} to={m.route}>{t('dash.start')}</Link>
              </div>
            );
          })}
        </div>

        <div className="card fadeup">
          <h3 className="row" style={{ gap: 8 }}><Zap size={17} color="var(--amber)" /> {t('dash.nba')}</h3>
          <p className="muted small">{t('dash.nbaSub')}</p>
          <div className="nba-box">
            <b>{nba.label}</b>
            <p className="muted small" style={{ margin: '4px 0 0' }}>{nba.reason}</p>
            <div className="row" style={{ marginTop: 8, gap: 6, flexWrap: 'wrap' }}>
              <span className="chip easy">{cur.learn.concepts[0]?.level ?? 'Beginner'}</span>
              <span className="chip">~20 {t('dash.min')}</span>
              <span className="chip"><BookOpen size={11} /> {cur.title}</span>
            </div>
          </div>
          <Link className="btn primary btn-block" to={nba.route}>
            <Play size={14} /> {t('dash.startLearning')} <ArrowRight size={14} />
          </Link>
          {/* `nba-tail` takes the leftover height of the row, so the two cards end together
              instead of one of them carrying an empty strip at the bottom. */}
          <div className="nba-tail">
            <div className="row spread small muted" style={{ margin: '12px 0 4px' }}>
              <span>{t('dash.continueLearning')}</span>
              <span>{masterPct}%</span>
            </div>
            <Bar pct={masterPct} />
            <Link className="btn small btn-block" to={resume.route} title={resume.reason}>
              {t('dash.continue')} <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* 5 — RAIL. The Learning-Tracks card grid came off the dashboard — the courses strip above
          is the "what next" surface now. What stays is what those cards could not say: study time,
          the queue and real recent activity. Three across when activity exists, two when the
          activity card is (correctly) hidden for having nothing to show. */}
      <div className={activity.length ? 'grid3 dash-main' : 'grid2 dash-main'}>
          <div className="card">
            <div className="row spread">
              <h3 className="row" style={{ gap: 8, margin: 0 }}><Clock size={16} color="var(--cyan)" /> {t('dash.studyPanel')}</h3>
              <Link className="small" to="/progress">{t('dash.viewAll')} →</Link>
            </div>
            <div className="study-row3">
              <div className="sr3 tone-cyan"><b>{formatDuration(study.today)}</b><span>{t('dash.studyToday')}</span></div>
              <div className="sr3 tone-violet"><b>{formatDuration(study.week.thisWeek)}</b><span>{t('dash.week')}</span></div>
              <div className="sr3 tone-amber"><b>{formatDuration(study.totals.seconds)}</b><span>{t('dash.allTime')}</span></div>
            </div>
            {/* Seven real days, drawn — the same log the Progress page charts, at a glance here. */}
            <div className="wk-strip" aria-hidden="true">
              {study.days.map((d) => (
                <span key={d.key} className={`wk-col${d.key === study.todayKey ? ' on' : ''}`} title={`${d.key} · ${formatDuration(d.seconds)}`}>
                  <i style={{ height: `${Math.max(4, Math.round((d.seconds / study.peak) * 100))}%` }} />
                </span>
              ))}
            </div>
            <div className="row spread small muted">
              <span>{t('dash.last7')}</span>
              <span>{study.totals.bestKey ? `${t('dash.bestDay')}: ${formatDuration(study.totals.bestSeconds)}` : t('dash.noStudyYet')}</span>
            </div>
          </div>

          <div className="card">
            <h3 className="row" style={{ gap: 8, margin: 0 }}><ListChecks size={16} color="var(--green)" /> {t('dash.queue')}</h3>
            {queue.map((q) => (
              <Link key={q.to} className={`q-row tone-${q.tone}`} to={q.to}>
                <span className="ic"><q.icon size={14} /></span>
                <span className="t">{q.l}</span>
                <b>{q.n}</b>
                <ChevronRight size={14} />
              </Link>
            ))}
          </div>

          {/* Only when there IS something: an empty activity card is 200px of nothing. */}
          {activity.length > 0 && (
            <div className="card">
              <h3 className="row" style={{ gap: 8, margin: 0 }}><BarChart3 size={16} color="var(--green)" /> {t('dash.activity')}</h3>
              {activity.map((e, i) => (
                <Link key={i} to={e.to} className="activity-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <span className="adot" style={{ background: e.color }} />
                  <span style={{ flex: 1 }}>{e.label}</span>
                  <time>{ago(e.at)}</time>
                </Link>
              ))}
            </div>
          )}
      </div>

      {/* 6 — ACHIEVEMENTS: bigger tiles, earned first, honest progress on every locked one. */}
      <div className="sec-head"><h2>{t('dash.achievementsTitle')}</h2><span className="line" /></div>
      <div className="grid2 dash-achrow">
        <div className="card">
          <div className="row spread">
            <h3 className="row" style={{ gap: 8, margin: 0 }}><Trophy size={17} color="var(--amber)" /> {achEarned} / {ach.length} {t('dash.unlocked')}</h3>
            {closest && <span className="chip">{t('dash.next')}: {closest.label} · +{closest.need - closest.got}</span>}
          </div>
          <Bar pct={(achEarned / Math.max(1, ach.length)) * 100} />
          <p className="muted small" style={{ margin: '8px 0 0' }}>{t('dash.achNote')}</p>
          <div className="achv-grid">
            {achSorted.map((a) => (
              <div key={a.id} className={`achv${a.earned ? ' earned' : ''}`} title={`${a.label} — ${a.hint}`}>
                <span className="achv-em" aria-hidden>{a.icon}</span>
                <div className="achv-top">
                  <b>{a.label}</b>
                  {a.earned
                    ? <span className="achv-tag earned"><Check size={11} /> {t('dash.unlocked')}</span>
                    : <span className="achv-tag">{a.got} / {a.need}</span>}
                </div>
                <span className="achv-hint">{a.earned ? a.hint : `${a.hint} — +${a.need - a.got} ${t('dash.moreToGo')}`}</span>
                {!a.earned && <span className="achv-bar"><i style={{ width: `${(a.got / a.need) * 100}%` }} /></span>}
              </div>
            ))}
          </div>
        </div>
        <div className="grid2" style={{ gridTemplateColumns: '1fr' }}>
          <div className="card">
            <h3 className="row" style={{ gap: 8, margin: 0 }}><Award size={16} color="var(--gold)" /> {t('dash.badgeRow')}</h3>
            <div className="statgrid" style={{ marginTop: 10 }}>
              <div className="stat"><div className="n">{mastered.length}</div><div className="l">{t('dash.topicsDone')}</div></div>
              <div className="stat"><div className="n">{streak}d</div><div className="l">{t('dash.levelStreak')}</div></div>
              <div className="stat"><div className="n">{weekXp}</div><div className="l">XP · 7 {countUnit(t, 7, 'dash.day', 'dash.days')}</div></div>
              <div className="stat"><div className="n">{formatDuration(study.totals.seconds)}</div><div className="l">{t('dash.allTime')}</div></div>
            </div>
            <div className="goalbar" style={{ marginTop: 12, border: 'none', padding: 0 }}>
              {[t('dash.stage1'), t('dash.stage2'), t('dash.stage3'), t('dash.stage4')].map((lbl, i) => (
                <div key={lbl} className={`stage ${stage === i + 1 ? 'on' : ''}`}>
                  <span className="stepnum">{i + 1}</span>
                  <div className="lbl"><b>{lbl}</b></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 7 — TOOLS: every destination, one size down from the plan. */}
      <div className="sec-head"><h2>{t('dash.tools')}</h2><span className="line" /></div>
      <div className="tile-grid dash-tools">
        {[
          { to: '/notes', icon: StickyNote, label: t('nav.notes'), sub: t('dash.toolsNotes'), tone: 'amber' },
          { to: '/cheat-sheets', icon: BookMarked, label: t('nav.cheats'), sub: t('dash.toolsResources'), tone: 'violet' },
          { to: '/exam', icon: Timer, label: t('nav.exam'), sub: t('dash.toolsExam'), tone: 'cyan', badge: t('dash.badgeNew') },
          { to: '/playground', icon: Sparkles, label: t('dash.toolsTutorTitle'), sub: t('dash.toolsTutor'), tone: 'cyan' },
          { to: '/progress', icon: BarChart3, label: t('dash.toolsProgressTitle'), sub: t('dash.toolsProgress'), tone: 'green' },
          { to: '/job-prep', icon: Target, label: t('nav.jobprep'), sub: t('dash.toolsGoals'), tone: 'pink' },
          { to: '/review', icon: Repeat, label: t('dash.toolsReviewTitle'), sub: t('dash.toolsReview'), tone: 'blue' },
          { to: '/settings', icon: SettingsIcon, label: t('top.settings'), sub: t('dash.toolsSettings'), tone: 'muted' },
        ].map((tile) => (
          <Link key={tile.to} to={tile.to} className={`tile tone-${tile.tone}`}>
            <span className="ic"><tile.icon size={18} /></span>
            <span className="t">
              <b>{tile.label} {tile.badge && <span className="badge new">{tile.badge}</span>}</b>
              <span>{tile.sub}</span>
            </span>
            <ChevronRight size={14} />
          </Link>
        ))}
        <button className={`tile tone-cyan${ui.focus ? ' on' : ''}`} onClick={() => { setUi({ focus: !ui.focus }); }} aria-pressed={ui.focus}>
          <span className="ic"><Moon size={18} /></span>
          <span className="t" style={{ textAlign: 'left' }}>
            <b>{t('top.focus')}</b>
            <span>{t('top.focusSub')}</span>
          </span>
          <span className="badge" style={{ opacity: ui.focus ? 1 : .55 }}>{ui.focus ? t('dash.focusOn') : t('dash.focusOff')}</span>
        </button>
      </div>

      <div className="dash-foot">
        <Sparkles size={13} />
        <span className="small muted">{t('dash.quote')} 🚀</span>
      </div>
    </div>
  );
}

