import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { usePhotoBandStyles, photoBandVars } from '../components/ui/photoBand';
import { NAACUS_2025_BANDS } from '../data/naacus2025Photos';
import { Button, Eyebrow, Field } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { isModifiedClick } from '../utils/linkClicks';

const wrap = {
  maxWidth: '1264px',
  ...shorthands.margin('0', 'auto'),
  ...shorthands.padding('0', '32px'),
  boxSizing: 'border-box',
  '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
};
const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance' };
const DOTS = ['#0047b9', '#96c94a', '#e0c200', '#041a47'];

const useStyles = makeStyles({
  hero: { backgroundColor: 'var(--surface-paper)', ...shorthands.padding('72px', '0', '96px'), '@media (max-width: 768px)': { ...shorthands.padding('40px', '0', '64px') } },
  heroGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,.85fr) minmax(0,1.15fr)',
    ...shorthands.gap('72px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('40px') },
  },
  intro: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px') },
  crumbs: {
    fontSize: '13px',
    color: 'var(--ink-muted)',
    '& ol': { display: 'flex', listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), ...shorthands.gap('6px') },
    '& li + li::before': { content: '"/"', marginRight: '6px' },
    '& a': { color: 'var(--ink-muted)', textDecoration: 'none' },
    '& a:hover': { textDecoration: 'underline' },
  },
  h1: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.5rem, 5.5vw, 4rem)', lineHeight: 1.04, color: 'var(--blue-950)' },
  lede: { ...shorthands.margin('0'), fontSize: '18px', lineHeight: 1.65, color: 'var(--ink-muted)' },
  methods: { display: 'flex', flexDirection: 'column', ...shorthands.gap('12px'), marginTop: '8px', listStyleType: 'none', ...shorthands.padding('0') },
  method: {
    display: 'flex',
    ...shorthands.gap('16px'),
    alignItems: 'center',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('18px'),
    ...shorthands.padding('18px', '20px'),
    textDecoration: 'none',
    ':hover': { ...shorthands.borderColor('var(--blue-300, #9cb8ea)') },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '2px' },
  },
  icon: { width: '48px', height: '48px', flexShrink: 0, ...shorthands.borderRadius('14px'), display: 'grid', placeItems: 'center' },
  methodStatic: { ':hover': { ...shorthands.borderColor('var(--line-warm)') } },
  methodLabel: { display: 'block', fontSize: '13px', color: 'var(--ink-muted)' },
  methodValue: { fontStyle: 'normal', color: 'var(--blue-950)', fontWeight: 600, overflowWrap: 'anywhere' },
  form: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('28px'),
    ...shorthands.padding('40px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('18px'),
    boxShadow: '0 28px 56px -32px rgba(4,26,71,.35)',
    '@media (max-width: 560px)': { ...shorthands.padding('28px', '22px') },
  },
  h2: { ...serif, ...shorthands.margin('0'), fontSize: '28px', color: 'var(--blue-950)' },
  pair: { display: 'grid', gridTemplateColumns: '1fr 1fr', ...shorthands.gap('16px'), '@media (max-width: 560px)': { gridTemplateColumns: '1fr' } },
  note: { fontSize: '13px', color: 'var(--ink-muted)' },
  sent: {
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--leaf-50)',
    color: '#3d5e10',
    fontSize: '15px',
  },
  vol: { ...shorthands.padding('96px', '0'), '@media (max-width: 768px)': { ...shorthands.padding('64px', '0') } },
  volGrid: {
    ...wrap,
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    ...shorthands.gap('72px'),
    alignItems: 'center',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  volText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('16px'), alignItems: 'flex-start' },
  volTitle: { ...serif, ...shorthands.margin('0'), fontSize: 'clamp(2.25rem, 4vw, 3rem)', lineHeight: 1.08, color: 'var(--blue-950)' },
  volLead: { ...shorthands.margin('0'), fontSize: '17px', lineHeight: 1.7, color: 'var(--ink-muted)' },
  chips: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('10px'), listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0') },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('8px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('9px', '14px'),
    fontSize: '14.5px',
    fontWeight: 500,
    color: 'var(--ink-body)',
    minHeight: '44px',
    boxSizing: 'border-box',
  },
  dot: { width: '7px', height: '7px', ...shorthands.borderRadius('50%') },
});

const MailIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
);
const HelpIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17v.5" /></svg>
);

const PinIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);

const asList = (value) => (Array.isArray(value) ? value : []);

