import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { makeStyles, shorthands, Text } from '@fluentui/react-components';
import { resourcesQuickLinks } from '../data/resourcesQuickLinks';
import { handleNavigation } from '../services/navigationService';
import { colors } from '../config/theme';

const useStyles = makeStyles({
  panel: {
    ...shorthands.margin('24px', '0', '0'),
    ...shorthands.padding('24px'),
    ...shorthands.borderRadius('16px'),
    ...shorthands.border('1px', 'solid', colors.surface.line),
    backgroundColor: colors.surface.ivory,
  },
  title: {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: colors.leaf.text,
    marginBottom: '14px',
  },
  group: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('8px'),
    marginBottom: '10px',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: '36px',
    ...shorthands.padding('6px', '14px'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: colors.surface.mist,
    color: colors.primary.dark,
    fontSize: '0.875rem',
    fontWeight: 600,
    textDecorationLine: 'none',
    ':hover': { backgroundColor: '#d6e3f8', color: colors.primary.dark },
  },
});

/** Ministry contacts, crisis support and daily prayer links (moved here from the homepage). */
function ResourcesQuickLinks() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const styles = useStyles();

  const hrefFor = (item) => {
    if (item.type === 'internal') return `${item.value.path}#${item.value.sectionId}`;
    if (item.type === 'email') return `mailto:${item.value}`;
    if (item.type === 'tel') return `tel:${item.value}`;
    return item.value;
  };

  const renderGroup = (items, name) => (
    <div className={styles.group} key={name}>
      {items.map((item) => (
        <a
          key={item.label}
          className={styles.chip}
          href={hrefFor(item)}
          {...(item.type === 'external' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          onClick={
            item.type === 'internal'
              ? (event) => {
                  event.preventDefault();
                  handleNavigation({ path: item.value.path, sectionId: item.value.sectionId, currentPathname: '/resources', navigate });
                }
              : undefined
          }
        >
          {item.label}
        </a>
      ))}
    </div>
  );

  return (
    <nav className={styles.panel} aria-labelledby="resources-quick-links-title">
      <Text as="p" id="resources-quick-links-title" className={styles.title}>
        {t('memberBenefits.resources.linksTitle')}
      </Text>
      {renderGroup(resourcesQuickLinks.contacts, 'contacts')}
      {renderGroup(resourcesQuickLinks.support, 'support')}
      {renderGroup(resourcesQuickLinks.prayer, 'prayer')}
    </nav>
  );
}

export default ResourcesQuickLinks;
