import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { usePhotoBandStyles, photoBandVars } from '../components/ui/photoBand';
import { NAACUS_2025_BANDS } from '../data/naacus2025Photos';
import { Button, Eyebrow, Field } from '../components/ui';
import useNoIndex from '../components/registration/useNoIndex';
import {
  fetchDues, fetchMemberStatus, formatDay, formatMoney, pageLookup, payDues, requestDuesLink,
} from '../services/membershipApi';

/**
 * Pages after the membership form (mockup: canvas page "Membership & volunteers", boards 2 and 3):
 *  /membership/welcome?member=…&session=…  after Stripe: welcome, member number, dues date
 *  /dues-registration                       "Pay your annual dues": email → a secure link
 *  /dues-registration?link=…                the link from that email or a reminder: pay one year
 */
const useStyles = makeStyles({
  page: { backgroundColor: 'var(--surface-paper)', minHeight: '60vh', '& a:not([class])': { color: 'var(--blue-700)', fontWeight: 600 } },
  wrap: {
    maxWidth: '760px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('80px', '32px', '96px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('24px'),
    '@media (max-width: 640px)': { ...shorthands.padding('32px', '20px', '56px'), ...shorthands.gap('20px') },
  },
  head: { display: 'flex', flexDirection: 'column', ...shorthands.gap('12px') },
  h1: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: 'clamp(2rem, 4vw, 2.75rem)',
    lineHeight: 1.1,
    color: 'var(--blue-950)',
    textWrap: 'balance',
    ':focus': { outlineStyle: 'none' },
  },
  lede: { ...shorthands.margin('0'), fontSize: '18px', lineHeight: 1.6, color: 'var(--ink-body)', overflowWrap: 'anywhere' },
  panel: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('32px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('20px'),
    '@media (max-width: 640px)': { ...shorthands.padding('24px', '20px') },
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'max-content 1fr',
    ...shorthands.gap('8px', '20px'),
    ...shorthands.margin('0'),
    fontSize: '16px',
    '@media (max-width: 480px)': { gridTemplateColumns: '1fr', rowGap: '2px' },
    '& dt': { color: 'var(--ink-muted)' },
    '& dd': { ...shorthands.margin('0', '0', '6px'), fontWeight: 700, color: 'var(--ink-strong)', overflowWrap: 'anywhere' },
  },
  total: {
    display: 'flex', justifyContent: 'space-between', ...shorthands.gap('12px'), paddingTop: '14px',
    ...shorthands.borderTop('1px', 'solid', 'var(--line-warm)'), fontWeight: 700, fontSize: '20px', color: 'var(--blue-950)',
  },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), '@media (max-width: 480px)': { flexDirection: 'column', '& > *': { width: '100%' } } },
  banner: {
    display: 'flex', alignItems: 'flex-start', ...shorthands.gap('12px'), ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'), backgroundColor: 'var(--leaf-50)', color: 'var(--ink-strong)', fontSize: '15px', lineHeight: 1.55,
  },
  test: {
    ...shorthands.padding('12px', '16px'), ...shorthands.borderRadius('12px'), backgroundColor: '#fef9d7',
    ...shorthands.border('1.5px', 'solid', '#f2d33b'), fontSize: '15px', color: 'var(--ink-strong)',
  },
  alert: { ...shorthands.padding('14px', '16px'), ...shorthands.borderRadius('12px'), backgroundColor: '#fdf0ee', color: 'var(--error)', fontSize: '15px', ...shorthands.margin('0') },
  fine: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.6, color: 'var(--ink-muted)' },
});

const Tick = () => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--leaf-700)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

/** Emails link here with ?lang=en|fr: show the page in the member's language. */
function useLinkLanguage(params) {
  const { i18n } = useTranslation();
  const lang = params.get('lang');
  useEffect(() => {
    if ((lang === 'en' || lang === 'fr') && !(i18n.resolvedLanguage || '').startsWith(lang)) i18n.changeLanguage(lang);
  }, [lang, i18n]);
}

function Title({ children, focusKey, className }) {
  const styles = useStyles();
  const ref = useRef(null);
  useEffect(() => { if (focusKey) ref.current?.focus(); }, [focusKey]);
  return <h1 ref={ref} tabIndex={-1} className={mergeClasses(styles.h1, className)}>{children}</h1>;
}

const POLL_MS = 3000;
const POLL_TRIES = 10;

