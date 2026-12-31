import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Eyebrow } from '../components/ui';
import NewsletterSignup from '../components/newsletter/NewsletterSignup';
import { sendToGoogleAnalytics } from '../services/googleAnalyticsService';
import {
  fetchCatalog, submitOrder, cancelOrder, rememberCheckout, openCheckout, forgetCheckout, handOverLookup, reconcileDraft, loadDraft, saveDraft, syncAttendees, orderLines, formatMoney,
  validateStep, stepOfField, toPayload, fieldId, ticketCount, sessionProgress, slotId, CONFIRMATION_PATH,
  canAddItem, itemQuantity, setItemLine, daysUntil,
} from '../data/registration2027';
import {
  RegistrationHero, StepBar, OrderSummary, ErrorSummary, WithEmail, STEP_KEYS,
} from '../components/registration/RegistrationParts';
import {
  TicketsStep, AttendeesStep, ContactStep, ReviewStep, formatDate, useErrorText,
} from '../components/registration/RegistrationSteps';
import {
  SessionsStep, sessionSummaryLines, formatSessionMoment,
} from '../components/registration/RegistrationExtras';
import useNoIndex from '../components/registration/useNoIndex';

const useStyles = makeStyles({
  main: {
    maxWidth: '1264px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('24px', '32px', '96px'),
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 380px',
    ...shorthands.gap('48px'),
    alignItems: 'start',
    '@media (max-width: 960px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
      ...shorthands.padding('24px', '20px', '64px'),
      ...shorthands.gap('0'),
    },
  },
  // Room under the form for the order bar pinned to the bottom of phones on the review step.
  mainPinned: { '@media (max-width: 960px)': { paddingBottom: '120px' } },
  side: {
    position: 'sticky',
    top: 'calc(var(--header-height, 84px) + 24px)',
    '@media (max-width: 960px)': { display: 'none' },
  },
  form: { minWidth: 0 },
  actions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    ...shorthands.gap('16px'),
    borderTop: '1px solid var(--line)',
    ...shorthands.margin('28px', '0', '0'),
    ...shorthands.padding('24px', '0', '0'),
    '@media (max-width: 640px)': { flexDirection: 'column-reverse', alignItems: 'stretch' },
  },
  actionsNote: {
    fontSize: '14px',
    color: 'var(--ink-muted)',
    ...shorthands.margin('0'),
    '@media (max-width: 640px)': { textAlign: 'center' },
  },
  buttons: {
    display: 'flex',
    ...shorthands.gap('12px'),
    '@media (max-width: 640px)': { flexDirection: 'column-reverse' },
  },
  banner: {
    ...shorthands.border('1.5px', 'solid', 'var(--sun-300)'),
    backgroundColor: 'var(--sun-50)',
    ...shorthands.borderRadius('14px'),
    ...shorthands.padding('16px', '20px'),
    ...shorthands.margin('0', '0', '24px'),
  },
  bannerTitle: { fontWeight: 700, color: 'var(--ink-strong)', ...shorthands.margin('0', '0', '4px') },
  bannerText: { color: 'var(--ink-body)', ...shorthands.margin('0') },
  // The test notice takes one line until the visitor asks for the full text.
  testLine: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: '10px',
    ...shorthands.padding('6px', '8px', '6px', '14px'),
    ...shorthands.borderRadius('10px'),
    ...shorthands.margin('0', '0', '18px'),
    fontSize: '14px',
    lineHeight: 1.4,
    '@media (max-width: 640px)': { fontSize: '13px', ...shorthands.padding('6px', '6px', '6px', '12px'), ...shorthands.margin('0', '0', '12px') },
  },
  testText: { flexGrow: 1, color: 'var(--ink-body)', ...shorthands.margin('0') },
  testLead: { fontWeight: 700, color: 'var(--ink-strong)' },
  testLong: { '@media (max-width: 640px)': { display: 'none' } },
  testShort: { display: 'none', '@media (max-width: 640px)': { display: 'inline' } },
  testMore: {
    minHeight: '28px',
    ...shorthands.padding('0', '4px'),
    ...shorthands.border('0'),
    backgroundColor: 'transparent',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 600,
    textDecorationLine: 'underline',
    cursor: 'pointer',
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '1px', ...shorthands.borderRadius('6px') },
  },
  notice: {
    maxWidth: '760px',
    boxSizing: 'border-box',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('56px', '32px', '96px'),
    '@media (max-width: 640px)': { ...shorthands.padding('40px', '20px', '64px') },
  },
  noticeTitle: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: 'clamp(26px, 3vw, 32px)',
    color: 'var(--blue-950)',
    ...shorthands.margin('8px', '0', '12px'),
  },
  noticeText: { fontSize: '17px', lineHeight: 1.6, color: 'var(--ink-body)', ...shorthands.margin('0', '0', '12px') },
  noticeActions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('16px', '24px'),
    ...shorthands.margin('24px', '0', '0'),
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  noticeSignup: { maxWidth: '560px', ...shorthands.margin('24px', '0', '0') },
  status: { fontSize: '17px', color: 'var(--ink-muted)' },
});

