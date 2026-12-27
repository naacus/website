import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import { Button, SectionHeading } from '../ui';
import { membershipPlans } from '../../config/membershipPricingConfig';
import { isModifiedClick } from '../../utils/linkClicks';
import { formatMoney } from '../../services/membershipApi';

const PLANS = [
  { key: 'individual', type: 'individual', plan: membershipPlans.individual, variant: 'secondary' },
  { key: 'groupSmall', type: 'group_small', plan: membershipPlans.groupSmall, variant: 'sun', featured: true },
  { key: 'groupLarge', type: 'group_large', plan: membershipPlans.groupLarge, variant: 'secondary' },
];

const useStyles = makeStyles({
  plans: {
    backgroundColor: 'var(--surface-paper)',
    ...shorthands.borderRadius('28px'),
    ...shorthands.padding('64px', '40px'),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    ...shorthands.gap('40px'),
    '@media (max-width: 768px)': { ...shorthands.padding('40px', '16px') },
  },
  grid: {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    alignItems: 'stretch',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('14px'),
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('28px'),
  },
  featured: {
    backgroundColor: 'var(--blue-950)',
    ...shorthands.borderColor('var(--blue-950)'),
    color: '#ffffff',
    boxShadow: '0 28px 56px -28px rgba(4,26,71,.55)',
  },
  badge: {
    position: 'absolute',
    top: '-12px',
    left: '24px',
    backgroundColor: 'var(--sun-300)',
    color: 'var(--blue-950)',
    ...shorthands.borderRadius('999px'),
    ...shorthands.padding('4px', '12px'),
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
  },
  name: { ...shorthands.margin('0'), fontSize: '16px', fontWeight: 700, color: 'inherit' },
  price: { display: 'flex', alignItems: 'baseline', ...shorthands.gap('8px'), fontFamily: 'var(--font-serif)', fontSize: '44px', fontWeight: 600, lineHeight: 1, color: 'var(--blue-950)' },
  priceLight: { color: 'var(--sun-300)' },
  per: { fontFamily: 'var(--font-sans)', fontSize: '14px', fontWeight: 400, color: 'var(--ink-muted)' },
  perLight: { color: 'var(--blue-100)' },
  text: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)', flexGrow: 1 },
  textLight: { color: 'var(--blue-100)' },
  note: { ...shorthands.margin('0'), fontSize: '14px', color: 'var(--ink-muted)', textAlign: 'center' },
  noteLink: { color: 'var(--blue-700)', fontWeight: 600 },

  steps: { display: 'flex', flexDirection: 'column', alignItems: 'center', ...shorthands.gap('36px'), ...shorthands.padding('72px', '0', '64px') },
  stepList: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('28px'),
    '@media (max-width: 768px)': { gridTemplateColumns: '1fr' },
  },
  step: { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', ...shorthands.gap('10px') },
  stepNum: { width: '44px', height: '44px', ...shorthands.borderRadius('50%'), backgroundColor: 'var(--blue-950)', color: '#ffffff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 600 },
  stepTitle: { ...shorthands.margin('6px', '0', '0'), fontSize: '17px', fontWeight: 700, color: 'var(--blue-950)' },
  stepText: { ...shorthands.margin('0'), fontSize: '15px', lineHeight: 1.6, color: 'var(--ink-muted)', maxWidth: '300px' },
});

/**
 * Membership options and the three steps to join. Prices come from SharePoint (Membership fees)
 * once loaded; a type the committee stops offering disappears. Choosing one fills in the form.
 */
export default function MembershipPlans({ formId = 'membership-form', fees = null, onChoose = null }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';
  const plans = PLANS.map((p) => {
    const offered = fees?.types.find((type) => type.key === p.type);
    return {
      ...p,
      offered: fees ? Boolean(offered) : true,
      cents: offered ? offered.registrationCents : p.plan.price * 100,
      duesCents: offered ? offered.duesCents : (p.type === 'individual' ? 1000 : null),
    };
  }).filter((p) => p.offered);

  const follow = (href) => (event) => {
    if (href.startsWith('#') || isModifiedClick(event)) return;
    event.preventDefault();
    navigate(href);
  };

  return (
    <>
      <section className={styles.plans} aria-labelledby="membership-plans">
        <SectionHeading id="membership-plans" align="center" eyebrow={t('membership.plans.eyebrow')} title={t('membership.plans.title')} />
        <div className={styles.grid}>
          {plans.map(({ key, type, cents, duesCents, variant, featured }) => (
            <div key={key} className={mergeClasses(styles.card, featured && styles.featured)}>
              {featured && <span className={styles.badge}>{t('membership.plans.badge')}</span>}
              <h3 className={`kit-label ${styles.name}`}>{t(`membership.plans.${key}.name`)}</h3>
              <span className={mergeClasses(styles.price, featured && styles.priceLight)}>
                {formatMoney(cents, lang)}
                <span className={mergeClasses(styles.per, featured && styles.perLight)}>{t(`membership.plans.${key}.per`)}</span>
              </span>
              <p className={mergeClasses(styles.text, featured && styles.textLight)}>
                {duesCents ? `${t('membership.plans.plusDues', { amount: formatMoney(duesCents, lang) })} ` : ''}
                {t(`membership.plans.${key}.text`)}
              </p>
              <Button
                variant={variant}
                block
                href={`#${formId}`}
                onClick={(event) => {
                  if (!onChoose || isModifiedClick(event)) return;
                  event.preventDefault();
                  onChoose(type);
                }}
              >
                {t(`membership.plans.${key}.cta`)}
              </Button>
            </div>
          ))}
        </div>
        <p className={styles.note}>
          {t('membership.plans.already')}{' '}
          <a className={styles.noteLink} href="/dues-registration" onClick={follow('/dues-registration')}>{t('membership.plans.payDues')}</a>
        </p>
      </section>

      <section className={styles.steps} aria-labelledby="membership-steps">
        <SectionHeading id="membership-steps" align="center" title={t('membership.plans.stepsTitle')} />
        <ol className={styles.stepList}>
          {[1, 2, 3].map((n) => (
            <li key={n} className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">{n}</span>
              <h3 className={`kit-label ${styles.stepTitle}`}>{t(`membership.plans.step${n}Title`)}</h3>
              <p className={styles.stepText}>{t(`membership.plans.step${n}Text`)}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
