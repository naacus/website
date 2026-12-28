import { renderHook, waitFor } from '@testing-library/react';
import useRegistrationUrl, { resetRegistrationSwitch } from './useRegistrationUrl';

const answer = (body, ok = true) => jest.fn(() => Promise.resolve({ ok, json: () => Promise.resolve(body) }));

describe('useRegistrationUrl (ShowRegisterButton in SharePoint)', () => {
  afterEach(() => {
    resetRegistrationSwitch();
    delete global.fetch;
  });

  it('gives the registration link once the server says yes, asking only once', async () => {
    global.fetch = answer({ registerButton: true });
    const { result: banner } = renderHook(() => useRegistrationUrl());
    const { result: page } = renderHook(() => useRegistrationUrl());
    expect(banner.current).toBeNull();
    await waitFor(() => expect(banner.current).toBe('/2027/register'));
    await waitFor(() => expect(page.current).toBe('/2027/register'));
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toBe('/api/website/status');
  });

  it.each([
    ['the server says no', () => answer({ registerButton: false })],
    ['the server fails', () => answer(null, false)],
    ['the request fails', () => jest.fn(() => Promise.reject(new Error('offline')))],
    ['the answer is not a clear yes', () => answer({ registerButton: 'yes' })],
  ])('stays on Save the date when %s', async (_, makeFetch) => {
    const fetchMock = makeFetch();
    global.fetch = fetchMock;
    const { result } = renderHook(() => useRegistrationUrl());
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(result.current).toBeNull();
  });
});
