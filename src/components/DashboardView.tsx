import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
} from 'lucide-react';
import {
  compareTasksByDeadline,
  formatMinutesToHours,
  getLast7Days,
  getMinutesUntilDeadline,
  getRelativeDeadlineLabel,
  getTodayDateStr,
  isTaskOverdue,
} from '../lib/dateUtils';
import { formatTime12Hour } from '../lib/timeUtils';
import {
  SUBJECT_COLOR_META,
  type StudySession,
  type Subject,
  type Task,
  type UserPreferences,
  type WorkspaceView,
} from '../types/study';

interface DashboardViewProps {
  tasks: Task[];
  subjects: Subject[];
  studySessions: StudySession[];
  preferences: UserPreferences | null;
  loadingData: boolean;
  seedingSample: boolean;
  onOpenNewTask: () => void;
  onToggleTask: (task: Task) => Promise<void>;
  onNavigate: (view: WorkspaceView) => void;
  onSeedSample: () => Promise<void>;
}

export function DashboardView({
  tasks,
  subjects,
  studySessions,
  preferences,
  loadingData,
  seedingSample,
  onOpenNewTask,
  onToggleTask,
  onNavigate,
  onSeedSample,
}: DashboardViewProps) {
  const todayStr = getTodayDateStr();
  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t, todayStr));
  const overdueCount = overdueTasks.length;

  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const dailyGoal = preferences?.dailyGoalMinutes ?? 120;

  const todayMinutes = studySessions
    .filter((s) => s.sessionDate === todayStr)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const totalStudyMinutes = studySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const dailyGoalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoal)) * 100));

  const last7Days = getLast7Days().map((d) => {
    const mins = studySessions
      .filter((s) => s.sessionDate === d.dateStr)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return { ...d, minutes: mins };
  });
  const maxDayMinutes = Math.max(30, ...last7Days.map((d) => d.minutes));

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Upcoming tasks (pending only, sorted chronologically by date & actual time)
  const upcomingTasks = tasks
    .filter((t) => t.status === 'pending')
    .sort(compareTasksByDeadline)
    .slice(0, 6);

  // Active deadline reminders (overdue or due within the next 24 hours)
  const reminderTasks = tasks
    .filter((t) => {
      if (t.status !== 'pending') return false;
      const minsLeft = getMinutesUntilDeadline(t);
      return minsLeft !== null && minsLeft <= 24 * 60;
    })
    .sort(compareTasksByDeadline)
    .slice(0, 4);

  // Subject breakdown
  const subjectBreakdown = subjects.map((subj) => {
    const subjTasks = tasks.filter((t) => t.subjectId === subj.id);
    const subjCompleted = subjTasks.filter((t) => t.status === 'completed').length;
    const subjMinutes = studySessions
      .filter((s) => s.subjectId === subj.id)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return {
      subject: subj,
      total: subjTasks.length,
      completed: subjCompleted,
      minutes: subjMinutes,
    };
  });

  if (loadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 animate-pulse" />
        </div>
      </div>
    );
  }

  if (tasks.length === 0 && studySessions.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard label="Total Tasks" value={0} helper="No tasks recorded yet" icon="total" />
          <KpiCard label="Pending Tasks" value={0} helper="Ready for scheduling" icon="pending" />
          <KpiCard label="Completed Tasks" value={0} helper="0% completion rate" icon="completed" />
          <KpiCard label="Overdue Tasks" value={0} helper="All caught up" icon="overdue" />
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-indigo-600 dark:text-indigo-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="mx-auto max-w-md space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Your study ledger is ready
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Create your first assignment or exam deadline, or populate sample courses and tasks to
              explore the calendar and focus timer immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenNewTask}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Create First Task
            </button>
            <button
              type="button"
              onClick={() => void onSeedSample()}
              disabled={seedingSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {seedingSample ? 'Loading Sample...' : 'Load Sample Semester Data'}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column Task KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Tasks"
          value={totalCount}
          helper={`${subjects.length} active subject${subjects.length === 1 ? '' : 's'}`}
          icon="total"
        />
        <KpiCard
          label="Pending Tasks"
          value={pendingCount}
          helper={
            tasks.filter((t) => t.status === 'pending' && t.taskType === 'exam').length +
            ' upcoming exams'
          }
          icon="pending"
        />
        <KpiCard
          label="Completed Tasks"
          value={completedCount}
          helper={`${completionRate}% completion rate`}
          icon="completed"
        />
        <KpiCard
          label="Overdue Tasks"
          value={overdueCount}
          helper={overdueCount > 0 ? 'Requires immediate review' : 'On schedule'}
          icon="overdue"
          alert={overdueCount > 0}
        />
      </div>

      {/* Time-Sensitive Reminders */}
      {reminderTasks.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Deadline Reminders
              </h2>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
              Due within 24h or overdue
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {reminderTasks.map((task) => {
              const overdue = isTaskOverdue(task, todayStr);
              const minsLeft = getMinutesUntilDeadline(task);
              const time12 = formatTime12Hour(task.dueTime);
              const subject = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
              let countdownText = '';
              if (overdue) {
                countdownText = 'Overdue';
              } else if (minsLeft !== null) {
                if (minsLeft < 60) {
                  countdownText = `Due in ${Math.max(1, minsLeft)}m`;
                } else {
                  const hrs = Math.floor(minsLeft / 60);
                  const rem = minsLeft % 60;
                  countdownText = rem > 0 ? `Due in ${hrs}h ${rem}m` : `Due in ${hrs}h`;
                }
              }

              return (
                <div
                  key={task.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {subject ? `${subject.code || subject.name} · ` : ''}
                      <span className="capitalize">{task.taskType}</span>
                      {' · '}
                      <span className="font-mono-tabular">
                        {getRelativeDeadlineLabel(task.dueDate, todayStr)}
                        {time12 ? ` at ${time12}` : ''}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-medium shrink-0 ${
                      overdue
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {countdownText}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Productivity Overview & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Productivity Overview */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Productivity Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                7-day study volume, daily goal progress, and task completion
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timer')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Open Study Timer</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s Focus</p>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {formatMinutesToHours(todayMinutes)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                Goal {formatMinutesToHours(dailyGoal)} ({dailyGoalPct}%)
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Study Logged</p>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {formatMinutesToHours(totalStudyMinutes)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                {studySessions.length} session{studySessions.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Task Completion</p>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {completionRate}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                {completedCount} of {totalCount} done
              </p>
            </div>
          </div>

          {/* 7-Day Focus Bar Visualization */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Last 7 Days Focus Minutes</span>
              <span className="font-mono-tabular">Daily target: {dailyGoal}m</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              {last7Days.map((day) => {
                const heightPct = day.minutes > 0 ? Math.max(10, Math.round((day.minutes / maxDayMinutes) * 100)) : 4;
                const isToday = day.dateStr === todayStr;
                return (
                  <div key={day.dateStr} className="flex flex-col items-center justify-end h-full gap-1.5">
                    <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {day.minutes > 0 ? `${day.minutes}m` : '0'}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center px-1">
                      <div
                        className={`w-full max-w-[28px] rounded-t-md transition-all ${
                          day.minutes === 0
                            ? 'bg-slate-200 dark:bg-slate-800'
                            : isToday
                            ? 'bg-indigo-600 dark:bg-indigo-500'
                            : 'bg-indigo-400/75 dark:bg-indigo-500/60'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${day.dateStr}: ${day.minutes} minutes`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-7 gap-2 text-center">
              {last7Days.map((day) => (
                <span
                  key={day.dateStr}
                  className={`text-xs ${
                    day.dateStr === todayStr
                      ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {day.shortLabel}
                </span>
              ))}
            </div>
          </div>

          {/* Subject Progress */}
          {subjectBreakdown.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Course Progress &amp; Study Time
              </h3>
              <div className="space-y-2.5">
                {subjectBreakdown.slice(0, 4).map(({ subject, total, completed, minutes }) => {
                  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
                  const meta = SUBJECT_COLOR_META[subject.color] ?? SUBJECT_COLOR_META.indigo;
                  return (
                    <div key={subject.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-4">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {subject.code ? `${subject.code} · ${subject.name}` : subject.name}
                        </span>
                        <span className="font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                          {completed}/{total} tasks · {formatMinutesToHours(minutes)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${meta.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Upcoming Deadlines & Exams */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Deadlines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Next assignments, projects, and exams due
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>All Tasks</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-3">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  All tasks completed
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add a new assignment or review your monthly calendar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>View Calendar</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingTasks.map((task) => {
                const overdue = isTaskOverdue(task, todayStr);
                const subject = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                return (
                  <div
                    key={task.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-300 dark:border-slate-600 hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors cursor-pointer"
                      aria-label={`Mark "${task.title}" completed`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {subject && (
                          <>
                            <span className={SUBJECT_COLOR_META[subject.color].textClass}>
                              {subject.code || subject.name}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="capitalize">{task.taskType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{task.priority} priority</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-tabular ${
                            overdue
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {overdue ? 'Overdue · ' : ''}
                          {getRelativeDeadlineLabel(task.dueDate, todayStr)}
                          {task.dueTime ? ` at ${formatTime12Hour(task.dueTime)}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{pendingCount} pending overall</span>
            <button
              type="button"
              onClick={onOpenNewTask}
              className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              + Add deadline
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: number;
  helper: string;
  icon: 'total' | 'pending' | 'completed' | 'overdue';
  alert?: boolean;
}

function KpiCard({ label, value, helper, icon, alert }: KpiCardProps) {
  const IconComp =
    icon === 'total'
      ? Layers
      : icon === 'pending'
      ? Clock
      : icon === 'completed'
      ? CheckCircle2
      : AlertCircle;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <IconComp
          className={`h-4 w-4 shrink-0 ${
            alert
              ? 'text-rose-600 dark:text-rose-400'
              : icon === 'completed'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        />
      </div>
      <div className="space-y-1">
        <p
          className={`font-mono-tabular text-3xl font-semibold tracking-tight ${
            alert ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {value}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{helper}</p>
      </div>
    </div>
  );
}
