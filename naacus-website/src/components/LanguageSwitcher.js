import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  Button,
  makeStyles,
  tokens
} from '@fluentui/react-components';
import { updateLanguageProperty } from '../services/googleAnalyticsService';

const useStyles = makeStyles({
  button: {
    minWidth: '44px',
    height: '40px',
    padding: '0 10px',
    borderRadius: '999px',
    fontSize: '0.8rem',
    fontWeight: 600,
    letterSpacing: '0.08em',
    color: tokens.colorNeutralForeground1,
  },
});

function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const styles = useStyles();

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    // Update GA user property when language changes
    updateLanguageProperty(lng);
  };

  const languages = {
    en: { code: 'EN', name: 'English' },
    fr: { code: 'FR', name: 'Français' },
  };

  const currentLang = languages[(i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2)] || languages.en;

  return (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <Button
          appearance="subtle"
          className={styles.button}
          aria-label={`Language: ${currentLang.name}`}
        >
          {currentLang.code}
        </Button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem onClick={() => changeLanguage('en')}>
            English
          </MenuItem>
          <MenuItem onClick={() => changeLanguage('fr')}>
            Français
          </MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}

export default LanguageSwitcher;
