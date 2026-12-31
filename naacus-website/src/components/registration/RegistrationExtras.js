import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  answerOf, chosenSessions, daysUntil, fieldId, formatMoney, itemQuantity, itemTotal, sessionProgress, slotsFor,
} from '../../data/registration2027';
import { StepHeading, formatDate, useErrorText } from './RegistrationSteps';
import { localDayShort, localTime, localeOf, otherLocalDay, venueMoment } from '../../utils/localTime';
import ItemStepper from './ItemStepper';

const focusRing = { outline: '3px solid var(--blue-500)', outlineOffset: '2px' };

const useStyles = makeStyles({
  lede: { fontSize: '17px', lineHeight: 1.55, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '20px'), '@media (max-width: 640px)': { fontSize: '15px', ...shorthands.margin('0', '0', '14px') } },
  peopleLabel: { fontSize: '14px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('0', '0', '8px') },
  // Laptops: one small chip per person with something to choose.
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('8px'),
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    listStyleType: 'none',
    '@media (max-width: 640px)': { display: 'none' },
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    minHeight: '44px',
    ...shorthands.padding('0', '14px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: '#ffffff',
    color: 'var(--ink-strong)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  chipOn: {
    backgroundColor: 'var(--blue-950)',
    ...shorthands.borderColor('var(--blue-950)'),
    color: '#ffffff',
    '@media (forced-colors: active)': { forcedColorAdjust: 'none', backgroundColor: 'Highlight', color: 'HighlightText' },
  },
  chipError: { ...shorthands.borderColor('var(--error)'), ...shorthands.borderWidth('2px') },
  chipMeta: { fontWeight: 400, fontSize: '13.5px', opacity: 0.8 },
  chipDone: { color: 'var(--leaf-700)', fontWeight: 600, opacity: 1 },
  chipDoneOn: { color: 'var(--sun-300)', '@media (forced-colors: active)': { color: 'HighlightText' } },
  // Phones: one list with previous / next buttons.
  picker: { display: 'none', alignItems: 'center', ...shorthands.gap('6px'), '@media (max-width: 640px)': { display: 'flex' } },
  pickerArrow: {
    width: '44px',
    height: '48px',
    flexShrink: 0,
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#ffffff',
    color: 'var(--blue-950)',
    fontSize: '20px',
    fontFamily: 'inherit',
    cursor: 'pointer',
    ':disabled': { color: 'var(--line-control)', ...shorthands.borderColor('var(--line)'), cursor: 'default' },
    ':focus-visible': focusRing,
  },
  pickerSelect: {
    flexGrow: 1,
    minWidth: 0,
    height: '48px',
    ...shorthands.padding('0', '10px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#ffffff',
    color: 'var(--ink-strong)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 600,
    ':focus-visible': focusRing,
  },
  pickerError: { ...shorthands.borderColor('var(--error)'), ...shorthands.borderWidth('2px') },
  quiet: { fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('8px', '0', '0') },
  done: { color: 'var(--leaf-700)', fontWeight: 600 },
  copy: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.gap('8px', '16px'),
    ...shorthands.padding('12px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.margin('0', '0', '16px'),
    fontSize: '15px',
    color: 'var(--ink-body)',
  },
  linkButton: {
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    ...shorthands.padding('10px', '0'),
    minHeight: '44px',
    color: 'var(--blue-700)',
    fontWeight: 700,
    fontSize: '15px',
    textDecorationLine: 'underline',
    cursor: 'pointer',
    fontFamily: 'inherit',
    ':focus-visible': focusRing,
  },
  // The days: one row of equal tabs, on phones too.
  days: {
    display: 'grid',
    gridAutoColumns: 'minmax(0, 1fr)',
    gridAutoFlow: 'column',
    ...shorthands.margin('16px', '0', '4px'),
    ...shorthands.padding('0'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('14px'),
    overflow: 'hidden',
    listStyleType: 'none',
  },
  dayItem: { display: 'flex', borderLeft: '1px solid var(--line)', ':first-child': { borderLeftStyle: 'none' } },
  day: {
    width: '100%',
    minHeight: '52px',
    ...shorthands.padding('6px', '4px'),
    ...shorthands.border('0'),
    backgroundColor: '#ffffff',
    color: 'var(--ink-strong)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    textAlign: 'center',
    ':focus-visible': { ...focusRing, outlineOffset: '-3px' },
  },
  dayOn: {
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    '@media (forced-colors: active)': { forcedColorAdjust: 'none', backgroundColor: 'Highlight', color: 'HighlightText' },
  },
  dayName: { display: 'block', fontWeight: 700, fontSize: '15px', '@media (max-width: 640px)': { fontSize: '14px' } },
  dayLong: { '@media (max-width: 640px)': { display: 'none' } },
  dayTiny: { display: 'none', '@media (max-width: 640px)': { display: 'inline' } },
  dayMeta: { display: 'block', fontSize: '13px', color: 'var(--ink-muted)', '@media (max-width: 640px)': { fontSize: '12px' } },
  dayMetaOn: { color: 'var(--sun-300)', fontWeight: 600, '@media (forced-colors: active)': { color: 'HighlightText' } },
  timeline: { ...shorthands.margin('0'), ...shorthands.padding('0'), listStyleType: 'none' },
  // Sessions for everyone need no action: one slim line each.
  everyone: {
    display: 'grid',
    gridTemplateColumns: '150px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '12px',
    minHeight: '38px',
    ...shorthands.padding('6px', '0'),
    boxSizing: 'border-box',
    borderBottom: '1px solid var(--line)',
    fontSize: '15px',
    color: 'var(--ink-muted)',
    '@media (max-width: 640px)': { gridTemplateColumns: '100px minmax(0, 1fr)', columnGap: '8px', fontSize: '14px' },
  },
  everyoneTitle: { fontWeight: 600, color: 'var(--ink-body)' },
  everyoneTag: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--leaf-700)',
    backgroundColor: 'var(--leaf-50)',
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('3px', '9px'),
    '@media (max-width: 640px)': { display: 'none' },
  },
  slot: { ...shorthands.padding('14px', '0', '6px') },
  fieldset: { ...shorthands.border('0'), ...shorthands.margin('0'), ...shorthands.padding('0'), minWidth: 0 },
  legend: { fontWeight: 700, fontSize: '15.5px', color: 'var(--ink-strong)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '8px') },
  legendNote: { fontWeight: 400, color: 'var(--ink-muted)' },
  options: { display: 'grid', ...shorthands.gap('8px') },
  option: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: '12px',
    alignItems: 'start',
    ...shorthands.padding('10px', '14px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-within': focusRing,
    '@media (max-width: 640px)': { ...shorthands.padding('9px', '12px') },
  },
  optionOn: { ...shorthands.borderColor('var(--blue-700)'), ...shorthands.borderWidth('2px'), backgroundColor: 'var(--blue-100)' },
  optionOff: { cursor: 'default', backgroundColor: 'var(--surface-paper)', color: 'var(--ink-muted)' },
  radio: { width: '20px', height: '20px', ...shorthands.margin('2px', '0', '0'), accentColor: 'var(--blue-700)', gridRow: '1 / span 2' },
  optionTitle: { gridColumn: 2, display: 'block', fontWeight: 700, fontSize: '15px', color: 'var(--ink-strong)' },
  optionMeta: { gridColumn: 2, display: 'block', fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('2px', '0', '0') },
  few: { color: 'var(--sun-800, #8a5a00)', fontWeight: 600 },
  full: { color: 'var(--error)', fontWeight: 600 },
  slotError: { fontSize: '14px', fontWeight: 600, color: 'var(--error)', ...shorthands.margin('0', '0', '8px') },
  panel: {
    ...shorthands.padding('20px', '22px'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.margin('0', '0', '16px'),
  },
  panelTitle: { fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('0', '0', '6px') },
  panelText: { fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-body)', ...shorthands.margin('0') },
  footnote: { fontSize: '14px', lineHeight: 1.6, color: 'var(--ink-muted)', ...shorthands.margin('16px', '0', '0') },

  // ---- items ----
  items: { ...shorthands.margin('32px', '0', '28px') },
  itemsHead: { display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', ...shorthands.gap('8px'), ...shorthands.margin('0', '0', '6px') },
  itemsTitle: { fontFamily: 'var(--font-serif)', fontSize: '22px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('0') },
  optional: { fontSize: '15px', color: 'var(--ink-muted)' },
  pickup: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    ...shorthands.gap('12px'),
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--leaf-100, #eef6ec)',
    ...shorthands.margin('12px', '0', '16px'),
    fontSize: '15px',
    lineHeight: 1.55,
    color: 'var(--ink-body)',
  },
  itemGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    ...shorthands.gap('12px'),
  },
  item: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
    ...shorthands.padding('18px'),
    ...shorthands.border('1px', 'solid', 'var(--line)'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: '#ffffff',
  },
  // With a photo: on top of the card, full width; on phones, an 84px square beside the name.
  itemWithPhoto: {
    '@media (max-width: 600px)': { display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', columnGap: '14px', rowGap: '8px', alignContent: 'start' },
  },
  itemFull: { '@media (max-width: 600px)': { gridColumn: '1 / -1' } },
  photoButton: {
    position: 'relative',
    display: 'block',
    width: 'calc(100% + 36px)',
    aspectRatio: '3 / 2',
    ...shorthands.margin('-18px', '-18px', '8px'),
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('15px', '15px', '0', '0'),
    ...shorthands.overflow('hidden'),
    backgroundColor: '#f1eee6',
    cursor: 'zoom-in',
    ':focus-visible': focusRing,
    '@media (max-width: 600px)': {
      width: '84px',
      height: '84px',
      aspectRatio: '1 / 1',
      ...shorthands.margin('0'),
      ...shorthands.borderRadius('12px'),
      gridRow: '1 / span 2',
    },
  },
  photo: { display: 'block', width: '100%', height: '100%', objectFit: 'cover' },
  photoOff: { opacity: 0.5, filter: 'grayscale(0.7)' },
  photoZoom: {
    position: 'absolute',
    right: '12px',
    bottom: '12px',
    width: '36px',
    height: '36px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.18)',
    color: 'var(--blue-950)',
    '@media (max-width: 600px)': { display: 'none' },
  },
  // The larger view: a native dialog, so Esc, focus and the page behind are handled by the browser.
  dialog: {
    width: 'min(760px, calc(100vw - 32px))',
    maxHeight: 'calc(100vh - 32px)',
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('18px'),
    ...shorthands.overflow('hidden'),
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.35)',
    '::backdrop': { backgroundColor: 'rgba(6, 16, 40, 0.78)' },
  },
  dialogFigure: { position: 'relative', ...shorthands.margin('0') },
  dialogImage: { display: 'block', width: '100%', aspectRatio: '3 / 2', maxHeight: 'calc(100vh - 120px)', objectFit: 'contain', backgroundColor: '#f1eee6' },
  dialogClose: {
    position: 'absolute',
    top: '12px',
    right: '12px',
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    boxShadow: '0 1px 6px rgba(0, 0, 0, 0.2)',
    color: 'var(--blue-950)',
    cursor: 'pointer',
    ':focus-visible': focusRing,
  },
  dialogCaption: {
    display: 'flex',
    justifyContent: 'space-between',
    ...shorthands.gap('16px'),
    ...shorthands.padding('16px', '22px'),
    fontWeight: 600,
    fontSize: '18px',
    color: 'var(--blue-950)',
  },
  itemTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', ...shorthands.gap('12px') },
  itemName: { fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)', ...shorthands.margin('0') },
  itemPrice: { fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)' },
  itemText: { fontSize: '14px', lineHeight: 1.55, color: 'var(--ink-muted)', ...shorthands.margin('0') },
  sizes: { display: 'flex', flexDirection: 'column', ...shorthands.border('0'), ...shorthands.padding('0'), ...shorthands.margin('4px', '0', '0'), minWidth: 0 },
  sizeLegend: { fontSize: '14px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '6px') },
  sizeRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    minHeight: '52px',
    ...shorthands.padding('0', '4px', '0', '8px'),
    borderTop: '1px solid var(--line-warm)',
    ':last-of-type': { borderBottom: '1px solid var(--line-warm)' },
  },
  sizeRowOn: { backgroundColor: 'var(--blue-100)', ...shorthands.borderRadius('10px'), borderTopColor: 'transparent' },
  sizeName: { fontWeight: 700, color: 'var(--ink-strong)' },
  itemFoot: { display: 'flex', flexDirection: 'column', ...shorthands.gap('2px'), marginTop: '4px' },
  footTotal: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', ...shorthands.gap('4px', '10px'), fontWeight: 700, fontSize: '15px', color: 'var(--blue-950)' },
  itemHave: { ...shorthands.borderColor('var(--blue-700)'), boxShadow: '0 0 0 1px var(--blue-700)' },
  added: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('4px'), fontSize: '13px', fontWeight: 700, color: 'var(--leaf-700, #2f6b2a)' },
  noteBlue: { backgroundColor: 'var(--blue-100)', color: 'var(--ink-body)', '& > svg': { color: 'var(--blue-700)' } },
  noteSun: { backgroundColor: 'var(--sun-50)', ...shorthands.border('1px', 'solid', '#e8df8a'), '& > svg': { color: 'var(--sun-800, #8a5a00)' } },
  noteGrey: { backgroundColor: 'var(--surface-paper)', ...shorthands.border('1px', 'solid', 'var(--line-warm)'), '& > svg': { color: 'var(--ink-muted)' } },
  stockRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('12px'), marginTop: 'auto' },
});

