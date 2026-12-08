import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convert12To24,
  convert24To12,
  formatTime12Hour,
  validate12HourInputs,
} from './timeUtils.ts';

test('converts 12-hour AM/PM edge cases to 24-hour format accurately', () => {
  assert.equal(convert12To24(12, 0, 'AM'), '00:00'); // Midnight
  assert.equal(convert12To24(12, 30, 'AM'), '00:30');
  assert.equal(convert12To24(7, 30, 'AM'), '07:30');
  assert.equal(convert12To24(10, 0, 'AM'), '10:00');
  assert.equal(convert12To24(12, 0, 'PM'), '12:00'); // Noon
  assert.equal(convert12To24(12, 15, 'PM'), '12:15');
  assert.equal(convert12To24(1, 0, 'PM'), '13:00');
  assert.equal(convert12To24(2, 45, 'PM'), '14:45');
  assert.equal(convert12To24(7, 30, 'PM'), '19:30');
  assert.equal(convert12To24(11, 59, 'PM'), '23:59');
});

test('converts 24-hour times back to 12-hour parts and formatted strings', () => {
  assert.deepEqual(convert24To12('00:00'), { hour: 12, minute: 0, meridiem: 'AM' });
  assert.deepEqual(convert24To12('12:00'), { hour: 12, minute: 0, meridiem: 'PM' });
  assert.deepEqual(convert24To12('13:00'), { hour: 1, minute: 0, meridiem: 'PM' });
  assert.deepEqual(convert24To12('19:30'), { hour: 7, minute: 30, meridiem: 'PM' });

  assert.equal(formatTime12Hour('00:00'), '12:00 AM');
  assert.equal(formatTime12Hour('07:30'), '7:30 AM');
  assert.equal(formatTime12Hour('10:00'), '10:00 AM');
  assert.equal(formatTime12Hour('12:00'), '12:00 PM');
  assert.equal(formatTime12Hour('13:00'), '1:00 PM');
  assert.equal(formatTime12Hour('14:45'), '2:45 PM');
  assert.equal(formatTime12Hour('19:30'), '7:30 PM');
});

test('rejects empty, out-of-range, or ambiguous AM/PM inputs', () => {
  assert.equal(validate12HourInputs('', '', '').valid, false);
  assert.equal(validate12HourInputs('7', '30', '').valid, false); // Missing AM/PM
  assert.equal(validate12HourInputs('0', '30', 'AM').valid, false); // Hour 0 invalid
  assert.equal(validate12HourInputs('13', '00', 'PM').valid, false); // Hour 13 invalid
  assert.equal(validate12HourInputs('7', '60', 'AM').valid, false); // Minute 60 invalid
  assert.equal(validate12HourInputs('7', '-5', 'PM').valid, false);
  assert.equal(validate12HourInputs('abc', '10', 'AM').valid, false);

  const ok = validate12HourInputs('7', '05', 'PM');
  assert.equal(ok.valid, true);
  assert.equal(ok.time24, '19:05');
});
