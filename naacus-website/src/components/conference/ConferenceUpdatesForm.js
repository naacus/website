import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, Field } from '../ui';
import { colors } from '../../config/theme';
import { OUTSIDE_US } from '../../services/outreach';
import { subscribe, saveProfile } from '../../services/newsletterApi';
import { attributionForSignup } from '../../services/attribution';
import { markUpdatesSubscribed } from '../../services/updatesCardState';
import { trackFormError, trackFormStart, trackGetUpdatesClick, trackSignup } from '../../services/conferenceAnalytics';

/**
 * "Get updates" for NAACUS 2027 (mockup: canvas page "Conference 2027 · Ad Grants landing page").
 * Email only, with the consent line under the button. Success is shown only once the server has
 * saved the address; then an optional "Help us plan" step that never blocks the sign-up.
 *  - tone "dark" on blue bands, "light" on paper
 *  - placement names where it sits (hero, mid, registration, final) for analytics and the list
 */
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
// U.S. states, D.C. and territories, sorted by name (codes match the server's list).
const STATE_NAMES = {};
export const US_STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AS', 'American Samoa'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'],
  ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'],
  ['GU', 'Guam'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'],
  ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'],
  ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
  ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'],
  ['ND', 'North Dakota'], ['MP', 'Northern Mariana Islands'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'], ['PR', 'Puerto Rico'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
  ['TN', 'Tennessee'], ['TX', 'Texas'], ['VI', 'U.S. Virgin Islands'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
  ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
];
US_STATES.forEach(([code, name]) => { STATE_NAMES[code] = name; });

const focusRing = { outline: '3px solid var(--blue-500)', outlineOffset: '2px' };
const useStyles = makeStyles({
  // The sun button's white focus ring would vanish on the light bands.
  submitOnLight: { '&:focus-visible': { outline: `3px solid ${colors.primary.darkest}`, outlineOffset: '2px' } },
  form: { display: 'flex', flexDirection: 'column', ...shorthands.gap('12px'), minWidth: 0 },
  label: { fontSize: '15px', fontWeight: 600, color: 'var(--ink-strong)' },
  labelDark: { color: '#ffffff' },
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    ...shorthands.gap('12px'),
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  stacked: { gridTemplateColumns: '1fr' },
  input: {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: '56px',
    ...shorthands.padding('0', '18px'),
    ...shorthands.borderRadius('14px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control, #9aa3b5)'),
    backgroundColor: '#ffffff',
    fontFamily: 'var(--font-sans)',
    fontSize: '17px',
    color: 'var(--ink-strong)',
    ':focus-visible': focusRing,
  },
  invalid: { ...shorthands.borderColor('var(--error)'), boxShadow: '0 0 0 3px rgba(196, 43, 28, 0.14)' },
  error: { ...shorthands.margin('0'), fontSize: '15px', fontWeight: 600, lineHeight: 1.5, color: 'var(--error)' },
  errorDark: { color: '#ffd2cc' },
  fine: { ...shorthands.margin('0'), fontSize: '14px', lineHeight: 1.6, color: 'var(--ink-muted)', '& a': { color: 'inherit', textDecorationLine: 'underline' } },
  fineDark: { color: 'rgba(255, 255, 255, 0.82)' },
  spinner: {
    width: '18px', height: '18px', ...shorthands.borderRadius('50%'), boxSizing: 'border-box',
    ...shorthands.border('2.5px', 'solid', 'rgba(4, 26, 71, 0.25)'), borderTopColor: 'var(--blue-950)',
    animationName: { to: { transform: 'rotate(360deg)' } }, animationDuration: '0.8s', animationIterationCount: 'infinite', animationTimingFunction: 'linear',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
  },
  done: { display: 'flex', flexDirection: 'column', ...shorthands.gap('8px'), ':focus': { outlineStyle: 'none' } },
  doneTitle: { ...shorthands.margin('0'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '28px', lineHeight: 1.15, color: 'var(--ink-strong)' },
  doneText: { ...shorthands.margin('0'), fontSize: '16.5px', lineHeight: 1.6, color: 'var(--ink-body)' },
  onDark: { color: '#ffffff' },
  onDarkMuted: { color: 'rgba(255, 255, 255, 0.88)' },
  dialog: {
    width: 'min(620px, calc(100vw - 24px))',
    maxHeight: 'calc(100vh - 24px)',
    boxSizing: 'border-box',
    ...shorthands.padding('0'),
    ...shorthands.border('0'),
    ...shorthands.borderRadius('22px'),
    boxShadow: '0 24px 64px rgba(4, 26, 71, 0.35)',
    '::backdrop': { backgroundColor: 'rgba(6, 16, 40, 0.6)' },
  },
  dialogHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', ...shorthands.gap('12px') },
  dialogDone: {
    display: 'flex', alignItems: 'center', ...shorthands.gap('6px'), ...shorthands.margin('0', '0', '8px'),
    fontSize: '14px', fontWeight: 700, color: 'var(--leaf-700)',
  },
  dialogTitle: { ...shorthands.margin('0', '0', '4px'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '26px', lineHeight: 1.2, color: 'var(--ink-strong)' },
  profile: {
    backgroundColor: '#ffffff',
    color: 'var(--ink-body)',
    ...shorthands.padding('28px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('18px'),
    '@media (max-width: 560px)': { ...shorthands.padding('20px', '16px') },
  },
  optional: { fontWeight: 500, color: 'var(--ink-muted)' },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    ...shorthands.gap('14px'),
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  span: { gridColumn: '1 / -1' },
  actions: { display: 'flex', flexWrap: 'wrap', ...shorthands.gap('12px'), alignItems: 'center' },
  hidden: { position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' },
  // "Thank you" after the optional step: a card over the page that fades out on its own.
  toast: {
    position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 2000,
    width: 'min(460px, calc(100vw - 32px))', boxSizing: 'border-box',
    display: 'flex', alignItems: 'flex-start', ...shorthands.gap('14px'), ...shorthands.padding('18px', '18px', '18px', '20px'),
    backgroundColor: '#ffffff', color: 'var(--ink-body)', ...shorthands.borderRadius('18px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'), boxShadow: '0 18px 48px rgba(4, 26, 71, 0.22)',
    animationName: [
      { from: { opacity: 0, transform: 'translate(-50%, 12px)' }, to: { opacity: 1, transform: 'translate(-50%, 0)' } },
    ],
    animationDuration: '0.25s',
    animationTimingFunction: 'ease-out',
    transitionProperty: 'opacity, transform',
    transitionDuration: '0.6s',
    '@media (max-width: 560px)': { bottom: '96px' },
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none', transitionDuration: '0s' },
  },
  toastLeaving: { opacity: 0, transform: 'translate(-50%, 12px)' },
  toastBody: { display: 'flex', flexDirection: 'column', ...shorthands.gap('4px'), flexGrow: 1 },
  toastTitle: { ...shorthands.margin('0'), fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '22px', color: 'var(--ink-strong)' },
  toastText: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.55 },
  close: {
    flexShrink: 0, width: '44px', height: '44px', ...shorthands.margin('-10px', '-10px', '0', '0'), display: 'grid', placeItems: 'center',
    ...shorthands.border('0'), ...shorthands.borderRadius('50%'), backgroundColor: 'transparent', color: 'var(--ink-muted)', cursor: 'pointer',
    ':hover': { backgroundColor: 'var(--surface-paper)' },
    ':focus-visible': focusRing,
  },
});

// The diocese list (scripts/update-dioceses.js), loaded once, only when the details step opens.
let dioceseList = null;
const loadDioceses = () => {
  if (!dioceseList) {
    dioceseList = fetch('/data/us-dioceses.json')
      .then((res) => (res.ok ? res.json() : { dioceses: [] }))
      .then((data) => (Array.isArray(data.dioceses) ? data.dioceses : []))
      .catch(() => { dioceseList = null; return []; });
  }
  return dioceseList;
};
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const TOAST_MS = 6000;
const FADE_MS = 600;

/** The "Thank you" card: shown over the page, then fades out by itself (or closes at once). */
function ThanksToast({ onDone }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fade = setTimeout(() => setLeaving(true), TOAST_MS);
    const end = setTimeout(onDone, TOAST_MS + (reduce ? 0 : FADE_MS));
    return () => { clearTimeout(fade); clearTimeout(end); };
  }, [onDone]);
  return createPortal(
    <div className={mergeClasses(styles.toast, leaving && styles.toastLeaving)} role="status" aria-live="polite">
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--leaf-700)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 2 }}>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      <div className={styles.toastBody}>
        <p className={styles.toastTitle}>{t('conferenceUpdates.thanksTitle')}</p>
        <p className={styles.toastText}>{t('conferenceUpdates.thanksText')}</p>
      </div>
      <button type="button" className={styles.close} onClick={onDone} aria-label={t('conferenceUpdates.close')}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>,
    document.body,
  );
}