/**
 * A session time (Philadelphia clock time on `day`) in the visitor's own time zone. When that falls
 * on another calendar day for them, the weekday comes first: "Fri 1:00 AM".
 */
export const formatTime = (hhmm, language, day, shownDay = day) => {
  if (!hhmm || !day) return '';
  const moment = venueMoment(day, hhmm);
  const time = localTime(moment, language);
  if (!otherLocalDay(moment, shownDay)) return time;
  return `${new Intl.DateTimeFormat(localeOf(language), { weekday: 'short' }).format(moment)} ${time}`;
};

/** A session's end: an end at or before its start is after midnight, on the next day (8 PM–12 AM). */
export const formatEndTime = (start, end, language, day) => {
  if (!end || !day) return '';
  if (!start || end > start) return formatTime(end, language, day);
  const next = new Date(Date.UTC(...day.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) + 86400000).toISOString().slice(0, 10);
  return formatTime(end, language, next, day);
};

/** "Thu, Jul 29, 9:00 AM": a session's day and time, both in the visitor's own time zone. */
export const formatSessionMoment = (day, hhmm, language) => {
  const moment = venueMoment(day, hhmm);
  return moment ? `${localDayShort(moment, language)}, ${localTime(moment, language)}` : formatDayShort(day, language);
};

