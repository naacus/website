import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Eyebrow, Field, Weave } from '../ui';
import FrequencyOptions from './FrequencyOptions';
import { subscribe, errorKey } from '../../services/newsletterApi';
import { useAnalytics } from '../../hooks/useAnalytics';

/**
 * The one newsletter signup used across the site (mockup: canvas page "Newsletter").
 *  - variant "full":       /newsletters, every choice (frequency, announcements, language, name)
 *  - variant "compact":    the footer, email and frequency on a dark band
 *  - variant "conference": NAACUS 2027 updates, active at once, no confirmation email
 * People never have to write or send an email themselves.
 */
const useStyles = makeStyles({
  full: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 600px)',
    ...shorthands.gap('72px'),
    alignItems: 'start',
    '@media (max-width: 1024px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  intro: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px'), paddingTop: '8px' },
  title: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: 'clamp(2rem, 4vw, 3.25rem)',
    lineHeight: 1.08,
    color: 'var(--blue-950)',
    textWrap: 'balance',
  },
  lede: { ...shorthands.margin('0'), fontSize: '19px', lineHeight: 1.6, color: 'var(--ink-body)' },
  points: { ...shorthands.margin('4px', '0', '0'), ...shorthands.padding('0'), listStyleType: 'none', display: 'flex', flexDirection: 'column', ...shorthands.gap('14px'), fontSize: '17px', lineHeight: 1.5 },
  point: { display: 'flex', ...shorthands.gap('14px') },
  dot: { flexShrink: 0, width: '8px', height: '8px', marginTop: '10px', transform: 'rotate(45deg)', backgroundColor: 'var(--leaf-500)' },
  fine: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.6, color: 'var(--ink-muted)', '& a': { color: 'var(--blue-700)', fontWeight: 600 } },
  card: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    boxShadow: '0 12px 32px rgba(4, 26, 71, 0.08)',
    ...shorthands.padding('40px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('26px'),
    '@media (max-width: 640px)': { ...shorthands.padding('24px', '20px'), ...shorthands.gap('22px') },
  },
  pair: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    ...shorthands.gap('16px'),
    '@media (max-width: 640px)': { gridTemplateColumns: '1fr' },
  },
  rule: { ...shorthands.borderTop('1px', 'solid', 'var(--line-warm)'), paddingTop: '22px' },
  stack: { display: 'flex', flexDirection: 'column', ...shorthands.gap('14px') },
  alert: {
    display: 'flex',
    ...shorthands.gap('12px'),
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#fdf0ee',
    color: 'var(--error)',
    fontSize: '15px',
    lineHeight: 1.5,
  },
  done: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('16px'),
    ...shorthands.padding('22px', '24px'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: 'var(--leaf-50)',
    color: 'var(--ink-body)',
  },
  doneTitle: { ...shorthands.margin('0', '0', '6px'), fontSize: '19px', color: 'var(--leaf-700)' },
  doneText: { ...shorthands.margin('0'), fontSize: '15.5px', lineHeight: 1.6, '& a': { color: 'var(--blue-700)', fontWeight: 600 } },
  row: { display: 'flex', alignItems: 'flex-end', ...shorthands.gap('12px'), '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' } },
  grow: { flexGrow: 1, minWidth: 0 },
  compactRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'end',
    ...shorthands.gap('12px'),
    '@media (max-width: 420px)': { gridTemplateColumns: '1fr' },
  },
  span: { gridColumn: '1 / -1' },
  dark: {
    '& label': { color: '#ffffff' },
    '& a': { color: 'var(--sun-300)' },
  },
  darkNote: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.6, color: 'var(--blue-100)' },
  darkDone: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.6, color: '#ffffff' },
  hidden: { position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' },
});

const Check = ({ color = 'var(--leaf-700)' }) => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 2 }}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

function ErrorLine({ text, className }) {
  return (
    <div className={className} role="alert">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 1 }}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5v.01" />
      </svg>
      <span>{text}</span>
    </div>
  );
}

