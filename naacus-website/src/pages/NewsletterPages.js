import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Eyebrow, Field } from '../components/ui';
import FrequencyOptions from '../components/newsletter/FrequencyOptions';
import useNoIndex from '../components/registration/useNoIndex';
import {
  confirmSubscription, getPreferences, savePreferences, unsubscribe, resubscribe, resendLink, errorKey,
} from '../services/newsletterApi';

/**
 * The two pages newsletter emails link to (mockup: canvas page "Newsletter", boards 2, 3, 7):
 *  /newsletter/confirm?token=…  confirms a signup (the page posts it, so a mail scanner that
 *                               opens the link does not confirm on someone's behalf)
 *  /newsletter/manage?token=…   changes choices, unsubscribes, or subscribes again
 * No account and no password: the secret in the link is the key.
 */
const useStyles = makeStyles({
  page: { backgroundColor: 'var(--surface-paper)', minHeight: '60vh', '& a:not([class])': { color: 'var(--blue-700)', fontWeight: 600 } },
  wrap: {
    maxWidth: '880px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('80px', '32px', '96px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('28px'),
    '@media (max-width: 640px)': { ...shorthands.padding('32px', '20px', '56px'), ...shorthands.gap('20px') },
  },
  head: { display: 'flex', flexDirection: 'column', ...shorthands.gap('14px') },
  h1: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: 'clamp(2rem, 4vw, 2.875rem)',
    lineHeight: 1.1,
    color: 'var(--blue-950)',
    textWrap: 'balance',
    ':focus': { outlineStyle: 'none' },
  },
  lede: { ...shorthands.margin('0'), fontSize: '18px', lineHeight: 1.6, color: 'var(--ink-body)', overflowWrap: 'anywhere' },
  strong: { color: 'var(--ink-strong)' },
  panel: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('36px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('24px'),
    '@media (max-width: 640px)': { ...shorthands.padding('24px', '20px'), ...shorthands.gap('20px') },
  },
  rule: { ...shorthands.borderTop('1px', 'solid', 'var(--line-warm)'), paddingTop: '22px', display: 'flex', flexDirection: 'column', ...shorthands.gap('16px') },
  pair: { display: 'grid', gridTemplateColumns: '1fr 1fr', ...shorthands.gap('16px'), '@media (max-width: 640px)': { gridTemplateColumns: '1fr' } },
  stop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shorthands.gap('32px'),
    '@media (max-width: 760px)': { flexDirection: 'column', alignItems: 'stretch', ...shorthands.gap('12px') },
  },
  h2: { ...shorthands.margin('0', '0', '8px'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '24px', color: 'var(--blue-950)' },
  fine: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)' },
  icon: { width: '52px', height: '52px', ...shorthands.borderRadius('50%'), display: 'grid', placeItems: 'center' },
  summary: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('16px', '18px'),
    ...shorthands.borderRadius('14px'),
    backgroundColor: 'var(--surface-mist)',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('6px'),
    fontSize: '16px',
  },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', ...shorthands.gap('12px', '20px') },
  banner: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--leaf-50)',
    color: 'var(--leaf-700)',
    fontWeight: 600,
  },
  alert: { ...shorthands.padding('14px', '16px'), ...shorthands.borderRadius('12px'), backgroundColor: '#fdf0ee', color: 'var(--error)', fontSize: '15px', ...shorthands.margin('0') },
  row: { display: 'flex', alignItems: 'flex-end', ...shorthands.gap('12px'), '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' } },
  grow: { flexGrow: 1, minWidth: 0 },
});

const TickIcon = () => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--leaf-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const ClockIcon = () => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--blue-700)" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
const MailOffIcon = () => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--blue-700)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6M4 20L20 4" /></svg>
);

/** Emails link here with ?lang=en|fr: show the page in the subscriber's language. */
function useLinkLanguage(params) {
  const { i18n } = useTranslation();
  const lang = params.get('lang');
  useEffect(() => {
    if ((lang === 'en' || lang === 'fr') && !(i18n.resolvedLanguage || '').startsWith(lang)) i18n.changeLanguage(lang);
  }, [lang, i18n]);
}

/** Moves focus to the page title when the state changes, so screen readers hear it. */
function Title({ children, focusKey }) {
  const styles = useStyles();
  const ref = useRef(null);
  useEffect(() => { if (focusKey) ref.current?.focus(); }, [focusKey]);
  return <h1 ref={ref} tabIndex={-1} className={styles.h1}>{children}</h1>;
}

