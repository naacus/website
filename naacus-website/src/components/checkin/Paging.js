import React, { useState } from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

// Search and pages for the check-in app's tables: the same pager under every table, at every
// width: Previous and Next, with page numbers on wider screens and "Page 2 of 6" on a phone.

export const PER_PAGE_CHOICES = [25, 50, 100];

const useStyles = makeStyles({
  pager: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', ...shorthands.gap('10px', '18px'),
    ...shorthands.padding('14px', '4px', '0'), fontSize: '14px', color: 'var(--ink-body)',
  },
  sum: { fontVariantNumeric: 'tabular-nums', '& b': { color: 'var(--blue-950, #041a47)' } },
  per: { display: 'inline-flex', alignItems: 'center', ...shorthands.gap('6px'), color: 'var(--ink-muted)', fontSize: '13px' },
  select: {
    minHeight: '32px', ...shorthands.padding('2px', '6px'), ...shorthands.borderRadius('8px'),
    ...shorthands.border('1px', 'solid', '#c8c6c4'), backgroundColor: '#ffffff', color: 'var(--ink-body)', fontWeight: 600, fontSize: '14px',
  },
  nav: {
    marginLeft: 'auto',
    '@media (max-width: 640px)': { marginLeft: '0', width: '100%', justifyContent: 'space-between' }, display: 'inline-flex', alignItems: 'center', ...shorthands.gap('2px'),
    backgroundColor: '#f3f2f1', ...shorthands.borderRadius('12px'), ...shorthands.padding('3px'),
  },
  page: {
    minWidth: '36px', height: '36px', ...shorthands.padding('0', '8px'), boxSizing: 'border-box', ...shorthands.border('0'),
    ...shorthands.borderRadius('9px'), backgroundColor: 'transparent', color: 'var(--ink-body)', fontWeight: 600, fontSize: '14px',
    fontVariantNumeric: 'tabular-nums', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    ':hover': { backgroundColor: '#e8e6e4' },
    ':focus-visible': { outlineWidth: '2px', outlineStyle: 'solid', outlineColor: 'var(--blue-700)', outlineOffset: '1px' },
  },
  current: {
    backgroundColor: '#ffffff', color: 'var(--blue-950, #041a47)', boxShadow: '0 1px 3px rgba(0,0,0,.18)',
    ':hover': { backgroundColor: '#ffffff' },
  },
  arrow: {
    color: 'var(--blue-700)', ...shorthands.gap('4px'), ...shorthands.padding('0', '12px'),
    '& svg': { width: '18px', height: '18px', flexShrink: 0 },
    '@media (max-width: 640px)': { minHeight: '44px', minWidth: '44px' },
  },
  number: { '@media (max-width: 640px)': { display: 'none' } },
  pageOf: {
    display: 'none', fontWeight: 600, color: 'var(--blue-950, #041a47)', fontVariantNumeric: 'tabular-nums',
    '@media (max-width: 640px)': { display: 'inline' },
  },
  arrowOff: { color: '#c8c6c4', cursor: 'default', ':hover': { backgroundColor: 'transparent' } },
  dots: { minWidth: '22px', textAlign: 'center', color: '#8a8886', '@media (max-width: 640px)': { display: 'none' } },
  mark: { backgroundColor: '#fff3a3', color: 'inherit', ...shorthands.padding('0', '1px'), ...shorthands.borderRadius('2px') },
});

const Chevron = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/**
 * Page state for one table. A new `resetKey` (search, filter) starts again from page 1; anything
 * else (ticking someone) keeps the place.
 */
export function usePaging(resetKey) {
  const [perPage, setPerPageState] = useState(PER_PAGE_CHOICES[0]);
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const current = state.key === resetKey ? state : { key: resetKey, page: 1 };
  return {
    perPage,
    setPerPage: (n) => { setPerPageState(n); setState({ key: resetKey, page: 1 }); },
    setPage: (page) => setState({ key: resetKey, page }),
    /** The rows of the current page. */
    view(list) {
      const total = list.length;
      const pages = Math.max(1, Math.ceil(total / perPage));
      const page = Math.min(current.page, pages);
      const from = (page - 1) * perPage;
      const to = Math.min(total, page * perPage);
      return { rows: list.slice(from, to), total, page, pages, from: total ? from + 1 : 0, to };
    },
  };
}

