import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dropdown, Input, Option, Spinner, makeStyles, shorthands, tokens,
} from '@fluentui/react-components';
import { Button as KitButton } from '../ui';
import DiocesePicker from './DiocesePicker';
import {
  loadDioceses, stateChoices, stateName, regionFor,
} from '../../services/outreach';
import { locate, nearbyParishes, dioceseOfParish } from '../../services/parishes';

// "Your parish": found near a ZIP code or city; the parish sets the diocese (so the state and the
// region) and the city and ZIP. A parish missing from the directory is typed, with its diocese.

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 },
  label: { fontWeight: 600, color: 'var(--blue-950, #041A47)' },
  required: { color: tokens.colorPaletteRedForeground1 },
  row: {
    display: 'flex', gap: '12px', alignItems: 'flex-end',
    '& > :first-child': { flex: '1 1 auto', minWidth: 0 },
    '@media (max-width: 560px)': { flexDirection: 'column', alignItems: 'stretch' },
  },
  field: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
  grid: {
    display: 'grid', gap: '16px', gridTemplateColumns: '1fr 1fr',
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  full: { gridColumn: '1 / -1' },
  chosen: {
    display: 'flex', flexDirection: 'column', gap: '4px',
    ...shorthands.padding('14px', '16px'),
    ...shorthands.borderRadius('12px'),
    ...shorthands.border('1px', 'solid', '#D7DCE8'),
    backgroundColor: '#F6F8FC',
  },
  chosenName: { fontWeight: 600, color: 'var(--blue-950, #041A47)' },
  muted: { fontSize: '14px', color: tokens.colorNeutralForeground2 },
  error: { fontSize: '14px', color: tokens.colorPaletteRedForeground1 },
  linkRow: { display: 'flex', gap: '16px', flexWrap: 'wrap' },
});

/** What the form sends: everything '' or null until a parish is chosen or typed. */
export const EMPTY_PLACE = { parishName: '', city: '', zip: '', diocese: null, state: '', manual: false };

/**
 * value: the place ({ parishName, city, zip, diocese, state, manual }). onChange(place).
 * regions: from GET /api/outreach, for the region line. showError: the form was sent without one.
 */
