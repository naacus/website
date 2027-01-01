import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Field } from '../ui';
import {
  DIETARY, LIMITS, fieldId, formatMoney, ticketCount,
} from '../../data/registration2027';
import { WithEmail } from './RegistrationParts';
import { COMMUNITY_CODES, COMMUNITY_OTHER, COMMUNITY_PREFER_NOT } from '../../data/communities2027';
// eslint-disable-next-line import/no-cycle
import { ItemsSection, sessionsReviewLines } from './RegistrationExtras';

const focusRing = { outline: '3px solid var(--blue-500)', outlineOffset: '2px' };

const useStyles = makeStyles({
  h2: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: 'clamp(26px, 3vw, 30px)',
    color: 'var(--blue-950)',
    ...shorthands.margin('0', '0', '8px'),
    ':focus': { outlineStyle: 'none' },
    ':focus-visible': focusRing,
  },
  lede: { fontSize: '17px', lineHeight: 1.55, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '24px') },
  fieldset: { ...shorthands.border('0'), ...shorthands.margin('0', '0', '24px'), ...shorthands.padding('0'), minWidth: 0 },
  legend: { fontSize: '16px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '10px') },


  radio: { width: '20px', height: '20px', ...shorthands.margin('2px', '0', '0'), accentColor: 'var(--blue-700)', flexShrink: 0, gridRow: '1 / span 2' },
  dayList: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px', '20px') },

  ticketBox: {
    ...shorthands.border('1px', 'solid', 'var(--line)'),
    ...shorthands.borderRadius('16px'),
    overflow: 'hidden',
    ...shorthands.margin('0', '0', '20px'),
  },

  ticketHeadRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    ...shorthands.gap('8px', '16px'),
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.padding('8px', '8px', '8px', '20px'),
    borderBottom: '1px solid var(--line)',
    '@media (max-width: 640px)': { ...shorthands.padding('10px', '12px') },
  },
  ticketHeadTitle: { ...shorthands.margin('0'), fontSize: '16px', fontWeight: 700, color: 'var(--ink-strong)' },
  // Full conference / Day pass, as a two-option switch in the header of the ticket box.
  passSwitch: {
    ...shorthands.border('0'),
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    minWidth: 0,
    '@media (max-width: 640px)': { flexBasis: '100%' },
  },
  passSwitchTrack: {
    display: 'inline-flex',
    ...shorthands.padding('3px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: '#ffffff',
    '@media (max-width: 640px)': { display: 'flex' },
  },
  passOption: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...shorthands.gap('6px'),
    minHeight: '40px',
    ...shorthands.padding('0', '16px'),
    ...shorthands.borderRadius('999px'),
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--ink-body)',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    ':focus-within': focusRing,
    '@media (max-width: 640px)': { flexGrow: 1, flexBasis: 0, ...shorthands.padding('0', '8px') },
  },
  passOptionOn: {
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    // High Contrast drops the fill, so the selected pass keeps system highlight colors and a border.
    '@media (forced-colors: active)': {
      forcedColorAdjust: 'none',
      backgroundColor: 'Highlight',
      color: 'HighlightText',
      ...shorthands.outline('2px', 'solid', 'HighlightText'),
    },
  },
  passInput: { position: 'absolute', opacity: 0, width: '1px', height: '1px', ...shorthands.margin('0'), pointerEvents: 'none' },
  passHint: { fontWeight: 400, fontSize: '13px', opacity: 0.85, '@media (max-width: 640px)': { display: 'none' } },
  daysInBox: { ...shorthands.padding('12px', '20px', '4px'), borderBottom: '1px solid var(--line)', '@media (max-width: 640px)': { ...shorthands.padding('10px', '14px', '2px') } },
  daysFieldset: { ...shorthands.margin('0') },
  ledeTickets: { '@media (max-width: 640px)': { display: 'none' } },
  ticketRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto auto',
    alignItems: 'center',
    ...shorthands.gap('8px', '20px'),
    ...shorthands.padding('14px', '20px'),
    borderBottom: '1px solid var(--line)',
    ':last-child': { borderBottomStyle: 'none' },
    // Phones keep name, price and counter on one line, so more rows fit on the first screen.
    '@media (max-width: 640px)': { columnGap: '10px', ...shorthands.padding('12px', '12px', '12px', '14px') },
    // Very narrow screens put the price under the name.
    '@media (max-width: 359px)': {
      gridTemplateColumns: 'minmax(0, 1fr) auto',
      gridTemplateAreas: '"info counter" "price counter"',
      rowGap: '4px',
    },
  },
  typeInfo: { '@media (max-width: 359px)': { gridArea: 'info' } },
  typeName: { display: 'block', fontWeight: 700, fontSize: '16px', color: 'var(--ink-strong)' },
  typeWho: { display: 'block', fontSize: '14px', color: 'var(--ink-muted)' },
  price: {
    fontWeight: 700,
    fontSize: '16px',
    color: 'var(--ink-strong)',
    textAlign: 'right',
    '@media (max-width: 640px)': { fontSize: '15px' },
    '@media (max-width: 359px)': { gridArea: 'price', textAlign: 'left', fontWeight: 500, color: 'var(--ink-body)' },
  },
  counter: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    '@media (max-width: 640px)': { columnGap: '8px' },
    '@media (max-width: 359px)': { gridArea: 'counter' },
  },
  step: {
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
  note: { fontSize: '14px', lineHeight: 1.6, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '8px') },
  // Same look as the "Pick up at check-in" note beside the items on the last step.
  itemsHint: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    ...shorthands.gap('12px'),
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--leaf-100, #eef6ec)',
    ...shorthands.margin('16px', '0', '8px'),
    fontSize: '15px',
    lineHeight: 1.55,
    color: 'var(--ink-body)',
  },
  notice: { fontSize: '14px', fontWeight: 600, color: 'var(--leaf-700)', ...shorthands.margin('0', '0', '8px') },
  fieldError: { fontSize: '14px', fontWeight: 600, color: 'var(--error)', ...shorthands.margin('0', '0', '12px') },

  card: {
    ...shorthands.border('1px', 'solid', 'var(--line)'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.padding('22px', '24px'),
    ...shorthands.margin('0', '0', '16px'),
    backgroundColor: '#ffffff',
    '@media (max-width: 640px)': { ...shorthands.padding('18px', '16px') },
  },
  cardOpen: { ...shorthands.borderColor('var(--blue-700)'), ...shorthands.borderWidth('2px') },
  cardHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', ...shorthands.gap('12px'), ...shorthands.margin('0', '0', '16px') },
  cardTitle: { fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('0') },
  cardPass: { fontSize: '14px', color: 'var(--ink-muted)' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('16px', '20px'),
    '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  full: { gridColumn: '1 / -1' },
  closed: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
    ...shorthands.padding('16px', '20px'),
  },
  dot: {
    width: '28px',
    height: '28px',
    flexShrink: 0,
    ...shorthands.borderRadius('50%'),
    ...shorthands.border('1.5px', 'dashed', 'var(--line-control)'),
    display: 'grid',
    placeItems: 'center',
    fontSize: '14px',
    color: '#ffffff',
  },
  dotDone: { backgroundColor: 'var(--leaf-500)', ...shorthands.borderStyle('solid'), ...shorthands.borderColor('var(--leaf-500)') },
  closedText: { flexGrow: 1, minWidth: 0, fontSize: '14px', color: 'var(--ink-muted)' },
  closedName: { display: 'block', fontSize: '15px', fontWeight: 700, color: 'var(--ink-strong)' },
  pill: {
    minHeight: '44px',
    ...shorthands.padding('0', '18px'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    backgroundColor: '#ffffff',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: '15px',
    cursor: 'pointer',
    flexShrink: 0,
    ':focus-visible': focusRing,
  },
  guardian: { fontSize: '14px', color: 'var(--ink-muted)', ...shorthands.margin('16px', '0', '0') },
  sectionTitle: { fontSize: '18px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('8px', '0', '4px') },
  sectionLede: { fontSize: '15px', color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '12px') },
  inlineRadios: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('8px', '24px') },
  inlineRadio: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('10px'), minHeight: '44px', fontSize: '16px', color: 'var(--ink-body)', cursor: 'pointer' },
  divider: { borderTop: '1px solid var(--line)', ...shorthands.margin('24px', '0') },

  review: { ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'), ...shorthands.margin('0', '0', '24px') },
  reviewSection: { ...shorthands.padding('20px', '22px'), borderBottom: '1px solid var(--line)', ':last-child': { borderBottomStyle: 'none' } },
  reviewHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.margin('0', '0', '10px') },
  reviewTitle: { fontSize: '17px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('0') },
  editLink: {
    minHeight: '44px',
    ...shorthands.padding('0', '4px'),
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: '16px',
    fontWeight: 700,
    cursor: 'pointer',
    ':hover': { textDecorationLine: 'underline' },
    ':focus-visible': focusRing,
  },
  reviewText: { fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-body)', ...shorthands.margin('0', '0', '4px') },
  reviewMuted: { fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)', ...shorthands.margin('0') },
  strong: { fontWeight: 700, color: 'var(--ink-strong)' },
  promo: { maxWidth: '320px' },
});

