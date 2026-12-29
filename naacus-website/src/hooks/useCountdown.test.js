import { act, renderHook } from '@testing-library/react';
import useCountdown, { pad2, splitTimeLeft } from './useCountdown';
import { conventionStartsAt } from '../data/convention2027';

describe('splitTimeLeft', () => {
  it('splits into days, hours, minutes and seconds', () => {
    const ms = ((213 * 24 + 14) * 3600 + 22 * 60 + 5) * 1000 - 400;
    expect(splitTimeLeft(ms)).toEqual({ days: 213, hours: 14, minutes: 22, seconds: 5, done: false });
  });
  it('never goes below zero', () => {
    expect(splitTimeLeft(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
  });
  it('pads to two digits', () => {
    expect(pad2(5)).toBe('05');
    expect(pad2(14)).toBe('14');
  });
});

describe('conventionStartsAt', () => {
  it('is midnight on opening day, Philadelphia time (EDT)', () => {
    expect(new Date(conventionStartsAt()).toISOString()).toBe('2027-07-29T04:00:00.000Z');
  });
});

describe('useCountdown', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('ticks every second and stops at zero', () => {
    jest.setSystemTime(new Date('2027-07-28T23:59:58-04:00'));
    const { result } = renderHook(() => useCountdown('2027-07-29T00:00:00-04:00'));
    expect(result.current).toMatchObject({ days: 0, hours: 0, minutes: 0, seconds: 2, done: false });
    act(() => { jest.advanceTimersByTime(1010); });
    expect(result.current.seconds).toBe(1);
    act(() => { jest.advanceTimersByTime(1010); });
    expect(result.current.done).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
  });
});