export default function ConferenceUpdatesForm({ placement, tone = 'light', stacked = false, heading, className, onSubscribed }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const uid = useId();
  const siteLang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en';
  const dark = tone === 'dark';
  const [email, setEmail] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | sending | saved | profileSending | thanks
  const [toast, setToast] = useState(false);
  const [error, setError] = useState(null); // { reason, text }
  const [sentTo, setSentTo] = useState('');
  const [profileKey, setProfileKey] = useState('');
  const [profile, setProfile] = useState({ firstName: '', lastName: '', state: '', language: siteLang, diocese: '', parish: '' });
  const [dioceses, setDioceses] = useState([]);
  useEffect(() => {
    if (phase !== 'saved') return undefined;
    let live = true;
    loadDioceses().then((list) => { if (live) setDioceses(list); });
    return () => { live = false; };
  }, [phase]);
  // The state comes from the diocese. Asked only when the diocese spans two states (a choice of
  // those two), or has none (eparchies, the military, the Ordinariate) or was typed in (all states).
  // Only a diocese from the official list (or "Outside the United States") can be sent.
  const outsideLabel = t('outreach.picker.outside');
  const picked = !profile.diocese.trim() ? null
    : sameName(profile.diocese, outsideLabel) || sameName(profile.diocese, OUTSIDE_US) ? { name: OUTSIDE_US, states: [], kind: 'outside' }
      : dioceses.find((d) => sameName(d.name, profile.diocese)) || null;
  const [dioceseError, setDioceseError] = useState(false);
  const stateChoices = !picked || picked.kind === 'outside' || picked.states.length === 1
    ? null
    : US_STATES.filter(([code]) => !picked?.states.length || picked.states.includes(code));
  // A state kept from an earlier diocese is sent only if it is still one of the choices.
  const stateToSave = picked?.states.length === 1
    ? picked.states[0]
    : (stateChoices && stateChoices.some(([code]) => code === profile.state) ? profile.state : '');
  const [profileError, setProfileError] = useState('');
  const started = useRef(false);
  const honeypot = useRef(null);
  const inputRef = useRef(null);
  const doneRef = useRef(null);
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const [formHeight, setFormHeight] = useState(0);
  const emailId = `${uid}-email`;
  const consentId = `${uid}-consent`;
  const errorId = `${uid}-error`;

  // Confirmation and thanks take focus, so screen readers and keyboards follow the change.
  // The dialog opens over the page; closing it (Save, Skip, ×, Esc or a click outside) returns
  // focus to the confirmation.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (phase === 'saved' && dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (phase === 'thanks') doneRef.current?.focus();
  }, [phase]);
  const closedRef = useRef(false);
  const finish = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (dialogRef.current?.open && typeof dialogRef.current.close === 'function') dialogRef.current.close();
    setPhase('thanks');
    setToast(true);
  };
  const hideToast = React.useCallback(() => setToast(false), []);

  const fail = (reason) => {
    const key = { invalid_email: 'errorEmail', rate_limited: 'errorBusy', network: 'errorNetwork' }[reason] || 'errorServer';
    setError({ reason, text: t(`conferenceUpdates.${key}`) });
    trackFormError(placement, reason);
    inputRef.current?.focus();
  };

  const onChange = (event) => {
    setEmail(event.target.value);
    if (error?.reason === 'invalid_email') setError(null);
    if (!started.current && event.target.value) {
      started.current = true;
      trackFormStart(placement);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (phase === 'sending') return;
    const value = email.trim();
    if (!EMAIL_RE.test(value)) { fail('invalid_email'); return; }
    setError(null);
    setPhase('sending');
    const result = await subscribe({
      topic: 'conference2027',
      email: value,
      language: siteLang,
      source: `conference-${placement}`,
      attribution: attributionForSignup(),
      website: honeypot.current?.value || '',
    });
    if (result.ok && result.data?.status === 'subscribed') {
      // A filled hidden field means a bot: it sees the usual answer, but no conversion is counted.
      const bot = Boolean(honeypot.current?.value.trim());
      if (!bot) trackSignup(placement, siteLang);
      // Signed up anywhere: the "Get updates" corner card stops showing on this browser.
      markUpdatesSubscribed();
      onSubscribed?.();
      // The details step starts in the language used for the sign-up.
      setProfile((p) => ({ ...p, language: siteLang }));
      setFormHeight(formRef.current?.offsetHeight || 0);
      setSentTo(value);
      setProfileKey(result.data.profileKey || '');
      closedRef.current = false;
      setPhase('saved');
      return;
    }
    setPhase('idle');
    if (result.status === 400 && result.data?.code === 'invalid_email') fail('invalid_email');
    else if (result.status === 429) fail('rate_limited');
    else if (result.status === 0) fail('network');
    else fail('server');
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    if (phase === 'profileSending') return;
    setProfileError('');
    if (profile.diocese.trim() && !picked) {
      setDioceseError(true);
      document.getElementById(`${uid}-diocese`)?.focus();
      return;
    }
    setPhase('profileSending');
    const diocese = picked ? picked.name : '';
    const result = await saveProfile({ profileKey, ...profile, diocese, state: stateToSave, website: honeypot.current?.value || '' });
    // Closed (Skip, ×, Esc) while saving: the answer no longer changes anything on screen.
    if (closedRef.current) return;
    if (result.ok) { finish(); return; }
    setPhase('saved');
    if (result.status === 400) { setDioceseError(true); return; }
    setProfileError(t(result.status === 429 ? 'conferenceUpdates.errorBusy' : 'conferenceUpdates.errorProfile'));
  };

  const set = (key) => (event) => setProfile((p) => ({ ...p, [key]: event.target.value }));
  const strong = dark ? styles.onDark : undefined;
  const muted = dark ? styles.onDarkMuted : undefined;

  // Signed up: the confirmation takes the form's place at the same height (nothing on the page
  // moves), and the optional "Help us plan" opens in a dialog over the page.
  if (phase !== 'idle' && phase !== 'sending') {
    return (
      <>
        <div className={mergeClasses(styles.done, className)} style={{ minHeight: formHeight || undefined }} role="status" tabIndex={-1} ref={doneRef}>
          <p className={mergeClasses(styles.doneTitle, strong)}>{t('conferenceUpdates.doneTitle')}</p>
          <p className={mergeClasses(styles.doneText, muted)}>{t('conferenceUpdates.doneText', { email: sentTo })}</p>
        </div>
        {(phase === 'saved' || phase === 'profileSending') && (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
          <dialog
            ref={dialogRef}
            className={styles.dialog}
            aria-labelledby={`${uid}-plan`}
            aria-describedby={`${uid}-plan-text`}
            onCancel={(e) => { e.preventDefault(); finish(); }}
            onClick={(e) => { if (e.target === dialogRef.current) finish(); }}
          >
            <form className={styles.profile} onSubmit={saveDetails}>
              <div className={styles.dialogHead}>
                <div>
                  <p className={styles.dialogDone}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    {t('conferenceUpdates.doneTitle')}
                  </p>
                  <h2 id={`${uid}-plan`} className={styles.dialogTitle}>
                    {t('conferenceUpdates.planTitle')} <span className={styles.optional}>{t('conferenceUpdates.optional')}</span>
                  </h2>
                  <p id={`${uid}-plan-text`} className={styles.fine}>{t('conferenceUpdates.planText')}</p>
                </div>
                <button type="button" className={styles.close} onClick={finish} aria-label={t('conferenceUpdates.close')}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
              <div className={styles.grid}>
                <Field label={t('conferenceUpdates.firstName')} autoComplete="given-name" maxLength={80} value={profile.firstName} onChange={set('firstName')} />
                <Field label={t('conferenceUpdates.lastName')} autoComplete="family-name" maxLength={80} value={profile.lastName} onChange={set('lastName')} />
                <div className={styles.span}>
                  <Field
                    id={`${uid}-diocese`}
                    label={t('conferenceUpdates.diocese')}
                    hint={t('conferenceUpdates.dioceseHint')}
                    error={dioceseError ? t('outreach.picker.error') : undefined}
                    list={`${uid}-dioceses`}
                    autoComplete="off"
                    maxLength={160}
                    value={profile.diocese}
                    onChange={(e) => { setDioceseError(false); set('diocese')(e); }}
                    onBlur={() => { if (profile.diocese.trim() && !picked) setDioceseError(true); }}
                  />
                  <datalist id={`${uid}-dioceses`}>
                    {dioceses.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.states.length ? d.states.map((c) => STATE_NAMES[c] || c).join(' · ') : t('conferenceUpdates.dioceseNational')}
                      </option>
                    ))}
                    <option value={outsideLabel} />
                  </datalist>
                </div>
                {stateChoices && (
                  <Field
                    label={stateChoices.length === 2 ? t('conferenceUpdates.whichState') : t('conferenceUpdates.state')}
                    type="select"
                    autoComplete="address-level1"
                    value={profile.state}
                    onChange={set('state')}
                    options={[{ value: '', label: t('conferenceUpdates.chooseState') }, ...stateChoices.map(([value, label]) => ({ value, label }))]}
                  />
                )}
                <Field
                  label={t('conferenceUpdates.language')}
                  type="select"
                  value={profile.language}
                  onChange={set('language')}
                  options={[{ value: 'en', label: 'English' }, { value: 'fr', label: 'Français' }]}
                />
                <Field label={t('conferenceUpdates.parish')} maxLength={120} value={profile.parish} onChange={set('parish')} />
              </div>
              {profileError && <p className={styles.error} role="alert">{profileError}</p>}
              <div className={styles.actions}>
                <Button size="lg" type="submit" disabled={phase === 'profileSending'}>
                  {phase === 'profileSending' ? t('conferenceUpdates.saving') : t('conferenceUpdates.save')}
                </Button>
                <Button variant="secondary" size="lg" type="button" onClick={finish}>{t('conferenceUpdates.skip')}</Button>
              </div>
            </form>
          </dialog>
        )}
        {toast && <ThanksToast onDone={hideToast} />}
      </>
    );
  }

  const sending = phase === 'sending';
  return (
    <form ref={formRef} className={mergeClasses(styles.form, className)} onSubmit={submit} noValidate aria-label={heading || t('conferenceUpdates.formLabel')}>
      <label className={mergeClasses(styles.label, dark && styles.labelDark)} htmlFor={emailId}>{t('conferenceUpdates.email')}</label>
      <div className={mergeClasses(styles.row, stacked && styles.stacked)}>
        <input
          ref={inputRef}
          id={emailId}
          className={mergeClasses(styles.input, error?.reason === 'invalid_email' && styles.invalid)}
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t('conferenceUpdates.emailPlaceholder')}
          value={email}
          onChange={onChange}
          aria-invalid={error?.reason === 'invalid_email' ? 'true' : undefined}
          aria-describedby={error ? `${errorId} ${consentId}` : consentId}
        />
        <Button variant="sun" size="lg" type="submit" className={dark ? undefined : styles.submitOnLight} disabled={sending} onClick={() => trackGetUpdatesClick(placement)}>
          {sending ? <><span className={styles.spinner} aria-hidden="true" />{t('conferenceUpdates.saving')}</> : t('conferenceUpdates.submit')}
        </Button>
      </div>
      {error && <p id={errorId} className={mergeClasses(styles.error, dark && styles.errorDark)} role="alert">{error.text}</p>}
      <p id={consentId} className={mergeClasses(styles.fine, dark && styles.fineDark)}>
        {t('conferenceUpdates.consent')} <Link to="/privacy">{t('conferenceUpdates.privacy')}</Link>
      </p>
      <div className={styles.hidden} aria-hidden="true">
        <label>Website<input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
    </form>
  );
}
