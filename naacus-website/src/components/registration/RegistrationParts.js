import React, { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { formatMoney } from '../../data/registration2027';
import ItemStepper from './ItemStepper';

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
  // The register page keeps its title band short, so the form starts on the first screen.
  heroInnerCompact: {
    ...shorthands.padding('14px', '32px', '18px'),
    '@media (max-width: 960px)': { ...shorthands.padding('8px', '20px', '14px') },
  },
  backCompact: { minHeight: '32px', fontSize: '14px' },
  titleRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '18px', rowGap: '2px' },
  h1Compact: { fontSize: 'clamp(23px, 3vw, 32px)', ...shorthands.margin('0') },
  metaCompact: { fontSize: '16px', '@media (max-width: 640px)': { fontSize: '14px' } },
  metaLong: { '@media (max-width: 640px)': { display: 'none' } },
  metaShort: { display: 'none', '@media (max-width: 640px)': { display: 'inline' } },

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
    ...shorthands.margin('0', '0', '14px'),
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
    '@media (max-width: 960px)': { display: 'block', ...shorthands.margin('0', '0', '16px') },
  },
  orderBarButton: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '48px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.gap('12px'),
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.border('0'),
    ...shorthands.borderRadius('14px'),
    ...shorthands.padding('10px', '16px'),
    fontFamily: 'inherit',
    fontSize: '15px',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  orderBarTotal: { fontSize: '18px', fontWeight: 700 },
  orderBarToggle: { color: 'var(--sun-300)', fontWeight: 700 },
  orderBarPanel: { ...shorthands.margin('12px', '0', '0') },
  summaryGroupFirst: { marginTop: '0' },
  textButton: {
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '44px',
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 600,
    textDecorationLine: 'underline',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('6px') },
  },
  noItems: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', fontSize: '15px', color: 'var(--ink-muted)' },
  itemLine: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('4px'),
    ...shorthands.padding('8px', '10px'),
    ...shorthands.margin('0', '-10px'),
    ...shorthands.borderRadius('12px'),
    transitionProperty: 'background-color',
    transitionDuration: '600ms',
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' },
  },
  itemLineFlash: { backgroundColor: 'var(--blue-100)', transitionDuration: '0ms' },
  lineAmount: { color: 'var(--ink-strong)', whiteSpace: 'nowrap' },
  lineControls: { display: 'flex', alignItems: 'center', ...shorthands.gap('10px') },
  removeButton: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('6px'),
    minHeight: '44px',
    ...shorthands.padding('0', '10px'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('10px'),
    backgroundColor: 'transparent',
    color: 'var(--ink-muted)',
    fontFamily: 'inherit',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    ':hover': { color: 'var(--error)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  undo: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shorthands.gap('10px'),
    backgroundColor: 'var(--sun-50)',
    ...shorthands.border('1px', 'solid', '#e8df8a'),
    ...shorthands.borderRadius('12px'),
    ...shorthands.padding('4px', '6px', '4px', '12px'),
    fontSize: '14px',
    color: 'var(--ink-body)',
  },
  undoButton: {
    flexShrink: 0,
    minHeight: '44px',
    ...shorthands.padding('0', '14px'),
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    textDecorationLine: 'underline',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px', ...shorthands.borderRadius('6px') },
  },
  pinnedBar: {
    display: 'none',
    '@media (max-width: 960px)': {
      display: 'flex',
      position: 'fixed',
      left: '12px',
      right: '12px',
      bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
      zIndex: 20,
      alignItems: 'center',
      ...shorthands.gap('10px'),
      backgroundColor: 'var(--blue-950)',
      color: '#ffffff',
      ...shorthands.borderRadius('18px'),
      ...shorthands.padding('10px', '10px', '10px', '18px'),
      boxShadow: '0 8px 24px rgba(4, 26, 71, 0.25)',
    },
  },
  pinnedText: { display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 },
  pinnedCounts: { fontSize: '13px', color: 'rgba(255,255,255,0.82)' },
  pinnedAdded: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('4px'), fontSize: '13px', fontWeight: 700, color: '#bfe6b5' },
  pinnedButton: {
    flexShrink: 0,
    minHeight: '44px',
    ...shorthands.padding('0', '16px'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid #ffffff', outlineOffset: '2px' },
  },
  sheet: {
    position: 'fixed',
    top: 'auto',
    bottom: '0',
    left: '0',
    right: '0',
    width: '100%',
    maxWidth: '100%',
    maxHeight: '88vh',
    boxSizing: 'border-box',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('24px', '24px', '0', '0'),
    backgroundColor: '#ffffff',
    boxShadow: '0 -8px 24px rgba(4, 26, 71, 0.2)',
    overflowY: 'auto',
    '::backdrop': { backgroundColor: 'rgba(4, 26, 71, 0.45)' },
  },
  sheetInner: { paddingBottom: 'env(safe-area-inset-bottom, 0px)' },
  grab: { display: 'block', width: '40px', height: '4px', ...shorthands.margin('10px', 'auto', '0'), ...shorthands.borderRadius('2px'), backgroundColor: '#d6d0c3' },
  sheetTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...shorthands.gap('12px'), ...shorthands.padding('6px', '24px', '0') },
  sheetTitle: { fontFamily: 'var(--font-serif)', fontSize: '22px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('0') },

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

export function RegistrationHero({ title, compact = false }) {
  const { t } = useTranslation();
  const styles = useStyles();
  if (compact) {
    return (
      <section className={styles.hero} aria-labelledby="registration-title">
        <div className={mergeClasses(styles.heroInner, styles.heroInnerCompact)}>
          <Link to="/2027" className={mergeClasses(styles.back, styles.backCompact)}>
            <span aria-hidden="true">←</span>
            {t('registration2027.back')}
          </Link>
          <div className={styles.titleRow}>
            <h1 id="registration-title" className={mergeClasses(styles.h1, styles.h1Compact)}>{title}</h1>
            <p className={mergeClasses(styles.meta, styles.metaCompact)}>
              <span className={styles.metaLong}>{t('registration2027.meta')}</span>
              <span className={styles.metaShort}>{t('registration2027.metaShort')}</span>
            </p>
          </div>
        </div>
      </section>
    );
  }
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

const TRASH = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
  </svg>
);

function SummaryContent({
  lines, itemLines = [], sessionLines = [], total, currency, language, passLabel, earlyBirdText, styles, cart, step, offersItems, onChangeTickets, onSeeItems, sheetAction,
}) {
  const { t } = useTranslation();
  const itemName = (line) => {
    const title = line.item.title[language] || line.item.title.en;
    return line.option ? `${title}, ${line.option}` : title;
  };
  const money = (cents) => formatMoney(cents, currency, language);
  const undo = cart?.undoLine;
  const showItems = itemLines.length > 0 || undo || (step === 5 && offersItems);
  return (
    <>
      {sheetAction ? (
        <div className={styles.sheetTitleRow}>
          <h2 className={styles.sheetTitle}>{t('registration2027.summary.title')}</h2>
          {sheetAction}
        </div>
      ) : (
        <div className={styles.summaryHead}>
          <h2 className={styles.summaryTitle}>{t('registration2027.summary.title')}</h2>
          <p className={styles.summarySub}>NAACUS 2027 · {passLabel}</p>
        </div>
      )}
      <div className={styles.summaryBody}>
        {lines.length ? (
          <>
            {showItems && <h3 className={mergeClasses(styles.summaryGroup, styles.summaryGroupFirst)}>{t('registration2027.steps.tickets')}</h3>}
            <ul className={styles.lines}>
              {lines.map((line) => (
                <li key={line.type} className={styles.line}>
                  <span>{line.quantity} × {t(`registration2027.types.${line.type}.name`)}</span>
                  <span>{line.amount ? money(line.amount) : t('registration2027.tickets.free')}</span>
                </li>
              ))}
            </ul>
            {onChangeTickets && step > 1 && (
              <button type="button" className={styles.textButton} onClick={onChangeTickets}>{t('registration2027.summary.changeTickets')}</button>
            )}
          </>
        ) : (
          <p className={styles.empty}>{t('registration2027.summary.empty')}</p>
        )}
        {showItems && (
          <>
            <h3 className={styles.summaryGroup}>{t('registration2027.items.closedTitle')}</h3>
            {itemLines.length === 0 && !undo && (
              <div className={styles.noItems}>
                <span>{t('registration2027.items.none')}</span>
                {onSeeItems && <button type="button" className={styles.textButton} onClick={onSeeItems}>{t('registration2027.items.seeItems')}</button>}
              </div>
            )}
            <ul className={styles.lines}>
              {itemLines.map((line, i) => {
                const name = itemName(line);
                const key = `${line.id}|${line.option || ''}`;
                return (
                  <React.Fragment key={key}>
                    {undo && undo.index === i && <UndoLine undo={undo} cart={cart} styles={styles} />}
                    <li className={mergeClasses(styles.itemLine, cart?.lastAdded === key && styles.itemLineFlash)}>
                      <span className={styles.line}>
                        <span>{name}</span>
                        <strong className={styles.lineAmount}>{money(line.amount)}</strong>
                      </span>
                      {cart ? (
                        <span className={styles.lineControls}>
                          <ItemStepper
                            count={line.quantity}
                            max={cart.canAdd(line.id, line.option || '')}
                            onChange={(q) => cart.setQuantity(line.id, line.option || '', q, { focusUndo: true })}
                            fewerLabel={line.option ? t('registration2027.items.fewerSize', { item: line.item.title[language] || line.item.title.en, size: line.option }) : t('registration2027.items.fewer', { item: name })}
                            moreLabel={line.option ? t('registration2027.items.moreSize', { item: line.item.title[language] || line.item.title.en, size: line.option }) : t('registration2027.items.more', { item: name })}
                          />
                          <RemoveButton
                            className={styles.removeButton}
                            focus={cart.focusLine === key}
                            onFocused={cart.focusDone}
                            onClick={() => cart.removeLine(line.id, line.option || '', { focusUndo: true })}
                            label={t('registration2027.items.removeLabel', { item: name })}
                            text={t('registration2027.items.remove')}
                          />
                        </span>
                      ) : (
                        <span className={styles.lineMuted}>{line.quantity} ×</span>
                      )}
                    </li>
                  </React.Fragment>
                );
              })}
              {undo && undo.index >= itemLines.length && <UndoLine undo={undo} cart={cart} styles={styles} />}
            </ul>
          </>
        )}
        <p className={styles.total}>
          <span>{t('registration2027.summary.total')}</span>
          <span>{money(total)}</span>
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

// Focus moves only in the copy of the summary that is showing (the side card and the phone bar
// are both in the page; one is hidden).
const shown = (el) => Boolean(el && el.getClientRects().length);

function UndoLine({ undo, cart, styles }) {
  const { t } = useTranslation();
  const button = useRef(null);
  useEffect(() => {
    if (undo.focus && shown(button.current)) button.current.focus();
  }, [undo]);
  return (
    <li className={styles.undo}>
      <span>{t('registration2027.items.removed', { line: undo.label })}</span>
      <button type="button" ref={button} className={styles.undoButton} onClick={cart.undo}>{t('registration2027.items.undo')}</button>
    </li>
  );
}

function RemoveButton({ className, focus, onFocused, onClick, label, text }) {
  const button = useRef(null);
  useEffect(() => {
    if (!focus || !shown(button.current)) return;
    button.current.focus();
    onFocused();
  }, [focus, onFocused]);
  return (
    <button type="button" ref={button} className={className} onClick={onClick} aria-label={label}>
      {TRASH}
      <span aria-hidden="true">{text}</span>
    </button>
  );
}

/**
 * Order summary: a side card on wide screens, a bar on phones. On the review step (pinned) the bar
 * stays at the bottom of the screen and "Show order" opens the order in a sheet over the page.
 */
export function OrderSummary({ placement, pinned = false, announcement = '', ...props }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const sheet = useRef(null);
  const opener = useRef(null);
  // Set when the sheet closes to go somewhere else ("See the items", "Change tickets"): focus then
  // stays where that took it instead of returning to "Show order".
  const leaving = useRef(false);
  // The bar and the sheet are different controls: switching between them starts closed.
  useEffect(() => { setOpen(false); }, [pinned]);
  useEffect(() => {
    if (!pinned) return undefined;
    document.documentElement.classList.add('has-pinned-bar');
    return () => document.documentElement.classList.remove('has-pinned-bar');
  }, [pinned]);
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (open && !dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, pinned]);
  if (placement === 'side') {
    return (
      <aside className={styles.summary} aria-label={t('registration2027.summary.title')}>
        <SummaryContent {...props} styles={styles} />
      </aside>
    );
  }
  const counts = props.itemCount
    ? `${t('registration2027.summary.tickets', { count: props.count })}, ${t('registration2027.items.count', { count: props.itemCount })}`
    : t('registration2027.summary.tickets', { count: props.count });
  if (pinned) {
    return (
      <>
        <div className={styles.pinnedBar}>
          <span className={styles.pinnedText}>
            <span className={styles.orderBarTotal}>{formatMoney(props.total, props.currency, props.language)}</span>
            <span className={styles.pinnedCounts}>{counts}</span>
          </span>
          {props.cart?.lastAdded && (
            <span className={styles.pinnedAdded}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              {t('registration2027.items.added')}
            </span>
          )}
          <button type="button" ref={opener} className={styles.pinnedButton} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {t('registration2027.summary.show')}
          </button>
        </div>
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
        <dialog
          ref={sheet}
          className={styles.sheet}
          aria-label={t('registration2027.summary.title')}
          onClose={() => {
            setOpen(false);
            if (!leaving.current) opener.current?.focus();
            leaving.current = false;
          }}
          onClick={(e) => { if (e.target === sheet.current) sheet.current.close(); }}
        >
          {open && (
            <div className={styles.sheetInner}>
              <span className={styles.grab} aria-hidden="true" />
              {/* The page's own live region can't be heard while the sheet is open (modal). */}
              <p className="visually-hidden" aria-live="polite">{announcement}</p>
              <SummaryContent
                {...props}
                styles={styles}
                sheetAction={<button type="button" className={styles.textButton} onClick={() => sheet.current?.close()}>{t('registration2027.summary.hide')}</button>}
                onChangeTickets={props.onChangeTickets && (() => { leaving.current = true; sheet.current?.close(); props.onChangeTickets(); })}
                onSeeItems={props.onSeeItems && (() => { leaving.current = true; sheet.current?.close(); props.onSeeItems(); })}
              />
            </div>
          )}
        </dialog>
      </>
    );
  }
  return (
    <div className={styles.orderBar}>
      <button type="button" className={styles.orderBarButton} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
        <span>
          <span className={styles.orderBarTotal}>{formatMoney(props.total, props.currency, props.language)}</span>
          {' · '}
          {counts}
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
