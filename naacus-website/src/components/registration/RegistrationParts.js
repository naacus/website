import React, { forwardRef, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { formatMoney } from '../../data/registration2027';

export const CONTACT_EMAIL = 'info@naacus.org';

/** Renders a translated sentence with {{email}} as a mailto link. */
export function WithEmail({ i18nKey, values = {}, className }) {
  const { t } = useTranslation();
  const marker = '\u0007';
  const parts = t(i18nKey, { ...values, email: marker }).split(marker);
  return (
    <span className={className}>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part}
          {i < parts.length - 1 && <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>}
        </React.Fragment>
      ))}
    </span>
  );
}

const useStyles = makeStyles({
  hero: {
    backgroundColor: 'var(--surface-paper)',
    borderBottom: '1px solid var(--line-warm)',
  },
  heroInner: {
    maxWidth: '1264px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('40px', '32px', '28px'),
    '@media (max-width: 960px)': { ...shorthands.padding('28px', '20px', '24px') },
  },
  back: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '44px',
    ...shorthands.gap('6px'),
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--blue-700)',
    textDecorationLine: 'none',
    ':hover': { textDecorationLine: 'underline' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('6px') },
  },
  h1: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: 'clamp(30px, 4vw, 40px)',
    lineHeight: 1.15,
    color: 'var(--blue-950)',
    ...shorthands.margin('4px', '0', '6px'),
  },
  meta: { fontSize: '17px', color: 'var(--ink-muted)', ...shorthands.margin('0') },

  steps: {
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '32px'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    ...shorthands.gap('8px'),
    '@media (max-width: 960px)': { display: 'none' },
  },
  step: {
    borderTop: '4px solid var(--line-warm)',
    ...shorthands.padding('10px', '0', '0'),
    fontSize: '14px',
    color: 'var(--ink-muted)',
  },
  stepDone: { borderTopColor: 'var(--leaf-500)' },
  stepCurrent: { borderTopColor: 'var(--blue-700)', color: 'var(--ink-strong)', fontWeight: 700 },
  phoneSteps: {
    display: 'none',
    ...shorthands.margin('0', '0', '20px'),
    '@media (max-width: 960px)': { display: 'block' },
  },
  phoneStepText: { fontSize: '15px', color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '8px') },
  phoneStepName: { color: 'var(--ink-strong)', fontWeight: 700 },
  bar: { height: '6px', backgroundColor: 'var(--line-warm)', ...shorthands.borderRadius('3px'), overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: 'var(--blue-700)', ...shorthands.borderRadius('3px') },

  summary: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line)'),
    ...shorthands.borderRadius('20px'),
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(10, 26, 72, 0.06)',
  },
  summaryHead: {
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.padding('22px', '24px', '18px'),
  },
  summaryTitle: { fontFamily: 'var(--font-serif)', fontSize: '22px', fontWeight: 600, color: '#ffffff', ...shorthands.margin('0', '0', '4px') },
  summarySub: { fontSize: '14px', color: 'rgba(255,255,255,0.82)', ...shorthands.margin('0') },
  summaryBody: { ...shorthands.padding('20px', '24px', '24px') },
  lines: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), display: 'grid', ...shorthands.gap('10px') },
  line: { display: 'flex', justifyContent: 'space-between', ...shorthands.gap('12px'), fontSize: '15px', color: 'var(--ink-body)' },
  summaryGroup: {
    fontSize: '13px',
    fontWeight: 700,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: 'var(--ink-muted)',
    ...shorthands.margin('16px', '0', '6px'),
  },
  lineMuted: { color: 'var(--ink-muted)', fontWeight: 400, textAlign: 'right' },
  total: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '18px',
    fontWeight: 700,
    color: 'var(--ink-strong)',
    borderTop: '1px solid var(--line)',
    ...shorthands.margin('16px', '0', '0'),
    ...shorthands.padding('16px', '0', '0'),
  },
  summaryNote: { fontSize: '13px', lineHeight: 1.55, color: 'var(--ink-muted)', ...shorthands.margin('16px', '0', '0') },
  empty: { fontSize: '15px', color: 'var(--ink-muted)', ...shorthands.margin('0') },
  orderBar: {
    display: 'none',
    '@media (max-width: 960px)': { display: 'block', ...shorthands.margin('0', '0', '24px') },
  },
  orderBarButton: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '56px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.gap('12px'),
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.border('0'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.padding('14px', '18px'),
    fontFamily: 'inherit',
    fontSize: '15px',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  orderBarTotal: { fontSize: '18px', fontWeight: 700 },
  orderBarToggle: { color: 'var(--sun-300)', fontWeight: 700 },
  orderBarPanel: { ...shorthands.margin('12px', '0', '0') },

  errorBox: {
    ...shorthands.border('1.5px', 'solid', 'var(--error)'),
    backgroundColor: '#fdf1ef',
    ...shorthands.borderRadius('14px'),
    ...shorthands.padding('16px', '20px'),
    ...shorthands.margin('0', '0', '20px'),
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  errorTitle: { color: 'var(--error)', fontWeight: 700, fontSize: '16px', ...shorthands.margin('0', '0', '6px') },
  errorList: { ...shorthands.margin('0'), ...shorthands.padding('0'), listStyleType: 'none', display: 'grid', ...shorthands.gap('4px') },
  errorLink: { color: 'var(--blue-700)', fontWeight: 600, fontSize: '15px' },
});