export default function ContactPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const band = usePhotoBandStyles();
  const navigate = useNavigate();
  const { trackPageViewEvent, trackForm } = useAnalytics();
  const topics = asList(t('contact.topics', { returnObjects: true }));
  const areas = asList(t('contact.volunteerAreas', { returnObjects: true }));
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', topic: '', message: '' });
  const [sent, setSent] = useState(false);

  useEffect(() => {
    trackPageViewEvent('ContactPage');
  }, [trackPageViewEvent]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  // No form backend yet: the message opens in the visitor's own email app, addressed to NAACUS.
  const handleSubmit = (event) => {
    event.preventDefault();
    const topic = form.topic || topics[0] || '';
    trackForm('ContactForm', 'form_submit', { topic });
    const subject = `${t('contact.mailSubjectPrefix')}: ${topic}`;
    const body = `${form.message}\n\n${form.firstName} ${form.lastName}\n${form.email}`;
    window.location.href = `mailto:info@naacus.org?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  const go = (path) => (event) => {
    if (isModifiedClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  return (
    <>
      <section className={mergeClasses(styles.hero, band.band)} style={photoBandVars(NAACUS_2025_BANDS.handshake)} aria-labelledby="page-title">
        <div className={styles.heroGrid}>
          <div className={styles.intro}>
            <nav className={mergeClasses(styles.crumbs, band.onPhotoLinks)} aria-label={t('header.breadcrumb')}>
              <ol>
                <li><a href="/" onClick={go('/')}>{t('header.nav.home')}</a></li>
                <li aria-current="page">{t('header.nav.contact')}</li>
              </ol>
            </nav>
            <h1 id="page-title" className={mergeClasses(styles.h1, band.onPhotoTitle)}>{t('contact.heroTitle')}</h1>
            <p className={mergeClasses(styles.lede, band.onPhotoLede)}>{t('contact.heroLede')}</p>
            <ul className={styles.methods}>
              <li>
                <a className={styles.method} href="mailto:info@naacus.org">
                  <span className={styles.icon} style={{ backgroundColor: 'var(--surface-mist)', color: 'var(--blue-700)' }}><MailIcon /></span>
                  <span><span className={styles.methodLabel}>{t('contact.generalQuestions')}</span><b className={styles.methodValue}>info@naacus.org</b></span>
                </a>
              </li>
              <li>
                <a className={styles.method} href="/faq" onClick={go('/faq')}>
                  <span className={styles.icon} style={{ backgroundColor: 'var(--sun-50)', color: '#6b5a00' }}><HelpIcon /></span>
                  <span><span className={styles.methodLabel}>{t('contact.quickAnswers')}</span><b className={styles.methodValue}>{t('contact.readFaq')}</b></span>
                </a>
              </li>
              <li>
                <div className={mergeClasses(styles.method, styles.methodStatic)}>
                  <span className={styles.icon} style={{ backgroundColor: 'var(--surface-mist)', color: 'var(--blue-700)' }}><PinIcon /></span>
                  <span><span className={styles.methodLabel}>{t('contact.mailingAddress')}</span><address className={styles.methodValue}>10310 Parkman Road, Silver Spring, MD 20903</address></span>
                </div>
              </li>
            </ul>
          </div>

          <form className={styles.form} onSubmit={handleSubmit} aria-labelledby="contact-form-title">
            <h2 id="contact-form-title" className={styles.h2}>{t('contact.formTitle')}</h2>
            <div className={styles.pair}>
              <Field label={t('contact.firstName')} required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
              <Field label={t('contact.lastName')} required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
            </div>
            <Field label={t('contact.emailFieldLabel')} type="email" required autoComplete="email" hint={t('contact.emailHint')} value={form.email} onChange={set('email')} />
            <Field label={t('contact.topic')} type="select" options={topics} value={form.topic || topics[0] || ''} onChange={set('topic')} />
            <Field label={t('contact.messageLabel')} type="textarea" rows={5} required value={form.message} onChange={set('message')} />
            <Button type="submit" block>{t('contact.sendButton')}</Button>
            {sent ? (
              <p className={styles.sent} role="status">{t('contact.sentNote')}</p>
            ) : (
              <span className={styles.note}>{t('contact.formNote')}</span>
            )}
          </form>
        </div>
      </section>

      <section className={styles.vol} aria-labelledby="contact-volunteer">
        <div className={styles.volGrid}>
          <div className={styles.volText}>
            <Eyebrow as="span">{t('header.nav.volunteer')}</Eyebrow>
            <h2 id="contact-volunteer" className={styles.volTitle}>{t('contact.volunteerTitle')}</h2>
            <p className={styles.volLead}>{t('contact.volunteerLead')}</p>
            <Button size="lg" href="/volunteer" onClick={go('/volunteer')}>{t('contact.volunteerCta')}</Button>
          </div>
          <ul className={styles.chips}>
            {areas.map((area, index) => (
              <li key={area} className={styles.chip}>
                <span className={styles.dot} style={{ backgroundColor: DOTS[index % DOTS.length] }} aria-hidden="true" />
                {area}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
