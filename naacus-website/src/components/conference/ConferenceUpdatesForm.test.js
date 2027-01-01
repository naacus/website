import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { localeBundle } from '../../testUtils/localeBundle';
import ConferenceUpdatesForm from './ConferenceUpdatesForm';
import { subscribe, saveProfile } from '../../services/newsletterApi';
import { trackFormError, trackGetUpdatesClick, trackSignup } from '../../services/conferenceAnalytics';

const en = localeBundle('en');

jest.mock('../../services/newsletterApi', () => ({ subscribe: jest.fn(), saveProfile: jest.fn() }));
jest.mock('../../services/conferenceAnalytics', () => ({
  trackFormError: jest.fn(),
  trackFormStart: jest.fn(),
  trackGetUpdatesClick: jest.fn(),
  trackSignup: jest.fn(),
}));
jest.mock('../../services/attribution', () => ({ attributionForSignup: () => ({ utmSource: 'google', channel: 'Google Ads', adClick: true }) }));

const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } });

const DIOCESES = [
  { name: 'Archdiocese of Philadelphia', states: ['PA'], kind: 'latin' },
  { name: 'Archdiocese of Washington', states: ['DC', 'MD'], kind: 'latin' },
  { name: 'Ukrainian Catholic Archeparchy of Philadelphia', states: [], kind: 'eastern' },
];

const renderForm = () => render(
  <I18nextProvider i18n={i18n}>
    <MemoryRouter>
      <ConferenceUpdatesForm placement="hero" />
    </MemoryRouter>
  </I18nextProvider>
);

const emailBox = () => screen.getByRole('textbox', { name: en.conferenceUpdates.email });
const submit = () => screen.getByRole('button', { name: en.conferenceUpdates.submit });
const signUp = (email = 'ada@example.com') => {
  fireEvent.change(emailBox(), { target: { value: email } });
  fireEvent.click(submit());
};

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ dioceses: DIOCESES }) }));
});

test('an invalid email is stopped in the browser and reported without the address', () => {
  renderForm();
  signUp('ada@');
  expect(screen.getByRole('alert')).toHaveTextContent(en.conferenceUpdates.errorEmail);
  expect(subscribe).not.toHaveBeenCalled();
  expect(trackFormError).toHaveBeenCalledWith('hero', 'invalid_email');
  expect(JSON.stringify(trackFormError.mock.calls)).not.toContain('ada');
});

test('no success is shown, or counted, before the server confirms', async () => {
  let answer;
  subscribe.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  renderForm();
  signUp();
  expect(trackGetUpdatesClick).toHaveBeenCalledWith('hero');
  expect(screen.queryByText(en.conferenceUpdates.doneTitle)).not.toBeInTheDocument();
  expect(trackSignup).not.toHaveBeenCalled();
  expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({
    topic: 'conference2027', email: 'ada@example.com', source: 'conference-hero', attribution: expect.objectContaining({ channel: 'Google Ads' }),
  }));

  await act(async () => answer({ ok: true, status: 200, data: { status: 'subscribed', profileKey: 'k'.repeat(32) } }));
  expect((await screen.findAllByText(en.conferenceUpdates.doneTitle)).length).toBeGreaterThan(0);
  expect(trackSignup).toHaveBeenCalledTimes(1);
  expect(trackSignup).toHaveBeenCalledWith('hero', 'en');
});

test.each([
  ['a server error', { ok: false, status: 500, data: {} }, 'server', en.conferenceUpdates.errorServer],
  ['an answer that is not a confirmed sign-up', { ok: true, status: 200, data: { status: 'pending' } }, 'server', en.conferenceUpdates.errorServer],
  ['too many tries', { ok: false, status: 429, data: {} }, 'rate_limited', en.conferenceUpdates.errorBusy],
  ['no connection', { ok: false, status: 0, data: {} }, 'network', en.conferenceUpdates.errorNetwork],
])('%s shows an error and counts nothing', async (_, result, reason, message) => {
  subscribe.mockResolvedValue(result);
  renderForm();
  signUp();
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText(en.conferenceUpdates.doneTitle)).not.toBeInTheDocument();
  expect(trackSignup).not.toHaveBeenCalled();
  expect(trackFormError).toHaveBeenCalledWith('hero', reason);
});

