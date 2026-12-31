import React from 'react';
import { act, render, renderHook, screen, fireEvent } from '@testing-library/react';
import { Highlight, Pager, pageList, usePaging } from './Paging';

const k = (key, v = {}) => `${key}${Object.keys(v).length ? JSON.stringify(v) : ''}`;

test('page buttons: first, last and around the current page', () => {
  expect(pageList(1, 5)).toEqual([1, 2, 3, 4, 5]);
  expect(pageList(1, 12)).toEqual([1, 2, 3, 4, '…', 12]);
  expect(pageList(6, 12)).toEqual([1, '…', 5, 6, 7, '…', 12]);
  expect(pageList(12, 12)).toEqual([1, '…', 9, 10, 11, 12]);
});

test('matches are marked, accents and case ignored', () => {
  const { unmount } = render(<p><Highlight text="Joseph Okafor-Éké" query="eke" /></p>);
  expect(screen.getByText('Éké').tagName).toBe('MARK');
  unmount();
  render(<p><Highlight text="Joseph" query="" /></p>);
  expect(screen.getByText('Joseph').tagName).toBe('P');
});

test('an emoji before the match keeps the highlight in place', () => {
  render(<p><Highlight text="👋 Élodie Kabongo" query="elodie" /></p>);
  expect(screen.getByText('Élodie').tagName).toBe('MARK');
  expect(screen.getByText(/Kabongo/).textContent).toBe('👋 Élodie Kabongo');
});

test('paging: 25 rows a page; a new search starts again from page 1', () => {
  const list = Array.from({ length: 60 }, (_, i) => i + 1);
  const { result, rerender } = renderHook(({ key }) => usePaging(key), { initialProps: { key: 'a' } });
  expect(result.current.view(list)).toMatchObject({ page: 1, pages: 3, from: 1, to: 25 });
  act(() => result.current.setPage(3));
  expect(result.current.view(list)).toMatchObject({ page: 3, from: 51, to: 60, rows: list.slice(50) });
  rerender({ key: 'b' });
  expect(result.current.view(list).page).toBe(1);
  rerender({ key: 'a' }); // search cleared: still page 1, not page 3 again
  expect(result.current.view(list).page).toBe(1);
  act(() => result.current.setPerPage(50));
  expect(result.current.view(list)).toMatchObject({ pages: 2, to: 50 });
});

test('the pager moves between pages by click and arrow keys', () => {
  const setPage = jest.fn();
  const paging = { perPage: 25, setPage, setPerPage: jest.fn() };
  render(<Pager view={{ total: 148, page: 2, pages: 6, from: 26, to: 50 }} paging={paging} unit="registrations" k={k} label="Pages" />);
  fireEvent.click(screen.getByRole('button', { name: 'paging.pageOf{"page":3,"pages":6}' }));
  expect(setPage).toHaveBeenLastCalledWith(3);
  fireEvent.keyDown(screen.getByRole('button', { name: 'paging.pageOf{"page":2,"pages":6}' }), { key: 'ArrowLeft' });
  expect(setPage).toHaveBeenLastCalledWith(1);
  fireEvent.click(screen.getByRole('button', { name: 'paging.next' }));
  expect(setPage).toHaveBeenLastCalledWith(3);
  expect(screen.getByRole('button', { name: 'paging.pageOf{"page":2,"pages":6}' })).toHaveAttribute('aria-current', 'page');
  fireEvent.click(screen.getByRole('button', { name: 'paging.previous' }));
  expect(setPage).toHaveBeenLastCalledWith(1);
});

test('a narrow page bar keeps one line: fewer numbers, folded with …', () => {
  expect(pageList(6, 16, 5)).toEqual([1, '…', 6, '…', 16]);
  expect(pageList(1, 16, 5)).toEqual([1, 2, 3, '…', 16]);
  expect(pageList(16, 16, 5)).toEqual([1, '…', 14, 15, 16]);
  expect(pageList(8, 16)).toEqual([1, '…', 7, 8, 9, '…', 16]);
});
