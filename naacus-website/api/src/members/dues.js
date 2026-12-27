'use strict';

// How much a member pays and until when, from the committee's two lists:
//  - Membership fees: registration fee and annual dues per membership type;
//  - Membership settings: DuesPeriod, FirstYearDues, ReminderDaysBefore.
// Dates are calendar days in Philadelphia time, as YYYY-MM-DD.

const { DUES_PERIODS, FIRST_YEAR_DUES } = require('./schema');

const TYPES = [
  { key: 'individual', label: 'Individual' },
  { key: 'group_small', label: 'Group 2 to 100' },
  { key: 'group_large', label: 'Group more than 100' },
];
const typeByKey = (key) => TYPES.find((t) => t.key === key) || null;
const typeByLabel = (label) => TYPES.find((t) => t.label === label) || null;

const toCents = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/**
 * Membership types with their fees, in the form's order. A type without a registration fee is left
 * out. New members see only Published types; existing members renew at their type's dues even when
 * the committee sets it to Draft (Draft stops new sign-ups, not renewals).
 */
function readFees(rows, { renewals = false } = {}) {
  return TYPES.map((type) => {
    const matching = rows.filter((r) => r.type === type.label);
    const row = matching.find((r) => r.status === 'Published') || (renewals ? matching[0] : null);
    const registrationCents = row ? toCents(row.registrationFee) : null;
    if (registrationCents === null) return null;
    const duesCents = toCents(row.annualDues);
    return { key: type.key, label: type.label, registrationCents, duesCents: duesCents ? duesCents : null };
  }).filter(Boolean);
}

const DEFAULT_SETTINGS = { duesPeriod: '12 months', firstYearDues: 'Paid at joining', reminderDays: 30 };

/** The committee's settings; an empty or mistyped value falls back to the default. */
function readSettings(rows) {
  const value = (name) => String(rows.find((r) => r.name === name)?.value ?? '').trim();
  const pick = (name, allowed, fallback) => allowed.find((a) => a.toLowerCase() === value(name).toLowerCase()) || fallback;
  const days = Number.parseInt(value('ReminderDaysBefore'), 10);
  return {
    duesPeriod: pick('DuesPeriod', DUES_PERIODS, DEFAULT_SETTINGS.duesPeriod),
    firstYearDues: pick('FirstYearDues', FIRST_YEAR_DUES, DEFAULT_SETTINGS.firstYearDues),
    reminderDays: Number.isFinite(days) && days >= 1 && days <= 120 ? days : DEFAULT_SETTINGS.reminderDays,
  };
}

/** Today in Philadelphia, YYYY-MM-DD. */
const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);

const parts = (day) => day.split('-').map(Number);
const fmt = (y, m, d) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dateOnly = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

function addDays(day, n) {
  const [y, m, d] = parts(day);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
function addYear(day) {
  const [y, m, d] = parts(day);
  return fmt(y + 1, m, Math.min(d, daysInMonth(y + 1, m)));
}
const yearEnd = (y) => fmt(y, 12, 31);
const daysBetween = (from, to) => Math.round((Date.UTC(...parts(to).map((v, i) => (i === 1 ? v - 1 : v))) - Date.UTC(...parts(from).map((v, i) => (i === 1 ? v - 1 : v)))) / 86400000);

/** The end of one dues period that starts on `from`. */
// Calendar year: paid in the last ReminderDaysBefore days of a year, dues also cover the next one.
function periodEnd(from, settings) {
  if (settings.duesPeriod !== 'Calendar year') return addYear(from);
  const end = yearEnd(parts(from)[0]);
  return daysBetween(from, end) < settings.reminderDays ? yearEnd(parts(from)[0] + 1) : end;
}

/**
 * What a new member pays: the registration fee, plus the first year of dues when the committee
 * says so. kind is the Membership payments "Kind".
 */
function joinPlan(fee, settings, day) {
  const lines = [{ kind: 'registration', cents: fee.registrationCents }];
  if (!fee.duesCents) return { lines, totalCents: fee.registrationCents, kind: 'Registration', periodFrom: null, periodThrough: null };
  const through = periodEnd(day, settings);
  if (settings.firstYearDues === 'Paid at joining') {
    lines.push({ kind: 'dues', cents: fee.duesCents, through });
    return { lines, totalCents: fee.registrationCents + fee.duesCents, kind: 'Registration and first dues', periodFrom: day, periodThrough: through };
  }
  return { lines, totalCents: fee.registrationCents, kind: 'Registration', periodFrom: day, periodThrough: through, firstYearIncluded: true };
}

/**
 * One more year of dues. Paid early, it adds to the current period; paid late, it starts today.
 * Calendar year: early payment covers next year; late payment covers this year.
 */
function renewalPlan(member, fee, settings, day) {
  if (!fee?.duesCents) return null;
  const current = dateOnly(member.duesPaidThrough);
  const early = current && current >= day;
  let from;
  let through;
  if (settings.duesPeriod === 'Calendar year') {
    from = early ? addDays(current, 1) : day;
    through = early ? yearEnd(parts(from)[0]) : periodEnd(day, settings);
  } else {
    from = early ? addDays(current, 1) : day;
    through = early ? addYear(current) : addYear(day);
  }
  return { cents: fee.duesCents, kind: 'Annual dues', periodFrom: from, periodThrough: through, current };
}

/** The Status a paid member should have today. */
function statusFor(member, settings, day) {
  const through = dateOnly(member.duesPaidThrough);
  if (!through) return 'Active';
  if (through < day) return 'Lapsed';
  return daysBetween(day, through) <= settings.reminderDays ? 'Dues due' : 'Active';
}

/** Which reminder is due today, if any: 'before' (ReminderDaysBefore) or 'day' (the last day). */
function reminderDue(member, settings, day) {
  const through = dateOnly(member.duesPaidThrough);
  if (!through || through < day) return null;
  const sent = String(member.remindersSent || '').split(',');
  const left = daysBetween(day, through);
  if (left === 0 && !sent.includes(`${through}:day`)) return { kind: 'day', key: `${through}:day` };
  if (left > 0 && left <= settings.reminderDays && !sent.includes(`${through}:before`)) return { kind: 'before', key: `${through}:before` };
  return null;
}

module.exports = {
  TYPES, typeByKey, typeByLabel, readFees, readSettings, DEFAULT_SETTINGS, today, addDays, addYear, daysBetween,
  periodEnd, joinPlan, renewalPlan, statusFor, reminderDue, dateOnly, toCents,
};
