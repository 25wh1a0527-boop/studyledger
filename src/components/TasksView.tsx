import { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  compareTasksByDeadline,
  formatReadableDate,
  getTodayDateStr,
  isTaskOverdue,
} from '../lib/dateUtils';
import { formatTime12Hour } from '../lib/timeUtils';
import {
  SUBJECT_COLOR_META,
  type Subject,
  type Task,
  type TaskPriority,
  type TaskType,
} from '../types/study';

interface TasksViewProps {
  tasks: Task[];
  subjects: Subject[];
  loadingData: boolean;
  onOpenNewTask: () => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onStartFocusForTask: (task: Task) => void;
}

type StatusFilter = 'all' | 'pending' | 'completed' | 'overdue';

export function TasksView({
  tasks,
  subjects,
  loadingData,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
  onStartFocusForTask,
}: TasksViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TaskType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayStr = getTodayDateStr();
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter === 'pending' && task.status !== 'pending') return false;
      if (statusFilter === 'completed' && task.status !== 'completed') return false;
      if (statusFilter === 'overdue' && !isTaskOverdue(task, todayStr)) return false;

      if (subjectFilter === 'uncategorized' && task.subjectId !== '') return false;
      if (subjectFilter !== 'all' && subjectFilter !== 'uncategorized' && task.subjectId !== subjectFilter) {
        return false;
      }

      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (typeFilter !== 'all' && task.taskType !== typeFilter) return false;

      if (q) {
        const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
        const haystack = [
          task.title,
          task.description,
          task.taskType,
          task.priority,
          subj?.name ?? '',
          subj?.code ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    }).sort(compareTasksByDeadline);
  }, [
    tasks,
    search,
    statusFilter,
    subjectFilter,
    priorityFilter,
    typeFilter,
    todayStr,
    subjectMap,
  ]);

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    subjectFilter !== 'all' ||
    priorityFilter !== 'all' ||
    typeFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSubjectFilter('all');
    setPriorityFilter('all');
    setTypeFilter('all');
  };

  if (loadingData) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="h-10 w-full rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-14 w-full rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, notes, or course codes..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 shrink-0">
            {(['all', 'pending', 'overdue', 'completed'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Subjects</option>
              <option value="uncategorized">General (Uncategorized)</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `${s.code} · ${s.name}` : s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | TaskType)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="assignment">Assignment</option>
              <option value="exam">Exam</option>
              <option value="project">Project</option>
              <option value="reading">Reading</option>
              <option value="general">General</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                Reset filters
              </button>
            )}
          </div>

          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            Showing {filteredTasks.length} of {tasks.length}
          </span>
        </div>
      </div>

      {/* Task Ledger Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {tasks.length === 0 ? 'No tasks yet' : 'No matching tasks found'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tasks.length === 0
                  ? 'Add an assignment, reading, or upcoming exam to begin tracking deadlines.'
                  : 'Adjust your search query or filters to see other tasks.'}
              </p>
            </div>
            <div className="flex justify-center gap-3">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Task
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredTasks.map((task) => {
              const overdue = isTaskOverdue(task, todayStr);
              const subject = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
              const isCompleted = task.status === 'completed';

              return (
                <div
                  key={task.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                        isCompleted
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                          : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 dark:hover:border-indigo-400'
                      }`}
                      aria-label={isCompleted ? `Mark "${task.title}" pending` : `Mark "${task.title}" completed`}
                    >
                      {isCompleted && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={`text-sm font-medium ${
                            isCompleted
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>

                      {task.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {subject ? (
                            <span className={SUBJECT_COLOR_META[subject.color].textClass}>
                              {subject.code ? `${subject.code} · ${subject.name}` : subject.name}
                            </span>
                          ) : (
                            'General'
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{task.taskType}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`capitalize ${
                            task.priority === 'high' && !isCompleted
                              ? 'font-medium text-amber-700 dark:text-amber-400'
                              : ''
                          }`}
                        >
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-tabular ${
                            overdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''
                          }`}
                        >
                          {overdue ? 'Overdue: ' : 'Due '}
                          {formatReadableDate(task.dueDate)}
                          {task.dueTime ? ` at ${formatTime12Hour(task.dueTime)}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() => onStartFocusForTask(task)}
                        title="Start focus session for this task"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>Focus</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit "${task.title}"`}
                      className="rounded-lg p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    {confirmDeleteId === task.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void onDeleteTask(task.id);
                          }}
                          className="rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(task.id)}
                        aria-label={`Delete "${task.title}"`}
                        className="rounded-lg p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