/** Error message for a field and code. */
export function useErrorText() {
  const { t } = useTranslation();
  return (field, code) => {
    const k = (key, values) => t(`registration2027.errors.${key}`, values);
    if (field === 'tickets') {
      if (code === 'guardian_required') return k('guardian_required');
      if (code === 'too_many') return k('too_many', { max: 20, email: 'info@naacus.org' });
      return k('tickets');
    }
    if (field === 'days') return k('days');
    if (field === 'photoConsent') return k('photo');
    if (field === 'termsAccepted') return k('terms');
    if (field === 'promoCode') return code === 'unknown' ? k('promo_unknown') : k('invalid');
    if (code === 'choose_session') return k('choose_session');
    if (code === 'session_full') return k('session_full');
    if (code === 'same_time') return k('same_time');
    if (field.startsWith('items')) {
      if (code === 'too_many') return k('item_too_many');
      if (code === 'option_required') return k('item_option');
      if (code === 'not_offered') return k('item_not_offered');
    }
    if (code === 'not_offered') return k('not_offered');
    if (code === 'same_as_payer') return k('same_as_payer');
    if (code === 'too_long') return k('too_long');
    if (code === 'invalid' && /email$/i.test(field)) return k('email');
    if (code === 'invalid' && /phone$/i.test(field)) return k('phone');
    if (code === 'required') return k('required');
    return k('invalid');
  };
}

