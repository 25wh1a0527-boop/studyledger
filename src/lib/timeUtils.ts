export type Meridiem = 'AM' | 'PM';

export interface Time12Parts {
  hour: number; // 1..12
  minute: number; // 0..59
  meridiem: Meridiem;
}

export interface TimeValidationResult {
  valid: boolean;
  error: string | null;
  time24: string | null;
}

const TIME_24_RE = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

/**
 * Converts 12-hour components (hour 1-12, minute 0-59, AM/PM) into 24-hour "HH:MM".
 * - 12:00 AM -> "00:00"
 * - 12:00 PM -> "12:00"
 * - 1:00 PM  -> "13:00"
 * - 7:30 PM  -> "19:30"
 */
export function convert12To24(hour: number, minute: number, meridiem: Meridiem): string {
  if (!Number.isInteger(hour) || hour < 1 || hour > 12) {
    throw new Error('Hour must be an integer between 1 and 12.');
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error('Minute must be an integer between 0 and 59.');
  }
  if (meridiem !== 'AM' && meridiem !== 'PM') {
    throw new Error('AM or PM must be selected.');
  }

  let hour24: number;
  if (meridiem === 'AM') {
    hour24 = hour === 12 ? 0 : hour;
  } else {
    hour24 = hour === 12 ? 12 : hour + 12;
  }

  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Parses a 24-hour "HH:MM" string into 12-hour components.
 * Returns null if the input is empty or invalid.
 */
export function convert24To12(time24: string): Time12Parts | null {
  const trimmed = time24.trim();
  const match = TIME_24_RE.exec(trimmed);
  if (!match) return null;

  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem: Meridiem = hour24 >= 12 ? 'PM' : 'AM';
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return { hour, minute, meridiem };
}

/**
 * Formats a 24-hour "HH:MM" string into consistent 12-hour display format.
 * Examples: "7:30 AM", "2:45 PM", "10:00 AM", "12:00 AM", "12:00 PM".
 */
export function formatTime12Hour(time24: string): string {
  const parts = convert24To12(time24);
  if (!parts) return '';
  return `${parts.hour}:${String(parts.minute).padStart(2, '0')} ${parts.meridiem}`;
}

/**
 * Validates raw string inputs from separate hour, minute, and AM/PM controls.
 * Never assumes AM or PM when meridiem is unselected.
 */
export function validate12HourInputs(
  hourRaw: string,
  minuteRaw: string,
  meridiemRaw: string
): TimeValidationResult {
  const hStr = hourRaw.trim();
  const mStr = minuteRaw.trim();
  const mer = meridiemRaw.trim().toUpperCase();

  if (!hStr && !mStr && !mer) {
    return {
      valid: false,
      error: 'Please enter a deadline time (hour, minutes, and AM/PM).',
      time24: null,
    };
  }

  if (!/^\d{1,2}$/.test(hStr)) {
    return {
      valid: false,
      error: 'Enter a valid hour from 1 to 12.',
      time24: null,
    };
  }
  const hour = Number(hStr);
  if (!Number.isInteger(hour) || hour < 1 || hour > 12) {
    return {
      valid: false,
      error: 'Hour must be between 1 and 12.',
      time24: null,
    };
  }

  if (!/^\d{1,2}$/.test(mStr)) {
    return {
      valid: false,
      error: 'Enter valid minutes from 00 to 59.',
      time24: null,
    };
  }
  const minute = Number(mStr);
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    return {
      valid: false,
      error: 'Minutes must be between 00 and 59.',
      time24: null,
    };
  }

  if (mer !== 'AM' && mer !== 'PM') {
    return {
      valid: false,
      error: 'Please select AM or PM.',
      time24: null,
    };
  }

  return {
    valid: true,
    error: null,
    time24: convert12To24(hour, minute, mer),
  };
}

export function isValidTime24(time24: string): boolean {
  return TIME_24_RE.test(time24.trim());
}