export function RegistrationHero({ title }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <section className={styles.hero} aria-labelledby="registration-title">
      <div className={styles.heroInner}>
        <Link to="/2027" className={styles.back}>
          <span aria-hidden="true">←</span>
          {t('registration2027.back')}
        </Link>
        <h1 id="registration-title" className={styles.h1}>{title}</h1>
        <p className={styles.meta}>{t('registration2027.meta')}</p>
      </div>
    </section>
  );
}

export const STEP_KEYS = ['tickets', 'attendees', 'sessions', 'contact', 'review'];

export function StepBar({ step }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const name = t(`registration2027.steps.${STEP_KEYS[step - 1]}`);
  return (
    <>
      <ol className={styles.steps} aria-label={t('registration2027.steps.label')}>
        {STEP_KEYS.map((key, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li
              key={key}
              className={mergeClasses(styles.step, done && styles.stepDone, current && styles.stepCurrent)}
              aria-current={current ? 'step' : undefined}
            >
              {done ? <span aria-hidden="true">✓ </span> : `${n} · `}
              {t(`registration2027.steps.${key}`)}
              {done && <span className="visually-hidden"> ({t('registration2027.steps.done')})</span>}
            </li>
          );
        })}
      </ol>
      <div className={styles.phoneSteps}>
        <p className={styles.phoneStepText}>
          {t('registration2027.steps.progress', { n: step })} · <span className={styles.phoneStepName}>{name}</span>
        </p>
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.barFill} style={{ width: `${(step / STEP_KEYS.length) * 100}%` }} />
        </div>
      </div>
    </>
  );
}

function SummaryContent({ lines, itemLines = [], sessionLines = [], total, currency, language, passLabel, earlyBirdText, styles }) {
  const { t } = useTranslation();
  const itemName = (line) => {
    const title = line.item.title[language] || line.item.title.en;
    return line.option ? `${title}, ${line.option}` : title;
  };
  return (
    <>
      <div className={styles.summaryHead}>
        <h2 className={styles.summaryTitle}>{t('registration2027.summary.title')}</h2>
        <p className={styles.summarySub}>NAACUS 2027 · {passLabel}</p>
      </div>
      <div className={styles.summaryBody}>
        {lines.length ? (
          <ul className={styles.lines}>
            {lines.map((line) => (
              <li key={line.type} className={styles.line}>
                <span>{line.quantity} × {t(`registration2027.types.${line.type}.name`)}</span>
                <span>{line.amount ? formatMoney(line.amount, currency, language) : t('registration2027.tickets.free')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{t('registration2027.summary.empty')}</p>
        )}
        {itemLines.length > 0 && (
          <>
            <h3 className={styles.summaryGroup}>{t('registration2027.items.title')}</h3>
            <ul className={styles.lines}>
              {itemLines.map((line) => (
                <li key={`${line.id}-${line.option}`} className={styles.line}>
                  <span>{line.quantity} × {itemName(line)}</span>
                  <span>{formatMoney(line.amount, currency, language)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className={styles.total}>
          <span>{t('registration2027.summary.total')}</span>
          <span>{formatMoney(total, currency, language)}</span>
        </p>
        {sessionLines.length > 0 && (
          <>
            <h3 className={styles.summaryGroup}>{t('registration2027.sessions.summaryTitle')}</h3>
            <ul className={styles.lines}>
              {sessionLines.map((line) => (
                <li key={line.key} className={styles.line}>
                  <span>{line.name}</span>
                  <span className={styles.lineMuted}>{line.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className={styles.summaryNote}>
          {earlyBirdText ? `${earlyBirdText} ` : ''}
          {t(itemLines.length ? 'registration2027.items.summaryNote' : 'registration2027.summary.note')}
        </p>
      </div>
    </>
  );
}

/** Order summary: a side card on wide screens, a "Show order" bar on phones. */
export function OrderSummary({ placement, ...props }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (placement === 'side') {
    return (
      <aside className={styles.summary} aria-label={t('registration2027.summary.title')}>
        <SummaryContent {...props} styles={styles} />
      </aside>
    );
  }
  return (
    <div className={styles.orderBar}>
      <button type="button" className={styles.orderBarButton} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
        <span>
          <span className={styles.orderBarTotal}>{formatMoney(props.total, props.currency, props.language)}</span>
          {' · '}
          {t('registration2027.summary.tickets', { count: props.count })}
        </span>
        <span className={styles.orderBarToggle}>{open ? t('registration2027.summary.hide') : t('registration2027.summary.show')}</span>
      </button>
      {open && (
        <div id={panelId} className={mergeClasses(styles.summary, styles.orderBarPanel)}>
          <SummaryContent {...props} styles={styles} />
        </div>
      )}
    </div>
  );
}

/** "2 things to fix": focused when it appears, each line jumps to its field. */
export const ErrorSummary = forwardRef(function ErrorSummary({ items, onJump, formError }, ref) {
  const { t } = useTranslation();
  const styles = useStyles();
  if (!items.length && !formError) return null;
  if (!items.length) {
    return (
      <div ref={ref} className={styles.errorBox} role="alert" tabIndex={-1}>
        <p className={styles.errorTitle}>{formError}</p>
      </div>
    );
  }
  return (
    <div ref={ref} className={styles.errorBox} role="alert" tabIndex={-1}>
      <p className={styles.errorTitle}>{t('registration2027.errors.summary', { count: items.length })}</p>
      <ul className={styles.errorList}>
        {items.map((item) => (
          <li key={item.field}>
            <a
              className={styles.errorLink}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                onJump(item);
              }}
            >
              {item.label}: {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
});