export const formatDayShort = (yyyyMmDd, language) => new Intl.DateTimeFormat(localeOf(language), {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
}).format(new Date(`${yyyyMmDd}T12:00:00Z`));

/** "Fri 30": the day tabs on phones. */
export const formatDayTiny = (yyyyMmDd, language) => {
  const date = new Date(`${yyyyMmDd}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat(localeOf(language), { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
  return `${weekday} ${date.getUTCDate()}`;
};

/** "10:00–11:15 AM" on one line, in the visitor's time zone. */
const timeRange = (row, language, day) => {
  const start = formatTime(row.start, language, day);
  const end = row.end ? formatEndTime(row.start, row.end, language, day) : '';
  if (!end) return start;
  // "6:30–7:00 AM": the period is written once when both times share it.
  const period = (x) => (x.match(/\s?[^\d\s:.]+\.?$/) || [''])[0];
  const same = period(start) && period(start) === period(end) && !/\s/.test(start.replace(period(start), ''));
  return `${same ? start.slice(0, -period(start).length) : start}–${end}`;
};

const title = (value, language) => (value && (value[language] || value.en)) || '';

function seatsText(t, session) {
  if (session.full) return session.waitingList ? t('registration2027.sessions.fullWaiting') : t('registration2027.sessions.full');
  if (session.fewLeft) return t('registration2027.sessions.fewLeft', { count: session.left });
  if (session.left !== null && session.left !== undefined) return t('registration2027.sessions.left', { count: session.left });
  return '';
}

/** Step 3: one answer per time slot for each person; "No session at this time" counts. */
export function SessionsStep({ catalog, draft, update, errors, headingRef, openIndex, setOpenIndex, focusDay }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  // Only people with something to choose are offered; children and infants get one quiet line.
  const choosers = draft.attendees.map((a, i) => i).filter((i) => slotsFor(catalog, draft.attendees[i], draft).length > 0);
  const opened = Math.min(openIndex, draft.attendees.length - 1);
  const index = choosers.length && !choosers.includes(opened) ? choosers[0] : opened;
  const person = draft.attendees[index];
  const slots = useMemo(() => slotsFor(catalog, person, draft), [catalog, person, draft]);
  const attendDays = draft.pass === 'day' ? draft.days : null;
  const days = useMemo(() => [...new Set((catalog.sessions || []).map((s) => s.day))]
    .filter((d) => !attendDays || attendDays.includes(d)).sort(), [catalog.sessions, attendDays]);
  const [day, setDay] = useState(() => slots.find((slot) => answerOf(person, slot) === null)?.day || days[0]);

  // An error elsewhere (summary link, server answer) opens the day of the first slot to fix.
  useEffect(() => {
    const first = Object.keys(errors).find((f) => f.startsWith(`attendees.${index}.slot.`));
    if (first) setDay(first.split('.')[3].slice(0, 10));
  }, [errors, index]);
  // An error link for another day: open that day so its field can take focus.
  useEffect(() => {
    if (focusDay?.day) setDay(focusDay.day);
  }, [focusDay]);

  const anySignUp = (catalog.sessions || []).some((s) => s.signUp);
  // A slot's error clears as soon as it has an answer; the summary updates on the next Continue.
  const openSlotError = (i, field) => {
    const slot = slotsFor(catalog, draft.attendees[i], draft).find((x) => x.id === field.split('.')[3]);
    return Boolean(slot && answerOf(draft.attendees[i], slot) === null);
  };
  const setAnswer = (slot, value) => {
    const attendees = draft.attendees.map((a, i) => (i === index ? { ...a, sessionAnswers: { ...a.sessionAnswers, [slot.id]: value } } : a));
    update({ attendees });
  };

  const name = (a) => a.firstName.trim() || t('registration2027.attendees.card', { n: draft.attendees.indexOf(a) + 1, type: t(`registration2027.types.${a.type}.name`) });
  const progressText = (a) => {
    const { answered, total } = sessionProgress(catalog, a, draft);
    if (!total) return a.type === 'child' ? t('registration2027.sessions.programme') : t('registration2027.sessions.nothing');
    return answered === total ? `✓ ${t('registration2027.sessions.progress', { answered, total })}` : t('registration2027.sessions.progress', { answered, total });
  };

  const pickerProgress = (a) => {
    const { answered, total } = sessionProgress(catalog, a, draft);
    return answered === total ? `✓ ${answered}/${total}` : t('registration2027.sessions.position', { n: answered, total });
  };
  const fullName = (a) => (a.firstName || a.lastName ? `${a.firstName} ${a.lastName}`.trim() : name(a));
  const hasErrorFor = (i) => Object.keys(errors).some((f) => f.startsWith(`attendees.${i}.slot.`) && openSlotError(i, f));
  const quietLine = draft.attendees
    .filter((a) => !slotsFor(catalog, a, draft).length)
    .map((a) => (a.type === 'child'
      ? t('registration2027.sessions.quietProgramme', { name: a.firstName.trim() || name(a) })
      : t('registration2027.sessions.quietNothing', { name: a.firstName.trim() || name(a), type: t(`registration2027.types.${a.type}.name`).toLocaleLowerCase(language) })))
    .join(' ');

  // "Copy Joseph's choices to Grace": an earlier person with the same slots and answers.
  const source = draft.attendees.slice(0, index).find((a) => {
    const theirs = slotsFor(catalog, a, draft);
    return theirs.length && theirs.length === slots.length && theirs.every((s, i) => s.id === slots[i].id)
      && theirs.some((s) => answerOf(a, s) !== null)
      && slots.some((slot) => answerOf(a, slot) !== null && answerOf(a, slot) !== answerOf(person, slot));
  });
  const copyFrom = () => {
    const sessionAnswers = { ...person.sessionAnswers };
    slots.forEach((slot) => { if (answerOf(source, slot) !== null) sessionAnswers[slot.id] = answerOf(source, slot); });
    update({ attendees: draft.attendees.map((a, i) => (i === index ? { ...a, sessionAnswers } : a)) });
  };

  const dayStatus = (d) => {
    const todo = slots.filter((slot) => slot.day === d && answerOf(person, slot) === null).length;
    if (!slots.some((slot) => slot.day === d)) return t('registration2027.sessions.everyone');
    return todo ? t('registration2027.sessions.toChoose', { count: todo }) : `✓ ${t('registration2027.sessions.dayDone')}`;
  };

  const everyone = (catalog.sessions || []).filter((s) => s.day === day && !s.signUp);
  const daySlots = slots.filter((slot) => slot.day === day);
  const rows = [
    ...everyone.map((s) => ({ key: `e${s.id}`, start: s.start, end: s.end, session: s })),
    ...daySlots.map((slot) => ({ key: slot.id, start: slot.start, end: slot.end, slot })),
  ].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <>
      <StepHeading ref={headingRef}>{t('registration2027.sessions.title')}</StepHeading>
      <p className={styles.lede}>{t('registration2027.sessions.lede')}</p>

      {!anySignUp ? (
        <div className={styles.panel}>
          <p className={styles.panelText}>{t('registration2027.sessions.noneToChoose')}</p>
        </div>
      ) : (
        <>
          {choosers.length > 0 && (
            <>
              <p className={styles.peopleLabel} id="reg-sessions-people">
                {t('registration2027.sessions.people')}
                <span className={styles.dayTiny}> · {t('registration2027.sessions.position', { n: choosers.indexOf(index) + 1, total: choosers.length })}</span>
              </p>
              <ul className={styles.chips} aria-labelledby="reg-sessions-people">
                {choosers.map((i) => {
                  const a = draft.attendees[i];
                  const { answered, total } = sessionProgress(catalog, a, draft);
                  const on = i === index;
                  return (
                    <li key={`${a.type}-${i}`}>
                      <button
                        type="button"
                        className={mergeClasses(styles.chip, on && styles.chipOn, hasErrorFor(i) && styles.chipError)}
                        aria-pressed={on}
                        aria-label={`${fullName(a)}, ${t(`registration2027.types.${a.type}.name`)}, ${progressText(a)}`}
                        onClick={() => setOpenIndex(i)}
                      >
                        {a.firstName.trim() || name(a)}
                        <span className={mergeClasses(styles.chipMeta, answered === total && styles.chipDone, answered === total && on && styles.chipDoneOn)}>
                          {answered === total ? `✓ ${answered}/${total}` : t('registration2027.sessions.position', { n: answered, total })}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className={styles.picker}>
                <button type="button" className={styles.pickerArrow} aria-label={t('registration2027.sessions.prevPerson')} disabled={choosers.indexOf(index) === 0} onClick={() => setOpenIndex(choosers[choosers.indexOf(index) - 1])}>
                  <span aria-hidden="true">‹</span>
                </button>
                <select
                  className={mergeClasses(styles.pickerSelect, hasErrorFor(index) && styles.pickerError)}
                  aria-labelledby="reg-sessions-people"
                  value={index}
                  onChange={(event) => setOpenIndex(Number(event.target.value))}
                >
                  {choosers.map((i) => (
                    <option key={i} value={i}>{`${fullName(draft.attendees[i])} · ${pickerProgress(draft.attendees[i])}`}</option>
                  ))}
                </select>
                <button type="button" className={styles.pickerArrow} aria-label={t('registration2027.sessions.nextPerson')} disabled={choosers.indexOf(index) === choosers.length - 1} onClick={() => setOpenIndex(choosers[choosers.indexOf(index) + 1])}>
                  <span aria-hidden="true">›</span>
                </button>
              </div>
              {quietLine && <p className={styles.quiet}>{quietLine}</p>}
            </>
          )}

          {!slots.length ? (
            <div className={styles.panel}>
              <h3 className={styles.panelTitle}>
                {person.type === 'child'
                  ? t('registration2027.sessions.childTitle', { name: name(person) })
                  : t('registration2027.sessions.nothingTitle', { name: name(person) })}
              </h3>
              <p className={styles.panelText}>
                {person.type === 'child' || person.type === 'infant' ? t('registration2027.sessions.childText') : t('registration2027.sessions.nothingText')}
              </p>
            </div>
          ) : (
            <>
              {source && (
                <div className={styles.copy}>
                  <span>{t('registration2027.sessions.copyNote', { from: name(source), to: name(person) })}</span>
                  <button type="button" className={styles.linkButton} onClick={copyFrom}>
                    {t('registration2027.sessions.copy', { from: name(source), to: name(person) })}
                  </button>
                </div>
              )}

              <ul className={styles.days} aria-label={t('registration2027.sessions.daysLabel')}>
                {days.map((d) => (
                  <li key={d} className={styles.dayItem}>
                    <button type="button" className={mergeClasses(styles.day, d === day && styles.dayOn)} aria-pressed={d === day} onClick={() => setDay(d)}>
                      <span className={styles.dayName}>
                        <span className={styles.dayLong}>{formatDayShort(d, language)}</span>
                        <span className={styles.dayTiny}>{formatDayTiny(d, language)}</span>
                      </span>
                      <span className={mergeClasses(styles.dayMeta, d === day && styles.dayMetaOn)}>{dayStatus(d)}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <ol className={styles.timeline} aria-label={formatDayShort(day, language)}>
                {rows.map((row) => (
                  row.session ? (
                    <li key={row.key} className={styles.everyone}>
                      <span>{timeRange(row, language, day)}</span>
                      <span>
                        <span className={styles.everyoneTitle}>{title(row.session.title, language)}</span>
                        {[row.session.speaker, row.session.room].filter(Boolean).map((x) => ` · ${x}`).join('')}
                      </span>
                      <span className={styles.everyoneTag}>{t('registration2027.sessions.everyone')}</span>
                    </li>
                  ) : (
                    <li key={row.key} className={styles.slot}>
                      <SlotChoice
                        slot={row.slot}
                        when={timeRange(row, language, day)}
                        person={person}
                        index={index}
                        language={language}
                        error={answerOf(person, row.slot) === null ? errors[`attendees.${index}.slot.${row.slot.id}`] : undefined}
                        serverErrors={errors}
                        errorText={errorText}
                        onChange={(value) => setAnswer(row.slot, value)}
                        styles={styles}
                        name={name(person)}
                      />
                    </li>
                  )
                ))}
              </ol>
            </>
          )}
          <p className={styles.footnote}>{t('registration2027.sessions.footnote')}</p>
        </>
      )}
    </>
  );
}

function SlotChoice({ slot, when, person, index, language, error, serverErrors, errorText, onChange, styles, name }) {
  const { t } = useTranslation();
  const answer = answerOf(person, slot);
  const groupName = `reg-slot-${index}-${slot.id}`;
  const errorId = `${groupName}-error`;
  const filledUp = slot.sessions.find((s) => serverErrors[`sessions.${s.id}`]);
  const field = `attendees.${index}.slot.${slot.id}`;
  // Error links focus this slot's first choice that can be taken (a full session without a
  // waiting list is disabled and can't take focus); "No session" when none can.
  const target = slot.sessions.findIndex((s) => !(s.full && !s.waitingList));
  const idOf = (i, s) => (i === target ? fieldId(field) : `${groupName}-${s.id}`);
  return (
    <fieldset className={styles.fieldset} aria-describedby={error || filledUp ? errorId : undefined}>
      <legend className={styles.legend}>
        {when} <span className={styles.legendNote}>· {t('registration2027.sessions.pick', { count: slot.sessions.length })}</span>
      </legend>
      {(error || filledUp) && (
        <p id={errorId} className={styles.slotError}>
          {filledUp
            ? t('registration2027.sessions.filledUp', { title: title(filledUp.title, language), name })
            : errorText(field, error)}
        </p>
      )}
      <div className={styles.options}>
        {slot.sessions.map((s, i) => {
          const disabled = s.full && !s.waitingList;
          const seats = seatsText(t, s);
          return (
            <label
              key={s.id}
              htmlFor={idOf(i, s)}
              className={mergeClasses(styles.option, answer === s.id && styles.optionOn, disabled && styles.optionOff)}
            >
              <input
                type="radio"
                className={styles.radio}
                name={groupName}
                id={idOf(i, s)}
                checked={answer === s.id}
                disabled={disabled}
                onChange={() => onChange(s.id)}
              />
              <span className={styles.optionTitle}>{title(s.title, language)}</span>
              <span className={styles.optionMeta}>
                {[s.speaker, s.room].filter(Boolean).join(' · ')}
                {seats && <>{(s.speaker || s.room) ? ' · ' : ''}<span className={s.full ? styles.full : s.fewLeft ? styles.few : undefined}>{seats}</span></>}
              </span>
            </label>
          );
        })}
        <label htmlFor={target === -1 ? fieldId(field) : `${groupName}-none`} className={mergeClasses(styles.option, answer === 'none' && styles.optionOn)}>
          <input type="radio" id={target === -1 ? fieldId(field) : `${groupName}-none`} className={styles.radio} name={groupName} checked={answer === 'none'} onChange={() => onChange('none')} />
          <span className={styles.optionTitle}>{t('registration2027.sessions.noSession')}</span>
        </label>
      </div>
    </fieldset>
  );
}

/** Review step: each person's sessions in one line. */
export function sessionsReviewLines(t, catalog, draft, language) {
  const shown = [];
  return draft.attendees.map((a, i) => {
    const { total } = sessionProgress(catalog, a, draft);
    const nameText = a.firstName || t('registration2027.attendees.card', { n: i + 1, type: t(`registration2027.types.${a.type}.name`) });
    if (!total) {
      return { key: i, name: nameText, text: a.type === 'child' ? t('registration2027.sessions.programmeLower') : t('registration2027.sessions.nothingLower') };
    }
    const chosen = chosenSessions(catalog, a, draft);
    const ids = chosen.map((s) => s.id).join(',');
    const same = shown.find((x) => x.ids === ids && ids);
    shown.push({ ids, name: nameText });
    if (same) return { key: i, name: nameText, text: t('registration2027.sessions.sameAs', { name: same.name }) };
    if (!chosen.length) return { key: i, name: nameText, text: t('registration2027.sessions.noneChosen') };
    const first = chosen.slice(0, 2).map((s) => `${title(s.title, language)} (${formatSessionMoment(s.day, s.start, language)})`).join(' · ');
    return { key: i, name: nameText, text: chosen.length > 2 ? `${first} · ${t('registration2027.sessions.more', { count: chosen.length - 2 })}` : first };
  });
}

/** Order summary lines for step 3: "Joseph · 3 of 4 chosen". */
export function sessionSummaryLines(t, catalog, draft) {
  return draft.attendees.map((a, i) => {
    const { answered, total } = sessionProgress(catalog, a, draft);
    let text;
    if (!total) text = a.type === 'child' ? t('registration2027.sessions.programme') : t('registration2027.sessions.nothing');
    else text = t('registration2027.sessions.progress', { answered, total });
    return { key: `s${i}`, name: a.firstName || t(`registration2027.types.${a.type}.name`), text };
  });
}

/** Review step: optional conference items, pre-ordered with the registration and picked up at check-in. */
export function ItemsSection({ catalog, draft, errors, cart }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const items = catalog.items || [];
  const dateText = (day) => formatDate(day, language);

  const end = catalog.itemsPreorderEndsOn;
  const daysLeft = end ? daysUntil(end) : null;
  // The date can pass while the form is open: show it closed until the catalog is read again.
  const closedOn = catalog.itemsClosedOn || (daysLeft !== null && daysLeft < 0 ? end : null);
  if (!items.length || (daysLeft !== null && daysLeft < 0)) {
    if (!closedOn) return null;
    return (
      <section className={styles.items} aria-labelledby="reg-items-title" id={fieldId('items')} tabIndex={-1}>
        <div className={styles.itemsHead}>
          <h3 className={styles.itemsTitle} id="reg-items-title">{t('registration2027.items.closedTitle')}</h3>
          <span className={styles.optional}>· {t('registration2027.items.closedTag')}</span>
        </div>
        <div className={mergeClasses(styles.pickup, styles.noteGrey)}>
          <CalendarIcon />
          <span><strong>{t('registration2027.items.closed', { date: dateText(closedOn) })}</strong> {t('registration2027.items.closedText')}</span>
        </div>
      </section>
    );
  }

  const money = (cents) => formatMoney(cents, catalog.currency, language);
  const itemErrors = Object.entries(errors).filter(([field]) => field.startsWith('items'));

  return (
    <section className={styles.items} aria-labelledby="reg-items-title" id={fieldId('items')} tabIndex={-1}>
      <div className={styles.itemsHead}>
        <h3 className={styles.itemsTitle} id="reg-items-title">{t('registration2027.items.title')}</h3>
        <span className={styles.optional}>· {t('registration2027.items.optional')}</span>
      </div>
      <p className={styles.itemText}>{t('registration2027.items.lede')}</p>
      {end && daysLeft !== null && daysLeft <= 7 && (
        <div className={mergeClasses(styles.pickup, styles.noteSun)}>
          <CalendarIcon />
          <span>
            <strong>{t('registration2027.items.lastDays')}</strong>{' '}
            {daysLeft <= 0 ? t('registration2027.items.lastDaysToday') : t('registration2027.items.lastDaysText', { date: dateText(end), count: daysLeft })}
          </span>
        </div>
      )}
      {end && (daysLeft === null || daysLeft > 7) && (
        <div className={mergeClasses(styles.pickup, styles.noteBlue)}>
          <CalendarIcon />
          <span><strong>{t('registration2027.items.preorderBy', { date: dateText(end) })}</strong> {t('registration2027.items.preorderByText')}</span>
        </div>
      )}
      <div className={styles.pickup}>
        <span aria-hidden="true">📦</span>
        <span><strong>{t('registration2027.items.pickupTitle')}</strong> {t('registration2027.items.pickupText')}</span>
      </div>
      {itemErrors.map(([field, code]) => (
        <p key={field} className={styles.slotError}>{errorText(field, code)}</p>
      ))}
      <div className={styles.itemGrid}>
        {items.map((item) => (
          <ItemCard key={item.id} item={item} language={language} money={money} draft={draft} cart={cart} styles={styles} />
        ))}
      </div>
    </section>
  );
}

function CalendarIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function AddedMark({ styles }) {
  const { t } = useTranslation();
  return (
    <span className={styles.added}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
      {t('registration2027.items.added')}
    </span>
  );
}

/** A photo at full size, closed with the button, Esc or a click outside it. */
function PhotoDialog({ src, name, price, onClose, styles }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-label={name}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}
    >
      <figure className={styles.dialogFigure}>
        <img className={styles.dialogImage} src={src} alt={name} />
        <button type="button" className={styles.dialogClose} onClick={() => ref.current.close()} aria-label={t('registration2027.items.closePhoto')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <figcaption className={styles.dialogCaption}><span>{name}</span><span>{price}</span></figcaption>
      </figure>
    </dialog>
  );
}

function ItemCard({ item, language, money, draft, cart, styles }) {
  const { t } = useTranslation();
  const name = title(item.title, language);
  const total = itemTotal(draft, item.id);
  const justAdded = cart.lastAdded && cart.lastAdded.startsWith(`${item.id}|`);
  const [enlarged, setEnlarged] = useState(false);
  const photoButton = useRef(null);
  const full = item.photo ? styles.itemFull : undefined;
  const inOrder = total > 0 && (
    <span className={styles.footTotal}>
      {t('registration2027.items.inOrderTotal', { count: total, total: money(total * item.priceCents) })}
      {justAdded && <AddedMark styles={styles} />}
    </span>
  );

  return (
    <article className={mergeClasses(styles.item, item.photo && styles.itemWithPhoto, total > 0 && styles.itemHave)} aria-label={name}>
      {item.photo && (
        <button type="button" ref={photoButton} className={styles.photoButton} onClick={() => setEnlarged(true)} aria-label={t('registration2027.items.enlargePhoto', { item: name })}>
          <img
            className={styles.photo}
            src={item.photo.small}
            srcSet={`${item.photo.small} 480w, ${item.photo.large} 1200w`}
            sizes="(max-width: 600px) 84px, 420px"
            alt=""
            loading="lazy"
          />
          <span className={styles.photoZoom} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
          </span>
        </button>
      )}
      {item.photo && enlarged && (
        <PhotoDialog
          src={item.photo.large}
          name={name}
          price={money(item.priceCents)}
          onClose={() => { setEnlarged(false); photoButton.current?.focus(); }}
          styles={styles}
        />
      )}
      <div className={styles.itemTop}>
        <h4 className={styles.itemName}>{name}</h4>
        <span className={styles.itemPrice}>{money(item.priceCents)}</span>
      </div>
      {title(item.description, language) && <p className={styles.itemText}>{title(item.description, language)}</p>}

      {item.options.length ? (
        <>
          <fieldset className={mergeClasses(styles.sizes, full)}>
            <legend className={styles.sizeLegend}>{t('registration2027.items.sizes')}</legend>
            {item.options.map((o) => {
              const n = itemQuantity(draft, item.id, o.value);
              return (
                <div key={o.value} className={mergeClasses(styles.sizeRow, n > 0 && styles.sizeRowOn)}>
                  <span className={styles.sizeName}>{o.value}</span>
                  <ItemStepper
                    count={n}
                    max={cart.canAdd(item.id, o.value)}
                    onChange={(q) => cart.setQuantity(item.id, o.value, q)}
                    fewerLabel={t('registration2027.items.fewerSize', { item: name, size: o.value })}
                    moreLabel={t('registration2027.items.moreSize', { item: name, size: o.value })}
                  />
                </div>
              );
            })}
          </fieldset>
          {inOrder && <div className={mergeClasses(styles.itemFoot, full)}>{inOrder}</div>}
        </>
      ) : (
        <div className={mergeClasses(styles.stockRow, full)}>
          <span>{inOrder}</span>
          <ItemStepper
            count={itemQuantity(draft, item.id, '')}
            max={cart.canAdd(item.id, '')}
            onChange={(q) => cart.setQuantity(item.id, '', q)}
            fewerLabel={t('registration2027.items.fewer', { item: name })}
            moreLabel={t('registration2027.items.more', { item: name })}
          />
        </div>
      )}
    </article>
  );
}
