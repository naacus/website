import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { formatDay, formatMoney } from '../../services/membershipApi';

const useStyles = makeStyles({
  fieldset: { ...shorthands.border('0'), ...shorthands.margin('0'), ...shorthands.padding('0'), minWidth: 0 },
  legend: { fontSize: '14px', fontWeight: 600, color: 'var(--ink-strong)', marginBottom: '10px', ...shorthands.padding('0') },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    ...shorthands.gap('12px'),
    '@media (max-width: 600px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('4px'),
    minHeight: '44px',
    ...shorthands.padding('14px', '16px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('14px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: 1.45,
    color: 'var(--ink-body)',
    ':hover': { ...shorthands.borderColor('var(--blue-700)') },
    ':focus-within': { outlineWidth: '3px', outlineStyle: 'solid', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
  },
  cardOn: { ...shorthands.borderColor('var(--blue-800)'), backgroundColor: '#F7F9FD', boxShadow: '0 0 0 3px #D7E1F4' },
  head: { display: 'flex', alignItems: 'center', ...shorthands.gap('8px'), fontWeight: 700, fontSize: '15px', color: 'var(--blue-950)' },
  radio: { width: '18px', height: '18px', ...shorthands.margin('0'), accentColor: 'var(--blue-800)', flexShrink: 0 },
  price: { fontSize: '22px', fontWeight: 700, color: 'var(--blue-950)', marginRight: '4px' },
  muted: { color: 'var(--ink-muted)' },
  summary: {
    marginTop: '20px',
    ...shorthands.borderRadius('18px'),
    ...shorthands.overflow('hidden'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
  },
  summaryAlone: { marginTop: 0 },
  summaryHead: { backgroundColor: 'var(--blue-950)', color: '#ffffff', ...shorthands.padding('16px', '20px') },
  summaryTitle: { fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 600, ...shorthands.margin('0') },
  summarySub: { fontSize: '13px', opacity: 0.85 },
  summaryBody: { backgroundColor: '#ffffff', ...shorthands.padding('12px', '20px', '16px'), fontSize: '15px' },
  line: { display: 'flex', justifyContent: 'space-between', ...shorthands.gap('12px'), ...shorthands.padding('6px', '0') },
  total: {
    display: 'flex', justifyContent: 'space-between', ...shorthands.gap('12px'), marginTop: '6px', paddingTop: '10px',
    ...shorthands.borderTop('1px', 'solid', 'var(--line-warm)'), fontWeight: 700, fontSize: '18px', color: 'var(--blue-950)',
  },
  note: { fontSize: '13px', lineHeight: 1.5, color: 'var(--ink-muted)', ...shorthands.margin('10px', '0', '0') },
  // Compact: one row per type, the name and dues on the left, the price on the right.
  list: { display: 'flex', flexDirection: 'column', ...shorthands.gap('10px') },
  row: { flexDirection: 'row', alignItems: 'center', ...shorthands.gap('12px'), minHeight: '64px' },
  rowText: { display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 },
  rowName: { fontWeight: 700, fontSize: '16px', color: 'var(--blue-950)' },
  rowPrice: { fontSize: '22px', fontWeight: 700, color: 'var(--blue-950)', whiteSpace: 'nowrap' },
  srOnly: { position: 'absolute', width: '1px', height: '1px', ...shorthands.overflow('hidden'), clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
});

/**
 * The membership types the committee published in SharePoint (Membership fees), as radio cards,
 * and what the person pays today. Amounts come from the server.
 */
export default function MembershipTypeChoice({
  fees, value, onChange, show = 'both', compact = false,
}) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const money = (cents) => formatMoney(cents, lang);
  const types = fees?.types || [];
  const chosen = types.find((type) => type.key === value) || null;

  return (
    <>
      {show !== 'summary' && compact && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.srOnly}>{t('membership.membershipType')}</legend>
          <div className={styles.list}>
            {types.map((type) => (
              <label key={type.key} className={mergeClasses(styles.card, styles.row, value === type.key && styles.cardOn)}>
                <input
                  type="radio"
                  name="membershipType"
                  className={styles.radio}
                  value={type.key}
                  checked={value === type.key}
                  onChange={() => onChange(type.key)}
                  required
                />
                <span className={styles.rowText}>
                  <span className={styles.rowName}>{t(`membership.join.types.${type.key}`)}</span>
                  <span className={styles.muted}>
                    {type.duesCents ? t('membership.join.duesEachYear', { amount: money(type.duesCents) }) : t('membership.join.oneTime')}
                  </span>
                </span>
                <span className={styles.rowPrice}>{money(type.registrationCents)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {show !== 'summary' && !compact && (
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('membership.membershipType')} <span aria-hidden="true">*</span></legend>
        <div className={styles.grid}>
          {types.map((type) => (
            <label key={type.key} className={mergeClasses(styles.card, value === type.key && styles.cardOn)}>
              <span className={styles.head}>
                <input
                  type="radio"
                  name="membershipType"
                  className={styles.radio}
                  value={type.key}
                  checked={value === type.key}
                  onChange={() => onChange(type.key)}
                  required
                />
                {t(`membership.join.types.${type.key}`)}
              </span>
              <span>
                <span className={styles.price}>{money(type.registrationCents)}</span>
                {t('membership.join.registration')}
              </span>
              <span>{type.duesCents ? t('membership.join.duesEachYear', { amount: money(type.duesCents) }) : t('membership.join.oneTime')}</span>
              <span className={styles.muted}>{t(`membership.join.typeText.${type.key}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      )}

      {chosen && show !== 'choice' && (
        <section className={mergeClasses(styles.summary, show === 'summary' && styles.summaryAlone)} aria-live="polite" aria-labelledby="membership-summary-title">
          <div className={styles.summaryHead}>
            <h3 id="membership-summary-title" className={styles.summaryTitle}>{t('membership.join.summaryTitle')}</h3>
            <span className={styles.summarySub}>{t(`membership.join.types.${chosen.key}`)}</span>
          </div>
          <div className={styles.summaryBody}>
            <div className={styles.line}><span>{t('membership.join.registrationFee')}</span><span>{money(chosen.registrationCents)}</span></div>
            {chosen.duesCents && !chosen.firstYearIncluded && (
              <div className={styles.line}>
                <span>{t('membership.join.duesUntil', { date: formatDay(chosen.duesThrough, lang) })}</span>
                <span>{money(chosen.duesCents)}</span>
              </div>
            )}
            <div className={styles.total}><span>{t('membership.join.totalToday')}</span><span>{money(chosen.todayCents)}</span></div>
            {chosen.duesCents ? (
              <p className={styles.note}>
                {chosen.firstYearIncluded
                  ? t('membership.join.firstYearIncluded', { date: formatDay(chosen.duesThrough, lang) })
                  : t('membership.join.renewNote')}
              </p>
            ) : null}
          </div>
        </section>
      )}
    </>
  );
}
