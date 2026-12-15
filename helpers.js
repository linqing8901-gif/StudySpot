// Shared validation helpers used by every data module and route.
// Every validator returns the cleaned value or throws a ValidationError.
// Routes catch ValidationError -> 400, anything else -> 500.

import {ObjectId} from 'mongodb';
import xss from 'xss';

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

// ---------- enums (single source of truth) ----------
export const STUDY_TYPES = ['individual', 'group'];
export const NOISE_LEVELS = ['quiet', 'moderate', 'lively'];
export const OUTLET_OPTIONS = ['none', 'limited', 'many', 'unknown'];
export const CROWD_LEVELS = ['low', 'moderate', 'busy'];
export const NOTICE_TYPES = ['maintenance', 'closure', 'noise', 'other'];
export const REPORT_REASONS = ['inappropriate', 'inaccurate', 'duplicate', 'other'];
export const REPORT_TARGETS = ['spot', 'review', 'comment'];
export const SORT_OPTIONS = ['name', 'rating', 'activity'];
export const ROLES = ['user', 'admin'];

export const CROWD_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours
export const CHECKIN_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
export const TREND_DAYS = 28;

// ---------- basic validators ----------
export const checkString = (val, fieldName, {min = 1, max = 2000} = {}) => {
  if (val === undefined || val === null) {
    throw new ValidationError(`${fieldName} must be supplied`);
  }
  if (typeof val !== 'string') {
    throw new ValidationError(`${fieldName} must be a string`);
  }
  val = val.trim();
  if (val.length < min) {
    throw new ValidationError(
      min === 1
        ? `${fieldName} cannot be empty`
        : `${fieldName} must be at least ${min} characters long`
    );
  }
  if (val.length > max) {
    throw new ValidationError(`${fieldName} cannot be longer than ${max} characters`);
  }
  return val;
};

export const checkId = (id, fieldName = 'ID') => {
  if (id === undefined || id === null) {
    throw new ValidationError(`${fieldName} must be supplied`);
  }
  if (typeof id !== 'string') {
    throw new ValidationError(`${fieldName} must be a string`);
  }
  id = id.trim();
  if (id.length === 0) {
    throw new ValidationError(`${fieldName} cannot be empty`);
  }
  if (!ObjectId.isValid(id)) {
    throw new ValidationError(`${fieldName} is not a valid object ID`);
  }
  return id;
};

export const checkEnum = (val, allowed, fieldName) => {
  if (val === undefined || val === null) {
    throw new ValidationError(`${fieldName} must be supplied`);
  }
  if (typeof val !== 'string') {
    throw new ValidationError(`${fieldName} must be a string`);
  }
  val = val.trim().toLowerCase();
  if (!allowed.includes(val)) {
    throw new ValidationError(`${fieldName} must be one of: ${allowed.join(', ')}`);
  }
  return val;
};

export const checkRating = (val, fieldName) => {
  if (val === undefined || val === null || val === '') {
    throw new ValidationError(`${fieldName} rating must be supplied`);
  }
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    throw new ValidationError(`${fieldName} rating must be a whole number from 1 to 5`);
  }
  return num;
};

// "true" / "false" / "" (unknown) from an HTML select -> true / false / null
export const checkNullableBoolean = (val, fieldName) => {
  if (val === undefined || val === null || val === '' || val === 'unknown') return null;
  if (val === true || val === 'true') return true;
  if (val === false || val === 'false') return false;
  throw new ValidationError(`${fieldName} must be true, false, or unknown`);
};

// Study types can arrive as a string (one checkbox) or an array (two checkboxes)
export const checkStudyTypes = (val) => {
  if (val === undefined || val === null) {
    throw new ValidationError('At least one study type must be selected');
  }
  if (typeof val === 'string') val = [val];
  if (!Array.isArray(val) || val.length === 0) {
    throw new ValidationError('At least one study type must be selected');
  }
  const cleaned = [];
  for (const t of val) {
    const c = checkEnum(t, STUDY_TYPES, 'Study type');
    if (!cleaned.includes(c)) cleaned.push(c);
  }
  return cleaned;
};

