import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, shorthands } from '@fluentui/react-components';
import QRCode from 'qrcode';
import { Button } from '../components/ui';
import { sendToGoogleAnalytics } from '../services/googleAnalyticsService';
import { fetchOrderStatus, clearDraft, formatMoney, readOrderLookup, REGISTRATION_PATH } from '../data/registration2027';
import { buildConventionIcs, convention2027 } from '../data/convention2027';
import { RegistrationHero, WithEmail } from '../components/registration/RegistrationParts';
import { formatDayShort, formatTime } from '../components/registration/RegistrationExtras';
import useNoIndex from '../components/registration/useNoIndex';

// Every 2 seconds for the first half-minute, then more slowly (up to once a minute) for as long
// as the page stays open: the pending message tells visitors they can keep it open.
const POLL_MS = 2000;
const POLL_LIMIT = 15;
const nextDelay = (tries) => (tries < POLL_LIMIT ? POLL_MS : Math.min(60000, 5000 * 2 ** Math.min(4, Math.floor((tries - POLL_LIMIT) / 3))));

const useStyles = makeStyles({
  wrap: {
    maxWidth: '944px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('44px', '32px', '96px'),
    '@media (max-width: 640px)': { ...shorthands.padding('32px', '20px', '64px') },
  },
  check: {
    width: '64px',
    height: '64px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: 'var(--leaf-500)',
    color: '#ffffff',
    display: 'grid',
    placeItems: 'center',
    fontSize: '32px',
    ...shorthands.margin('0', '0', '20px'),
  },
  h2: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: 'clamp(24px, 3vw, 30px)',
    color: 'var(--blue-950)',
    ...shorthands.margin('0', '0', '16px'),
    ':focus': { outlineStyle: 'none' },
  },
  muted: { fontSize: '17px', color: 'var(--ink-muted)', ...shorthands.margin('0') },
  number: {
    fontFamily: 'var(--font-serif)',
    fontSize: 'clamp(26px, 4vw, 32px)',
    fontWeight: 600,
    letterSpacing: '0.02em',
    color: 'var(--blue-950)',
    ...shorthands.margin('10px', '0', '16px'),
    overflowWrap: 'anywhere',
  },
  text: { fontSize: '17px', lineHeight: 1.6, color: 'var(--ink-muted)', ...shorthands.margin('0', '0', '28px') },
  strong: { fontWeight: 700, color: 'var(--ink-strong)' },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('16px'),
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '28px'),
    ...shorthands.padding('0'),
    '@media (max-width: 760px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  fact: {
    ...shorthands.border('1px', 'solid', 'var(--line)'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.padding('16px', '18px'),
  },
  factLabel: { display: 'block', fontSize: '13px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  factValue: { display: 'block', fontSize: '17px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('4px', '0', '0') },
  panel: { ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('16px'), ...shorthands.margin('0', '0', '28px') },
  panelSection: { ...shorthands.padding('20px', '22px'), borderBottom: '1px solid var(--line)', ':last-child': { borderBottomStyle: 'none' } },
  panelTitle: { fontSize: '17px', fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('0', '0', '6px') },
  panelText: { fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-body)', ...shorthands.margin('0') },
  checkin: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    alignItems: 'center',
    ...shorthands.gap('20px', '24px'),
    ...shorthands.border('2px', 'solid', 'var(--blue-950)'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.padding('18px', '22px'),
    ...shorthands.margin('0', '0', '28px'),
    '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: 'center', textAlign: 'center' },
    '@media print': { breakInside: 'avoid' },
  },
  checkinImg: { display: 'block', width: '168px', height: '168px' },
  checkinLabel: { display: 'block', fontSize: '13px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--leaf-700)' },
  checkinNumber: { display: 'block', fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 600, color: 'var(--blue-950)', ...shorthands.margin('4px', '0', '6px'), overflowWrap: 'anywhere' },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('12px', '20px'),
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' },
    '@media print': { display: 'none' },
  },
});

// The same calendar file as the conference page (escaped text, dates from convention2027).
const calendarFile = (number) => new Blob(
  [buildConventionIcs(convention2027, { description: number })],
  { type: 'text/calendar;charset=utf-8' },
);