function Summary({ prefs }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const yes = (value) => (value ? t('newsletterPages.yes') : t('newsletterPages.no'));
  return (
    <ul className={styles.summary}>
      <li>{t('newsletterPages.sumFrequency')}: <b>{t(`newsletterSignup.${prefs.frequency.toLowerCase()}`)}</b></li>
      <li>{t('newsletterPages.sumAnnouncements')}: <b>{yes(prefs.announcements)}</b></li>
      {prefs.conference2027 && <li>{t('newsletterPages.sumConference')}: <b>{yes(true)}</b></li>}
      <li>{t('newsletterSignup.language')}: <b>{prefs.language === 'fr' ? 'Français' : 'English'}</b></li>
    </ul>
  );
}

function BadLink() {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <>
      <div className={styles.head}>
        <Title focusKey="bad">{t('newsletterPages.badTitle')}</Title>
        <p className={styles.lede}>{t('newsletterPages.badText')}</p>
      </div>
      <div className={styles.actions}>
        <Button href="/newsletters#subscribe">{t('newsletterPages.goSignup')}</Button>
        <Button variant="secondary" href="mailto:info@naacus.org">info@naacus.org</Button>
      </div>
    </>
  );
}

function ResendForm() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    setState('sending');
    const result = await resendLink(email);
    if (result.ok) setState('done');
    else { setError(t(`newsletterSignup.${errorKey(result)}`)); setState('idle'); }
  };
  if (state === 'done') return <p className={styles.banner} role="status">{t('newsletterSignup.checkText', { email: email.trim() })}</p>;
  return (
    <form className={styles.row} onSubmit={submit} aria-label={t('newsletterPages.resend')}>
      <div className={styles.grow}>
        <Field label={t('newsletterSignup.email')} type="email" required autoComplete="email" placeholder={t('newsletterSignup.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} error={error || undefined} />
      </div>
      <Button type="submit" disabled={state === 'sending'}>{t('newsletterPages.resend')}</Button>
    </form>
  );
}

export function NewsletterConfirmPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState({ step: 'loading' });
  useNoIndex();
  useLinkLanguage(params);

  useEffect(() => {
    let live = true;
    (async () => {
      const result = await confirmSubscription(token);
      if (!live) return;
      if (result.ok) setState({ step: 'confirmed', prefs: result.data.preferences });
      else if (result.status === 410) setState({ step: 'expired' });
      else if (result.status === 404 || result.status === 400) setState({ step: 'bad' });
      else setState({ step: 'error' });
    })();
    return () => { live = false; };
  }, [token]);

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {state.step === 'loading' && <p className={styles.lede} role="status">{t('newsletterPages.confirming')}</p>}
        {state.step === 'confirmed' && (
          <div className={styles.panel}>
            <span className={styles.icon} style={{ backgroundColor: 'var(--leaf-50)' }}><TickIcon /></span>
            <Title focusKey="confirmed">{t('newsletterPages.confirmedTitle')}</Title>
            <Summary prefs={state.prefs} />
            <p className={styles.fine}>{t('newsletterPages.addContact')}</p>
            <div className={styles.actions}>
              <Button href="/newsletters">{t('newsletterPages.readLatest')}</Button>
              <Button variant="secondary" href={`/newsletter/manage?token=${encodeURIComponent(token)}&lang=${state.prefs.language}`}>{t('newsletterPages.changeChoices')}</Button>
            </div>
          </div>
        )}
        {state.step === 'expired' && (
          <div className={styles.panel}>
            <span className={styles.icon} style={{ backgroundColor: 'var(--sun-50)' }}><ClockIcon /></span>
            <Title focusKey="expired">{t('newsletterPages.expiredTitle')}</Title>
            <p className={styles.lede}>{t('newsletterPages.expiredText')}</p>
            <ResendForm />
          </div>
        )}
        {state.step === 'bad' && <BadLink />}
        {state.step === 'error' && <p className={styles.alert} role="alert">{t('newsletterSignup.errorServer')}</p>}
      </div>
    </div>
  );
}

