import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { addDaysYMD, compareTasksByDeadline, getTodayDateStr } from '../lib/dateUtils';
import { formatTime12Hour, isValidTime24 } from '../lib/timeUtils';
import {
  SCHEMA_LIMITS,
  type SessionMode,
  type StudySession,
  type Subject,
  type SubjectInput,
  type Task,
  type TaskInput,
  type ThemeMode,
  type UserPreferences,
} from '../types/study';

const DEFAULT_PREFS = (ownerId: string, theme: ThemeMode): UserPreferences => ({
  ownerId,
  theme,
  defaultFocusMinutes: 25,
  defaultBreakMinutes: 5,
  dailyGoalMinutes: 120,
  defaultView: 'dashboard',
  showCompletedInCalendar: true,
});

function getInitialLocalTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem('studyledger-theme');
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // ignore storage access issues
  }
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyThemeToDom(theme: ThemeMode): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem('studyledger-theme', theme);
  } catch {
    // ignore storage access issues
  }
}

function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

interface StoredTaskSnapshot {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  subjectId: string;
  taskType: Task['taskType'];
  priority: Task['priority'];
  status: Task['status'];
  dueDate: string;
  dueTime: string;
  dueTime12: string;
}

function getTasksStorageKey(uid: string): string {
  return `studyledger-tasks:${uid}`;
}

function saveTasksToLocalStorage(uid: string, items: Task[]): void {
  try {
    const serializable: StoredTaskSnapshot[] = items.map((t) => ({
      id: t.id,
      ownerId: t.ownerId,
      title: t.title,
      description: t.description,
      subjectId: t.subjectId,
      taskType: t.taskType,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
      dueTime: t.dueTime,
      dueTime12: formatTime12Hour(t.dueTime),
    }));
    localStorage.setItem(getTasksStorageKey(uid), JSON.stringify(serializable));
  } catch {
    // ignore storage quota errors
  }
}

function loadTasksFromLocalStorage(uid: string): Task[] {
  try {
    const raw = localStorage.getItem(getTasksStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredTaskSnapshot[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        id: String(item.id),
        ownerId: String(item.ownerId || uid),
        title: String(item.title || ''),
        description: String(item.description || ''),
        subjectId: String(item.subjectId || ''),
        taskType: item.taskType || 'assignment',
        priority: item.priority || 'medium',
        status: item.status || 'pending',
        dueDate: String(item.dueDate || getTodayDateStr()),
        dueTime: isValidTime24(String(item.dueTime || '')) ? String(item.dueTime) : '',
        completedAt: null,
        createdAt: null,
        updatedAt: null,
      }))
      .sort(compareTasksByDeadline);
  } catch {
    return [];
  }
}