export default function RegistrationConfirmationPage() {
  useNoIndex();
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const location = useLocation();
  const navigate = useNavigate();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const { number, session } = readOrderLookup(location.search);
  const [state, setState] = useState(number && session ? 'checking' : 'not_found');
  const [order, setOrder] = useState(null);
  const headingRef = useRef(null);
  const [qr, setQr] = useState('');

  // The check-in code: drawn in the browser from the link the server gives once paid.
  useEffect(() => {
    // Never leave one registration's code beside another's number.
    setQr('');
    if (!order?.checkinUrl) return undefined;
    let active = true;
    QRCode.toDataURL(order.checkinUrl, { errorCorrectionLevel: 'M', margin: 1, width: 336, color: { dark: '#041a47', light: '#ffffff' } })
      .then((url) => { if (active) setQr(url); })
      .catch(() => {});
    return () => { active = false; };
  }, [order]);

  useEffect(() => {
    if (!number || !session) return undefined;
    let active = true;
    let tries = 0;
    let timer;
    const check = async () => {
      tries += 1;
      const { ok, status, body } = await fetchOrderStatus(number, session);
      if (!active) return;
      if (!ok) {
        if (status === 404) {
          setState('not_found');
          return;
        }
        if (tries >= POLL_LIMIT) setState('pending');
        timer = setTimeout(check, nextDelay(tries));
        return;
      }
      setOrder(body);
      if (body.status === 'paid') {
        setState('paid');
      } else if (body.status === 'refunded') {
        setState('refunded');
      } else if (body.status === 'pending') {
        timer = setTimeout(check, nextDelay(tries));
        setState(tries < POLL_LIMIT ? 'checking' : 'pending');
      } else {
        setState('incomplete');
      }
    };
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [number, session]);

  useEffect(() => {
    if (state !== 'paid' || !order) return;
    clearDraft();
    headingRef.current?.focus();
    const key = `naacus27-purchase-${order.number}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // ignore
    }
    sendToGoogleAnalytics('purchase', {
      transaction_id: order.number,
      currency: (order.currency || 'usd').toUpperCase(),
      value: (order.amountCents || 0) / 100,
      items_count: order.ticketCount,
    });
  }, [state, order]);

  const downloadCalendar = () => {
    const url = URL.createObjectURL(calendarFile(order.number));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'naacus-2027.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const k = (key, values) => t(`registration2027.confirmation.${key}`, values);
  const toConference = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate('/2027');
  };

  let body;
  if (state === 'paid') {
    const typeName = (type) => t(`registration2027.types.${type}.name`);
    body = (
      <>
        <div className={styles.check} aria-hidden="true">✓</div>
        <h2 ref={headingRef} tabIndex={-1} className={styles.h2}>{k('headline')}</h2>
        <p className={styles.muted}>{k('numberLabel')}</p>
        <p className={styles.number}>{order.number}</p>
        <p className={styles.text}>
          {k('emailSent', { email: '\u0007' }).split('\u0007').map((part, i, all) => (
            <React.Fragment key={i}>{part}{i < all.length - 1 && <span className={styles.strong}>{order.email}</span>}</React.Fragment>
          ))}
        </p>
        {qr && (
          <div className={styles.checkin}>
            <img className={styles.checkinImg} src={qr} alt={k('checkinAlt', { number: order.number })} width="168" height="168" />
            <div>
              <span className={styles.checkinLabel}>{k('checkinTitle')}</span>
              <span className={styles.checkinNumber}>{order.number}</span>
              <p className={styles.panelText}>{k('checkinText')}</p>
            </div>
          </div>
        )}
        <ul className={styles.facts}>
          <li className={styles.fact}><span className={styles.factLabel}>{k('when')}</span><span className={styles.factValue}>{k('whenValue')}</span></li>
          <li className={styles.fact}><span className={styles.factLabel}>{k('where')}</span><span className={styles.factValue}>{k('whereValue')}</span></li>
          <li className={styles.fact}>
            <span className={styles.factLabel}>{k('paid')}</span>
            <span className={styles.factValue}>
              {formatMoney(order.amountCents || 0, order.currency, language)} · {t('registration2027.summary.tickets', { count: order.ticketCount })}
            </span>
          </li>
        </ul>
        <div className={styles.panel}>
          <div className={styles.panelSection}>
            <h3 className={styles.panelTitle}>{k('attendees')}</h3>
            <p className={styles.panelText}>{order.attendees.map((a) => `${a.firstName} ${a.lastName}, ${typeName(a.type)}`).join(' · ')}</p>
            <p className={styles.panelText} style={{ color: 'var(--ink-muted)' }}>
              {t(`registration2027.tickets.${order.pass}`)}
              {order.pass === 'day' && order.days?.length > 0 && ` · ${order.days.map((d) => formatDayShort(d, language)).join(', ')}`}
            </p>
          </div>
          {order.items?.length > 0 && (
            <div className={styles.panelSection}>
              <h3 className={styles.panelTitle}>{k('pickup')}</h3>
              <p className={styles.panelText}>
                {order.items.map((i) => `${i.quantity} × ${i.title}`).join(', ')} · {k('pickupNote')}
              </p>
            </div>
          )}
          {order.attendees.some((a) => a.sessions?.length) && (
            <div className={styles.panelSection}>
              <h3 className={styles.panelTitle}>{k('sessions')}</h3>
              {order.attendees.filter((a) => a.sessions?.length).map((a) => (
                <div key={`${a.firstName}-${a.lastName}`}>
                  <p className={styles.panelText}><strong>{a.firstName} {a.lastName}</strong></p>
                  <ul className={styles.panelText} style={{ margin: '2px 0 10px', paddingLeft: '20px' }}>
                    {a.sessions.map((x) => (
                      <li key={x.id}>
                        {`${formatDayShort(x.day, language)}, ${formatTime(x.start, language)} · ${x.title}${x.room ? ` · ${x.room}` : ''}${x.waiting ? ` (${k('waiting')})` : ''}`}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className={styles.panelText} style={{ color: 'var(--ink-muted)' }}>{k('sessionsNote')}</p>
            </div>
          )}
          <div className={styles.panelSection}>
            <h3 className={styles.panelTitle}>{k('hotel')}</h3>
            <p className={styles.panelText}>{k('hotelText')}</p>
          </div>
          <div className={styles.panelSection}>
            <h3 className={styles.panelTitle}>{k('change')}</h3>
            <p className={styles.panelText}><WithEmail i18nKey="registration2027.confirmation.changeText" /></p>
          </div>
        </div>
        <div className={styles.actions}>
          <Button onClick={downloadCalendar}>{k('calendar')}</Button>
          <Button variant="secondary" onClick={() => window.print()}>{k('print')}</Button>
          <Button variant="link" href="/2027" onClick={toConference}>{k('backToConference')}</Button>
        </div>
      </>
    );
  } else if (state === 'refunded') {
    body = (
      <>
        <h2 className={styles.h2}>{k('refundedTitle')}</h2>
        <p className={styles.muted}>{k('numberLabel')}</p>
        <p className={styles.number}>{order.number}</p>
        <p className={styles.text}><WithEmail i18nKey="registration2027.confirmation.refundedText" /></p>
        <div className={styles.actions}>
          <Button variant="link" href="/2027" onClick={toConference}>{k('backToConference')}</Button>
        </div>
      </>
    );
  } else if (state === 'checking') {
    body = <p className={styles.muted} role="status">{k('checking')}</p>;
  } else if (state === 'pending') {
    body = (
      <div role="status">
        <h2 className={styles.h2}>{k('pendingTitle')}</h2>
        <p className={styles.text}>{k('pendingText')}</p>
      </div>
    );
  } else if (state === 'incomplete') {
    body = (
      <>
        <h2 className={styles.h2}>{k('incompleteTitle')}</h2>
        <p className={styles.text}>{k('incompleteText')}</p>
        <div className={styles.actions}>
          <Button href={REGISTRATION_PATH} onClick={(event) => { event.preventDefault(); navigate(REGISTRATION_PATH); }}>{k('startAgain')}</Button>
          <Button variant="link" href="/2027" onClick={toConference}>{k('backToConference')}</Button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <h2 className={styles.h2}>{k('notFoundTitle')}</h2>
        <p className={styles.text}><WithEmail i18nKey="registration2027.confirmation.notFoundText" /></p>
        <div className={styles.actions}>
          <Button variant="link" href="/2027" onClick={toConference}>{k('backToConference')}</Button>
        </div>
      </>
    );
  }

  return (
    <>
      <RegistrationHero title={state === 'paid' ? k('title') : t('registration2027.title')} />
      <div className={styles.wrap}>{body}</div>
    </>
  );
}
