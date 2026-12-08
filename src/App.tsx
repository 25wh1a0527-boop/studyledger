import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PreferencesView } from './components/PreferencesView';
import { SignInView } from './components/SignInView';
import { StudyTimerView } from './components/StudyTimerView';
import { TaskModal } from './components/TaskModal';
import { TasksView } from './components/TasksView';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useStudyWorkspace } from './hooks/useStudyWorkspace';
import type { Task, TaskInput, WorkspaceView } from './types/study';

const NAV_ITEMS: { id: WorkspaceView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'timer', label: 'Study Timer', icon: Clock },
  { id: 'settings', label: 'Preferences', icon: SlidersHorizontal },
];

const VIEW_TITLES: Record<WorkspaceView, string> = {
  dashboard: 'Dashboard',
  tasks: 'Task Manager',
  calendar: 'Academic Calendar',
  timer: 'Study Timer',
  settings: 'Preferences & Subjects',
};

function StudyWorkspaceShell() {
  const {
    user,
    authReady,
    profileReady,
    authError,
    signingIn,
    signInWithGoogle,
    signOut,
    clearAuthError,
  } = useAuth();

  const workspace = useStudyWorkspace(user?.uid ?? null, authReady, profileReady);
  const [activeView, setActiveView] = useState<WorkspaceView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Task Modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);

  // Preselected task for Study Timer
  const [timerTask, setTimerTask] = useState<Task | null>(null);

  // Apply user's saved defaultView once when preferences first load
  const appliedDefaultViewRef = useRef(false);
  useEffect(() => {
    if (workspace.preferences && !appliedDefaultViewRef.current) {
      appliedDefaultViewRef.current = true;
      setActiveView(workspace.preferences.defaultView);
    }
  }, [workspace.preferences]);

  // Reset applied flag on sign out
  useEffect(() => {
    if (!user) {
      appliedDefaultViewRef.current = false;
    }
  }, [user]);

  const handleOpenNewTask = (dateStr?: string) => {
    setEditingTask(null);
    setModalDefaultDate(dateStr);
    setTaskModalOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setModalDefaultDate(undefined);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (input: TaskInput, taskId?: string) => {
    if (taskId) {
      await workspace.updateTask(taskId, input);
    } else {
      await workspace.createTask(input);
    }
  };

  const handleStartFocusForTask = (task: Task) => {
    setTimerTask(task);
    setActiveView('timer');
  };

  if (!authReady || (user && !profileReady && !authError)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            StudyLedger
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        theme={workspace.theme}
        onToggleTheme={workspace.toggleTheme}
        onSignIn={signInWithGoogle}
        signingIn={signingIn}
        authError={authError}
        onClearError={clearAuthError}
      />
    );
  }

  const displayName = user.displayName || user.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            StudyLedger
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {displayName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                StudyLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                {user.email}
              </p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  StudyLedger
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
                <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {VIEW_TITLES[activeView]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={workspace.toggleTheme}
                aria-label="Toggle light or dark theme"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {workspace.theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {workspace.theme === 'dark' ? 'Light' : 'Dark'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenNewTask()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Task</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {activeView === 'dashboard' && (
            <DashboardView
              tasks={workspace.tasks}
              subjects={workspace.subjects}
              studySessions={workspace.studySessions}
              preferences={workspace.preferences}
              loadingData={workspace.loadingData}
              seedingSample={workspace.seedingSample}
              onOpenNewTask={() => handleOpenNewTask()}
              onToggleTask={workspace.toggleTaskStatus}
              onNavigate={setActiveView}
              onSeedSample={workspace.seedSampleWorkspace}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              tasks={workspace.tasks}
              subjects={workspace.subjects}
              loadingData={workspace.loadingData}
              onOpenNewTask={() => handleOpenNewTask()}
              onEditTask={handleEditTask}
              onToggleTask={workspace.toggleTaskStatus}
              onDeleteTask={workspace.deleteTask}
              onStartFocusForTask={handleStartFocusForTask}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              tasks={workspace.tasks}
              subjects={workspace.subjects}
              showCompletedInCalendar={workspace.preferences?.showCompletedInCalendar ?? true}
              onToggleShowCompleted={(next) =>
                void workspace.updatePreferences({ showCompletedInCalendar: next })
              }
              onOpenNewTaskForDate={(dateStr) => handleOpenNewTask(dateStr)}
              onEditTask={handleEditTask}
              onToggleTask={workspace.toggleTaskStatus}
            />
          )}

          {activeView === 'timer' && (
            <StudyTimerView
              subjects={workspace.subjects}
              tasks={workspace.tasks}
              studySessions={workspace.studySessions}
              preferences={workspace.preferences}
              preselectedTask={timerTask}
              onClearPreselectedTask={() => setTimerTask(null)}
              onRecordSession={workspace.recordStudySession}
              onDeleteSession={workspace.deleteStudySession}
            />
          )}

          {activeView === 'settings' && (
            <PreferencesView
              theme={workspace.theme}
              preferences={workspace.preferences}
              subjects={workspace.subjects}
              seedingSample={workspace.seedingSample}
              hasAnyData={
                workspace.tasks.length > 0 ||
                workspace.subjects.length > 0 ||
                workspace.studySessions.length > 0
              }
              onUpdatePreferences={workspace.updatePreferences}
              onCreateSubject={workspace.createSubject}
              onUpdateSubject={workspace.updateSubject}
              onDeleteSubject={workspace.deleteSubject}
              onSeedSample={workspace.seedSampleWorkspace}
            />
          )}
        </main>
      </div>

      <TaskModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        defaultDate={modalDefaultDate}
        subjects={workspace.subjects}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTask}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StudyWorkspaceShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
