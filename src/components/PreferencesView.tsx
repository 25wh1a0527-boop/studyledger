import { useEffect, useState, type FormEvent } from 'react';
import { Check, Moon, Pencil, Plus, Sun, Trash2, X } from 'lucide-react';
import {
  SCHEMA_LIMITS,
  SUBJECT_COLOR_META,
  type Subject,
  type SubjectColor,
  type SubjectInput,
  type ThemeMode,
  type UserPreferences,
  type WorkspaceView,
} from '../types/study';

interface PreferencesViewProps {
  theme: ThemeMode;
  preferences: UserPreferences | null;
  subjects: Subject[];
  seedingSample: boolean;
  hasAnyData: boolean;
  onUpdatePreferences: (
    partial: Partial<Omit<UserPreferences, 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onCreateSubject: (input: SubjectInput) => Promise<void>;
  onUpdateSubject: (subjectId: string, input: SubjectInput) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onSeedSample: () => Promise<void>;
}

const COLOR_OPTIONS: SubjectColor[] = [
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
  'teal',
  'slate',
];

export function PreferencesView({
  theme,
  preferences,
  subjects,
  seedingSample,
  hasAnyData,
  onUpdatePreferences,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onSeedSample,
}: PreferencesViewProps) {
  const [focusMins, setFocusMins] = useState(preferences?.defaultFocusMinutes ?? 25);
  const [breakMins, setBreakMins] = useState(preferences?.defaultBreakMinutes ?? 5);
  const [goalMins, setGoalMins] = useState(preferences?.dailyGoalMinutes ?? 120);
  const [defaultView, setDefaultView] = useState<WorkspaceView>(
    preferences?.defaultView ?? 'dashboard'
  );
  const [showCompletedCal, setShowCompletedCal] = useState<boolean>(
    preferences?.showCompletedInCalendar ?? true
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSavedMsg, setPrefsSavedMsg] = useState<string | null>(null);

  // Subject form state
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectColor, setSubjectColor] = useState<SubjectColor>('indigo');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [confirmDeleteSubjectId, setConfirmDeleteSubjectId] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  useEffect(() => {
    if (!preferences) return;
    setFocusMins(preferences.defaultFocusMinutes);
    setBreakMins(preferences.defaultBreakMinutes);
    setGoalMins(preferences.dailyGoalMinutes);
    setDefaultView(preferences.defaultView);
    setShowCompletedCal(preferences.showCompletedInCalendar);
  }, [preferences]);

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsSavedMsg(null);
    try {
      await onUpdatePreferences({
        defaultFocusMinutes: focusMins,
        defaultBreakMinutes: breakMins,
        dailyGoalMinutes: goalMins,
        defaultView,
        showCompletedInCalendar: showCompletedCal,
      });
      setPrefsSavedMsg('Preferences saved to your account.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSubmitSubject = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = subjectName.trim();
    if (!cleanName) return;
    setSavingSubject(true);
    try {
      const payload: SubjectInput = {
        name: cleanName.slice(0, SCHEMA_LIMITS.SUBJECT_NAME_MAX),
        code: subjectCode.trim().slice(0, SCHEMA_LIMITS.SUBJECT_CODE_MAX),
        color: subjectColor,
      };
      if (editingSubjectId) {
        await onUpdateSubject(editingSubjectId, payload);
      } else {
        await onCreateSubject(payload);
      }
      setSubjectName('');
      setSubjectCode('');
      setSubjectColor('indigo');
      setEditingSubjectId(null);
    } finally {
      setSavingSubject(false);
    }
  };

  const startEditSubject = (subj: Subject) => {
    setEditingSubjectId(subj.id);
    setSubjectName(subj.name);
    setSubjectCode(subj.code);
    setSubjectColor(subj.color);
  };

  const cancelEditSubject = () => {
    setEditingSubjectId(null);
    setSubjectName('');
    setSubjectCode('');
    setSubjectColor('indigo');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Saved Preferences & Theme */}
      <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance &amp; Study Preferences
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Synced across sessions to your personal workspace profile
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Color Theme
          </span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void onUpdatePreferences({ theme: 'light' })}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                theme === 'light'
                  ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => void onUpdatePreferences({ theme: 'dark' })}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                theme === 'dark'
                  ? 'border-indigo-500 bg-indigo-950/60 text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSavePrefs} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="pref-focus"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Focus Length (min)
              </label>
              <input
                id="pref-focus"
                type="number"
                min={SCHEMA_LIMITS.FOCUS_MINUTES_MIN}
                max={SCHEMA_LIMITS.FOCUS_MINUTES_MAX}
                value={focusMins}
                onChange={(e) => setFocusMins(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-break"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Break Length (min)
              </label>
              <input
                id="pref-break"
                type="number"
                min={SCHEMA_LIMITS.BREAK_MINUTES_MIN}
                max={SCHEMA_LIMITS.BREAK_MINUTES_MAX}
                value={breakMins}
                onChange={(e) => setBreakMins(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-goal"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Daily Goal (min)
              </label>
              <input
                id="pref-goal"
                type="number"
                min={SCHEMA_LIMITS.DAILY_GOAL_MIN}
                max={SCHEMA_LIMITS.DAILY_GOAL_MAX}
                step={15}
                value={goalMins}
                onChange={(e) => setGoalMins(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="pref-default-view"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default Startup View
            </label>
            <select
              id="pref-default-view"
              value={defaultView}
              onChange={(e) => setDefaultView(e.target.value as WorkspaceView)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="dashboard">Dashboard</option>
              <option value="tasks">Tasks</option>
              <option value="calendar">Calendar</option>
              <option value="timer">Study Timer</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={showCompletedCal}
              onChange={(e) => setShowCompletedCal(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Show completed tasks on monthly calendar</span>
          </label>

          <div className="flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              {prefsSavedMsg && (
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" />
                  {prefsSavedMsg}
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={savingPrefs}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>

        {!hasAnyData && (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Sample Semester Setup
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add starter courses, deadlines, and sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSeedSample()}
              disabled={seedingSample}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {seedingSample ? 'Loading...' : 'Load Sample Data'}
            </button>
          </div>
        )}
      </section>

      {/* Subject Categories Manager */}
      <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Subject Categories
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Organize tasks, calendar events, and study timer logs by course
          </p>
        </div>

        <form onSubmit={handleSubmitSubject} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="subj-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Subject Name
              </label>
              <input
                id="subj-name"
                type="text"
                value={subjectName}
                maxLength={SCHEMA_LIMITS.SUBJECT_NAME_MAX}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g., Operating Systems"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="subj-code"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Course Code
              </label>
              <input
                id="subj-code"
                type="text"
                value={subjectCode}
                maxLength={SCHEMA_LIMITS.SUBJECT_CODE_MAX}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="CS 340"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 mr-1">
                Color
              </span>
              {COLOR_OPTIONS.map((c) => {
                const meta = SUBJECT_COLOR_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSubjectColor(c)}
                    title={meta.label}
                    aria-label={`Select ${meta.label} color`}
                    className={`h-6 w-6 rounded-md flex items-center justify-center transition-transform cursor-pointer ${
                      meta.dotClass
                    } ${
                      subjectColor === c
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {editingSubjectId && (
                <button
                  type="button"
                  onClick={cancelEditSubject}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={savingSubject || !subjectName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingSubjectId ? 'Update Subject' : 'Add Subject'}</span>
              </button>
            </div>
          </div>
        </form>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
          {subjects.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No subject categories yet. Add your first course above.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {subjects.map((subj) => {
                const meta = SUBJECT_COLOR_META[subj.color] ?? SUBJECT_COLOR_META.indigo;
                return (
                  <div
                    key={subj.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`h-3 w-3 rounded-sm shrink-0 ${meta.dotClass}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {subj.name}
                        </p>
                        {subj.code && (
                          <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                            {subj.code}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditSubject(subj)}
                        aria-label={`Edit ${subj.name}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteSubjectId === subj.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteSubjectId(null);
                              void onDeleteSubject(subj.id);
                            }}
                            className="rounded-lg bg-rose-600 hover:bg-rose-700 px-2 py-1 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSubjectId(null)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSubjectId(subj.id)}
                          aria-label={`Delete ${subj.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
