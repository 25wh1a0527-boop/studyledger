import type { Task } from '../types/study';

export function getTodayDateStr(): string {
  const now = new Date();
  return formatDateYMD(now);
}

export function formatDateYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysYMD(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatDateYMD(dt);
}

export function isTaskOverdue(task: Task, todayStr: string): boolean {
  if (task.status === 'completed') return false;
  if (task.dueDate < todayStr) return true;
  if (task.dueDate === todayStr && task.dueTime) {
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return task.dueTime < currentHHMM;
  }
  return false;
}

export function compareTasksByDeadline(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
  const timeA = a.dueTime || '23:59';
  const timeB = b.dueTime || '23:59';
  if (timeA !== timeB) return timeA.localeCompare(timeB);
  return a.title.localeCompare(b.title);
}

export function getMinutesUntilDeadline(task: Task): number | null {
  if (!task.dueDate) return null;
  const [y, m, d] = task.dueDate.split('-').map(Number);
  const [hh, mm] = (task.dueTime || '23:59').split(':').map(Number);
  const deadline = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Math.round((deadline.getTime() - Date.now()) / 60000);
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return 'No date';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getRelativeDeadlineLabel(dueDate: string, todayStr: string): string {
  if (dueDate === todayStr) return 'Today';
  const tomorrow = addDaysYMD(todayStr, 1);
  if (dueDate === tomorrow) return 'Tomorrow';
  const yesterday = addDaysYMD(todayStr, -1);
  if (dueDate === yesterday) return 'Yesterday';
  return formatShortDate(dueDate);
}

export function formatMinutesToHours(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function getMonthGridDates(year: number, monthIndex: number): {
  dateStr: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sun
  const cells: { dateStr: string; dayNumber: number; inCurrentMonth: boolean }[] = [];

  for (let i = 0; i < 42; i++) {
    const dt = new Date(year, monthIndex, 1 - startWeekday + i);
    cells.push({
      dateStr: formatDateYMD(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function getLast7Days(): { dateStr: string; shortLabel: string }[] {
  const today = getTodayDateStr();
  const days: { dateStr: string; shortLabel: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateStr = addDaysYMD(today, -i);
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    days.push({
      dateStr,
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return days;
}