export function useStudyWorkspace(uid: string | null, authReady: boolean, profileReady: boolean) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [localTheme, setLocalTheme] = useState<ThemeMode>(getInitialLocalTheme);
  const [seedingSample, setSeedingSample] = useState(false);

  // Bootstrap default preferences once when authenticated profile is ready
  useEffect(() => {
    if (!authReady || !profileReady || !uid) return;
    let cancelled = false;
    const prefPath = `users/${uid}/preferences/settings`;

    async function ensurePreferences() {
      try {
        const prefRef = doc(db, 'users', uid!, 'preferences', 'settings');
        const snap = await getDoc(prefRef);
        if (!snap.exists() && !cancelled) {
          const initialTheme = getInitialLocalTheme();
          await setDoc(prefRef, {
            ...DEFAULT_PREFS(uid!, initialTheme),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, prefPath);
      }
    }

    void ensurePreferences();
    return () => {
      cancelled = true;
    };
  }, [authReady, profileReady, uid]);

  // Subscribe to subjects, tasks, studySessions, and preferences
  useEffect(() => {
    if (!authReady || !profileReady || !uid) {
      setSubjects([]);
      setTasks([]);
      setStudySessions([]);
      setPreferences(null);
      setLoadingData(false);
      return;
    }

    const cachedTasks = loadTasksFromLocalStorage(uid);
    if (cachedTasks.length > 0) {
      setTasks(cachedTasks);
    }

    setLoadingData(true);
    let subjectsLoaded = false;
    let tasksLoaded = false;
    let sessionsLoaded = false;
    let prefsLoaded = false;

    const markReady = () => {
      if (subjectsLoaded && tasksLoaded && sessionsLoaded && prefsLoaded) {
        setLoadingData(false);
      }
    };

    const subjectsQuery = query(
      collection(db, 'subjects'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubSubjects = onSnapshot(
      subjectsQuery,
      (snapshot) => {
        const items: Subject[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            code: String(data.code ?? ''),
            color: (data.color ?? 'indigo') as Subject['color'],
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        items.sort((a, b) => a.name.localeCompare(b.name));
        setSubjects(items);
        subjectsLoaded = true;
        markReady();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'subjects')
    );

    const tasksQuery = query(
      collection(db, 'tasks'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snapshot) => {
        const items: Task[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
            subjectId: String(data.subjectId ?? ''),
            taskType: (data.taskType ?? 'assignment') as Task['taskType'],
            priority: (data.priority ?? 'medium') as Task['priority'],
            status: (data.status ?? 'pending') as Task['status'],
            dueDate: String(data.dueDate ?? getTodayDateStr()),
            dueTime: String(data.dueTime ?? ''),
            completedAt: data.completedAt ?? null,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        items.sort(compareTasksByDeadline);
        setTasks(items);
        saveTasksToLocalStorage(uid, items);
        tasksLoaded = true;
        markReady();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'tasks')
    );

    const sessionsQuery = query(
      collection(db, 'studySessions'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const unsubSessions = onSnapshot(
      sessionsQuery,
      (snapshot) => {
        const items: StudySession[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            subjectId: String(data.subjectId ?? ''),
            taskId: String(data.taskId ?? ''),
            label: String(data.label ?? ''),
            sessionMode: (data.sessionMode ?? 'focus') as SessionMode,
            durationMinutes: Number(data.durationMinutes ?? 25),
            sessionDate: String(data.sessionDate ?? getTodayDateStr()),
            createdAt: data.createdAt ?? null,
          };
        });
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis() ?? 0;
          const tB = b.createdAt?.toMillis() ?? 0;
          return tB - tA;
        });
        setStudySessions(items);
        sessionsLoaded = true;
        markReady();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'studySessions')
    );

    const prefRef = doc(db, 'users', uid, 'preferences', 'settings');
    const unsubPrefs = onSnapshot(
      prefRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const prefs: UserPreferences = {
            ownerId: String(data.ownerId ?? uid),
            theme: data.theme === 'dark' ? 'dark' : 'light',
            defaultFocusMinutes: Number(data.defaultFocusMinutes ?? 25),
            defaultBreakMinutes: Number(data.defaultBreakMinutes ?? 5),
            dailyGoalMinutes: Number(data.dailyGoalMinutes ?? 120),
            defaultView: (data.defaultView ?? 'dashboard') as UserPreferences['defaultView'],
            showCompletedInCalendar: Boolean(data.showCompletedInCalendar ?? true),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
          setPreferences(prefs);
          setLocalTheme(prefs.theme);
          applyThemeToDom(prefs.theme);
        }
        prefsLoaded = true;
        markReady();
      },
      (error) =>
        handleFirestoreError(error, OperationType.GET, `users/${uid}/preferences/settings`)
    );

    return () => {
      unsubSubjects();
      unsubTasks();
      unsubSessions();
      unsubPrefs();
    };
  }, [authReady, profileReady, uid]);

  const createTask = useCallback(
    async (input: TaskInput) => {
      if (!uid) return;
      const taskId = generateId('task');
      const path = `tasks/${taskId}`;
      const cleanTitle = input.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX);
      if (!cleanTitle) return;
      const cleanDescription = input.description.trim().slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX);
      const dueDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.dueDate)
        ? input.dueDate
        : getTodayDateStr();
      const dueTime = isValidTime24(input.dueTime) ? input.dueTime.trim() : '';

      try {
        await setDoc(doc(db, 'tasks', taskId), {
          ownerId: uid,
          title: cleanTitle,
          description: cleanDescription,
          subjectId: input.subjectId || '',
          taskType: input.taskType,
          priority: input.priority,
          status: input.status,
          dueDate,
          dueTime,
          completedAt: input.status === 'completed' ? serverTimestamp() : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateTask = useCallback(
    async (taskId: string, input: TaskInput) => {
      if (!uid) return;
      const path = `tasks/${taskId}`;
      const cleanTitle = input.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX);
      if (!cleanTitle) return;
      const cleanDescription = input.description.trim().slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX);
      const dueDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.dueDate)
        ? input.dueDate
        : getTodayDateStr();
      const dueTime = isValidTime24(input.dueTime) ? input.dueTime.trim() : '';

      try {
        await updateDoc(doc(db, 'tasks', taskId), {
          title: cleanTitle,
          description: cleanDescription,
          subjectId: input.subjectId || '',
          taskType: input.taskType,
          priority: input.priority,
          status: input.status,
          dueDate,
          dueTime,
          completedAt: input.status === 'completed' ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const toggleTaskStatus = useCallback(
    async (task: Task) => {
      if (!uid) return;
      const path = `tasks/${task.id}`;
      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
      try {
        await updateDoc(doc(db, 'tasks', task.id), {
          status: nextStatus,
          completedAt: nextStatus === 'completed' ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      const path = `tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, 'tasks', taskId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const createSubject = useCallback(
    async (input: SubjectInput) => {
      if (!uid) return;
      const subjectId = generateId('subj');
      const path = `subjects/${subjectId}`;
      const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
      if (!cleanName) return;
      const cleanCode = input.code.trim().slice(0, SCHEMA_LIMITS.SUBJECT_CODE_MAX);
      try {
        await setDoc(doc(db, 'subjects', subjectId), {
          ownerId: uid,
          name: cleanName,
          code: cleanCode,
          color: input.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateSubject = useCallback(
    async (subjectId: string, input: SubjectInput) => {
      if (!uid) return;
      const path = `subjects/${subjectId}`;
      const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
      if (!cleanName) return;
      const cleanCode = input.code.trim().slice(0, SCHEMA_LIMITS.SUBJECT_CODE_MAX);
      try {
        await updateDoc(doc(db, 'subjects', subjectId), {
          name: cleanName,
          code: cleanCode,
          color: input.color,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      if (!uid) return;
      const path = `subjects/${subjectId}`;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'subjects', subjectId));
        for (const t of tasks) {
          if (t.subjectId === subjectId) {
            batch.update(doc(db, 'tasks', t.id), {
              subjectId: '',
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid, tasks]
  );

  const recordStudySession = useCallback(
    async (input: {
      subjectId: string;
      taskId: string;
      label: string;
      sessionMode: SessionMode;
      durationMinutes: number;
    }) => {
      if (!uid) return;
      const sessionId = generateId('sess');
      const path = `studySessions/${sessionId}`;
      const cleanLabel = (input.label.trim() || 'Focused Study Session').slice(
        0,
        SCHEMA_LIMITS.SESSION_LABEL_MAX
      );
      const mins = Math.min(
        SCHEMA_LIMITS.SESSION_MINUTES_MAX,
        Math.max(SCHEMA_LIMITS.SESSION_MINUTES_MIN, Math.round(input.durationMinutes))
      );

      try {
        await setDoc(doc(db, 'studySessions', sessionId), {
          ownerId: uid,
          subjectId: input.subjectId || '',
          taskId: input.taskId || '',
          label: cleanLabel,
          sessionMode: input.sessionMode,
          durationMinutes: mins,
          sessionDate: getTodayDateStr(),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteStudySession = useCallback(
    async (sessionId: string) => {
      if (!uid) return;
      const path = `studySessions/${sessionId}`;
      try {
        await deleteDoc(doc(db, 'studySessions', sessionId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<Omit<UserPreferences, 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (partial.theme) {
        setLocalTheme(partial.theme);
        applyThemeToDom(partial.theme);
      }
      if (!uid) return;
      const path = `users/${uid}/preferences/settings`;
      const current = preferences ?? DEFAULT_PREFS(uid, localTheme);
      const next: UserPreferences = {
        ...current,
        ...partial,
        defaultFocusMinutes: Math.min(
          SCHEMA_LIMITS.FOCUS_MINUTES_MAX,
          Math.max(
            SCHEMA_LIMITS.FOCUS_MINUTES_MIN,
            Math.round(partial.defaultFocusMinutes ?? current.defaultFocusMinutes)
          )
        ),
        defaultBreakMinutes: Math.min(
          SCHEMA_LIMITS.BREAK_MINUTES_MAX,
          Math.max(
            SCHEMA_LIMITS.BREAK_MINUTES_MIN,
            Math.round(partial.defaultBreakMinutes ?? current.defaultBreakMinutes)
          )
        ),
        dailyGoalMinutes: Math.min(
          SCHEMA_LIMITS.DAILY_GOAL_MAX,
          Math.max(
            SCHEMA_LIMITS.DAILY_GOAL_MIN,
            Math.round(partial.dailyGoalMinutes ?? current.dailyGoalMinutes)
          )
        ),
      };

      try {
        await setDoc(
          doc(db, 'users', uid, 'preferences', 'settings'),
          {
            ownerId: uid,
            theme: next.theme,
            defaultFocusMinutes: next.defaultFocusMinutes,
            defaultBreakMinutes: next.defaultBreakMinutes,
            dailyGoalMinutes: next.dailyGoalMinutes,
            defaultView: next.defaultView,
            showCompletedInCalendar: next.showCompletedInCalendar,
            createdAt: current.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, preferences, localTheme]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = localTheme === 'dark' ? 'light' : 'dark';
    void updatePreferences({ theme: nextTheme });
  }, [localTheme, updatePreferences]);

  const seedSampleWorkspace = useCallback(async () => {
    if (!uid || seedingSample || (subjects.length > 0 && tasks.length > 0)) return;
    setSeedingSample(true);
    const today = getTodayDateStr();

    try {
      const subjMathId = generateId('subj');
      const subjCsId = generateId('subj');
      const subjBioId = generateId('subj');

      // Step 1: Create subjects first so task/session security rules can verify ownsSubject()
      const subjectBatch = writeBatch(db);
      subjectBatch.set(doc(db, 'subjects', subjMathId), {
        ownerId: uid,
        name: 'Linear Algebra',
        code: 'MATH 204',
        color: 'indigo',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      subjectBatch.set(doc(db, 'subjects', subjCsId), {
        ownerId: uid,
        name: 'Data Structures & Algorithms',
        code: 'CS 210',
        color: 'emerald',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      subjectBatch.set(doc(db, 'subjects', subjBioId), {
        ownerId: uid,
        name: 'Cognitive Psychology',
        code: 'PSYC 112',
        color: 'amber',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await subjectBatch.commit();

      // Step 2: Create 5 sample tasks + 2 study sessions (total = 10 documents)
      const contentBatch = writeBatch(db);
      contentBatch.set(doc(db, 'tasks', generateId('task')), {
        ownerId: uid,
        title: 'Eigenvalues & Diagonalization Problem Set 6',
        description: 'Solve exercises 4.1–4.8 and verify proofs for symmetric matrices.',
        subjectId: subjMathId,
        taskType: 'assignment',
        priority: 'high',
        status: 'pending',
        dueDate: addDaysYMD(today, 1),
        dueTime: '23:59',
        completedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentBatch.set(doc(db, 'tasks', generateId('task')), {
        ownerId: uid,
        title: 'CS 210 Midterm Exam — Graph Traversal & DP',
        description: 'Review BFS/DFS complexity, Dijkstra, and dynamic programming recurrences.',
        subjectId: subjCsId,
        taskType: 'exam',
        priority: 'high',
        status: 'pending',
        dueDate: addDaysYMD(today, 5),
        dueTime: '09:30',
        completedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentBatch.set(doc(db, 'tasks', generateId('task')), {
        ownerId: uid,
        title: 'Read Chapter 7: Working Memory Models',
        description: 'Annotate Baddeley multicomponent model diagram before Thursday seminar.',
        subjectId: subjBioId,
        taskType: 'reading',
        priority: 'medium',
        status: 'pending',
        dueDate: addDaysYMD(today, -1),
        dueTime: '17:00',
        completedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentBatch.set(doc(db, 'tasks', generateId('task')), {
        ownerId: uid,
        title: 'Implement Red-Black Tree Insertion Lab',
        description: 'Run unit test suite and submit benchmark report.',
        subjectId: subjCsId,
        taskType: 'project',
        priority: 'medium',
        status: 'completed',
        dueDate: addDaysYMD(today, -2),
        dueTime: '20:00',
        completedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentBatch.set(doc(db, 'tasks', generateId('task')), {
        ownerId: uid,
        title: 'Linear Algebra Final Review Seminar',
        description: 'Bring past exam packet and formula summary sheet.',
        subjectId: subjMathId,
        taskType: 'exam',
        priority: 'low',
        status: 'pending',
        dueDate: addDaysYMD(today, 10),
        dueTime: '14:00',
        completedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      contentBatch.set(doc(db, 'studySessions', generateId('sess')), {
        ownerId: uid,
        subjectId: subjCsId,
        taskId: '',
        label: 'Graph Algorithms Practice',
        sessionMode: 'deep_work',
        durationMinutes: 50,
        sessionDate: today,
        createdAt: serverTimestamp(),
      });
      contentBatch.set(doc(db, 'studySessions', generateId('sess')), {
        ownerId: uid,
        subjectId: subjMathId,
        taskId: '',
        label: 'Eigenvalue Proof Drill',
        sessionMode: 'focus',
        durationMinutes: 25,
        sessionDate: addDaysYMD(today, -1),
        createdAt: serverTimestamp(),
      });
      await contentBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seedSampleWorkspace');
    } finally {
      setSeedingSample(false);
    }
  }, [uid, seedingSample, subjects.length, tasks.length]);

  return {
    subjects,
    tasks,
    studySessions,
    preferences,
    loadingData,
    theme: localTheme,
    seedingSample,
    toggleTheme,
    createTask,
    updateTask,
    toggleTaskStatus,
    deleteTask,
    createSubject,
    updateSubject,
    deleteSubject,
    recordStudySession,
    deleteStudySession,
    updatePreferences,
    seedSampleWorkspace,
  };
}
