import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input, makeStyles, shorthands, tokens } from '@fluentui/react-components';
import { Button as KitButton } from '../ui';
import { notifyMe, stateName, stateCode, fetchOutreach } from '../../services/outreach';

const useStyles = makeStyles({
  panel: {
    display: 'flex', flexDirection: 'column', gap: '12px',
    ...shorthands.padding('20px'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: '#FAF7EF',
    ...shorthands.border('1px', 'solid', '#E6DFCD'),
  },
  title: { margin: 0, fontSize: '22px !important', lineHeight: 1.25, color: 'var(--blue-950, #041A47)' },
  emailRow: {
    display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap',
    '& > div': { flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: '6px' },
    '@media (max-width: 560px)': { flexDirection: 'column', alignItems: 'stretch', '& > *': { width: '100%' } },
  },
  label: { fontWeight: 600, color: 'var(--blue-950, #041A47)' },
  body: { margin: 0, color: tokens.colorNeutralForeground2, lineHeight: 1.5 },
  actions: {
    display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center',
    '@media (max-width: 560px)': { flexDirection: 'column', '& > *': { width: '100%' } },
  },
  done: { margin: 0, fontWeight: 600, color: tokens.colorPaletteGreenForeground1 },
  error: { margin: 0, color: tokens.colorPaletteRedForeground1 },
  check: {
    ...shorthands.padding('12px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#FFF8E1',
    ...shorthands.border('1px', 'solid', '#F0D98C'),
    display: 'flex', flexDirection: 'column', gap: '10px',
  },
  consent: { alignItems: 'flex-start' },
  open: {
    display: 'flex', gap: '10px', alignItems: 'flex-start', margin: 0,
    ...shorthands.padding('12px', '14px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#E6F4EA', color: '#1E6B34', fontWeight: 600, lineHeight: 1.45,
  },
  tick: {
    flexShrink: 0, width: '22px', height: '22px', ...shorthands.borderRadius('50%'),
    backgroundColor: '#1E6B34', color: '#FFFFFF', fontSize: '13px',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  },
  summary: {
    display: 'flex', flexWrap: 'wrap', gap: '4px 8px', alignItems: 'baseline', margin: 0,
    ...shorthands.padding('10px', '14px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#F5F7FC', color: tokens.colorNeutralForeground2,
    '& b': { color: 'var(--blue-950, #041A47)' },
  },
});

/** Where each program is open: { regions, programs, opens }, or null (then everything stays open). */
export function useOutreach() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    fetchOutreach().then((d) => { if (live) setData(d); });
    return () => { live = false; };
  }, []);
  return data;
}

/** 'open' unless the committee's switches say otherwise for this region. */
export const programStateFor = (outreach, program, region) => (outreach?.programs?.[program]?.[region || ''] || 'open');

/** Step 1's opening line: why the parish comes first. */
export function RegionIntro({ program }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return <p className={styles.body}>{t(`outreach.regionFirst.intro.${program}`)}</p>;
}

/** Step 1's answer when the program is open where the parish is (nothing outside the U.S.: no region). */
export function RegionOpen({ program, region }) {
  const { t } = useTranslation();
  const styles = useStyles();
  if (!region) return null;
  return (
    <p className={styles.open} role="status">
      <span className={styles.tick} aria-hidden="true">✓</span>
      {t(`outreach.regionFirst.open.${program}`, { region: t(`outreach.regions.${region}`, { defaultValue: region }) })}
    </p>
  );
}

/** "Parish: St. Mary · Saint Paul, 55101  Change" at the top of the steps after the parish. */
export function ParishSummary({ place, onChange }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const where = [place.city, place.zip].filter(Boolean).join(', ');
  return (
    <p className={styles.summary}>
      <span>{t('outreach.regionFirst.parish')}</span>
      <b>{[place.parishName, where].filter(Boolean).join(' · ')}</b>
      <KitButton type="button" variant="link" onClick={onChange}>{t('outreach.regionFirst.change')}</KitButton>
    </p>
  );
}

/** "Volunteer applications are not open in the West yet": the form's submit is replaced by this. */
export function NotifyPanel({ program, region, diocese, state, email, language, focusOnShow = false }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const outreach = useOutreach();
  const [status, setStatus] = useState('idle');
  const [address, setAddress] = useState(email || '');
  const ref = useRef(null);
  // Focus moves here only when a sent form was refused; choosing a diocese never moves it.
  useEffect(() => { if (focusOnShow) ref.current?.focus(); }, [focusOnShow]);

  const opens = outreach?.opens?.[program];
  const regionName = t(`outreach.regions.${region}`, { defaultValue: region });
  const date = opens ? new Intl.DateTimeFormat(i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${opens}T12:00:00Z`)) : '';

  const send = async () => {
    setStatus('sending');
    const result = await notifyMe({ email: address, program, diocese, state: stateCode(state), language });
    setStatus(result === 'saved' ? 'saved' : 'error');
  };

  return (
    <section className={styles.panel} aria-labelledby={`notify-${program}`} tabIndex={-1} ref={ref}>
      <h2 id={`notify-${program}`} className={styles.title}>{t('outreach.notify.title')}</h2>
      <p className={styles.body}>
        {t(`outreach.notify.body.${program}`, { region: regionName })}
        {date && ` ${t('outreach.notify.opens', { date })}`}
      </p>
      {status === 'saved' ? (
        <p className={styles.done} role="status">{t('outreach.notify.done')}</p>
      ) : (
        <div className={styles.emailRow}>
          <div>
            <label className={styles.label} htmlFor={`notify-${program}-email`}>{t('volunteer.email')}</label>
            <Input id={`notify-${program}-email`} type="email" autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <KitButton type="button" variant="primary" onClick={send} disabled={status === 'sending' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim())}>
            {t('outreach.notify.button')}
          </KitButton>
        </div>
      )}
      {status === 'error' && <p className={styles.error} role="alert">{t('membership.join.errors.unavailable')}</p>}
    </section>
  );
}

/** Asks the person to confirm when the diocese lies in another state than the one they gave. */
export function StateCheck({ entry, state, onConfirm, onChange }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <div className={styles.check} role="group" aria-labelledby="state-check-text">
      <p id="state-check-text" className={styles.body}>
        {t('outreach.stateCheck.message', {
          diocese: entry.name,
          dioceseStates: entry.states.map(stateName).join(', '),
          state: stateName(stateCode(state)),
        })}
      </p>
      <div className={styles.actions}>
        <KitButton type="button" variant="secondary" onClick={onConfirm}>{t('outreach.stateCheck.confirm')}</KitButton>
        <KitButton type="button" variant="link" onClick={onChange}>{t('outreach.stateCheck.change')}</KitButton>
      </div>
    </div>
  );
}

/** "Share my name and contact details with my NAACUS diocesan leader": unticked by default. */
export function ShareWithLeader({ checked, onChange }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <Checkbox
      className={styles.consent}
      checked={checked}
      onChange={(e, data) => onChange(Boolean(data.checked))}
      label={t('outreach.consent')}
    />
  );
}