// ---------- account validators (same rules as the labs) ----------
export const checkName = (name, fieldName) => {
  name = checkString(name, fieldName, {min: 2, max: 20});
  if (!/^[A-Za-z]+$/.test(name)) {
    throw new ValidationError(`${fieldName} must contain only letters`);
  }
  return name;
};

export const checkUsername = (username) => {
  username = checkString(username, 'Username', {min: 5, max: 15});
  if (!/^[A-Za-z0-9]+$/.test(username)) {
    throw new ValidationError('Username must contain only letters and digits');
  }
  return username.toLowerCase();
};

export const checkEmail = (email) => {
  email = checkString(email, 'Email', {min: 5, max: 100}).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Email must be a valid email address');
  }
  return email;
};

export const checkPassword = (password) => {
  if (password === undefined || password === null) {
    throw new ValidationError('Password must be supplied');
  }
  if (typeof password !== 'string') {
    throw new ValidationError('Password must be a string');
  }
  if (password.length === 0) throw new ValidationError('Password cannot be empty');
  if (/\s/.test(password)) throw new ValidationError('Password cannot contain spaces');
  if (password.length < 8) throw new ValidationError('Password must be at least 8 characters long');
  if (!/[A-Z]/.test(password)) throw new ValidationError('Password must contain an uppercase letter');
  if (!/[a-z]/.test(password)) throw new ValidationError('Password must contain a lowercase letter');
  if (!/[0-9]/.test(password)) throw new ValidationError('Password must contain a digit');
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    throw new ValidationError('Password must contain a special character');
  }
  return password;
};

// Login only checks that something was typed; detailed rules would leak info.
export const checkLoginPassword = (password) => {
  if (typeof password !== 'string' || password.length === 0) {
    throw new ValidationError('Password must be supplied');
  }
  return password;
};

// ---------- text sanitising (XSS defence, lecture 11) ----------
// 1. Remove <script>/<style> blocks and every real HTML tag, so stored text is
//    plain text and Handlebars escapes it exactly once on output (no "&lt;" showing).
//    Plain "<" in ordinary text (a < 5) is left alone.
// 2. If anything tag-like survives, run it through the xss package as a last line
//    of defence (it escapes whatever is left).
const TAG_BLOCK = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const TAG = /<\/?[a-zA-Z][^<>]*>/g;

export const clean = (val) => {
  if (typeof val !== 'string') return val;
  let out = val.replace(TAG_BLOCK, '').replace(TAG, '');
  if (/<\/?[a-zA-Z][\w-]*[\s/>]/.test(out)) out = xss(out);
  out = out.trim();
  if (val.trim().length > 0 && out.length === 0) {
    throw new ValidationError('Text cannot consist only of HTML tags or scripts');
  }
  return out;
};

// ---------- duplicate-detection key for study spots ----------
// "Samuel C. Williams  Library" + "3rd Floor" -> "samuel c. williams library|3rd floor"
export const normalizeKey = (building, roomOrArea) => {
  const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return `${norm(building)}|${norm(roomOrArea)}`;
};

// ---------- date / time formatting ----------
export const formatDateTime = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

// Weekday (0 = Sunday) and hour (0-23) of a date in New York time, for trends.
export const nyWeekdayAndHour = (date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: 'numeric',
    hour12: false
  }).formatToParts(new Date(date));
  const weekdayName = parts.find((p) => p.type === 'weekday').value;
  let hour = parseInt(parts.find((p) => p.type === 'hour').value, 10);
  if (hour === 24) hour = 0;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekdayName);
  return {weekday, hour};
};

export const capitalize = (s) => (typeof s === 'string' && s.length ? s[0].toUpperCase() + s.slice(1) : s);

export const roundOne = (n) => Math.round(n * 10) / 10;