test('a bot filling the hidden field sees success but no conversion is counted', async () => {
  subscribe.mockResolvedValue({ ok: true, status: 200, data: { status: 'subscribed', profileKey: 'k'.repeat(32) } });
  const { container } = renderForm();
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
  fireEvent.change(container.querySelector('input[name="website"]'), { target: { value: 'spam' } });
  signUp();
  expect((await screen.findAllByText(en.conferenceUpdates.doneTitle)).length).toBeGreaterThan(0);
  expect(trackSignup).not.toHaveBeenCalled();
});

describe('Help us plan', () => {
  const openDialog = async () => {
    subscribe.mockResolvedValue({ ok: true, status: 200, data: { status: 'subscribed', profileKey: 'k'.repeat(32) } });
    saveProfile.mockResolvedValue({ ok: true, status: 200, data: { status: 'saved' } });
    renderForm();
    signUp();
    await screen.findByRole('heading', { name: new RegExp(en.conferenceUpdates.planTitle) });
    // The list is downloaded once and kept, so wait for its suggestions rather than for a fetch.
    await waitFor(() => expect(screen.getAllByRole('option', { hidden: true }).filter((o) => o.value.includes('ioce') || o.value.includes('parchy'))).toHaveLength(3));
  };
  const diocese = () => screen.getByRole('combobox', { name: en.conferenceUpdates.diocese });
  const stateBox = () => screen.queryByRole('combobox', { name: new RegExp(`^(${en.conferenceUpdates.state}|${en.conferenceUpdates.whichState})$`) });

  test('a one-state diocese gives the state without asking', async () => {
    await openDialog();
    fireEvent.change(diocese(), { target: { value: 'archdiocese of philadelphia' } });
    expect(stateBox()).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en.conferenceUpdates.save }));
    await waitFor(() => expect(saveProfile).toHaveBeenCalled());
    expect(saveProfile.mock.calls[0][0]).toEqual(expect.objectContaining({ diocese: 'Archdiocese of Philadelphia', state: 'PA' }));
    expect(await screen.findByText(en.conferenceUpdates.thanksTitle)).toBeInTheDocument();
  });

  test('a two-state diocese asks which of the two', async () => {
    await openDialog();
    fireEvent.change(diocese(), { target: { value: 'Archdiocese of Washington' } });
    const box = screen.getByRole('combobox', { name: en.conferenceUpdates.whichState });
    expect([...box.options].map((o) => o.value).filter(Boolean)).toEqual(['DC', 'MD']);
  });

  test('a state chosen for an earlier diocese is not sent with a new one', async () => {
    await openDialog();
    fireEvent.change(diocese(), { target: { value: 'Archdiocese of Washington' } });
    fireEvent.change(screen.getByRole('combobox', { name: en.conferenceUpdates.whichState }), { target: { value: 'DC' } });
    fireEvent.change(diocese(), { target: { value: 'Ukrainian Catholic Archeparchy of Philadelphia' } });
    fireEvent.change(diocese(), { target: { value: 'Archdiocese of Philadelphia' } });
    fireEvent.click(screen.getByRole('button', { name: en.conferenceUpdates.save }));
    await waitFor(() => expect(saveProfile).toHaveBeenCalled());
    expect(saveProfile.mock.calls[0][0].state).toBe('PA');
  });

  test('an eparchy asks for any state; a name not on the list is refused and never sent', async () => {
    await openDialog();
    fireEvent.change(diocese(), { target: { value: 'Ukrainian Catholic Archeparchy of Philadelphia' } });
    expect(screen.getByRole('combobox', { name: en.conferenceUpdates.state }).options.length).toBeGreaterThan(50);
    fireEvent.change(diocese(), { target: { value: 'St. Mary Mission' } });
    expect(screen.queryByRole('combobox', { name: en.conferenceUpdates.state })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en.conferenceUpdates.save }));
    expect(await screen.findByText(en.outreach.picker.error)).toBeInTheDocument();
    expect(saveProfile).not.toHaveBeenCalled();
  });

  test('Skip saves nothing and says thank you', async () => {
    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: en.conferenceUpdates.skip }));
    expect(saveProfile).not.toHaveBeenCalled();
    expect(await screen.findByText(en.conferenceUpdates.thanksTitle)).toBeInTheDocument();
  });
});
