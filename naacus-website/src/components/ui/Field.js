import React, { useId } from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

/**
 * Kit form field: label, control and an optional hint or error.
 * type: 'text' | 'email' | 'tel' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox'
 * Controlled when `value` (or `checked`) and `onChange` are passed; extra props go to the control.
 */
const useStyles = makeStyles({
  field: { display: 'flex', flexDirection: 'column', ...shorthands.gap('6px'), fontFamily: 'var(--font-sans)' },
  label: { fontSize: '14px', fontWeight: 600, color: 'var(--ink-strong)' },
  req: { color: 'var(--error)' },
  control: {
    fontFamily: 'inherit',
    fontSize: '16px',
    color: 'var(--ink-strong)',
    backgroundColor: '#ffffff',
    ...shorthands.border('1.5px', 'solid', 'var(--line-control)'),
    ...shorthands.borderRadius('12px'),
    ...shorthands.padding('12px', '14px'),
    minHeight: '48px',
    boxSizing: 'border-box',
    width: '100%',
    '::placeholder': { color: 'var(--ink-muted)' },
    ':focus-visible': { outline: '3px solid var(--blue-500)', outlineOffset: '1px', ...shorthands.borderColor('var(--blue-700)') },
  },
  textarea: { minHeight: '112px', resize: 'vertical', lineHeight: 1.5 },
  invalid: { ...shorthands.borderColor('var(--error)'), ...shorthands.borderWidth('2px') },
  hint: { fontSize: '13px', color: 'var(--ink-muted)' },
  error: { fontSize: '13px', fontWeight: 600, color: 'var(--error)' },
  check: { flexDirection: 'row', alignItems: 'flex-start', ...shorthands.gap('12px') },
  checkbox: { width: '22px', height: '22px', ...shorthands.margin('1px', '0', '0'), accentColor: 'var(--blue-700)', flexShrink: 0 },
  checkText: { display: 'flex', flexDirection: 'column', ...shorthands.gap('2px'), fontSize: '15px', lineHeight: 1.5, color: 'var(--ink-body)' },
});

export default function Field({ label, type = 'text', required, hint, error, options = [], rows = 4, className, id: idProp, ...rest }) {
  const styles = useStyles();
  const autoId = useId();
  const id = idProp || `field-${autoId}`;
  const hintId = `${id}-hint`;
  const describedBy = hint || error ? hintId : undefined;
  const req = required ? <span className={styles.req} aria-hidden="true"> *</span> : null;
  const message = error ? (
    <span id={hintId} className={styles.error}>{error}</span>
  ) : hint ? (
    <span id={hintId} className={styles.hint}>{hint}</span>
  ) : null;

  if (type === 'checkbox') {
    return (
      <div className={mergeClasses(styles.field, styles.check, className)}>
        <input
          id={id}
          type="checkbox"
          className={styles.checkbox}
          required={Boolean(required)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
        <span className={styles.checkText}>
          <label htmlFor={id}>{label}{req}</label>
          {message}
        </span>
      </div>
    );
  }

  const common = {
    id,
    required: Boolean(required),
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': describedBy,
    className: mergeClasses(styles.control, type === 'textarea' && styles.textarea, error && styles.invalid),
    ...rest,
  };

  let control;
  if (type === 'select') {
    control = (
      <select {...common}>
        {options.map((option) => {
          const value = typeof option === 'string' ? option : option.value;
          const text = typeof option === 'string' ? option : option.label;
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
    );
  } else if (type === 'textarea') {
    control = <textarea rows={rows} {...common} />;
  } else {
    control = <input type={type} {...common} />;
  }

  return (
    <div className={mergeClasses(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>{label}{req}</label>
      {control}
      {message}
    </div>
  );
}
