import { Calendar, CheckSquare, Clock, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/study';

interface SignInViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  authError: string | null;
  onClearError: () => void;
}

export function SignInView({
  theme,
  onToggleTheme,
  onSignIn,
  signingIn,
  authError,
  onClearError,
}: SignInViewProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            StudyLedger
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 tracking-wide">
              Academic Task &amp; Focus Workspace
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight max-w-lg">
              Organize deadlines, exams, and deep focus sessions in one place.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
              Track coursework across subjects, review monthly exam calendars, log timed study
              blocks, and keep your preferences synced securely to your account.
            </p>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between gap-4"
              >
                <span>{authError}</span>
                <button
                  type="button"
                  onClick={onClearError}
                  className="text-xs font-medium underline shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                  />
                </svg>
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Synced with Firebase Firestore
              </span>
            </div>
          </section>

          <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Included Workspace Modules
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Built for daily semester planning and exam preparation
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <CheckSquare className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Task &amp; Priority Ledger
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Create assignments, assign subject categories, set due times, and track overdue items.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Exam &amp; Deadline Calendar
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Monthly grid highlighting upcoming exams, assignments, and daily workload.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Focus Study Timer
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Start, pause, and reset timed focus blocks linked directly to subjects and tasks.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <SlidersHorizontal className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Saved Personalization
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Custom subject color tags, study goals, search filters, and light/dark preferences.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Private per-account storage</span>
              <span className="font-mono-tabular">Real-time sync</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
