import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Combobox, Option, makeStyles, tokens } from '@fluentui/react-components';
import {
  OUTSIDE_US, findDiocese, fold, loadDioceses, searchDioceses, stateName,
} from '../../services/outreach';

// One diocese picker for every form: people type a few letters and choose from the official list.
// Text that is not on the list is never sent (the server refuses it too).

const useStyles = makeStyles({
  field: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
  label: { fontWeight: 600, color: 'var(--blue-950, #041A47)' },
  required: { color: tokens.colorPaletteRedForeground1 },
  combo: { width: '100%', minWidth: 0 },
  optionStates: { display: 'block', fontSize: '13px', color: tokens.colorNeutralForeground3 },
  hint: { fontSize: '13px', color: tokens.colorNeutralForeground3 },
  region: { fontSize: '14px', color: tokens.colorNeutralForeground2 },
  error: { fontSize: '14px', color: tokens.colorPaletteRedForeground1 },
});

/**
 * value: the official name chosen ('' = none). onChange(entry | null): entry = { name, states, kind }.
 * showError: the form was sent without a diocese. region: shown under the field once chosen.
 * onText(text): optional, the field's own text as typed (tells "not on the list" from "cleared").
 */
function DiocesePicker({ id, value, onChange, onText, required = false, showError = false, region = '', label = '' }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const autoId = useId();
  const inputId = id || `${autoId}-diocese`;
  const outsideLabel = t('outreach.picker.outside');
  const [list, setList] = useState([]);
  const [text, setText] = useState(value || '');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    let live = true;
    loadDioceses().then((l) => { if (live) setList(l); });
    return () => { live = false; };
  }, []);

  // A diocese filled in by the form (the parish finder) shows as the field's text.
  useEffect(() => { if (value) setText(value === OUTSIDE_US ? outsideLabel : value); }, [value, outsideLabel]);

  // The "outside" choice shows in the page's language; it is sent as its English name.
  const resolve = (name) => (fold(name) && fold(name) === fold(outsideLabel) ? findDiocese(list, OUTSIDE_US) : findDiocese(list, name));
  const shown = (entry) => (entry.kind === 'outside' ? outsideLabel : entry.name);

  const hits = searchDioceses(list, text);
  const notOnList = touched && text.trim() && !resolve(text);
  const missing = showError && required && !value && !text.trim();
  const errorText = notOnList || (showError && !value) ? t('outreach.picker.error') : '';
  const describedBy = [`${inputId}-hint`, errorText || missing ? `${inputId}-error` : '', region ? `${inputId}-region` : ''].filter(Boolean).join(' ');

  const choose = (name) => {
    const entry = resolve(name);
    setText(entry ? shown(entry) : name);
    setTouched(false);
    onText?.(entry ? shown(entry) : name);
    onChange(entry);
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={inputId}>
        {label || t('outreach.picker.label')}
        {required && <span className={styles.required} aria-hidden="true"> *</span>}
      </label>
      <Combobox
        className={styles.combo}
        freeform
        clearable={false}
        autoComplete="off"
        value={text}
        selectedOptions={value ? [value] : []}
        onOptionSelect={(e, data) => { if (data.optionValue) choose(data.optionValue); }}
        input={{
          id: inputId,
          required,
          'aria-invalid': Boolean(errorText) || undefined,
          'aria-describedby': describedBy,
          onChange: (e) => {
            const next = e.target.value;
            setText(next);
            setTouched(false);
            onText?.(next);
            onChange(resolve(next));
          },
          onBlur: () => {
            setTouched(true);
            // A whole name typed (any case, St./Saint) counts as chosen.
            const exact = resolve(text);
            if (exact) setText(shown(exact));
          },
        }}
      >
        {hits.map((d) => (
          <Option key={d.name} value={d.name} text={d.name}>
            <span>
              {d.name}
              {d.states.length > 0 && <span className={styles.optionStates}>{d.states.map(stateName).join(', ')}</span>}
            </span>
          </Option>
        ))}
        {text.trim() && hits.length === 0 && (
          <Option key="none" value="" text="" disabled>{t('outreach.picker.noMatch')}</Option>
        )}
        <Option key={OUTSIDE_US} value={OUTSIDE_US} text={t('outreach.picker.outside')}>
          {t('outreach.picker.outside')}
        </Option>
      </Combobox>
      <span id={`${inputId}-hint`} className={styles.hint}>{t('outreach.picker.hint')}</span>
      {(errorText || missing) && (
        <span id={`${inputId}-error`} className={styles.error} role="alert">{t('outreach.picker.error')}</span>
      )}
      {region && !errorText && (
        <span id={`${inputId}-region`} className={styles.region}>
          {t('outreach.picker.region', { region: t(`outreach.regions.${region}`, { defaultValue: region }) })}
        </span>
      )}
    </div>
  );
}

export default DiocesePicker;
