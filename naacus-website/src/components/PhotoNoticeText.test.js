import React from 'react';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { localeBundle } from '../testUtils/localeBundle';
import PhotoNoticeText from './PhotoNoticeText';

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: localeBundle('en') }, fr: { translation: localeBundle('fr') } },
  interpolation: { escapeValue: false },
});

const show = (notice) => render(
  <I18nextProvider i18n={i18n}>
    <PhotoNoticeText notice={notice} fallbackKey="registration2027.review.photoText" />
  </I18nextProvider>,
);

afterEach(() => i18n.changeLanguage('en'));

test('without the committee text, the site shows its own notice with the email as a link', () => {
  show(null);
  expect(screen.getByText(/NAACUS takes photos and videos/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'info@naacus.org' })).toHaveAttribute('href', 'mailto:info@naacus.org');
});

test('the committee text is shown in the visitor’s language, as plain text, with emails linked', async () => {
  const notice = {
    en: 'We film the Masses.\nPhotos shown up close can be removed: write to media@naacus.org. <b>bold</b>',
    fr: 'Nous filmons les messes.',
  };
  show(notice);
  expect(screen.getByText('We film the Masses.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'media@naacus.org' })).toHaveAttribute('href', 'mailto:media@naacus.org');
  expect(screen.getByText(/<b>bold<\/b>/)).toBeInTheDocument();
  await i18n.changeLanguage('fr');
  expect(await screen.findByText('Nous filmons les messes.')).toBeInTheDocument();
});

test('text in one language only is ignored, so both languages always match', () => {
  show({ en: 'Only English.', fr: '' });
  expect(screen.queryByText('Only English.')).not.toBeInTheDocument();
  expect(screen.getByText(/NAACUS takes photos and videos/)).toBeInTheDocument();
});