export const StepHeading = React.forwardRef(function StepHeading({ children }, ref) {
  const styles = useStyles();
  return <h2 ref={ref} tabIndex={-1} className={styles.h2}>{children}</h2>;
});

function Counter({ type, value, canAdd, onChange }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const name = t(`registration2027.types.${type}.name`);
  return (
    <div className={styles.counter}>
      <button type="button" className={styles.step} aria-label={t('registration2027.tickets.fewer', { type: name })} disabled={value === 0} onClick={() => onChange(value - 1)}>
        <span aria-hidden="true">−</span>
      </button>
      <span className={styles.count} aria-live="polite" aria-atomic="true">
        <span className="visually-hidden">{name}: </span>
        {value}
      </span>
      <button type="button" className={styles.step} aria-label={t('registration2027.tickets.more', { type: name })} disabled={!canAdd} onClick={() => onChange(value + 1)}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

const formatDay = (yyyyMmDd, language) => new Intl.DateTimeFormat(language.startsWith('fr') ? 'fr-CA' : 'en-US', {
  weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
}).format(new Date(`${yyyyMmDd}T12:00:00Z`));

export const formatDate = (yyyyMmDd, language) => new Intl.DateTimeFormat(language.startsWith('fr') ? 'fr-CA' : 'en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${yyyyMmDd}T12:00:00Z`));

export function TicketsStep({ catalog, draft, update, errors, headingRef }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const language = i18n.language || 'en';
  const count = ticketCount(draft.tickets);
  const max = catalog.maxTickets || 20;
  const types = catalog.types.filter((type) => type.free || type.prices[draft.pass] != null);
  // The first three items that can still be bought, named in the note that points to the last step.
  const lang = language.startsWith('fr') ? 'fr' : 'en';
  const names = (catalog.items || []).slice(0, 3).map((item) => item.title?.[lang] || item.title?.en).filter(Boolean);
  const itemNames = names.length > 1
    ? `${names.slice(0, -1).join(', ')} ${t('registration2027.tickets.itemsHintAnd')} ${names[names.length - 1]}`
    : names.join('');

  const setPass = (pass) => {
    const offered = new Set(catalog.types.filter((type) => type.free || type.prices[pass] != null).map((type) => type.id));
    const tickets = Object.fromEntries(Object.entries(draft.tickets).filter(([id]) => offered.has(id)));
    update({ pass, tickets, days: pass === 'day' ? draft.days : [] });
  };

  return (
    <>
      <StepHeading ref={headingRef}>{t('registration2027.tickets.title')}</StepHeading>
      <p className={mergeClasses(styles.lede, styles.ledeTickets)}>{t('registration2027.tickets.lede')}</p>

      <section className={styles.ticketBox} id={fieldId('tickets')} tabIndex={-1} aria-labelledby="reg-who" aria-describedby={errors.tickets ? 'reg-tickets-error' : undefined}>
        <div className={styles.ticketHeadRow}>
          <h3 id="reg-who" className={styles.ticketHeadTitle}>{t('registration2027.tickets.who')}</h3>
          {catalog.passes.length > 1 && (
            <fieldset className={styles.passSwitch}>
              <legend className="visually-hidden">{t('registration2027.tickets.pass')}</legend>
              <div className={styles.passSwitchTrack}>
                {catalog.passes.map((pass) => (
                  <label key={pass} htmlFor={`reg-pass-${pass}`} className={mergeClasses(styles.passOption, draft.pass === pass && styles.passOptionOn)}>
                    <input id={`reg-pass-${pass}`} type="radio" name="reg-pass" className={styles.passInput} checked={draft.pass === pass} onChange={() => setPass(pass)} />
                    {t(`registration2027.tickets.${pass}`)}
                    {t(`registration2027.tickets.${pass}Short`, { defaultValue: '' }) && (
                      <span className={styles.passHint}>{t(`registration2027.tickets.${pass}Short`)}</span>
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        {draft.pass === 'day' && (
          <div className={styles.daysInBox}>
            <fieldset className={mergeClasses(styles.fieldset, styles.daysFieldset)} id={fieldId('days')} tabIndex={-1} aria-describedby={errors.days ? 'reg-days-error' : undefined}>
              <legend className={styles.legend}>{t('registration2027.tickets.days')}</legend>
              {errors.days && <p id="reg-days-error" className={styles.fieldError}>{errorText('days', errors.days)}</p>}
              <div className={styles.dayList}>
                {catalog.dayPassDays.map((day) => (
                  <label key={day} className={styles.inlineRadio}>
                    <input
                      type="checkbox"
                      className={styles.radio}
                      checked={draft.days.includes(day)}
                      onChange={(event) => update({ days: event.target.checked ? [...draft.days, day].sort() : draft.days.filter((d) => d !== day) })}
                    />
                    {formatDay(day, language)}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {types.map((type) => {
          const value = draft.tickets[type.id] || 0;
          const amount = type.free ? 0 : type.prices[draft.pass];
          return (
            <div key={type.id} className={styles.ticketRow}>
              <span className={styles.typeInfo}>
                <span className={styles.typeName}>{t(`registration2027.types.${type.id}.name`)}</span>
                <span className={styles.typeWho}>{type.who?.[language.startsWith('fr') ? 'fr' : 'en'] || t(`registration2027.types.${type.id}.who`)}</span>
              </span>
              <span className={styles.price}>{amount ? formatMoney(amount, catalog.currency, language) : t('registration2027.tickets.free')}</span>
              <Counter
                type={type.id}
                value={value}
                canAdd={count < max}
                onChange={(next) => update({ tickets: { ...draft.tickets, [type.id]: Math.max(0, next) } })}
              />
            </div>
          );
        })}
      </section>
      {errors.tickets && <p id="reg-tickets-error" className={styles.fieldError}>{errorText('tickets', errors.tickets)}</p>}
      {catalog.earlyBirdEndsOn && <p className={styles.notice}>{t('registration2027.tickets.earlyBird', { date: formatDate(catalog.earlyBirdEndsOn, language) })}</p>}
      {catalog.fewPlacesLeft && <p className={styles.notice}>{t('registration2027.tickets.fewLeft')}</p>}
      <p className={styles.note}><WithEmail i18nKey="registration2027.tickets.note" values={{ max }} /></p>
      {itemNames.length > 0 && (
        <p className={styles.itemsHint}>
          <span aria-hidden="true">📦</span>
          <span>
            {t('registration2027.tickets.itemsHint', { items: itemNames })}
            {catalog.itemsPreorderEndsOn && ` ${t('registration2027.items.preorderBy', { date: formatDate(catalog.itemsPreorderEndsOn, language) })}`}
          </span>
        </p>
      )}
    </>
  );
}

function AttendeeFields({ attendee, index, adult, errors, onChange, errorText, isFirstAdult, payerAttending, onAttending }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const f = (name) => `attendees.${index}.${name}`;
  // Countries sorted by their name in the visitor's language, then "Other" and "Prefer not to say".
  const communityOptions = [
    { value: '', label: t('registration2027.attendees.communityChoose') },
    ...COMMUNITY_CODES
      .map((code) => ({ value: code, label: t(`registration2027.communities.${code}`) }))
      .sort((a, b) => a.label.localeCompare(b.label, i18n.language)),
    { value: COMMUNITY_OTHER, label: t('registration2027.attendees.communityOther') },
    { value: COMMUNITY_PREFER_NOT, label: t('registration2027.attendees.communityPreferNot') },
  ];
  const fieldProps = (name, extra = {}) => ({
    id: fieldId(f(name)),
    value: attendee[name] || '',
    onChange: (event) => onChange({ [name]: event.target.value }),
    error: errors[f(name)] ? errorText(f(name), errors[f(name)]) : undefined,
    ...extra,
  });
  return (
    <div className={styles.grid}>
      {isFirstAdult && (
        <Field
          className={styles.full}
          type="checkbox"
          id={fieldId(f('iAttend'))}
          label={t('registration2027.attendees.iAttend')}
          hint={t('registration2027.attendees.iAttendHint')}
          checked={payerAttending}
          onChange={(event) => onAttending(event.target.checked)}
        />
      )}
      <Field label={t('registration2027.attendees.firstName')} required autoComplete={isFirstAdult && payerAttending ? 'given-name' : 'off'} maxLength={LIMITS.name} {...fieldProps('firstName')} />
      <Field label={t('registration2027.attendees.lastName')} required autoComplete={isFirstAdult && payerAttending ? 'family-name' : 'off'} maxLength={LIMITS.name} {...fieldProps('lastName')} />
      <Field label={t('registration2027.attendees.badgeName')} hint={t('registration2027.attendees.badgeHint')} maxLength={LIMITS.badgeName} autoComplete="off" {...fieldProps('badgeName')} />
      <Field
        label={t('registration2027.attendees.email')}
        type="email"
        required={adult}
        hint={adult ? undefined : t('registration2027.attendees.optional')}
        autoComplete={isFirstAdult && payerAttending ? 'email' : 'off'}
        maxLength={LIMITS.email}
        {...fieldProps('email')}
      />
      <Field label={t('registration2027.attendees.parish')} hint={t('registration2027.attendees.optional')} maxLength={LIMITS.parish} {...fieldProps('parish')} />
      <Field label={t('registration2027.attendees.diocese')} hint={t('registration2027.attendees.optional')} maxLength={LIMITS.diocese} {...fieldProps('diocese')} />
      <Field
        label={t('registration2027.attendees.community')}
        type="select"
        hint={t('registration2027.attendees.communityHint')}
        options={communityOptions}
        {...fieldProps('community')}
      />
      {attendee.community === COMMUNITY_OTHER && (
        <Field label={t('registration2027.attendees.communityOtherLabel')} hint={t('registration2027.attendees.optional')} maxLength={LIMITS.communityOther} autoComplete="off" {...fieldProps('communityOther')} />
      )}
      <Field
        label={t('registration2027.attendees.dietary')}
        type="select"
        options={DIETARY.map((value) => ({ value, label: t(`registration2027.dietary.${value}`) }))}
        {...fieldProps('dietary')}
      />
      <Field label={t('registration2027.attendees.accessibility')} hint={t('registration2027.attendees.accessibilityHint')} maxLength={LIMITS.accessibility} {...fieldProps('accessibility')} />
      {attendee.dietary === 'allergy' && (
        <Field className={styles.full} label={t('registration2027.attendees.dietaryNote')} required maxLength={LIMITS.dietaryNote} {...fieldProps('dietaryNote')} />
      )}
    </div>
  );
}

const cardHasErrors = (errors, index) => Object.keys(errors).some((field) => field.startsWith(`attendees.${index}.`));
const cardFilled = (a) => Boolean(a.firstName.trim() && a.lastName.trim());

export function AttendeesStep({ catalog, draft, update, errors, headingRef, openIndex, setOpenIndex }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const isAdult = (type) => Boolean(catalog.types.find((x) => x.id === type)?.adult);
  const firstAdult = draft.attendees.findIndex((a) => isAdult(a.type));
  const passLabel = t(`registration2027.tickets.${draft.pass}`);
  const numbered = (i) => t('registration2027.attendees.card', { n: i + 1, type: t(`registration2027.types.${draft.attendees[i].type}.name`) });

  const changeAttendee = (index, patch) => {
    const attendees = draft.attendees.map((a, i) => (i === index ? { ...a, ...patch } : a));
    update({ attendees });
  };

  return (
    <>
      <StepHeading ref={headingRef}>{t('registration2027.attendees.title')}</StepHeading>
      <p className={styles.lede}>{t('registration2027.attendees.lede')}</p>
      {draft.attendees.map((attendee, index) => {
        const open = index === openIndex || cardHasErrors(errors, index);
        if (!open) {
          const filled = cardFilled(attendee);
          const payerCard = index === firstAdult && draft.payer.attending;
          return (
            <div key={index} className={mergeClasses(styles.card, styles.closed)}>
              <span className={mergeClasses(styles.dot, filled && styles.dotDone)} aria-hidden="true">{filled ? '✓' : ''}</span>
              <span className={styles.closedText}>
                <span className={styles.closedName}>{filled ? `${attendee.firstName} ${attendee.lastName}` : numbered(index)}</span>
                {filled
                  ? [t(`registration2027.types.${attendee.type}.name`), passLabel, payerCard && t('registration2027.attendees.payerNote')].filter(Boolean).join(' · ')
                  : t('registration2027.attendees.notFilled')}
              </span>
              <button
                type="button"
                className={styles.pill}
                aria-label={`${filled ? t('registration2027.attendees.edit') : t('registration2027.attendees.fillIn')}: ${numbered(index)}`}
                onClick={() => setOpenIndex(index)}
              >
                {filled ? t('registration2027.attendees.edit') : t('registration2027.attendees.fillIn')}
              </button>
            </div>
          );
        }
        return (
          <section key={index} className={mergeClasses(styles.card, styles.cardOpen)} aria-labelledby={`reg-card-${index}`}>
            <div className={styles.cardHead}>
              <h3 id={`reg-card-${index}`} className={styles.cardTitle}>{numbered(index)}</h3>
              <span className={styles.cardPass}>{passLabel}</span>
            </div>
            <AttendeeFields
              attendee={attendee}
              index={index}
              adult={isAdult(attendee.type)}
              errors={errors}
              errorText={errorText}
              onChange={(patch) => changeAttendee(index, patch)}
              isFirstAdult={index === firstAdult}
              payerAttending={draft.payer.attending}
              onAttending={(attending) => update({ payer: { ...draft.payer, attending } })}
            />
            {!isAdult(attendee.type) && <p className={styles.guardian}>{t('registration2027.attendees.guardian')}</p>}
          </section>
        );
      })}
    </>
  );
}

function RadioRow({ name, legend, value, options, onChange, error, errorId, id, styles }) {
  return (
    <fieldset className={styles.fieldset} id={id} tabIndex={-1} aria-describedby={error ? errorId : undefined}>
      <legend className={styles.legend}>{legend}<span style={{ color: 'var(--error)' }} aria-hidden="true"> *</span></legend>
      {error && <p id={errorId} className={styles.fieldError}>{error}</p>}
      <div className={styles.inlineRadios}>
        {options.map((option) => (
          <label key={option.value} className={styles.inlineRadio}>
            <input type="radio" name={name} className={styles.radio} checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ContactStep({ catalog, draft, update, errors, headingRef }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const errorText = useErrorText();
  const p = draft.payer;
  const setPayer = (patch) => update({ payer: { ...p, ...patch } });
  const err = (field) => (errors[field] ? errorText(field, errors[field]) : undefined);
  const payerField = (name, extra = {}) => ({
    id: fieldId(`payer.${name}`),
    value: p[name] || '',
    onChange: (event) => setPayer({ [name]: event.target.value }),
    error: err(`payer.${name}`),
    ...extra,
  });
  const regions = catalog.regions?.[p.country] || [];
  const regionLabel = p.country === 'CA' ? t('registration2027.contact.province') : t('registration2027.contact.state');

  return (
    <>
      <StepHeading ref={headingRef}>{t('registration2027.contact.title')}</StepHeading>
      <p className={styles.lede}>{t('registration2027.contact.lede')}</p>

      <h3 className={styles.sectionTitle}>{t('registration2027.contact.payer')}</h3>
      <div className={styles.grid}>
        <Field label={t('registration2027.contact.firstName')} required autoComplete="given-name" maxLength={LIMITS.name} {...payerField('firstName')} />
        <Field label={t('registration2027.contact.lastName')} required autoComplete="family-name" maxLength={LIMITS.name} {...payerField('lastName')} />
        <Field label={t('registration2027.contact.email')} type="email" required autoComplete="email" maxLength={LIMITS.email} {...payerField('email')} />
        <Field label={t('registration2027.contact.phone')} type="tel" required autoComplete="tel" maxLength={30} {...payerField('phone')} />
        <Field
          label={t('registration2027.contact.country')}
          type="select"
          required
          autoComplete="country"
          options={['US', 'CA', 'OTHER'].map((value) => ({ value, label: t(`registration2027.contact.countries.${value}`) }))}
          {...payerField('country', { onChange: (event) => setPayer({ country: event.target.value, region: '' }) })}
        />
        {p.country === 'OTHER' ? (
          <Field label={t('registration2027.contact.regionOther')} hint={t('registration2027.attendees.optional')} autoComplete="address-level1" maxLength={LIMITS.region} {...payerField('region')} />
        ) : (
          <Field
            label={regionLabel}
            type="select"
            required
            autoComplete="address-level1"
            options={[{ value: '', label: t('registration2027.contact.choose') }, ...regions.map(([value, label]) => ({ value, label }))]}
            {...payerField('region')}
          />
        )}
        <Field label={t('registration2027.contact.city')} required autoComplete="address-level2" maxLength={LIMITS.city} {...payerField('city')} />
        <Field label={t('registration2027.contact.chapter')} hint={t('registration2027.attendees.optional')} maxLength={LIMITS.chapter} {...payerField('chapter')} />
        <Field className={styles.full} label={t('registration2027.contact.groupName')} hint={t('registration2027.contact.groupHint')} maxLength={LIMITS.groupName} {...payerField('groupName')} />
      </div>

      <div className={styles.divider} />
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('registration2027.contact.language')}</legend>
        <div className={styles.inlineRadios}>
          {[['en', t('registration2027.contact.english'), 'en'], ['fr', t('registration2027.contact.french'), 'fr']].map(([value, label, lang]) => (
            <label key={value} className={styles.inlineRadio}>
              <input type="radio" name="reg-language" className={styles.radio} checked={p.language === value} onChange={() => setPayer({ language: value })} />
              <span lang={lang}>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.divider} />
      <h3 className={styles.sectionTitle}>{t('registration2027.contact.emergency')}</h3>
      <p className={styles.sectionLede}>{t('registration2027.contact.emergencyLede')}</p>
      <div className={styles.grid}>
        <Field
          label={t('registration2027.contact.emergencyName')}
          required
          maxLength={LIMITS.emergencyName}
          id={fieldId('emergency.name')}
          value={draft.emergency.name}
          onChange={(event) => update({ emergency: { ...draft.emergency, name: event.target.value } })}
          error={err('emergency.name')}
        />
        <Field
          label={t('registration2027.contact.emergencyPhone')}
          type="tel"
          required
          maxLength={30}
          id={fieldId('emergency.phone')}
          value={draft.emergency.phone}
          onChange={(event) => update({ emergency: { ...draft.emergency, phone: event.target.value } })}
          error={err('emergency.phone')}
        />
      </div>

      <div className={styles.divider} />
      <h3 className={styles.sectionTitle}>{t('registration2027.contact.consents')}</h3>
      <RadioRow
        styles={styles}
        name="reg-photo"
        id={fieldId('photoConsent')}
        errorId="reg-photo-error"
        legend={t('registration2027.contact.photo')}
        value={draft.photoConsent}
        options={[{ value: 'yes', label: t('registration2027.contact.yes') }, { value: 'no', label: t('registration2027.contact.no') }]}
        onChange={(photoConsent) => update({ photoConsent })}
        error={err('photoConsent')}
      />
      <Field
        type="checkbox"
        required
        id={fieldId('termsAccepted')}
        label={t('registration2027.contact.terms')}
        checked={draft.termsAccepted}
        onChange={(event) => update({ termsAccepted: event.target.checked })}
        error={err('termsAccepted')}
      />
    </>
  );
}

export function ReviewStep({ catalog, draft, update, errors, headingRef, goTo, cart }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const hasSessions = (catalog.sessions || []).some((s) => s.signUp);
  const sessionLines = hasSessions ? sessionsReviewLines(t, catalog, draft, language) : [];
  const styles = useStyles();
  const errorText = useErrorText();
  const typeName = (type) => t(`registration2027.types.${type}.name`);
  const ticketsText = catalog.types
    .filter((type) => draft.tickets[type.id] > 0)
    .map((type) => `${draft.tickets[type.id]} ${typeName(type.id)}`)
    .join(', ');
  const p = draft.payer;
  const regionName = (catalog.regions?.[p.country] || []).find(([code]) => code === p.region)?.[1] || p.region;
  const dietaryCounts = {};
  draft.attendees.forEach((a) => { if (a.dietary !== 'none') dietaryCounts[a.dietary] = (dietaryCounts[a.dietary] || 0) + 1; });
  const dietaryText = Object.entries(dietaryCounts).map(([key, n]) => `${n} × ${t(`registration2027.dietary.${key}`)}`).join(', ');
  const accessibilityCount = draft.attendees.filter((a) => a.accessibility.trim()).length;

  const Section = ({ title, step, children }) => (
    <div className={styles.reviewSection}>
      <div className={styles.reviewHead}>
        <h3 className={styles.reviewTitle}>{title}</h3>
        <button type="button" className={styles.editLink} aria-label={t('registration2027.review.editSection', { section: title })} onClick={() => goTo(step)}>
          {t('registration2027.review.edit')}
        </button>
      </div>
      {children}
    </div>
  );

  return (
    <>
      <StepHeading ref={headingRef}>{t('registration2027.review.title')}</StepHeading>
      <p className={styles.lede}>{t('registration2027.review.lede')}</p>
      <div className={styles.review}>
        <Section title={t('registration2027.review.tickets')} step={1}>
          <p className={styles.reviewText}>{t(`registration2027.tickets.${draft.pass}`)} · {ticketsText}</p>
        </Section>
        <Section title={t('registration2027.review.attendees')} step={2}>
          <p className={styles.reviewText}>{draft.attendees.map((a) => `${a.firstName} ${a.lastName} (${typeName(a.type)})`).join(' · ')}</p>
          {(dietaryText || accessibilityCount > 0) && (
            <p className={styles.reviewMuted}>
              {[dietaryText && `${t('registration2027.attendees.dietary')}: ${dietaryText}`, accessibilityCount > 0 && `${t('registration2027.attendees.accessibility')}: ${accessibilityCount}`].filter(Boolean).join(' · ')}
            </p>
          )}
        </Section>
        {hasSessions && (
          <Section title={t('registration2027.review.sessions')} step={3}>
            {sessionLines.map((line) => (
              <p key={line.key} className={styles.reviewText}><span className={styles.strong}>{line.name}:</span> {line.text}</p>
            ))}
          </Section>
        )}
        <Section title={t('registration2027.review.contact')} step={4}>
          <p className={styles.reviewText}>{t('registration2027.review.confirmationTo')}</p>
          <p className={mergeClasses(styles.reviewText, styles.strong)}>{p.email}</p>
          <p className={styles.reviewMuted}>
            {[`${p.firstName} ${p.lastName}`, p.phone, [p.city, regionName].filter(Boolean).join(', '), p.language === 'fr' ? 'Français' : 'English',
              draft.photoConsent === 'yes' ? t('registration2027.review.photoYes') : t('registration2027.review.photoNo')].join(' · ')}
          </p>
        </Section>
      </div>
      <ItemsSection catalog={catalog} draft={draft} errors={errors} cart={cart} />
      <div className={styles.promo}>
        <Field
          label={t('registration2027.review.promo')}
          hint={t('registration2027.review.promoHint')}
          id={fieldId('promoCode')}
          autoComplete="off"
          maxLength={40}
          value={draft.promoCode}
          onChange={(event) => update({ promoCode: event.target.value })}
          error={errors.promoCode ? errorText('promoCode', errors.promoCode) : undefined}
        />
      </div>
    </>
  );
}
