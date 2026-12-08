import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { getTodayDateStr } from '../lib/dateUtils';
import {
  convert24To12,
  formatTime12Hour,
  validate12HourInputs,
  type Meridiem,
} from '../lib/timeUtils';
import {
  SCHEMA_LIMITS,
  type Subject,
  type Task,
  type TaskInput,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from '../types/study';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  defaultDate?: string;
  subjects: Subject[];
  onClose: () => void;
  onSave: (input: TaskInput, taskId?: string) => Promise<void>;
}

export function TaskModal({
  isOpen,
  editingTask,
  defaultDate,
  subjects,
  onClose,
  onSave,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('assignment');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [dueDate, setDueDate] = useState(getTodayDateStr());
  const [hourInput, setHourInput] = useState('');
  const [minuteInput, setMinuteInput] = useState('');
  const [meridiem, setMeridiem] = useState<'' | Meridiem>('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setSubjectId(editingTask.subjectId);
      setTaskType(editingTask.taskType);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setDueDate(editingTask.dueDate);

      const parsed = convert24To12(editingTask.dueTime);
      if (parsed) {
        setHourInput(String(parsed.hour));
        setMinuteInput(String(parsed.minute).padStart(2, '0'));
        setMeridiem(parsed.meridiem);
      } else {
        setHourInput('');
        setMinuteInput('');
        setMeridiem('');
      }
    } else {
      setTitle('');
      setDescription('');
      setSubjectId('');
      setTaskType('assignment');
      setPriority('medium');
      setStatus('pending');
      setDueDate(defaultDate || getTodayDateStr());
      // Never assume AM or PM automatically for new tasks
      setHourInput('');
      setMinuteInput('');
      setMeridiem('');
    }
  }, [isOpen, editingTask, defaultDate]);

  const timePreview = useMemo(() => {
    const check = validate12HourInputs(hourInput, minuteInput, meridiem);
    if (!check.valid || !check.time24) return null;
    return formatTime12Hour(check.time24);
  }, [hourInput, minuteInput, meridiem]);

  if (!isOpen) return null;

  const handleHourChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 2);
    setHourInput(digitsOnly);
    if (formError) setFormError(null);
  };

  const handleMinuteChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteInput(digitsOnly);
    if (formError) setFormError(null);
  };

  const handleMinuteBlur = () => {
    if (!minuteInput.trim()) return;
    const num = Number(minuteInput);
    if (Number.isInteger(num) && num >= 0 && num <= 59) {
      setMinuteInput(String(num).padStart(2, '0'));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Please enter a task title.');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(dueDate)) {
      setFormError('Please select a valid deadline date.');
      return;
    }

    const timeResult = validate12HourInputs(hourInput, minuteInput, meridiem);
    if (!timeResult.valid || !timeResult.time24) {
      setFormError(timeResult.error || 'Please enter a valid 12-hour deadline time.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSave(
        {
          title: trimmed.slice(0, SCHEMA_LIMITS.TITLE_MAX),
          description: description.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
          subjectId,
          taskType,
          priority,
          status,
          dueDate,
          dueTime: timeResult.time24,
        },
        editingTask?.id
      );
      onClose();
    } catch {
      setFormError('Could not save task. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2
            id="task-modal-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingTask ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Linear Algebra Problem Set 4"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-subject"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Subject Category
              </label>
              <select
                id="task-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">General (Uncategorized)</option>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code ? `${subj.code} · ${subj.name}` : subj.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-type"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Type
              </label>
              <select
                id="task-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskType)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="assignment">Assignment</option>
                <option value="exam">Exam</option>
                <option value="project">Project</option>
                <option value="reading">Reading</option>
                <option value="general">General</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-due-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Deadline Date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* 12-Hour Deadline Time Controls */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Deadline Time (12-Hour Format)
              </span>
              {timePreview && (
                <span className="font-mono-tabular text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {timePreview}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="task-hour" className="sr-only">
                  Hour (1 to 12)
                </label>
                <input
                  id="task-hour"
                  type="text"
                  inputMode="numeric"
                  value={hourInput}
                  onChange={(e) => handleHourChange(e.target.value)}
                  placeholder="Hour (1-12)"
                  aria-label="Hour (1 to 12)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="task-minute" className="sr-only">
                  Minute (00 to 59)
                </label>
                <input
                  id="task-minute"
                  type="text"
                  inputMode="numeric"
                  value={minuteInput}
                  onChange={(e) => handleMinuteChange(e.target.value)}
                  onBlur={handleMinuteBlur}
                  placeholder="Min (00-59)"
                  aria-label="Minute (00 to 59)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="task-meridiem" className="sr-only">
                  AM or PM
                </label>
                <select
                  id="task-meridiem"
                  value={meridiem}
                  onChange={(e) => {
                    setMeridiem(e.target.value as '' | Meridiem);
                    if (formError) setFormError(null);
                  }}
                  aria-label="AM or PM"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">AM / PM</option>
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Enter hour (1–12), minutes (00–59), and select AM or PM manually.
            </p>
          </div>

          {editingTask && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setStatus('pending')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    status === 'pending'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Pending
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('completed')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    status === 'completed'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Completed
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="task-description"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Notes &amp; Details
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              maxLength={SCHEMA_LIMITS.DESCRIPTION_MAX}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chapters, submission instructions, or exam topics..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
