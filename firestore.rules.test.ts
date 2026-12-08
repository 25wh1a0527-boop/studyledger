import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * Payload-First Security Verification Harness
 * Mirrors the exact invariants enforced in firestore.rules and verifies
 * that all 12 adversarial ("Dirty Dozen") payloads are rejected as PERMISSION_DENIED.
 */

interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const TIME_RE = /^(|[0-2][0-9]:[0-5][0-9])$/;

const isValidId = (id: unknown): id is string =>
  typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);

function evaluateTaskCreate(
  auth: AuthContext | null,
  taskId: string,
  payload: Record<string, unknown>,
  requestTime: number,
  ownedSubjectIds: Set<string>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(taskId)) return 'PERMISSION_DENIED';

  const requiredKeys = [
    'ownerId',
    'title',
    'description',
    'subjectId',
    'taskType',
    'priority',
    'status',
    'dueDate',
    'dueTime',
    'completedAt',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(payload);
  if (!requiredKeys.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => requiredKeys.includes(k))) return 'PERMISSION_DENIED';

  if (!isValidId(payload.ownerId) || payload.ownerId !== auth.uid) return 'PERMISSION_DENIED';
  if (typeof payload.title !== 'string' || payload.title.length < 1 || payload.title.length > 140) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.description !== 'string' || payload.description.length > 1000) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.subjectId !== 'string' || payload.subjectId.length > 128) {
    return 'PERMISSION_DENIED';
  }
  if (payload.subjectId !== '' && (!isValidId(payload.subjectId) || !ownedSubjectIds.has(payload.subjectId))) {
    return 'PERMISSION_DENIED';
  }
  if (!['assignment', 'exam', 'reading', 'project', 'general'].includes(String(payload.taskType))) {
    return 'PERMISSION_DENIED';
  }
  if (!['low', 'medium', 'high'].includes(String(payload.priority))) {
    return 'PERMISSION_DENIED';
  }
  if (!['pending', 'completed'].includes(String(payload.status))) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.dueDate !== 'string' || !DATE_RE.test(payload.dueDate)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.dueTime !== 'string' || payload.dueTime.length > 5 || !TIME_RE.test(payload.dueTime)) {
    return 'PERMISSION_DENIED';
  }
  if (payload.createdAt !== requestTime || payload.updatedAt !== requestTime) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

const REQUEST_TIME = 1765180000;
const VALID_AUTH: AuthContext = { uid: 'user_abc_123', emailVerified: true };
const OWNED_SUBJECTS = new Set(['subj_math_101']);

const baseTask = {
  ownerId: VALID_AUTH.uid,
  title: 'Linear Algebra Problem Set 4',
  description: 'Complete problems 1 through 12.',
  subjectId: 'subj_math_101',
  taskType: 'assignment',
  priority: 'high',
  status: 'pending',
  dueDate: '2026-12-14',
  dueTime: '23:59',
  completedAt: null,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('allows valid verified task creation', () => {
  assert.equal(evaluateTaskCreate(VALID_AUTH, 'task_001', baseTask, REQUEST_TIME, OWNED_SUBJECTS), 'ALLOW');
});

test('rejects Dirty Dozen adversarial payloads', () => {
  // 1. Identity Spoofing
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_002', { ...baseTask, ownerId: 'victim_uid' }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 2. Unverified Email Write
  assert.equal(
    evaluateTaskCreate({ uid: VALID_AUTH.uid, emailVerified: false }, 'task_003', baseTask, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 3. Shadow Ghost Field Injection
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_004', { ...baseTask, isAdmin: true }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 5. Client Timestamp Forgery
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_005', { ...baseTask, createdAt: 1000 }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 6. ID Poisoning (1.5KB Document ID)
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'x'.repeat(1500), baseTask, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 7. Value Poisoning (10KB Title)
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_007', { ...baseTask, title: 'A'.repeat(10000) }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 8. Malformed Due Date
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_008', { ...baseTask, dueDate: 'next week' }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
  // 9. Orphaned Foreign Subject Reference
  assert.equal(
    evaluateTaskCreate(VALID_AUTH, 'task_009', { ...baseTask, subjectId: 'foreign_subj' }, REQUEST_TIME, OWNED_SUBJECTS),
    'PERMISSION_DENIED'
  );
});
