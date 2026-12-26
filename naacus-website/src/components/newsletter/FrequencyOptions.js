import React from 'react';
import { useTranslation } from 'react-i18next';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

/** "How often?" as large radio cards: Weekly, Monthly, and optionally "No regular email". */
const useStyles = makeStyles({
  fieldset: { ...shorthands.border('0'), ...shorthands.margin('0'), ...shorthands.padding('0'), minWidth: 0, display: 'flex', flexDirection: 'column', ...shorthands.gap('10px') },
  legend: { ...shorthands.padding('0'), marginBottom: '12px', fontSize: '16px', fontWeight: 600, color: 'var(--ink-strong)' },
  option: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    alignItems: 'start',
    columnGap: '14px',
    ...shorthands.padding('16px', '18px'),
    ...shorthands.border('1.5px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('16px'),
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    ':focus-within': { outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'var(--blue-500)', outlineOffset: '2px' },
    '@media (max-width: 640px)': { ...shorthands.padding('14px', '16px') },
  },
  on: { ...shorthands.borderColor('var(--blue-700)'), backgroundColor: 'var(--surface-mist)', boxShadow: 'inset 0 0 0 1px var(--blue-700)' },
  input: { gridRow: '1 / span 2', width: '20px', height: '20px', ...shorthands.margin('2px', '0', '0'), accentColor: 'var(--blue-700)' },
  name: { gridColumn: '2', fontSize: '16px', fontWeight: 700, color: 'var(--ink-strong)' },
  text: { gridColumn: '2', fontSize: '14.5px', lineHeight: 1.5, color: 'var(--ink-muted)', marginTop: '2px' },
  tag: {
    display: 'inline-block',
    marginLeft: '8px',
    ...shorthands.padding('2px', '10px'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: 'var(--leaf-50)',
    color: 'var(--leaf-700)',
    fontSize: '12.5px',
    fontWeight: 600,
    verticalAlign: '2px',
  },
});

export const FREQUENCIES = ['Weekly', 'Monthly'];

export default function FrequencyOptions({ name, value, onChange, withNone = false, recommend = false }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const options = withNone ? [...FREQUENCIES, 'None'] : FREQUENCIES;
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{t('newsletterSignup.howOften')}</legend>
      {options.map((option) => {
        const key = option.toLowerCase();
        return (
          <label key={option} className={mergeClasses(styles.option, value === option && styles.on)}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className={styles.input}
            />
            <span className={styles.name}>
              {t(`newsletterSignup.${key}`)}
              {recommend && option === 'Weekly' && <span className={styles.tag}>{t('newsletterSignup.recommended')}</span>}
            </span>
            <span className={styles.text}>{t(`newsletterSignup.${key}Text`)}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
