import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  answerOf, chosenSessions, fieldId, formatMoney, sessionProgress, slotsFor,
} from '../../data/registration2027';
import { StepHeading, useErrorText } from './RegistrationSteps';

const focusRing = { outline: '3px solid var(--blue-500)', outlineOffset: '2px' };

const useStyles = makeStyles({
  lede: { fontSize: '17px', lineHeight: 1.55, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '24px') },
  people: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    ...shorthands.gap('10px'),
    ...shorthands.margin('0', '0', '16px'),
    ...shorthands.padding('0'),
    listStyleType: 'none',
  },
  personItem: { display: 'flex' },
  person: {
    width: '100%',
    height: '100%',
    minHeight: '64px',
    boxSizing: 'border-box',
    textAlign: 'left',
    ...shorthands.padding('12px', '14px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('14px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    fontFamily: 'inherit',
    ':focus-visible': focusRing,
  },
  personOn: { ...shorthands.borderColor('var(--blue-700)'), ...shorthands.borderWidth('2px'), backgroundColor: 'var(--blue-100)' },
  personError: { ...shorthands.borderColor('var(--error)') },
  personName: { display: 'block', fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)' },
  personMeta: { display: 'block', fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('2px', '0', '0') },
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
  days: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('8px'),
    ...shorthands.margin('0', '0', '20px'),
    ...shorthands.padding('0'),
    listStyleType: 'none',
  },
  day: {
    minHeight: '52px',
    ...shorthands.padding('8px', '16px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    fontFamily: 'inherit',
    textAlign: 'center',
    ':focus-visible': focusRing,
  },
  dayOn: { backgroundColor: 'var(--blue-950)', ...shorthands.borderColor('var(--blue-950)'), color: '#ffffff' },
  dayName: { display: 'block', fontWeight: 700, fontSize: '15px' },
  dayMeta: { display: 'block', fontSize: '13px' },
  timeline: { ...shorthands.margin('0'), ...shorthands.padding('0'), listStyleType: 'none' },
  row: {
    display: 'grid',
    gridTemplateColumns: '108px minmax(0, 1fr)',
    ...shorthands.gap('4px', '20px'),
    ...shorthands.padding('16px', '0'),
    borderTop: '1px solid var(--line)',
    '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  time: { fontWeight: 700, fontSize: '15px', color: 'var(--ink-strong)' },
  timeEnd: { display: 'block', fontWeight: 400, fontSize: '14px', color: 'var(--ink-muted)' },
  everyoneTitle: { fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)', ...shorthands.margin('0') },
  muted: { fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('2px', '0', '0') },
  fieldset: { ...shorthands.border('0'), ...shorthands.margin('0'), ...shorthands.padding('0'), minWidth: 0 },
  legend: { fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '10px') },
  options: { display: 'grid', ...shorthands.gap('8px') },
  option: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: '12px',
    alignItems: 'start',
    ...shorthands.padding('12px', '14px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-within': focusRing,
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
  sizes: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px'), ...shorthands.border('0'), ...shorthands.padding('0'), ...shorthands.margin('0'), minWidth: 0 },
  sizeLegend: { fontSize: '14px', fontWeight: 600, color: 'var(--ink-body)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '6px') },
  size: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '48px',
    minHeight: '44px',
    ...shorthands.padding('0', '10px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('10px'),
    fontWeight: 700,
    cursor: 'pointer',
    ':focus-within': focusRing,
  },
  sizeOn: { backgroundColor: 'var(--blue-950)', ...shorthands.borderColor('var(--blue-950)'), color: '#ffffff' },
  sizeOff: { color: 'var(--line-control)', textDecorationLine: 'line-through', cursor: 'default' },
  sizeInput: { position: 'absolute', opacity: 0, width: '1px', height: '1px' },
  addButton: {
    alignSelf: 'flex-start',
    minHeight: '44px',
    ...shorthands.padding('0', '18px'),
    ...shorthands.border('1.5px', 'solid', 'var(--blue-950)'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: '#ffffff',
    color: 'var(--blue-950)',
    fontWeight: 700,
    fontSize: '15px',
    cursor: 'pointer',
    fontFamily: 'inherit',
    ':disabled': { ...shorthands.borderColor('var(--line)'), color: 'var(--line-control)', cursor: 'default' },
    ':focus-visible': focusRing,
  },
  inOrder: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', ...shorthands.gap('4px', '10px'), fontSize: '14px', color: 'var(--ink-body)' },
  stepper: { display: 'flex', alignItems: 'center', ...shorthands.gap('12px') },
  stepButton: {
    width: '44px',
    height: '44px',
    ...shorthands.borderRadius('50%'),
    ...shorthands.border('1.5px', 'solid', 'var(--blue-950)'),
    backgroundColor: '#ffffff',
    color: 'var(--blue-700)',
    fontSize: '20px',
    lineHeight: 1,
    cursor: 'pointer',
    ':disabled': { ...shorthands.borderColor('var(--line)'), color: 'var(--line-control)', cursor: 'default' },
    ':focus-visible': focusRing,
  },
  count: { minWidth: '20px', textAlign: 'center', fontSize: '18px', fontWeight: 700, color: 'var(--ink-strong)' },
  stockRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('12px'), marginTop: 'auto' },
});

const localeOf = (language) => (language.startsWith('fr') ? 'fr-CA' : 'en-US');

export const formatTime = (hhmm, language) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return new Intl.DateTimeFormat(localeOf(language), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2027, 0, 1, h, m)));
};