export function NewsletterManagePage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [step, setStep] = useState('loading'); // loading | form | unsubscribed | bad | error
  const [prefs, setPrefs] = useState(null);
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useNoIndex();
  useLinkLanguage(params);

  useEffect(() => {
    let live = true;
    (async () => {
      const result = await getPreferences(token);
      if (!live) return;
      if (result.ok) {
        const p = result.data.preferences;
        setPrefs(p);
        setForm(p);
        setStep(p.status === 'Unsubscribed' ? 'unsubscribed' : 'form');
      } else setStep(result.status === 404 || result.status === 400 ? 'bad' : 'error');
    })();
    return () => { live = false; };
  }, [token]);

  const set = (key) => (value) => { setSaved(false); setForm((f) => ({ ...f, [key]: value })); };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await savePreferences({ token, ...form });
    setBusy(false);
    if (result.ok) { setPrefs(result.data.preferences); setForm(result.data.preferences); setSaved(true); } else setError(t(`newsletterSignup.${errorKey(result)}`));
  };

  const stopAll = async () => {
    setBusy(true);
    setError('');
    const result = await unsubscribe(token);
    setBusy(false);
    if (result.ok) { setSaved(false); setStep('unsubscribed'); } else setError(t(`newsletterSignup.${errorKey(result)}`));
  };

  const comeBack = async () => {
    setBusy(true);
    const result = await resubscribe(token);
    setBusy(false);
    if (result.ok) { setPrefs(result.data.preferences); setForm(result.data.preferences); setSaved(true); setStep('form'); } else setError(t(`newsletterSignup.${errorKey(result)}`));
  };

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {step === 'loading' && <p className={styles.lede} role="status">{t('newsletterPages.loading')}</p>}
        {step === 'bad' && <BadLink />}
        {step === 'error' && <p className={styles.alert} role="alert">{t('newsletterSignup.errorServer')}</p>}

        {step === 'unsubscribed' && (
          <div className={styles.panel}>
            <span className={styles.icon} style={{ backgroundColor: 'var(--surface-mist)' }}><MailOffIcon /></span>
            <Title focusKey="unsubscribed">{t('newsletterPages.unsubscribedTitle')}</Title>
            <p className={styles.lede}>{t('newsletterPages.unsubscribedText', { email: prefs.email })}</p>
            <p className={styles.fine}>{t('newsletterPages.unsubscribedUndo')}</p>
            {error && <p className={styles.alert} role="alert">{error}</p>}
            <div className={styles.actions}>
              <Button variant="secondary" onClick={comeBack} disabled={busy}>{t('newsletterPages.subscribeAgain')}</Button>
              <Button variant="link" size="md" href="/">{t('newsletterPages.goHome')}</Button>
            </div>
          </div>
        )}

        {step === 'form' && form && (
          <>
            <div className={styles.head}>
              <Eyebrow as="span">{t('newsletterPages.manageEyebrow')}</Eyebrow>
              <Title>{t('newsletterPages.manageTitle')}</Title>
              <p className={styles.lede}>{t('newsletterPages.manageLede', { email: prefs.email })}</p>
            </div>
            {saved && <p className={styles.banner} role="status"><TickIcon /> {t('newsletterPages.saved')}</p>}
            <form className={styles.panel} onSubmit={save} aria-label={t('newsletterPages.manageTitle')}>
              <FrequencyOptions name="manage-frequency" value={form.frequency} onChange={set('frequency')} withNone />
              <div className={styles.rule}>
                <Field type="checkbox" label={t('newsletterPages.announcementsLabel')} hint={t('newsletterPages.announcementsText')} checked={form.announcements} onChange={(e) => set('announcements')(e.target.checked)} />
                <Field type="checkbox" label={t('newsletterPages.conferenceLabel')} hint={t('newsletterPages.conferenceText')} checked={form.conference2027} onChange={(e) => set('conference2027')(e.target.checked)} />
              </div>
              <div className={styles.pair}>
                <Field label={t('newsletterSignup.firstName')} autoComplete="given-name" value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} maxLength={80} />
                <Field label={t('newsletterSignup.language')} type="select" value={form.language} onChange={(e) => set('language')(e.target.value)} options={[{ value: 'en', label: 'English' }, { value: 'fr', label: 'Français' }]} />
              </div>
              {error && <p className={styles.alert} role="alert">{error}</p>}
              <span><Button type="submit" disabled={busy}>{t('newsletterPages.save')}</Button></span>
            </form>
            <section className={mergeClasses(styles.panel, styles.stop)} aria-labelledby="newsletter-stop">
              <div>
                <h2 id="newsletter-stop" className={styles.h2}>{t('newsletterPages.stopTitle')}</h2>
                <p className={styles.fine}>{t('newsletterPages.stopText')}</p>
              </div>
              <Button variant="secondary" onClick={stopAll} disabled={busy}>{t('newsletterPages.stopButton')}</Button>
            </section>
            <p className={styles.fine}>{t('newsletterPages.questions')} <a href="mailto:info@naacus.org">info@naacus.org</a></p>
          </>
        )}
      </div>
    </div>
  );
}
