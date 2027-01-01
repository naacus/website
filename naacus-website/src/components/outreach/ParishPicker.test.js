import React from 'react';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { localeBundle } from '../../testUtils/localeBundle';
import ParishPicker, { EMPTY_PLACE } from './ParishPicker';

const en = localeBundle('en');

jest.mock('../../services/parishes', () => ({ locate: jest.fn(), nearbyParishes: jest.fn(), dioceseOfParish: jest.fn() }));

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } });

const ARLINGTON = { name: 'Diocese of Arlington', states: ['VA'], kind: 'latin' };
const parish = { ...EMPTY_PLACE, parishName: 'St. Charles', city: 'Arlington', zip: '22201', state: 'VA' };
const ui = (value) => (
  <I18nextProvider i18n={i18n}><ParishPicker id="p" value={value} onChange={() => {}} /></I18nextProvider>
);

test('a parish without a diocese match keeps its diocese picker after a diocese is chosen', () => {
  const { rerender } = render(ui({ ...parish, matched: false, diocese: null }));
  const field = screen.getByRole('combobox');
  rerender(ui({ ...parish, matched: false, diocese: ARLINGTON }));
  // Same field, still on the page, now showing the chosen diocese (focus is not lost).
  expect(screen.getByRole('combobox')).toBe(field);
  expect(field).toHaveValue('Diocese of Arlington');
});

test('a matched parish shows its diocese without a picker', () => {
  render(ui({ ...parish, matched: true, diocese: ARLINGTON }));
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByText(/Diocese of Arlington/)).toBeInTheDocument();
});