export const formatDayShort = (yyyyMmDd, language) => new Intl.DateTimeFormat(localeOf(language), {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
}).format(new Date(`${yyyyMmDd}T12:00:00Z`));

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
  const index = Math.min(openIndex, draft.attendees.length - 1);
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
          <ul className={styles.people} aria-label={t('registration2027.sessions.people')}>
            {draft.attendees.map((a, i) => {
              const hasError = Object.keys(errors).some((f) => f.startsWith(`attendees.${i}.slot.`) && openSlotError(i, f));
              return (
                <li key={`${a.type}-${i}`} className={styles.personItem}>
                  <button
                    type="button"
                    className={mergeClasses(styles.person, i === index && styles.personOn, hasError && styles.personError)}
                    aria-pressed={i === index}
                    onClick={() => setOpenIndex(i)}
                  >
                    <span className={styles.personName}>{a.firstName || a.lastName ? `${a.firstName} ${a.lastName}`.trim() : name(a)}</span>
                    <span className={styles.personMeta}>{t(`registration2027.types.${a.type}.name`)} · {progressText(a)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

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
                  <li key={d}>
                    <button type="button" className={mergeClasses(styles.day, d === day && styles.dayOn)} aria-pressed={d === day} onClick={() => setDay(d)}>
                      <span className={styles.dayName}>{formatDayShort(d, language)}</span>
                      <span className={styles.dayMeta}>{dayStatus(d)}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <ol className={styles.timeline} aria-label={formatDayShort(day, language)}>
                {rows.map((row) => (
                  <li key={row.key} className={styles.row}>
                    <div className={styles.time}>
                      {formatTime(row.start, language)}
                      {row.end && <span className={styles.timeEnd}>{t('registration2027.sessions.until', { time: formatTime(row.end, language) })}</span>}
                    </div>
                    {row.session ? (
                      <div>
                        <p className={styles.everyoneTitle}>{title(row.session.title, language)}</p>
                        <p className={styles.muted}>
                          {[row.session.speaker, row.session.room].filter(Boolean).join(' · ')}
                          {(row.session.speaker || row.session.room) ? ' · ' : ''}
                          {t('registration2027.sessions.noSignUp')}
                        </p>
                      </div>
                    ) : (
                      <SlotChoice
                        slot={row.slot}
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
                    )}
                  </li>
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

function SlotChoice({ slot, person, index, language, error, serverErrors, errorText, onChange, styles, name }) {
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
      <legend className={styles.legend}>{t('registration2027.sessions.chooseOne', { count: slot.sessions.length })}</legend>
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
    const first = chosen.slice(0, 2).map((s) => `${title(s.title, language)} (${formatDayShort(s.day, language)}, ${formatTime(s.start, language)})`).join(' · ');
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

/** Review step: optional conference items, paid with the registration and picked up at check-in. */
export function ItemsSection({ catalog, draft, update, errors }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const items = catalog.items || [];
  if (!items.length) return null;

  const lines = draft.items || [];
  const quantityOf = (id, option = '') => lines.filter((l) => l.id === id && (l.option || '') === option).reduce((s, l) => s + l.quantity, 0);
  const totalOf = (id) => lines.filter((l) => l.id === id).reduce((s, l) => s + l.quantity, 0);
  const setQuantity = (id, option, quantity) => {
    const rest = lines.filter((l) => !(l.id === id && (l.option || '') === (option || '')));
    update({ items: quantity > 0 ? [...rest, { id, option: option || '', quantity }] : rest });
  };
  const money = (cents) => formatMoney(cents, catalog.currency, language);
  const itemErrors = Object.entries(errors).filter(([field]) => field.startsWith('items'));

  return (
    <section className={styles.items} aria-labelledby="reg-items-title" id={fieldId('items')} tabIndex={-1}>
      <div className={styles.itemsHead}>
        <h3 className={styles.itemsTitle} id="reg-items-title">{t('registration2027.items.title')}</h3>
        <span className={styles.optional}>· {t('registration2027.items.optional')}</span>
      </div>
      <p className={styles.itemText}>{t('registration2027.items.lede')}</p>
      <div className={styles.pickup}>
        <span aria-hidden="true">📦</span>
        <span><strong>{t('registration2027.items.pickupTitle')}</strong> {t('registration2027.items.pickupText')}</span>
      </div>
      {itemErrors.map(([field, code]) => (
        <p key={field} className={styles.slotError}>{errorText(field, code)}</p>
      ))}
      <div className={styles.itemGrid}>
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            language={language}
            money={money}
            quantityOf={quantityOf}
            totalOf={totalOf}
            setQuantity={setQuantity}
            styles={styles}
          />
        ))}
      </div>
    </section>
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

function ItemCard({ item, language, money, quantityOf, totalOf, setQuantity, styles }) {
  const { t } = useTranslation();
  const firstOpen = item.options.find((o) => !o.soldOut)?.value || '';
  const [size, setSize] = useState(firstOpen);
  const name = title(item.title, language);
  const room = item.maxPerOrder - totalOf(item.id);
  const chosen = item.options.find((o) => o.value === size);
  const sizeLeft = chosen?.left;
  const canAddSize = chosen && !chosen.soldOut && room > 0 && (sizeLeft === null || sizeLeft === undefined || quantityOf(item.id, size) < sizeLeft);
  const inOrder = item.options.filter((o) => quantityOf(item.id, o.value) > 0);
  const count = quantityOf(item.id, '');
  const canAdd = !item.soldOut && room > 0 && (item.left === null || item.left === undefined || count < item.left);
  const [enlarged, setEnlarged] = useState(false);
  const photoButton = useRef(null);
  const full = item.photo ? styles.itemFull : undefined;

  return (
    <article className={mergeClasses(styles.item, item.photo && styles.itemWithPhoto)} aria-label={name}>
      {item.photo && (
        <button type="button" ref={photoButton} className={styles.photoButton} onClick={() => setEnlarged(true)} aria-label={t('registration2027.items.enlargePhoto', { item: name })}>
          <img
            className={mergeClasses(styles.photo, item.soldOut && styles.photoOff)}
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
            <legend className={styles.sizeLegend}>{t('registration2027.items.size')}</legend>
            {item.options.map((o) => (
              <label key={o.value} className={mergeClasses(styles.size, size === o.value && styles.sizeOn, o.soldOut && styles.sizeOff)}>
                <input
                  type="radio"
                  className={styles.sizeInput}
                  name={`reg-item-${item.id}`}
                  checked={size === o.value}
                  disabled={o.soldOut}
                  onChange={() => setSize(o.value)}
                  aria-label={o.soldOut ? `${o.value}, ${t('registration2027.items.soldOut')}` : o.value}
                />
                {o.value}
              </label>
            ))}
          </fieldset>
          {chosen?.left ? <p className={mergeClasses(styles.itemText, styles.few, full)}>{t('registration2027.items.onlyLeftIn', { count: chosen.left, size })}</p> : null}
          {item.soldOut ? (
            <p className={mergeClasses(styles.itemText, styles.full, full)}>{t('registration2027.items.soldOut')}</p>
          ) : (
            <button type="button" className={mergeClasses(styles.addButton, full)} disabled={!canAddSize} onClick={() => setQuantity(item.id, size, quantityOf(item.id, size) + 1)}>
              {t('registration2027.items.addSize', { size })}
            </button>
          )}
          {inOrder.length > 0 && (
            <div className={mergeClasses(styles.inOrder, full)} role="status">
              <span>{t('registration2027.items.inOrder')} {inOrder.map((o) => `${quantityOf(item.id, o.value)} × ${o.value}`).join(', ')}</span>
              {inOrder.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={styles.linkButton}
                  onClick={() => setQuantity(item.id, o.value, quantityOf(item.id, o.value) - 1)}
                  aria-label={t('registration2027.items.removeOneLabel', { item: name, size: o.value })}
                >
                  {t('registration2027.items.removeOne', { size: o.value })}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className={mergeClasses(styles.stockRow, full)}>
          <span className={mergeClasses(styles.itemText, item.soldOut ? styles.full : item.left ? styles.few : undefined)}>
            {item.soldOut ? t('registration2027.items.soldOut') : item.left ? t('registration2027.items.onlyLeft', { count: item.left }) : t('registration2027.items.inStock')}
          </span>
          <div className={styles.stepper}>
            <button type="button" className={styles.stepButton} aria-label={t('registration2027.items.fewer', { item: name })} disabled={count === 0} onClick={() => setQuantity(item.id, '', count - 1)}>−</button>
            <span className={styles.count} aria-live="polite">{count}</span>
            <button type="button" className={styles.stepButton} aria-label={t('registration2027.items.more', { item: name })} disabled={!canAdd} onClick={() => setQuantity(item.id, '', count + 1)}>+</button>
          </div>
        </div>
      )}
    </article>
  );
}

