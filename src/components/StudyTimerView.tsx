import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { formatMinutesToHours, formatShortDate, getTodayDateStr } from '../lib/dateUtils';
import {
  SCHEMA_LIMITS,
  SUBJECT_COLOR_META,
  type SessionMode,
  type StudySession,
  type Subject,
  type Task,
  type UserPreferences,
} from '../types/study';

interface StudyTimerViewProps {
  subjects: Subject[];
  tasks: Task[];
  studySessions: StudySession[];
  preferences: UserPreferences | null;
  preselectedTask: Task | null;
  onClearPreselectedTask: () => void;
  onRecordSession: (input: {
    subjectId: string;
    taskId: string;
    label: string;
    sessionMode: SessionMode;
    durationMinutes: number;
  }) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
}

type TimerPhase = 'focus' | 'break';

export function StudyTimerView({
  subjects,
  tasks,
  studySessions,
  preferences,
  preselectedTask,
  onClearPreselectedTask,
  onRecordSession,
  onDeleteSession,
}: StudyTimerViewProps) {
  const defaultFocus = preferences?.defaultFocusMinutes ?? 25;
  const defaultBreak = preferences?.defaultBreakMinutes ?? 5;
  const dailyGoal = preferences?.dailyGoalMinutes ?? 120;

  const [sessionMode, setSessionMode] = useState<SessionMode>('focus');
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [customMinutes, setCustomMinutes] = useState<number>(35);
  const [durationMinutes, setDurationMinutes] = useState<number>(defaultFocus);
  const [secondsLeft, setSecondsLeft] = useState<number>(defaultFocus * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [sessionLabel, setSessionLabel] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [savingSession, setSavingSession] = useState<boolean>(false);

  const completedRef = useRef(false);

  // Sync preselected task when triggered from TasksView
  useEffect(() => {
    if (!preselectedTask) return;
    setSelectedTaskId(preselectedTask.id);
    setSelectedSubjectId(preselectedTask.subjectId);
    setSessionLabel(preselectedTask.title.slice(0, SCHEMA_LIMITS.SESSION_LABEL_MAX));
    onClearPreselectedTask();
  }, [preselectedTask, onClearPreselectedTask]);

  // Apply preference focus length when idle on focus preset
  useEffect(() => {
    if (!isRunning && phase === 'focus' && sessionMode === 'focus') {
      setDurationMinutes(defaultFocus);
      setSecondsLeft(defaultFocus * 60);
    }
  }, [defaultFocus, isRunning, phase, sessionMode]);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const pendingTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending'),
    [tasks]
  );

  const getTargetMinutes = (mode: SessionMode, nextPhase: TimerPhase): number => {
    if (nextPhase === 'break') return defaultBreak;
    if (mode === 'focus') return defaultFocus;
    if (mode === 'deep_work') return 50;
    return customMinutes;
  };

  const playCompletionTone = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {
      // Audio playback blocked or unavailable
    }
  };

  // Countdown tick loop (React state only, zero Firestore writes on tick)
  useEffect(() => {
    if (!isRunning) return;
    completedRef.current = false;

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          if (!completedRef.current) {
            completedRef.current = true;
            playCompletionTone();
            if (phase === 'focus') {
              const linkedTask = tasks.find((t) => t.id === selectedTaskId);
              const linkedSubj = subjects.find((s) => s.id === selectedSubjectId);
              const computedLabel =
                sessionLabel.trim() ||
                linkedTask?.title ||
                (linkedSubj ? `${linkedSubj.name} Study` : 'Focused Study Session');

              void onRecordSession({
                subjectId: selectedSubjectId,
                taskId: selectedTaskId,
                label: computedLabel,
                sessionMode,
                durationMinutes,
              });
              setStatusNotice(`Completed and logged ${durationMinutes}m focus session.`);
            } else {
              setStatusNotice('Break finished. Ready for your next focus block.');
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    isRunning,
    phase,
    durationMinutes,
    selectedSubjectId,
    selectedTaskId,
    sessionLabel,
    sessionMode,
    tasks,
    subjects,
    onRecordSession,
  ]);

  const handleSelectMode = (mode: SessionMode) => {
    setIsRunning(false);
    setPhase('focus');
    setSessionMode(mode);
    const mins = getTargetMinutes(mode, 'focus');
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    setStatusNotice(null);
  };

  const handleSelectPhase = (nextPhase: TimerPhase) => {
    setIsRunning(false);
    setPhase(nextPhase);
    const mins = getTargetMinutes(sessionMode, nextPhase);
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    setStatusNotice(null);
  };

  const handleReset = () => {
    setIsRunning(false);
    const mins = getTargetMinutes(sessionMode, phase);
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    setStatusNotice(null);
  };

  const handleLogElapsedEarly = async () => {
    const elapsedSeconds = durationMinutes * 60 - secondsLeft;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds < 60) {
      setStatusNotice('Study at least 1 minute before logging an early session.');
      return;
    }
    setSavingSession(true);
    setIsRunning(false);
    try {
      const linkedTask = tasks.find((t) => t.id === selectedTaskId);
      const linkedSubj = subjects.find((s) => s.id === selectedSubjectId);
      const computedLabel =
        sessionLabel.trim() ||
        linkedTask?.title ||
        (linkedSubj ? `${linkedSubj.name} Study` : 'Focused Study Session');

      await onRecordSession({
        subjectId: selectedSubjectId,
        taskId: selectedTaskId,
        label: computedLabel,
        sessionMode,
        durationMinutes: elapsedMinutes,
      });
      setStatusNotice(`Logged ${elapsedMinutes}m focus session.`);
      const mins = getTargetMinutes(sessionMode, 'focus');
      setDurationMinutes(mins);
      setSecondsLeft(mins * 60);
    } finally {
      setSavingSession(false);
    }
  };

  const totalSeconds = Math.max(1, durationMinutes * 60);
  const progressRatio = Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds));
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progressRatio);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const todayStr = getTodayDateStr();
  const todayMinutes = studySessions
    .filter((s) => s.sessionDate === todayStr)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoal)) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Focus Timer Workspace */}
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 gap-1">
            <button
              type="button"
              onClick={() => handleSelectPhase('focus')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                phase === 'focus'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Focus Session
            </button>
            <button
              type="button"
              onClick={() => handleSelectPhase('break')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                phase === 'break'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Break ({defaultBreak}m)
            </button>
          </div>

          {phase === 'focus' && (
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 gap-1">
              <button
                type="button"
                onClick={() => handleSelectMode('focus')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sessionMode === 'focus'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Standard ({defaultFocus}m)
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('deep_work')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sessionMode === 'deep_work'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Deep Work (50m)
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('custom')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sessionMode === 'custom'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Custom
              </button>
            </div>
          )}
        </div>

        {phase === 'focus' && sessionMode === 'custom' && (
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3">
            <label
              htmlFor="custom-minutes"
              className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
            >
              Custom Length: <span className="font-mono-tabular">{customMinutes} min</span>
            </label>
            <input
              id="custom-minutes"
              type="range"
              min={5}
              max={120}
              step={5}
              value={customMinutes}
              disabled={isRunning}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCustomMinutes(val);
                setDurationMinutes(val);
                setSecondsLeft(val * 60);
              }}
              className="w-48 accent-indigo-600"
            />
          </div>
        )}

        {/* Circular Progress & Countdown */}
        <div className="flex flex-col items-center justify-center py-4 space-y-6">
          <div className="relative flex items-center justify-center h-60 w-60">
            <svg className="h-60 w-60 -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="8"
                className="stroke-slate-200 dark:stroke-slate-800"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className={`transition-all duration-300 ${
                  phase === 'break'
                    ? 'stroke-emerald-600 dark:stroke-emerald-500'
                    : 'stroke-indigo-600 dark:stroke-indigo-500'
                }`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {phase === 'break' ? 'Break Interval' : isRunning ? 'Focusing' : 'Ready'}
              </span>
              <span className="font-mono-tabular text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 mt-1">
                {mm}:{ss}
              </span>
              <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 mt-1">
                {durationMinutes} min target
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setStatusNotice(null);
                setIsRunning((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isRunning ? 'Pause Timer' : secondsLeft < totalSeconds ? 'Resume Timer' : 'Start Timer'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>

            {phase === 'focus' && secondsLeft < totalSeconds && secondsLeft > 0 && (
              <button
                type="button"
                onClick={() => void handleLogElapsedEarly()}
                disabled={savingSession}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Log Session</span>
              </button>
            )}
          </div>

          {statusNotice && (
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              {statusNotice}
            </p>
          )}
        </div>

        {/* Session Context Inputs */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="timer-subject"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Subject Category
            </label>
            <select
              id="timer-subject"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">General Study</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `${s.code} · ${s.name}` : s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="timer-task"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Link to Task (Optional)
            </label>
            <select
              id="timer-task"
              value={selectedTaskId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedTaskId(nextId);
                const t = tasks.find((item) => item.id === nextId);
                if (t) {
                  if (t.subjectId) setSelectedSubjectId(t.subjectId);
                  setSessionLabel(t.title.slice(0, SCHEMA_LIMITS.SESSION_LABEL_MAX));
                }
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">No specific task</option>
              {pendingTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="timer-label"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Session Focus Note
            </label>
            <input
              id="timer-label"
              type="text"
              value={sessionLabel}
              maxLength={SCHEMA_LIMITS.SESSION_LABEL_MAX}
              onChange={(e) => setSessionLabel(e.target.value)}
              placeholder="What are you working on during this session?"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Study Session Log & Daily Goal */}
      <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Study Session History
            </h2>
            <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
              Today: {formatMinutesToHours(todayMinutes)} / {formatMinutesToHours(dailyGoal)}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {goalPct}% of daily study goal reached
          </p>
        </div>

        {studySessions.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No study sessions logged yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start a focus session to track your study hours by subject and task.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto pr-1">
            {studySessions.map((sess) => {
              const subj = sess.subjectId ? subjectMap.get(sess.subjectId) : undefined;
              return (
                <div
                  key={sess.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {sess.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {subj ? (
                        <span className={SUBJECT_COLOR_META[subj.color].textClass}>
                          {subj.code || subj.name}
                        </span>
                      ) : (
                        'General Study'
                      )}
                      {' · '}
                      <span className="capitalize">{sess.sessionMode.replace('_', ' ')}</span>
                      {' · '}
                      <span className="font-mono-tabular">{formatShortDate(sess.sessionDate)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {sess.durationMinutes}m
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeleteSession(sess.id)}
                      aria-label={`Delete study session "${sess.label}"`}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