export default function NewsletterSignup({ variant = 'full', source, id }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { trackCTA } = useAnalytics();
  const siteLang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en';
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [language, setLanguage] = useState(siteLang);
  const [frequency, setFrequency] = useState('Weekly');
  const [announcements, setAnnouncements] = useState(true);
  const [state, setState] = useState('idle'); // idle | sending | done
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const honeypot = useRef(null);
  const conference = variant === 'conference';

  const submit = async (event) => {
    event.preventDefault();
    if (state === 'sending') return;
    setError('');
    setState('sending');
    const body = conference
      ? { topic: 'conference2027', email, language: siteLang, source: source || 'conference' }
      : { email, firstName, language: variant === 'full' ? language : siteLang, frequency, announcements, source: source || variant };
    body.website = honeypot.current?.value || '';
    trackCTA('newsletter', conference ? 'conference_updates' : 'subscribe', source || variant);
    const result = await subscribe(body);
    if (result.ok) {
      setSentTo(email.trim());
      setState('done');
    } else {
      setError(t(`newsletterSignup.${errorKey(result)}`));
      setState('idle');
    }
  };

  const reset = () => { setState('idle'); setEmail(''); };
  const trap = (
    <div className={styles.hidden} aria-hidden="true">
      <label>Website<input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
  const emailError = error === t('newsletterSignup.errorEmail') ? error : undefined;
  const otherError = error && !emailError ? error : '';

  if (variant === 'compact') {
    return (
      <form className={mergeClasses(styles.stack, styles.dark)} onSubmit={submit} aria-label={t('newsletterSignup.compactTitle')} id={id}>
        {state === 'done' ? (
          <p className={styles.darkDone} role="status">
            <strong>{t('newsletterSignup.checkTitle')}.</strong> {t('newsletterSignup.checkText', { email: sentTo })}
          </p>
        ) : (
          <>
            <div className={styles.compactRow}>
              <Field className={styles.span} label={t('newsletterSignup.email')} type="email" required autoComplete="email" placeholder={t('newsletterSignup.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} error={emailError} />
              <Field label={t('newsletterSignup.howOftenShort')} type="select" value={frequency} onChange={(e) => setFrequency(e.target.value)} options={['Weekly', 'Monthly'].map((f) => ({ value: f, label: t(`newsletterSignup.${f.toLowerCase()}`) }))} />
              <Button variant="sun" size="lg" type="submit" disabled={state === 'sending'}>{t('newsletterSignup.submit')}</Button>
            </div>
            {otherError && <p className={styles.darkNote} role="alert">{otherError}</p>}
            <p className={styles.darkNote}>
              {t('newsletterSignup.compactNote')} <Link to="/newsletters#subscribe">{t('newsletterSignup.moreChoices')}</Link> · {t('newsletterSignup.unsubscribeAny')}
            </p>
            {trap}
          </>
        )}
      </form>
    );
  }

  if (conference) {
    if (state === 'done') {
      return (
        <div className={styles.done} role="status" id={id}>
          <Check />
          <div>
            <h3 className={styles.doneTitle}>{t('newsletterSignup.conferenceDone')}</h3>
            <p className={styles.doneText}>
              {t('newsletterSignup.conferenceDoneText', { email: sentTo })}{' '}
              <Link to="/newsletters#subscribe">{t('newsletterSignup.conferenceMore')}</Link>
            </p>
          </div>
        </div>
      );
    }
    return (
      <form className={styles.stack} onSubmit={submit} aria-label={t('newsletterSignup.conferenceTitle')} id={id}>
        <div className={styles.row}>
          <div className={styles.grow}>
            <Field label={t('newsletterSignup.email')} type="email" required autoComplete="email" placeholder={t('newsletterSignup.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} error={emailError} />
          </div>
          <Button size="lg" type="submit" disabled={state === 'sending'}>{t('newsletterSignup.conferenceSubmit')}</Button>
        </div>
        {otherError && <ErrorLine className={styles.alert} text={otherError} />}
        <p className={styles.fine}>{t('newsletterSignup.conferenceNote')}</p>
        {trap}
      </form>
    );
  }

  // Full
  return (
    <div className={styles.full} id={id}>
      <div className={styles.intro}>
        <Weave height={10} />
        <Eyebrow as="span">{t('newsletterSignup.eyebrow')}</Eyebrow>
        <h2 className={styles.title} id={id ? `${id}-title` : undefined}>{t('newsletterSignup.title')}</h2>
        <p className={styles.lede}>{t('newsletterSignup.lede')}</p>
        <ul className={styles.points}>
          {['point1', 'point2', 'point3', 'point4'].map((key) => (
            <li key={key} className={styles.point}><span className={styles.dot} aria-hidden="true" />{t(`newsletterSignup.${key}`)}</li>
          ))}
        </ul>
        <p className={styles.fine}>{t('newsletterSignup.fine')}</p>
      </div>

      {state === 'done' ? (
        <div className={styles.card} role="status">
          <div className={styles.done}>
            <Check />
            <div>
              <h3 className={styles.doneTitle}>{t('newsletterSignup.checkTitle')}</h3>
              <p className={styles.doneText}>{t('newsletterSignup.checkText', { email: sentTo })}</p>
            </div>
          </div>
          <span><Button variant="link" size="md" onClick={reset}>{t('newsletterSignup.differentEmail')}</Button></span>
        </div>
      ) : (
        <form className={styles.card} onSubmit={submit} aria-labelledby={id ? `${id}-title` : undefined}>
          <div className={styles.pair}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label={t('newsletterSignup.email')} type="email" required autoComplete="email" placeholder={t('newsletterSignup.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} error={emailError} />
            </div>
            <Field label={t('newsletterSignup.firstName')} hint={t('newsletterSignup.optional')} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={80} />
            <Field label={t('newsletterSignup.language')} type="select" value={language} onChange={(e) => setLanguage(e.target.value)} options={[{ value: 'en', label: 'English' }, { value: 'fr', label: 'Français' }]} />
          </div>
          <FrequencyOptions name={`${id || 'nl'}-frequency`} value={frequency} onChange={setFrequency} recommend />
          <div className={styles.rule}>
            <Field type="checkbox" label={t('newsletterSignup.announcements')} hint={t('newsletterSignup.announcementsText')} checked={announcements} onChange={(e) => setAnnouncements(e.target.checked)} />
          </div>
          {otherError && <ErrorLine className={styles.alert} text={otherError} />}
          <div className={styles.stack}>
            <Button size="lg" type="submit" block disabled={state === 'sending'}>
              {state === 'sending' ? t('newsletterSignup.sending') : t('newsletterSignup.submit')}
            </Button>
            <p className={styles.fine}>{t('newsletterSignup.consent')} <Link to="/privacy">{t('newsletterSignup.privacy')}</Link></p>
          </div>
          {trap}
        </form>
      )}
    </div>
  );
}