function ParishPicker({ id, value, onChange, regions, showError = false }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [list, setList] = useState([]);
  const [query, setQuery] = useState('');
  const [parishes, setParishes] = useState(null);
  const [searching, setSearching] = useState(false);
  const [parishId, setParishId] = useState('');

  useEffect(() => {
    let live = true;
    loadDioceses().then((l) => { if (live) setList(l); });
    return () => { live = false; };
  }, []);

  const search = async () => {
    setSearching(true);
    const point = await locate(query);
    setParishes(point ? await nearbyParishes(point) : []);
    setSearching(false);
  };

  const choose = (pid) => {
    const p = parishes.find((x) => x.id === pid);
    if (!p) return;
    setParishId(pid);
    const diocese = dioceseOfParish(list, p);
    onChange({ parishName: p.name, city: p.city, zip: p.zip, diocese, state: p.state, manual: false, matched: Boolean(diocese) });
  };

  const reset = () => { setParishId(''); onChange({ ...EMPTY_PLACE }); };
  const typeIt = () => { setParishId(''); onChange({ ...EMPTY_PLACE, manual: true }); };
  const set = (changes) => onChange({ ...value, ...changes });

  const outside = value.diocese?.kind === 'outside';
  const region = value.diocese ? regionFor(value.diocese, value.state, regions) : '';
  const regionLine = region ? ` · ${t('outreach.picker.region', { region: t(`outreach.regions.${region}`, { defaultValue: region }) })}` : '';
  // A diocese over two states (or none) when typed by hand: the state comes from a short list.
  const choices = value.manual ? stateChoices(value.diocese) : [];
  const missing = showError && !(value.parishName && (value.diocese || value.manual) && (!choices.length || value.state));
  // The error goes on the field to fix: the parish list once there is one, else the search.
  const listShown = Boolean(parishes && parishes.length > 0);
  const errorId = `${id}-error`;
  const stateField = choices.length > 0 && (
    <div className={`${styles.field} ${styles.full}`}>
      <label className={styles.label} htmlFor={`${id}-state`}>
        {t('volunteer.state')} <span className={styles.required}>{t('volunteer.required')}</span>
      </label>
      <Dropdown
        id={`${id}-state`}
        value={value.state && choices.includes(value.state) ? stateName(value.state) : ''}
        selectedOptions={value.state ? [value.state] : []}
        onOptionSelect={(e, data) => set({ state: data.optionValue })}
      >
        {choices.map((code) => <Option key={code} value={code}>{stateName(code)}</Option>)}
      </Dropdown>
    </div>
  );

  if (value.manual) {
    return (
      <div className={styles.root}>
        <div className={styles.grid}>
          <div className={`${styles.field} ${styles.full}`}>
            <label className={styles.label} htmlFor={`${id}-name`}>
              {t('outreach.parish.name')} <span className={styles.required}>{t('volunteer.required')}</span>
            </label>
            <Input id={`${id}-name`} required value={value.parishName} onChange={(e) => set({ parishName: e.target.value })} />
          </div>
          <div className={styles.full}>
            <DiocesePicker
              id={`${id}-diocese`}
              required
              value={value.diocese?.name || ''}
              onChange={(entry) => set({ diocese: entry, state: entry && entry.states.length === 1 ? entry.states[0] : '' })}
              showError={showError && !value.diocese}
              region={region}
            />
          </div>
          {stateField}
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-city`}>
              {t('outreach.parish.city')} <span className={styles.required}>{t('volunteer.required')}</span>
            </label>
            <Input id={`${id}-city`} required value={value.city} onChange={(e) => set({ city: e.target.value })} />
          </div>
          {!outside && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-zip`}>
                {t('outreach.parish.zip')} <span className={styles.required}>{t('volunteer.required')}</span>
              </label>
              <Input id={`${id}-zip`} required inputMode="numeric" value={value.zip} onChange={(e) => set({ zip: e.target.value })} />
            </div>
          )}
        </div>
        <div className={styles.linkRow}>
          <KitButton type="button" variant="link" onClick={reset}>{t('outreach.parish.change')}</KitButton>
        </div>
      </div>
    );
  }

  if (value.parishName) {
    return (
      <div className={styles.root}>
        <span className={styles.label}>
          {t('outreach.parish.label')} <span className={styles.required}>{t('volunteer.required')}</span>
        </span>
        <div className={styles.chosen} role="status">
          <span className={styles.chosenName}>{t('outreach.parish.chosen', { parish: value.parishName, city: value.city, zip: value.zip })}</span>
          {value.diocese && value.matched && <span className={styles.muted}>{value.diocese.name}{regionLine}</span>}
        </div>
        {/* No automatic match: the person picks the diocese, and the picker stays (focus is kept). */}
        {!value.matched && (
          <DiocesePicker
            id={`${id}-diocese`}
            required
            value={value.diocese?.name || ''}
            onChange={(entry) => set({ diocese: entry })}
            showError={showError}
            region={region}
          />
        )}
        <div className={styles.linkRow}>
          <KitButton type="button" variant="link" onClick={reset}>{t('outreach.parish.change')}</KitButton>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <span className={styles.label} id={`${id}-label`}>
        {t('outreach.parish.label')} <span className={styles.required}>{t('volunteer.required')}</span>
      </span>
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.muted} htmlFor={`${id}-search`}>{t('outreach.parish.search')}</label>
          <Input
            id={`${id}-search`}
            value={query}
            aria-invalid={(missing && !listShown) || undefined}
            aria-describedby={missing && !listShown ? errorId : undefined}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (query.trim() && !searching) search(); } }}
          />
        </div>
        <KitButton type="button" variant="secondary" onClick={search} disabled={!query.trim() || searching}>
          {searching ? <Spinner size="tiny" /> : t('outreach.parish.find')}
        </KitButton>
      </div>
      {parishes && parishes.length > 0 && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-list`}>{t('outreach.parish.choose')}</label>
          <Dropdown
            id={`${id}-list`}
            value=""
            selectedOptions={parishId ? [parishId] : []}
            aria-invalid={(missing && listShown) || undefined}
            aria-describedby={missing && listShown ? errorId : undefined}
            onOptionSelect={(e, data) => choose(data.optionValue)}
          >
            {parishes.map((p) => (
              <Option key={p.id} value={p.id} text={p.name}>{`${p.name} · ${p.city}, ${p.state}`}</Option>
            ))}
          </Dropdown>
        </div>
      )}
      {parishes && parishes.length === 0 && !searching && (
        <span className={styles.error} role="alert">{t('outreach.parish.none')}</span>
      )}
      {missing && <span className={styles.error} id={errorId} role="alert">{t('outreach.parish.error')}</span>}
      <div className={styles.linkRow}>
        <KitButton type="button" variant="link" onClick={typeIt}>{t('outreach.parish.notListed')}</KitButton>
      </div>
    </div>
  );
}

export default ParishPicker;
