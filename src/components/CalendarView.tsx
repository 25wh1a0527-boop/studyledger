import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Plus,
} from 'lucide-react';
import {
  compareTasksByDeadline,
  formatReadableDate,
  formatShortDate,
  getMonthGridDates,
  getTodayDateStr,
  isTaskOverdue,
} from '../lib/dateUtils';
import { formatTime12Hour } from '../lib/timeUtils';
import { SUBJECT_COLOR_META, type Subject, type Task } from '../types/study';

interface CalendarViewProps {
  tasks: Task[];
  subjects: Subject[];
  showCompletedInCalendar: boolean;
  onToggleShowCompleted: (next: boolean) => void;
  onOpenNewTaskForDate: (dateStr: string) => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  tasks,
  subjects,
  showCompletedInCalendar,
  onToggleShowCompleted,
  onOpenNewTaskForDate,
  onEditTask,
  onToggleTask,
}: CalendarViewProps) {
  const todayStr = getTodayDateStr();
  const initialDate = new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const visibleTasks = useMemo(
    () => (showCompletedInCalendar ? tasks : tasks.filter((t) => t.status === 'pending')),
    [tasks, showCompletedInCalendar]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of visibleTasks) {
      const list = map.get(task.dueDate) ?? [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    for (const [, list] of map) {
      list.sort(compareTasksByDeadline);
    }
    return map;
  }, [visibleTasks]);

  const gridCells = useMemo(
    () => getMonthGridDates(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayStr);
  };

  const selectedDayTasks = tasksByDate.get(selectedDate) ?? [];

  const upcomingExams = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'pending' && t.taskType === 'exam')
        .sort(compareTasksByDeadline)
        .slice(0, 6),
    [tasks]
  );

  const upcomingAssignments = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status === 'pending' &&
            (t.taskType === 'assignment' || t.taskType === 'project')
        )
        .sort(compareTasksByDeadline)
        .slice(0, 6),
    [tasks]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Monthly Calendar Grid */}
      <section className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {monthTitle}
            </h2>
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-l-lg cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-x border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-r-lg cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={showCompletedInCalendar}
              onChange={(e) => onToggleShowCompleted(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Show completed</span>
          </label>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* 42-Day Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
          {gridCells.map((cell) => {
            const dayTasks = tasksByDate.get(cell.dateStr) ?? [];
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDate;
            const hasExam = dayTasks.some((t) => t.taskType === 'exam' && t.status === 'pending');

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`min-h-[86px] sm:min-h-[104px] p-2 text-left flex flex-col justify-between gap-1 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                    : cell.inCurrentMonth
                    ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    : 'bg-slate-50/70 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`font-mono-tabular text-xs font-medium inline-flex h-6 w-6 items-center justify-center rounded-md ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : isSelected
                        ? 'text-indigo-700 dark:text-indigo-300 font-semibold'
                        : cell.inCurrentMonth
                        ? 'text-slate-700 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  {hasExam && (
                    <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                      Exam
                    </span>
                  )}
                </div>

                <div className="space-y-0.5 w-full overflow-hidden">
                  {dayTasks.slice(0, 2).map((t) => {
                    const overdue = isTaskOverdue(t, todayStr);
                    const time12 = formatTime12Hour(t.dueTime);
                    return (
                      <div
                        key={t.id}
                        title={time12 ? `${time12} — ${t.title}` : t.title}
                        className={`text-[11px] leading-tight truncate ${
                          t.status === 'completed'
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : t.taskType === 'exam'
                            ? 'font-medium text-rose-700 dark:text-rose-300'
                            : overdue
                            ? 'font-medium text-amber-700 dark:text-amber-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {time12 ? (
                          <span className="font-mono-tabular text-[10px] opacity-80 mr-1">
                            {time12}
                          </span>
                        ) : null}
                        {t.title}
                      </div>
                    );
                  })}
                  {dayTasks.length > 2 && (
                    <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      +{dayTasks.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right Rail: Selected Day + Upcoming Exams + Assignments */}
      <div className="xl:col-span-4 space-y-6">
        {/* Selected Day Schedule */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {formatReadableDate(selectedDate)}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTaskForDate(selectedDate)}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-2.5 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          {selectedDayTasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
              No deadlines scheduled for this date.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {selectedDayTasks.map((task) => {
                const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                const isDone = task.status === 'completed';
                return (
                  <div key={task.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border cursor-pointer ${
                        isDone
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
                      }`}
                      aria-label={`Toggle "${task.title}"`}
                    >
                      {isDone && <Check className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          isDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {subj ? subj.code || subj.name : 'General'} ·{' '}
                        <span className="capitalize">{task.taskType}</span>
                        {task.dueTime ? (
                          <span className="font-mono-tabular">
                            {' '}
                            · {formatTime12Hour(task.dueTime)}
                          </span>
                        ) : (
                          ''
                        )}
                      </p>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Exam Dates */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <GraduationCap className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Upcoming Exam Dates
            </h3>
          </div>
          {upcomingExams.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              No upcoming exams scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingExams.map((exam) => {
                const subj = exam.subjectId ? subjectMap.get(exam.subjectId) : undefined;
                return (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => {
                      setSelectedDate(exam.dueDate);
                      const [y, m] = exam.dueDate.split('-').map(Number);
                      setViewYear(y);
                      setViewMonth(m - 1);
                    }}
                    className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left hover:opacity-80 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {exam.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {subj ? (
                          <span className={SUBJECT_COLOR_META[subj.color].textClass}>
                            {subj.code || subj.name}
                          </span>
                        ) : (
                          'General Exam'
                        )}
                        {exam.dueTime ? (
                          <span className="font-mono-tabular">
                            {' '}
                            · {formatTime12Hour(exam.dueTime)}
                          </span>
                        ) : (
                          ''
                        )}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-xs font-medium text-rose-600 dark:text-rose-400 shrink-0">
                      {formatShortDate(exam.dueDate)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Assignments & Projects */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <BookOpenCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Upcoming Assignments
            </h3>
          </div>
          {upcomingAssignments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              No pending assignments or projects.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingAssignments.map((item) => {
                const overdue = isTaskOverdue(item, todayStr);
                const subj = item.subjectId ? subjectMap.get(item.subjectId) : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedDate(item.dueDate);
                      const [y, m] = item.dueDate.split('-').map(Number);
                      setViewYear(y);
                      setViewMonth(m - 1);
                    }}
                    className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left hover:opacity-80 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {subj ? subj.code || subj.name : 'General'} ·{' '}
                        <span className="capitalize">{item.taskType}</span>
                        {item.dueTime ? (
                          <span className="font-mono-tabular">
                            {' '}
                            · {formatTime12Hour(item.dueTime)}
                          </span>
                        ) : (
                          ''
                        )}
                      </p>
                    </div>
                    <span
                      className={`font-mono-tabular text-xs font-medium shrink-0 ${
                        overdue
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {formatShortDate(item.dueDate)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