/** Page buttons to show: first, last, and the pages around the current one; '…' for the gaps. */
export function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => keep.add(p));
  if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((p) => keep.add(p));
  const out = [];
  [...keep].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b).forEach((p) => {
    if (out.length && p - out[out.length - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

const foldChar = (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The text with each match of the search marked (accents and case ignored). */
export function Highlight({ text, query }) {
  const styles = useStyles();
  const value = String(text ?? '');
  const q = [...String(query || '').trim()].map(foldChar).join('');
  if (!q || !value) return value;
  // Fold one character at a time, so positions in the folded text map back to the original:
  // owner[i] is the original character that folded position i came from.
  const chars = [...value];
  const owner = [];
  chars.forEach((c, i) => { [...foldChar(c)].forEach(() => owner.push(i)); });
  const flat = chars.map(foldChar).join('');
  const parts = [];
  let last = 0;
  for (let at = flat.indexOf(q); at !== -1; at = flat.indexOf(q, at + q.length)) {
    const a = owner[at];
    const b = owner[at + q.length - 1] + 1;
    if (a >= last) {
      if (a > last) parts.push(chars.slice(last, a).join(''));
      parts.push(<mark key={a} className={styles.mark}>{chars.slice(a, b).join('')}</mark>);
      last = b;
    }
  }
  if (!parts.length) return value;
  if (last < chars.length) parts.push(chars.slice(last).join(''));
  // One span, so a flex parent keeps the spaces around the marks.
  return <span>{parts}</span>;
}

/** Desk computer: "1–25 of 148 registrations", rows per page, and the page numbers. */
export function Pager({ view, paging, unit, k, label }) {
  const styles = useStyles();
  if (!view.total) return null;
  const go = (p) => {
    if (p < 1 || p > view.pages || p === view.page) return;
    paging.setPage(p);
    // Back to the top of the page's heading, so the new rows are read from the start.
    document.querySelector('h1')?.scrollIntoView({ block: 'start' });
  };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(view.page - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(view.page + 1); }
  };
  const first = view.page === 1;
  const last = view.page === view.pages;
  return (
    <div className={styles.pager}>
      <span className={styles.sum} aria-live="polite">
        <b>{k('paging.range', { from: view.from, to: view.to })}</b> {k('paging.of')} <b>{view.total}</b> {k(`paging.units.${unit}`, { count: view.total })}
      </span>
      <label className={styles.per}>
        {k('paging.show')}
        <select className={styles.select} value={paging.perPage} onChange={(e) => paging.setPerPage(Number(e.target.value))}>
          {PER_PAGE_CHOICES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        {k('paging.perPage')}
      </label>
      <nav className={styles.nav} aria-label={label}>
        <button type="button" className={mergeClasses(styles.page, styles.arrow, first && styles.arrowOff)} aria-disabled={first || undefined} onKeyDown={onKey} onClick={() => go(view.page - 1)}>
          <Chevron d="M15 18l-6-6 6-6" />{k('paging.previous')}
        </button>
        {pageList(view.page, view.pages).map((p, i) => (p === '…'
          ? <span key={`gap-${i}`} className={styles.dots} aria-hidden="true">…</span>
          : (
            <button key={p} type="button" className={mergeClasses(styles.page, styles.number, p === view.page && styles.current)} aria-label={k('paging.pageOf', { page: p, pages: view.pages })} aria-current={p === view.page ? 'page' : undefined} onKeyDown={onKey} onClick={() => go(p)}>
              {p}
            </button>
          )))}
        <span className={styles.pageOf} aria-hidden="true">{k('paging.pageOf', { page: view.page, pages: view.pages })}</span>
        <button type="button" className={mergeClasses(styles.page, styles.arrow, last && styles.arrowOff)} aria-disabled={last || undefined} onKeyDown={onKey} onClick={() => go(view.page + 1)}>
          {k('paging.next')}<Chevron d="M9 18l6-6-6-6" />
        </button>
      </nav>
    </div>
  );
}