function TestNotice() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <div className={mergeClasses(styles.banner, styles.testLine)} role="note">
      <p className={styles.testText}>
        <span className={styles.testLead}>{t('registration2027.testNotice.lead')}</span>{' '}
        <span id="reg-test-notice">
          {open ? t('registration2027.testNotice.text') : (
            <>
              <span className={styles.testLong}>{t('registration2027.testNotice.line')}</span>
              <span className={styles.testShort}>{t('registration2027.testNotice.short')}</span>
            </>
          )}
        </span>{' '}
        <button type="button" className={styles.testMore} aria-expanded={open} aria-controls="reg-test-notice" onClick={() => setOpen((v) => !v)}>
          {open ? t('registration2027.testNotice.less') : t('registration2027.testNotice.more')}
        </button>
      </p>
    </div>
  );
}

function Notice({ state, catalog }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const k = (key) => `registration2027.notice.${key}`;
  let title;
  let text;
  let cta;
  let signup = null;
  let eyebrow = null;
  if (state === 'closed') {
    title = t(k('closedTitle'));
    text = <WithEmail i18nKey={k('closedText')} />;
    cta = <Button href="mailto:info@naacus.org">{t(k('closedCta'))}</Button>;
  } else if (state === 'sold_out') {
    title = t(k('soldOutTitle'));
    text = t(k('soldOutText'));
    cta = <Button href="mailto:info@naacus.org?subject=NAACUS%202027%20waiting%20list">{t(k('soldOutCta'))}</Button>;
  } else if (state === 'unavailable') {
    title = t('registration2027.title');
    text = <WithEmail i18nKey="registration2027.unavailable" />;
  } else {
    eyebrow = t(k('soonEyebrow'));
    title = t(k('soonTitle'));
    text = (
      <>
        {catalog?.opensOn ? `${t(k('opensOn'), { date: formatDate(catalog.opensOn, i18n.language || 'en') })} ` : ''}
        {t(k('soonText'))}
      </>
    );
    signup = <NewsletterSignup variant="conference" source="registration-page" />;
  }
  return (
    <div className={styles.notice}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className={styles.noticeTitle}>{title}</h2>
      <p className={styles.noticeText}>{text}</p>
      {signup && <div className={styles.noticeSignup}>{signup}</div>}
      <div className={styles.noticeActions}>
        {cta}
        <Button
          variant="link"
          href="/2027"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
            event.preventDefault();
            navigate('/2027');
          }}
        >
          {t(k('backToConference'))}
        </Button>
      </div>
    </div>
  );
}

