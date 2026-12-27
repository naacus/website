import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { Checkmark20Regular } from '@fluentui/react-icons';
import { colors, fonts } from '../../config/theme';
import { membershipPlans } from '../../config/membershipPricingConfig';
import { formatMoney } from '../../services/membershipApi';

const ITEMS = ['faith', 'connect', 'friends', 'events', 'heritage', 'support', 'serve', 'lead'];

const useStyles = makeStyles({
  wrap: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)',
    ...shorthands.gap('32px'),
    alignItems: 'stretch',
    marginBottom: '40px',
    '@media (max-width: 820px)': { gridTemplateColumns: '1fr', ...shorthands.gap('20px') },
  },
  title: { display: 'block', fontFamily: fonts.serif, fontSize: '1.6rem', fontWeight: 600, color: colors.ink.strong, marginBottom: '20px' },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('14px', '28px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  item: { display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', ...shorthands.gap('12px'), lineHeight: 1.5, color: colors.ink.body },
  check: {
    width: '28px',
    height: '28px',
    ...shorthands.borderRadius('50%'),
    backgroundColor: colors.leaf.light,
    color: colors.leaf.text,
    display: 'grid',
    placeItems: 'center',
  },
  closing: { display: 'block', fontFamily: fonts.serif, fontStyle: 'italic', fontSize: '1.1rem', color: colors.ink.strong, marginTop: '22px' },
  price: {
    ...shorthands.borderRadius('20px'),
    backgroundColor: colors.primary.darkest,
    color: '#ffffff',
    ...shorthands.padding('32px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
  },
  priceLabel: { fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.14em', color: colors.sun.main, textTransform: 'uppercase' },
  amount: { fontFamily: fonts.serif, fontSize: '3.25rem', fontWeight: 600, lineHeight: 1 },
  per: { color: '#d6e3f8' },
  start: {
    marginTop: 'auto',
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '44px',
    ...shorthands.padding('0', '22px'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    fontWeight: 600,
    textDecorationLine: 'none',
  },
  note: { fontSize: '0.875rem', color: '#9fb0d4' },
});

/** "As a member, you can" (NAACUS leadership list) + individual price card linking to the form below. */
export default function MembershipCanDo({ formId = 'membership-form', fees = null }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const plan = membershipPlans.individual;
  // The committee's fee from SharePoint once loaded; the built-in one until then.
  const cents = fees?.types.find((type) => type.key === 'individual')?.registrationCents ?? plan.price * 100;
  const amount = formatMoney(cents, i18n.resolvedLanguage === 'fr' ? 'fr' : 'en');

  return (
    <div className={styles.wrap}>
      <div>
        <Text as="h2" className={`kit-label kit-serif ${styles.title}`}>{t('membership.canTitle')}</Text>
        <ul className={styles.list}>
          {ITEMS.map((key) => (
            <li key={key} className={styles.item}>
              <span className={styles.check} aria-hidden="true"><Checkmark20Regular /></span>
              <span>{t(`membership.can.${key}`)}</span>
            </li>
          ))}
        </ul>
        <Text as="p" className={styles.closing}>{t('membership.canClosing')}</Text>
      </div>
      <aside className={`on-dark ${styles.price}`}>
        <span className={styles.priceLabel}>{t('membership.priceLabel')}</span>
        <span className={styles.amount}>{amount}</span>
        <span className={styles.per}>{t('membership.perPerson')}</span>
        <a className={styles.start} href={`#${formId}`}>{t('membership.start')}</a>
        <span className={styles.note}>{t('membership.startNote')}</span>
      </aside>
    </div>
  );
}