/** /membership/welcome: waits for the payment to be confirmed, then welcomes the member. */
export function MembershipWelcomePage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const [params] = useSearchParams();
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const { member: number, session } = pageLookup('naacusMemberLookup', params, ['member', 'session']);
  const [state, setState] = useState({ phase: 'checking' });
  useNoIndex();

  useEffect(() => {
    let live = true;
    let tries = 0;
    let timer = null;
    const check = async () => {
      tries += 1;
      try {
        const data = await fetchMemberStatus(number, session);
        if (!live) return;
        if (data.paid) {
          setState({ phase: 'paid', data });
          try { sessionStorage.removeItem('naacus-membership-draft'); } catch { /* ignore */ }
          return;
        }
        if (tries >= POLL_TRIES) { setState({ phase: 'slow', data }); return; }
        timer = setTimeout(check, POLL_MS);
      } catch (error) {
        if (!live) return;
        // "Ask again" (Stripe slow to answer, or the payment still being recorded): keep checking.
        if (error.status === 503 && tries < POLL_TRIES) { timer = setTimeout(check, POLL_MS); return; }
        setState({ phase: error.status === 404 ? 'notFound' : 'error' });
      }
    };
    check();
    return () => { live = false; clearTimeout(timer); };
  }, [number, session]);

  const { phase, data } = state;
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {phase === 'checking' && (
          <div className={styles.head} role="status">
            <Eyebrow>{t('membership.welcome.eyebrow')}</Eyebrow>
            <Title>{t('membership.welcome.checking')}</Title>
          </div>
        )}
        {phase === 'paid' && (
          <>
            <div className={styles.head}>
              <Eyebrow>{t('membership.welcome.eyebrow')}</Eyebrow>
              <Title focusKey="paid">{t(data.renewal ? 'membership.welcome.renewedTitle' : 'membership.welcome.title', { name: data.firstName })}</Title>
              <p className={styles.lede}>{t(data.renewal ? 'membership.welcome.renewedLede' : 'membership.welcome.lede', { email: data.email })}</p>
            </div>
            <div className={styles.panel}>
              <dl className={styles.facts}>
                <dt>{t('membership.welcome.number')}</dt><dd>{data.number}</dd>
                {data.type && <><dt>{t('membership.welcome.type')}</dt><dd>{t(`membership.join.types.${data.type}`)}</dd></>}
                {data.duesPaidThrough && <><dt>{t('membership.welcome.paidThrough')}</dt><dd>{formatDay(data.duesPaidThrough, lang)}</dd></>}
              </dl>
              <div className={styles.actions}>
                <Button variant="primary" href="/fellowship-ministries">{t('membership.welcome.ministries')}</Button>
                <Button variant="secondary" href="/volunteer">{t('membership.welcome.volunteer')}</Button>
              </div>
            </div>
          </>
        )}
        {phase === 'slow' && (
          <div className={styles.head}>
            <Title focusKey="slow">{t('membership.welcome.slowTitle')}</Title>
            <p className={styles.lede}>{t('membership.welcome.slowText', { email: data.email })}</p>
          </div>
        )}
        {(phase === 'notFound' || phase === 'error') && (
          <div className={styles.head}>
            <Title focusKey={phase}>{t('membership.welcome.notFoundTitle')}</Title>
            <p className={styles.lede}>{t('membership.welcome.notFoundText')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** /dues-registration: asks for the email, or (with ?link=) shows one year of dues to pay. */
export function DuesPage() {
  const [params] = useSearchParams();
  useLinkLanguage(params);
  const { link } = pageLookup('naacusDuesLink', params, ['link']);
  return link ? <PayDues link={link} /> : <AskForLink cancelled={params.has('cancelled')} />;
}

function AskForLink({ cancelled }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const band = usePhotoBandStyles();
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [phase, setPhase] = useState('form');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setPhase('sending');
    setError('');
    try {
      await requestDuesLink({ email, website: honeypot, language: i18n.resolvedLanguage === 'fr' ? 'fr' : 'en' });
      setPhase('sent');
    } catch (err) {
      setPhase('form');
      setError(err.code === 'invalid_email' ? t('membership.dues.badEmail') : t(err.code === 'too_many_requests' ? 'membership.join.errors.busy' : 'membership.join.errors.unavailable'));
    }
  };

  return (
    <div className={mergeClasses(styles.page, band.band)} style={photoBandVars(NAACUS_2025_BANDS.bannerMembers)}>
      <div className={styles.wrap}>
        <div className={styles.head}>
          <Eyebrow className={band.onPhotoEyebrow}>{t('membership.dues.eyebrow')}</Eyebrow>
          <Title className={band.onPhotoTitle}>{t('membership.dues.title')}</Title>
          <p className={mergeClasses(styles.lede, band.onPhotoLede)}>{t('membership.dues.lede')}</p>
        </div>
        <form className={styles.panel} onSubmit={submit} noValidate={false}>
          {cancelled && <p className={styles.test} role="status">{t('membership.dues.cancelled')}</p>}
          <Field label={t('membership.email')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={phase === 'sent'} />
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="dues-website">Website</label>
            <input id="dues-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>
          {error && <p className={styles.alert} role="alert">{error}</p>}
          {phase === 'sent' ? (
            <>
              <div className={styles.banner} role="status"><Tick /><span>{t('membership.dues.sent')}</span></div>
              {/* Members from before the online list, or with another address on file, are helped by email. */}
              <p className={styles.fine}>{t('membership.dues.noEmail')}</p>
            </>
          ) : (
            <div className={styles.actions}>
              <Button variant="primary" type="submit" disabled={phase === 'sending'}>{t('membership.dues.send')}</Button>
            </div>
          )}
          <p className={styles.fine}>
            {t('membership.dues.notMember')} <a href="/membership">{t('membership.dues.join')}</a>
          </p>
        </form>
      </div>
    </div>
  );
}

function PayDues({ link }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const [state, setState] = useState({ phase: 'loading' });
  const [paying, setPaying] = useState(false);
  useNoIndex();

  // Back from Stripe, the browser may show this page from its cache: let the button work again.
  useEffect(() => {
    const onShow = (event) => { if (event.persisted) setPaying(false); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  useEffect(() => {
    let live = true;
    fetchDues(link)
      .then((data) => { if (live) setState({ phase: 'ready', data }); })
      .catch((error) => {
        if (!live) return;
        setState({ phase: error.code === 'already_paid' ? 'paid' : error.status === 404 ? 'expired' : 'error' });
      });
    return () => { live = false; };
  }, [link]);

  const pay = async () => {
    setPaying(true);
    try {
      const { checkoutUrl } = await payDues(link, state.data);
      window.location.assign(checkoutUrl);
    } catch (error) {
      if (error.code === 'price_changed') {
        // The whole quote is read again (amount, dates): paying again confirms the new one.
        try {
          const data = await fetchDues(link);
          setState({ phase: 'ready', data, payError: t('membership.dues.priceChanged') });
        } catch (reload) {
          if (reload.code === 'already_paid') setState({ phase: 'paid' });
          else setState(reload.status === 404 ? { phase: 'expired' } : (s) => ({ ...s, payError: t('membership.join.errors.unavailable') }));
        }
        setPaying(false);
        return;
      }
      setPaying(false);
      const message = error.code === 'already_paid' ? 'membership.dues.alreadyPaid' : error.status === 404 ? 'membership.dues.expiredText' : 'membership.join.errors.unavailable';
      setState((s) => ({ ...s, payError: t(message) }));
    }
  };

  const { phase, data, payError } = state;
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {phase === 'loading' && <div role="status"><Title>{t('membership.dues.renewTitle')}</Title></div>}
        {phase === 'ready' && (
          <>
            <div className={styles.head}>
              <Eyebrow>{t('membership.dues.eyebrow')}</Eyebrow>
              <Title focusKey="ready">{t('membership.dues.renewTitle')}</Title>
            </div>
            <div className={styles.panel}>
              <dl className={styles.facts}>
                <dt>{t('membership.dues.member')}</dt><dd>{[data.name, data.groupName].filter(Boolean).join(' · ')} · {data.number}</dd>
                <dt>{t('membership.welcome.paidThrough')}</dt><dd>{data.paidThrough ? formatDay(data.paidThrough, lang) : '—'}</dd>
                <dt>{t('membership.dues.after')}</dt><dd>{formatDay(data.newThrough, lang)}</dd>
              </dl>
              <div className={styles.total}><span>{t('membership.join.annualDues')}</span><span>{formatMoney(data.cents, lang)}</span></div>
              {payError && <p className={styles.alert} role="alert">{payError}</p>}
              <Button variant="primary" block onClick={pay} disabled={paying}>
                {t('membership.dues.pay', { amount: formatMoney(data.cents, lang) })}
              </Button>
              <p className={styles.fine}>{t('membership.join.payNote')}</p>
              {data.testMode && <p className={styles.test} role="note"><b>{t('membership.join.testNotice.title')}</b> {t('membership.join.testNotice.text')}</p>}
            </div>
          </>
        )}
        {phase === 'paid' && (
          <div className={styles.head}>
            <Title focusKey="paid">{t('membership.dues.renewTitle')}</Title>
            <p className={styles.lede}>{t('membership.dues.alreadyPaid')}</p>
          </div>
        )}
        {(phase === 'expired' || phase === 'error') && (
          <div className={styles.head}>
            <Title focusKey={phase}>{t(phase === 'expired' ? 'membership.dues.expiredTitle' : 'membership.welcome.notFoundTitle')}</Title>
            <p className={styles.lede}>{t(phase === 'expired' ? 'membership.dues.expiredText' : 'membership.join.errors.unavailable')}</p>
            <div className={styles.actions}><Button variant="primary" href="/dues-registration">{t('membership.dues.newLink')}</Button></div>
          </div>
        )}
      </div>
    </div>
  );
}