export default function Registration2027Page() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const location = useLocation();
  const language = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';
  const navigate = useNavigate();
  // Back from Stripe: by its "Back" link (?cancelled=1) or the browser's Back button.
  const returning = new URLSearchParams(location.search).get('cancelled') === '1' || Boolean(openCheckout());
  // The page itself always asks the server, which decides (REGISTRATION_ENABLED, the SharePoint
  // dates and prices): the committee can test it from a direct link before it opens. The
  // site's buttons stay on "Save the date" until ShowRegisterButton is Yes in SharePoint.
  useNoIndex();

  const [catalog, setCatalog] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [draft, setDraft] = useState(() => loadDraft(language));
  const [step, setStep] = useState(() => (returning && ticketCount(loadDraft(language).tickets) ? 5 : 1));
  // none | checking | cancelled | unresolved: the Checkout the payer left, until its outcome is known.
  const [checkoutState, setCheckoutState] = useState('none');
  const [errors, setErrors] = useState({});
  const [openIndex, setOpenIndex] = useState(0);
  const [focusDay, setFocusDay] = useState(null);
  const [staleRemoved, setStaleRemoved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const headingRef = useRef(null);
  const errorRef = useRef(null);
  const started = useRef(false);
  const firstRender = useRef(true);

  /**
   * The payer left for Stripe and came back. Close that Checkout and free its places; if it was
   * paid (or is being paid) meanwhile, show the confirmation instead. The saved session stays
   * until the outcome is known, and Pay waits for it, so nobody pays twice.
   */
  const resolveCheckout = useCallback(async () => {
    const open = openCheckout();
    if (!open) return 'none';
    setCheckoutState('checking');
    const { ok, status, body } = await cancelOrder(open.number, open.session);
    if (ok && (body.status === 'cancelled' || body.status === 'expired')) {
      forgetCheckout();
      setCheckoutState('cancelled');
      sendToGoogleAnalytics('registration_payment_cancelled', { event_category: 'registration' });
      return 'cancelled';
    }
    if ((ok && (body.status === 'paid' || body.status === 'refunded')) || status === 409) {
      handOverLookup(open.number, open.session);
      forgetCheckout();
      navigate(CONFIRMATION_PATH, { replace: true });
      return 'paid';
    }
    if (status === 404) {
      forgetCheckout();
      setCheckoutState('none');
      return 'none';
    }
    setCheckoutState('unresolved');
    return 'unresolved';
  }, [navigate]);

  const loadCatalog = useCallback(async (isActive = () => true) => {
    const { ok, body } = await fetchCatalog();
    if (!isActive()) return;
    if (!ok) {
      setLoadState(body?.state === 'not_open' ? 'not_open' : 'unavailable');
      return;
    }
    setCatalog(body);
    setLoadState(body.state);
    // A draft saved earlier may hold choices the committee has since withdrawn.
    if (body.state === 'open') {
      setDraft((current) => {
        const result = reconcileDraft(current, body);
        if (result.removed) {
          setStaleRemoved(true);
          // Nothing left to register: start again from the tickets.
          if (!ticketCount(result.draft.tickets)) setStep(1);
        }
        return result.draft;
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      // Release a Checkout left open first, so its places show as free in the catalog.
      if ((await resolveCheckout()) === 'paid') return;
      await loadCatalog(() => active);
    })();
    // The browser's Back button can restore this page from its cache without reloading it.
    const onShow = async (event) => {
      if (!event.persisted) return;
      if ((await resolveCheckout()) !== 'paid') await loadCatalog();
    };
    window.addEventListener('pageshow', onShow);
    return () => {
      active = false;
      window.removeEventListener('pageshow', onShow);
    };
  }, [resolveCheckout, loadCatalog]);

  useEffect(() => { saveDraft(draft); }, [draft]);

  // A new step: move focus to its heading and announce "Step 2 of 4: Attendees".
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const name = t(`registration2027.steps.${STEP_KEYS[step - 1]}`);
    setAnnouncement(t('registration2027.steps.announce', { n: step, name }));
    headingRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'auto' });
    sendToGoogleAnalytics('registration_step', { event_category: 'registration', step, step_name: STEP_KEYS[step - 1] });
  }, [step, t]);

  const update = useCallback((patch) => {
    setDraft((current) => {
      const next = { ...current, ...patch };
      if (patch.tickets) next.attendees = syncAttendees(next.tickets, current.attendees);
      return next;
    });
    if (!started.current) {
      started.current = true;
      sendToGoogleAnalytics('registration_start', { event_category: 'registration' });
    }
  }, []);

  const {
    lines, itemLines, total, count, itemCount,
  } = useMemo(() => orderLines(catalog, draft), [catalog, draft]);

  // A form left open past the pre-order date reads the catalog again (every 5 minutes, and when
  // the page is shown again), so it stops offering items the server would refuse.
  const preorderEnd = catalog?.itemsPreorderEndsOn;
  useEffect(() => {
    if (!preorderEnd) return undefined;
    const check = () => { if (document.visibilityState !== 'hidden' && daysUntil(preorderEnd) < 0) loadCatalog(); };
    const timer = setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [preorderEnd, loadCatalog]);

  // ---- conference items: one set of actions for the item cards and "Your order" ----
  // A removed line can be put back ("Undo") until something else changes; the line just
  // added is highlighted, and marked "Added", for 2 seconds.
  const [undoLine, setUndoLine] = useState(null);
  const [lastAdded, setLastAdded] = useState(null);
  // After Undo, keyboard focus goes back to the restored line (its Remove button).
  const [focusLine, setFocusLine] = useState(null);
  useEffect(() => {
    if (!lastAdded) return undefined;
    const timer = setTimeout(() => setLastAdded(null), 2000);
    return () => clearTimeout(timer);
  }, [lastAdded]);
  const lineName = useCallback((id, option) => {
    const item = catalog?.items?.find((it) => it.id === id);
    const name = item ? (item.title[language] || item.title.en) : '';
    return option ? `${name}, ${option}` : name;
  }, [catalog, language]);
  const announceItem = useCallback((id, option, quantity, nextItems) => {
    const next = orderLines(catalog, { ...draft, items: nextItems });
    setAnnouncement(t('registration2027.items.announce', { item: lineName(id, option), count: quantity, total: formatMoney(next.total, catalog.currency, language) }));
  }, [catalog, draft, language, lineName, t]);
  const cart = useMemo(() => {
    const self = {
    undoLine,
    lastAdded: lastAdded && lastAdded.key,
    canAdd: (id, option) => canAddItem(catalog, draft, id, option),
    // focusUndo: the change was made in "Your order", so focus moves to Undo when the line goes.
    setQuantity: (id, option, quantity, { focusUndo = false } = {}) => {
      if (quantity <= 0 && itemQuantity(draft, id, option) > 0) {
        self.removeLine(id, option, { focusUndo });
        return;
      }
      const before = itemQuantity(draft, id, option);
      const nextItems = setItemLine(draft.items, id, option, quantity);
      setUndoLine(null);
      update({ items: nextItems });
      if (quantity > before) setLastAdded({ key: `${id}|${option || ''}`, at: Date.now() });
      announceItem(id, option, quantity, nextItems);
    },
    removeLine: (id, option, { focusUndo = false } = {}) => {
      const lines = draft.items || [];
      const index = lines.findIndex((l) => l.id === id && (l.option || '') === (option || ''));
      if (index === -1) return;
      const line = lines[index];
      const nextItems = lines.filter((_, i) => i !== index);
      update({ items: nextItems });
      setUndoLine({ line, index, label: `${line.quantity} × ${lineName(id, option)}`, focus: focusUndo });
      announceItem(id, option, 0, nextItems);
    },
    undo: () => {
      if (!undoLine) return;
      const lines = [...(draft.items || [])];
      lines.splice(Math.min(undoLine.index, lines.length), 0, undoLine.line);
      setUndoLine(null);
      update({ items: lines });
      setFocusLine(`${undoLine.line.id}|${undoLine.line.option || ''}`);
      announceItem(undoLine.line.id, undoLine.line.option, undoLine.line.quantity, lines);
    },
    focusLine,
    focusDone: () => setFocusLine(null),
    };
    return self;
  }, [undoLine, lastAdded, focusLine, catalog, draft, update, announceItem, lineName]);
  // Any other change ends the chance to undo a removed line.
  const updateForm = useCallback((patch) => { setUndoLine(null); update(patch); }, [update]);

  const labelFor = useCallback((field) => {
    const r = (key, values) => t(`registration2027.${key}`, values);
    const [head, a, b] = field.split('.');
    const slotLabel = (who, slotKey) => {
      const person = draft.attendees[who];
      const day = slotKey.slice(0, 10);
      const time = `${slotKey.slice(11, 13)}:${slotKey.slice(13, 15)}`;
      return `${person?.firstName || r(`types.${person?.type}.name`)} · ${formatSessionMoment(day, time, language)}`;
    };
    const sessionById = (id) => catalog?.sessions?.find((x) => x.id === Number(id));
    if (head === 'attendees' && b === 'slot') return slotLabel(Number(a), field.split('.')[3]);
    if (head === 'attendees' && b === 'sessions') return `${draft.attendees[Number(a)]?.firstName || ''} · ${r('steps.sessions')}`;
    if (head === 'sessions') {
      const session = sessionById(a);
      return session ? (session.title[language] || session.title.en) : r('steps.sessions');
    }
    if (head === 'items') {
      const line = draft.items?.[Number(a)];
      const item = line && catalog?.items?.find((x) => x.id === line.id);
      return item ? `${item.title[language] || item.title.en}${line.option ? `, ${line.option}` : ''}` : r('items.title');
    }
    if (head === 'attendees') {
      const attendee = draft.attendees[Number(a)];
      const card = r('attendees.card', { n: Number(a) + 1, type: attendee ? r(`types.${attendee.type}.name`) : '' });
      return `${card} · ${r(`attendees.${b}`)}`;
    }
    if (head === 'payer') return r(`contact.${a === 'region' ? (draft.payer.country === 'CA' ? 'province' : 'state') : a}`);
    if (head === 'emergency') return `${r('contact.emergency')} · ${r(a === 'name' ? 'contact.emergencyName' : 'contact.emergencyPhone')}`;
    if (head === 'tickets') return r('tickets.who');
    if (head === 'days') return r('tickets.days');
    if (head === 'photoConsent') return r('contact.consents');
    if (head === 'termsAccepted') return r('contact.consents');
    if (head === 'promoCode') return r('review.promo');
    return field;
  }, [draft, t, catalog, language]);

  // Where a summary link takes the visitor: the field itself, or the slot or section it belongs to.
  const errorTarget = useCallback((field) => {
    if (field.startsWith('tickets.')) return fieldId('tickets');
    if (field.startsWith('items')) return fieldId('items');
    if (field.startsWith('sessions.')) {
      const id = Number(field.split('.')[1]);
      const session = catalog?.sessions?.find((x) => x.id === id);
      const who = draft.attendees.findIndex((p) => Object.values(p.sessionAnswers || {}).includes(id));
      if (session && who !== -1) return fieldId(`attendees.${who}.slot.${slotId(session)}`);
    }
    return fieldId(field);
  }, [catalog, draft]);

  const errorText = useErrorText();
  const errorItems = useMemo(() => Object.entries(errors).map(([field, code]) => ({
    field,
    id: errorTarget(field),
    label: labelFor(field),
    message: errorText(field, code),
  })), [errors, labelFor, errorText, errorTarget]);

  const showErrors = (found) => {
    setErrors(found);
    const firstCard = Object.keys(found).find((f) => f.startsWith('attendees.'));
    if (firstCard) setOpenIndex(Number(firstCard.split('.')[1]));
    setTimeout(() => errorRef.current?.focus(), 0);
  };

  const goTo = (next) => {
    setErrors({});
    setFormError('');
    if (next === 2) {
      const firstOpen = draft.attendees.findIndex((a) => !a.firstName.trim() || !a.lastName.trim());
      setOpenIndex(firstOpen === -1 ? 0 : firstOpen);
    }
    if (next === 3) {
      const firstTodo = draft.attendees.findIndex((a) => sessionProgress(catalog, a, draft).answered < sessionProgress(catalog, a, draft).total);
      setOpenIndex(firstTodo === -1 ? 0 : firstTodo);
    }
    if (next === 4 && draft.payer.attending && !draft.payer.firstName) {
      const me = draft.attendees.find((a) => catalog.types.find((x) => x.id === a.type)?.adult);
      if (me) update({ payer: { ...draft.payer, firstName: me.firstName, lastName: me.lastName, email: me.email } });
    }
    setStep(next);
  };

  const onContinue = () => {
    const found = validateStep(step, draft, catalog);
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }
    if (step === 2 && openIndex < draft.attendees.length - 1) {
      // Cards open one at a time, as in the design: "Continue" moves to the next unfilled card first.
      const nextOpen = draft.attendees.findIndex((a, i) => i > openIndex && (!a.firstName.trim() || !a.lastName.trim()));
      if (nextOpen !== -1) {
        setErrors({});
        setOpenIndex(nextOpen);
        setTimeout(() => document.getElementById(fieldId(`attendees.${nextOpen}.firstName`))?.focus(), 0);
        return;
      }
    }
    goTo(step + 1);
  };

  const onPay = async () => {
    for (let s = 1; s <= 5; s += 1) {
      const found = validateStep(s, draft, catalog);
      if (Object.keys(found).length) {
        if (s !== step) setStep(s);
        showErrors(found);
        return;
      }
    }
    setSubmitting(true);
    setFormError('');
    // An earlier Checkout whose outcome is still unknown: settle it before opening another.
    if (checkoutState === 'checking' || checkoutState === 'unresolved') {
      const outcome = await resolveCheckout();
      if (outcome === 'paid') return;
      if (outcome === 'unresolved') {
        setSubmitting(false);
        setFormError(t('registration2027.errors.server'));
        setTimeout(() => errorRef.current?.focus(), 0);
        return;
      }
    }
    sendToGoogleAnalytics('begin_checkout', { currency: (catalog.currency || 'usd').toUpperCase(), value: total / 100, items_count: count });
    const { ok, status, body } = await submitOrder(toPayload(draft, catalog));
    const localCheckout = process.env.NODE_ENV === 'development' && /^\/2027\/register\/confirmation\?/.test(body.checkoutUrl || '');
    if (ok && body.checkoutUrl && (localCheckout || /^https:\/\/checkout\.stripe\.com\//.test(body.checkoutUrl))) {
      if (body.session) rememberCheckout(body.number, body.session);
      window.location.assign(body.checkoutUrl);
      return;
    }
    setSubmitting(false);
    if (status === 400 && Array.isArray(body.errors) && body.errors.length) {
      const found = Object.fromEntries(body.errors.map((e) => [e.field, e.code]));
      // An item no longer offered (its pre-order date passed while the form was open): read the
      // catalog again, which takes it out of the order and says so.
      if (body.errors.some((e) => e.field.startsWith('items') && e.code === 'not_offered')) loadCatalog();
      const target = Math.min(...body.errors.map((e) => stepOfField(e.field)));
      if (target !== step) setStep(target);
      showErrors(found);
      return;
    }
    if (status === 409 && (body.code === 'closed' || body.code === 'sold_out')) {
      setLoadState(body.code);
      return;
    }
    setFormError(t(`registration2027.errors.${status === 429 ? 'rate' : 'server'}`));
    setTimeout(() => errorRef.current?.focus(), 0);
  };

  const jump = (item) => {
    const parts = item.field.split('.');
    // The field may be on another step (a server answer can list session and item errors).
    const target = stepOfField(item.field);
    if (target && target !== step) setStep(target);
    if (item.field.startsWith('attendees.')) setOpenIndex(Number(parts[1]));
    if (parts[0] === 'attendees' && parts[2] === 'slot') setFocusDay({ day: parts[3].slice(0, 10) });
    if (item.field.startsWith('sessions.')) {
      const id = Number(parts[1]);
      const who = draft.attendees.findIndex((a) => Object.values(a.sessionAnswers || {}).includes(id));
      if (who !== -1) setOpenIndex(who);
      const session = catalog?.sessions?.find((s) => s.id === id);
      if (session) setFocusDay({ day: session.day });
    }
    // The field may be on a person or day that opens on the next render: try a few times.
    let tries = 0;
    const focus = () => {
      const el = document.getElementById(item.id);
      if (el) {
        el.focus();
        el.scrollIntoView({ block: 'center' });
      } else if (tries < 5) {
        tries += 1;
        setTimeout(focus, 50);
      }
    };
    setTimeout(focus, 0);
  };

  const hero = <RegistrationHero compact title={t('registration2027.title')} />;

  if (loadState === 'loading') {
    return (
      <>
        {hero}
        <div className={styles.notice}><p className={styles.status} role="status">{t('registration2027.loading')}</p></div>
      </>
    );
  }
  if (loadState !== 'open' || !catalog) {
    return (
      <>
        {hero}
        <Notice state={loadState} catalog={catalog} />
      </>
    );
  }

  const passLabel = t(`registration2027.tickets.${draft.pass}`);
  const earlyBirdText = catalog.earlyBirdEndsOn ? t('registration2027.tickets.earlyBird', { date: formatDate(catalog.earlyBirdEndsOn, language) }) : '';
  const sessionLines = step === 3 && (catalog.sessions || []).some((s) => s.signUp) ? sessionSummaryLines(t, catalog, draft) : [];
  const seeItems = () => {
    const section = document.getElementById(fieldId('items'));
    if (!section) return;
    section.scrollIntoView({ block: 'start' });
    document.getElementById('reg-items-title')?.setAttribute('tabindex', '-1');
    document.getElementById('reg-items-title')?.focus();
  };
  const summaryProps = {
    announcement,
    lines,
    itemLines,
    sessionLines,
    total,
    count,
    itemCount,
    currency: catalog.currency,
    language,
    passLabel,
    earlyBirdText,
    cart,
    step,
    offersItems: (catalog.items || []).length > 0,
    onChangeTickets: () => goTo(1),
    onSeeItems: step === 5 ? seeItems : null,
  };
  const stepProps = { catalog, draft, update: updateForm, errors, headingRef };
  const note = {
    1: `${t('registration2027.summary.tickets', { count })} · ${formatMoney(total, catalog.currency, language)}`,
    2: t('registration2027.attendees.keepNote'),
    3: t('registration2027.attendees.keepNote'),
    4: t('registration2027.attendees.keepNote'),
    5: t('registration2027.review.payNote'),
  }[step];
  const continueLabel = {
    1: t('registration2027.tickets.continue'),
    2: t('registration2027.attendees.continue'),
    3: t('registration2027.sessions.continue'),
    4: t('registration2027.contact.continue'),
  }[step];
  const backLabel = {
    2: t('registration2027.attendees.back'),
    3: t('registration2027.sessions.back'),
    4: t('registration2027.contact.back'),
    5: t('registration2027.review.back'),
  }[step];

  return (
    <>
      {hero}
      <p className="visually-hidden" aria-live="polite">{announcement}</p>
      <div className={mergeClasses(styles.main, step === 5 && styles.mainPinned)}>
        <form className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); if (step === 5) onPay(); else onContinue(); }}>
          {catalog.testMode && <TestNotice />}
          <StepBar step={step} />
          <OrderSummary placement="bar" pinned={step === 5} {...summaryProps} />
          {staleRemoved && (
            <div className={styles.banner} role="status">
              <p className={styles.bannerTitle}>{t('registration2027.review.staleTitle')}</p>
              <p className={styles.bannerText}>{t('registration2027.review.staleText')}</p>
            </div>
          )}
          {checkoutState === 'cancelled' && step === 5 && (
            <div className={styles.banner} role="status">
              <p className={styles.bannerTitle}>{t('registration2027.review.cancelled')}</p>
              <p className={styles.bannerText}>{t('registration2027.review.cancelledText')}</p>
            </div>
          )}
          <ErrorSummary ref={errorRef} items={errorItems} onJump={jump} formError={formError} />
          {step === 1 && <TicketsStep {...stepProps} />}
          {step === 2 && <AttendeesStep {...stepProps} openIndex={openIndex} setOpenIndex={setOpenIndex} />}
          {step === 3 && <SessionsStep {...stepProps} openIndex={openIndex} setOpenIndex={setOpenIndex} focusDay={focusDay} />}
          {step === 4 && <ContactStep {...stepProps} />}
          {step === 5 && <ReviewStep {...stepProps} goTo={goTo} cart={cart} />}
          <div className={styles.actions}>
            <p className={styles.actionsNote}>{note}</p>
            <div className={styles.buttons}>
              {step > 1 && <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={submitting}>{backLabel}</Button>}
              {step < 5 ? (
                <Button type="submit">{continueLabel}</Button>
              ) : (
                <Button type="submit" variant="sun" disabled={submitting} aria-busy={submitting || undefined}>
                  {submitting ? t('registration2027.review.paying') : t('registration2027.review.pay', { amount: formatMoney(total, catalog.currency, language) })}
                </Button>
              )}
            </div>
          </div>
        </form>
        <div className={styles.side}>
          <OrderSummary placement="side" {...summaryProps} />
        </div>
      </div>
    </>
  );
}
